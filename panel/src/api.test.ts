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
