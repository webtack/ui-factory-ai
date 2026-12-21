import { parseArgs } from 'node:util';
import { assertApprovedDigest, DigestMismatchError, verifyManifest } from './manifest.ts';
import { createSnapshot, readStoredManifest, snapshotRoot } from './snapshot.ts';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const USAGE = `Usage:
  isolation:verify snapshot --sha <sha> [--repo <dir>]
      Export checker/ at <sha> into a read-only snapshot and print its root hash for human approval.
  isolation:verify verify --sha <sha> --checker-digest <hash> [--repo <dir>]
      Verify the snapshot against its stored manifest and the approved digest.

Exit codes: 0 verified, 1 mismatch or tampering, 2 usage or environment error.
`;

/**
 * CLI entry point of `npm run isolation:verify`.
 *
 * @example
 * npm run isolation:verify -- snapshot --sha HEAD
 * npm run isolation:verify -- verify --sha HEAD --checker-digest <hash>
 */
function main(argv: string[]): number {
  const [command, ...rest] = argv;
  let values;
  try {
    ({ values } = parseArgs({
      args: rest,
      options: { sha: { type: 'string' }, repo: { type: 'string', default: '.' }, 'checker-digest': { type: 'string' } },
    }));
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${USAGE}`);
    return 2;
  }
  if ((command !== 'snapshot' && command !== 'verify') || !values.sha) {
    console.error(USAGE);
    return 2;
  }
  const repo = values.repo as string;
  try {
    if (command === 'snapshot') {
      const snap = createSnapshot({ repoRoot: repo, sha: values.sha });
      console.log(`snapshot: ${snap.snapshotDir}\nsha: ${snap.sha}\nroot hash: ${snap.manifest.rootHash}`);
      return 0;
    }
    if (!values['checker-digest']) {
      console.error('--checker-digest is required for verify.\n\n' + USAGE);
      return 2;
    }
    const sha = execFileSync('git', ['rev-parse', '--verify', `${values.sha}^{commit}`], { cwd: repo, encoding: 'utf8' }).trim();
    const stored = readStoredManifest(repo, sha);
    const result = verifyManifest(stored, { snapshotDir: join(snapshotRoot(repo, sha), 'checker'), repoRoot: repo });
    console.log(`root hash: ${result.rootHash}`);
    if (!result.ok) {
      console.error(`isolation-violation: modified=${result.modified} added=${result.added} removed=${result.removed}`);
      return 1;
    }
    assertApprovedDigest(result.rootHash, values['checker-digest']);
    console.log('verified: snapshot matches its manifest and the approved digest.');
    return 0;
  } catch (error) {
    console.error(error instanceof DigestMismatchError ? `digest-mismatch: ${error.message}` : (error as Error).message);
    return error instanceof DigestMismatchError ? 1 : 2;
  }
}

process.exit(main(process.argv.slice(2)));
