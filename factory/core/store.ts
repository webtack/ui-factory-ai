import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { type Card, hashCard, parseCard, readStoredCard } from './card.ts';
import type { ExecutorUsage } from '../executors/types.ts';
import type { DigestSource } from '../isolation/record.ts';
import { type RunEvent, type Status, transition } from './states.ts';

/** One entry of the status history. */
export interface HistoryEntry {
  status: Status;
  event: RunEvent | 'create';
  at: string;
}

/** Evidence of one attempt (the initial attempt is number 1). */
export interface AttemptRecord {
  number: number;
  /** Commit SHA of the verified code, produced by the controller, never by the agent. */
  sha: string | null;
  /** SHA the checker's report says it verified. */
  reportSha: string | null;
  /** True when the report SHA differs from the attempt SHA: the attempt cannot be accepted. */
  invalid: boolean;
  checkerCommand: string | null;
  checkerExitCode: number | null;
  /** Checker snapshot manifest root hash, identical across attempts of one run. */
  checkerManifestHash: string | null;
  executorExitCode: number | null;
  /**
   * What the executor reported as spent. Absent before the executor returns, when it never ran, and on runs
   * recorded before usage was; a reader treats absence as unknown.
   */
  usage?: ExecutorUsage;
  verdict: 'passed' | 'failed' | 'error' | 'invalid' | 'stopped' | null;
  startedAt: string;
  finishedAt: string | null;
}

/** The persisted run record (`run.json`). */
export interface RunRecord {
  id: string;
  /** The free-text order of a run created before orders were removed; absent on newer runs. */
  order?: string;
  status: Status;
  card: Card;
  cardHash: string;
  /** Hash of the card version a human approved; `null` when no approval is in force. */
  approval: { cardHash: string; approvedAt: string } | null;
  /** `timeLimitSeconds` is absent on runs recorded before runs had a time limit. */
  limits: { maxFixAttempts: number; budgetUsd: number; timeLimitSeconds?: number };
  /** Root hash of the checker snapshot this run is pinned to. */
  checkerDigest: string;
  /** Where the digest came from: `supplied` by the caller or `auto` (computed by the controller). */
  checkerDigestSource: DigestSource;
  /** Project commit the workspace was exported from. */
  baseSha: string | null;
  /** The run branch of a run recorded before runs stopped creating one; absent on newer runs. */
  branch?: string | null;
  /**
   * Set when the run executes in seeded defect mode: its defect was injected on purpose from this version and is
   * not an agent mistake. Absent on every other run.
   */
  seededDefect?: { ref: string; sha: string };
  attempts: AttemptRecord[];
  history: HistoryEntry[];
  /** Why the run ended in a non-success terminal status, when known. */
  note: string | null;
}

/** One line of `events.jsonl`. */
export interface RunEventRecord {
  seq: number;
  at: string;
  type: string;
  data: Record<string, unknown>;
}

/** Creates a run id in the form `run-<YYYYMMDD>-<HHMMSS>-<hex>`. */
export function newRunId(now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `run-${stamp}-${randomBytes(3).toString('hex')}`;
}

/**
 * File-based run store: `runs/<run-id>/run.json` plus `events.jsonl`. No database; the layout is
 * inspectable by hand. It is not concurrency-safe, so the controller runs one run at a time.
 *
 * @example
 * const store = new RunStore('runs');
 * const run = store.create({ card, limits, checkerDigest, checkerDigestSource: 'supplied' });
 * store.apply(run.id, 'submit');
 */
export class RunStore {
  readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  /** Directory of one run. */
  dir(id: string): string {
    if (!/^run-[A-Za-z0-9-]+$/.test(id)) throw new Error(`Invalid run id: ${id}`);
    return join(this.root, id);
  }

  /** Whether a run exists. */
  has(id: string): boolean {
    return existsSync(join(this.dir(id), 'run.json'));
  }

  /** Creates a run in status `draft` and writes `card.json`. */
  create(input: { card: Card; limits: RunRecord['limits']; checkerDigest: string; checkerDigestSource: DigestSource }): RunRecord {
    const id = newRunId();
    const card = parseCard(input.card);
    const now = new Date().toISOString();
    const run: RunRecord = {
      id,
      status: 'draft',
      card,
      cardHash: hashCard(card),
      approval: null,
      limits: input.limits,
      checkerDigest: input.checkerDigest,
      checkerDigestSource: input.checkerDigestSource,
      baseSha: null,
      attempts: [],
      history: [{ status: 'draft', event: 'create', at: now }],
      note: null,
    };
    mkdirSync(this.dir(id), { recursive: true });
    this.save(run);
    this.log(id, 'run-created', { cardHash: run.cardHash });
    return run;
  }

  /**
   * Reads a run; throws when it does not exist. A card stored with fields that no longer exist is read as a
   * component and an instruction; `cardHash` and `approval` are returned as recorded and never recomputed here.
   */
  read(id: string): RunRecord {
    const run = JSON.parse(readFileSync(join(this.dir(id), 'run.json'), 'utf8')) as RunRecord;
    run.card = readStoredCard(run.card);
    return run;
  }

  /** Lists run ids, oldest first. */
  list(): string[] {
    return existsSync(this.root) ? readdirSync(this.root).filter((n) => n.startsWith('run-') && this.has(n)).sort() : [];
  }

  /** Writes the record (and `card.json` / `approval.json` copies) atomically. */
  save(run: RunRecord): void {
    const dir = this.dir(run.id);
    const write = (name: string, value: unknown): void => {
      const tmp = join(dir, `${name}.tmp`);
      writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
      renameSync(tmp, join(dir, name));
    };
    write('run.json', run);
    write('card.json', { ...run.card, cardHash: run.cardHash });
    if (run.approval) write('approval.json', run.approval);
  }

  /**
   * Applies a state-machine event, appends it to the status history and the event log, and saves.
   *
   * @throws {IllegalTransitionError} when the event is not legal in the current status.
   */
  apply(id: string, event: RunEvent, data: Record<string, unknown> = {}): RunRecord {
    const run = this.read(id);
    const status = transition(run.status, event);
    const at = new Date().toISOString();
    run.status = status;
    run.history.push({ status, event, at });
    this.save(run);
    this.log(id, 'status', { event, status, ...data });
    return run;
  }

  /** Appends a notable event with a timestamp to `events.jsonl`. */
  log(id: string, type: string, data: Record<string, unknown> = {}): RunEventRecord {
    const seq = this.events(id).length + 1;
    const record: RunEventRecord = { seq, at: new Date().toISOString(), type, data };
    appendFileSync(join(this.dir(id), 'events.jsonl'), JSON.stringify(record) + '\n');
    return record;
  }

  /** Replays the ordered event history, optionally only events after `afterSeq`. */
  events(id: string, afterSeq = 0): RunEventRecord[] {
    const file = join(this.dir(id), 'events.jsonl');
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as RunEventRecord)
      .filter((e) => e.seq > afterSeq);
  }
}
