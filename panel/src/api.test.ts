import { describe, expect, it } from 'vitest';
import { ApiError, createClient } from './api.ts';

describe('evidence as text', () => {
  const answer = (ok: boolean, status: number, body: string) => createClient(async () => ({ ok, status, text: async () => body }));

  it('returns the diff unparsed', async () => {
    await expect(answer(true, 200, 'diff --git a/x b/x\n').getEvidence('run-1', 2, 'diff.patch')).resolves.toBe('diff --git a/x b/x\n');
  });

  it('rejects with the controller error', async () => {
    const error = await answer(false, 404, '{"error":"No diff.patch for attempt 2"}').getEvidence('run-1', 2, 'diff.patch').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('No diff.patch for attempt 2');
  });
});

describe('run list', () => {
  it('reads GET /runs and returns the runs', async () => {
    const paths: string[] = [];
    const client = createClient(async (path) => {
      paths.push(path);
      return { ok: true, status: 200, text: async () => '{"runs":[{"id":"run-1","unreadable":true}]}' };
    });
    await expect(client.listRuns()).resolves.toEqual([{ id: 'run-1', unreadable: true }]);
    expect(paths).toEqual(['/runs']);
  });
});
