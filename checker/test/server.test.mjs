import test from 'node:test';
import assert from 'node:assert/strict';
import { serveDirectory } from '../lib/server.mjs';
import { parseArgs } from '../lib/args.mjs';
import { fixture } from './helpers.mjs';

test('serves index.html at / and rejects path traversal', async () => {
  const { url, close } = await serveDirectory(fixture('good-button'));
  try {
    const res = await fetch(url);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.match(await res.text(), /data-testid="save-button"/);
    assert.equal((await fetch(new URL('/missing.js', url))).status, 404);
    // Raw socket request: fetch would normalise the dot segments away.
    const net = await import('node:net');
    const status = await new Promise((resolve) => {
      const socket = net.connect(new URL(url).port, '127.0.0.1', () => socket.write('GET /../package.json HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'));
      let data = '';
      socket.on('data', (d) => (data += d));
      socket.on('close', () => resolve(data.split(' ')[1]));
    });
    assert.notEqual(status, '200');
  } finally {
    await close();
  }
});

test('parseArgs reads options and rejects unknown ones', () => {
  assert.deepEqual(parseArgs(['--target', 'a', '--dist', 'b', '--out', 'c']), {
    help: false, component: 'button', target: 'a', dist: 'b', out: 'c', browserPath: null, params: null,
  });
  assert.equal(parseArgs(['--params', '{"size":"xl"}']).params, '{"size":"xl"}');
  assert.equal(parseArgs(['--component', 'modal']).component, 'modal');
  assert.throws(() => parseArgs(['--component']), /needs a value/);
  assert.equal(parseArgs(['--help']).help, true);
  assert.throws(() => parseArgs(['--nope']), /Unknown option/);
  assert.throws(() => parseArgs(['--target']), /needs a value/);
});
