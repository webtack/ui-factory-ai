import { spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Readable } from 'node:stream';

/** Result of a finished process. `exitCode` is `null` when it was ended by a signal. */
export interface ProcessResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  /** True when the process could not be started at all (for example the executable does not exist). */
  spawnError: string | null;
}

/** What to run. */
export interface ProcessSpec {
  command: string;
  args: string[];
  cwd: string;
  /** Complete environment; nothing is inherited implicitly. */
  env: Record<string, string>;
  /** Combined stdout and stderr are written here (stderr only when `onStdoutLine` is given). */
  logFile: string;
  /**
   * Receives stdout line by line, without the newline, while the process runs. Stdout then goes to this
   * callback instead of `logFile`. An unterminated last line is delivered when the output ends. A callback
   * that throws loses that line only.
   */
  onStdoutLine?: (line: string) => void;
}

/**
 * Tracks the processes of one run so that a stop can end all of them.
 * Each process leads its own process group (POSIX, macOS and Linux only), so a stop also ends
 * the children it started.
 *
 * @example
 * const tracker = new ProcessTracker();
 * const result = await tracker.run({ command: 'node', args: ['-v'], cwd: '.', env: {}, logFile: 'out.log' });
 * await tracker.run({ command: 'node', args: ['-v'], cwd: '.', env: {}, logFile: 'err.log', onStdoutLine: (line) => console.log(line) });
 * tracker.stopAll();
 */
export class ProcessTracker {
  private readonly live = new Set<ChildProcess>();
  private stopped = false;

  /** Runs a process to completion. Resolves with `signal` set when {@link stopAll} ended it. */
  run(spec: ProcessSpec): Promise<ProcessResult> {
    mkdirSync(dirname(spec.logFile), { recursive: true });
    return new Promise((resolve) => {
      if (this.stopped) return resolve({ exitCode: null, signal: 'SIGTERM', spawnError: null });
      const log = createWriteStream(spec.logFile, { flags: 'a' });
      const child = spawn(spec.command, spec.args, { cwd: spec.cwd, env: spec.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
      this.live.add(child);
      if (spec.onStdoutLine && child.stdout) readLines(child.stdout, spec.onStdoutLine);
      else child.stdout?.pipe(log, { end: false });
      child.stderr?.pipe(log, { end: false });
      let settled = false;
      const done = (result: ProcessResult): void => {
        if (settled) return;
        settled = true;
        this.live.delete(child);
        log.end(() => resolve(result));
      };
      child.on('error', (error) => done({ exitCode: null, signal: null, spawnError: error.message }));
      child.on('close', (exitCode, signal) => done({ exitCode, signal, spawnError: null }));
    });
  }

  /** Whether {@link stopAll} was called. */
  get isStopped(): boolean {
    return this.stopped;
  }

  /** Ends every live process group (SIGTERM, then SIGKILL after 2 s) and refuses later starts. */
  stopAll(): void {
    this.stopped = true;
    for (const child of this.live) {
      const pid = child.pid;
      if (pid === undefined) continue;
      kill(pid, 'SIGTERM');
      setTimeout(() => kill(pid, 'SIGKILL'), 2000).unref();
    }
  }
}

/** Splits a stream into lines and hands each one to `onLine`. */
function readLines(stream: Readable, onLine: (line: string) => void): void {
  let rest = '';
  const emit = (line: string): void => {
    try {
      onLine(line);
    } catch {
      // A broken consumer must not end the factory process.
    }
  };
  stream.setEncoding('utf8');
  stream.on('data', (chunk: string) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop() ?? '';
    lines.forEach(emit);
  });
  stream.on('end', () => {
    if (rest) emit(rest);
  });
}

/** Signals a whole process group; a group that is already gone is not an error. */
function kill(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    // The group has already exited.
  }
}
