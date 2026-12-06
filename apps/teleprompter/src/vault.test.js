import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openScript, isEnvelope } from './vault.js';

const sample = {
  v: 1,
  updated: '2026-01-01T00:00:00.000Z',
  iterations: 1000,
  salt: 'AAECAwQFBgcICQoLDA0ODw==',
  iv: 'AAECAwQFBgcICQoL',
  data: ''
};

async function seal(passphrase, script) {
  const b64 = (b) => Buffer.from(b).toString('base64');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(sample.salt, 'base64'), iterations: sample.iterations },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: Buffer.from(sample.iv, 'base64') }, key,
    new TextEncoder().encode(JSON.stringify(script)));
  return { ...sample, data: b64(data) };
}

test('opens a sealed script and rejects a wrong passphrase', async () => {
  const envelope = await seal('test-passphrase-only', { title: 'Hello', text: 'One two three.' });
  assert.ok(isEnvelope(envelope));
  assert.deepEqual(await openScript(envelope, 'test-passphrase-only'), { title: 'Hello', text: 'One two three.' });
  await assert.rejects(openScript(envelope, 'not-the-passphrase'));
});

test('ignores anything that is not a script file', () => {
  assert.equal(isEnvelope(null), false);
  assert.equal(isEnvelope({ text: 'plain' }), false);
});
