import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from '@msgpack/msgpack';
import { signUpload } from './lib/sign.js';
import { mergeMindFiles } from './services/scan-pack.service.js';
import { checkFileSize, hasAllowedExtension, limitsOf, planOf, PLANS } from '../../shared/plans.js';

test('ImageKit upload signature = hex HMAC-SHA1(token + expire), checked against WebCrypto', async () => {
  // The same formula was also accepted by the live ImageKit upload API during development.
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('private_test'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('tok-123' + '1700000000'));
  assert.equal(signUpload('private_test', 'tok-123', 1700000000), Buffer.from(mac).toString('hex'));
  assert.match(signUpload('k', 't', 1), /^[0-9a-f]{40}$/);
});

test('plan limits', () => {
  assert.equal(planOf({ role: 'user' }), 'free');
  assert.equal(planOf({ role: 'admin', plan: 'free' }), 'unlimited');
  const free = limitsOf({ role: 'user' });
  assert.equal(free.experiences, 1);
  assert.equal(free.scansPerMonth, 30);
  assert.equal(limitsOf({ role: 'user', limits: { scansPerMonth: 100 } }).scansPerMonth, 100);
  assert.equal(limitsOf({ role: 'admin', limits: { experiences: 0 } }).experiences, PLANS.unlimited.experiences);
  assert.equal(checkFileSize(free, 'model', free.bytes.model), null);
  assert.match(checkFileSize(free, 'model', free.bytes.model + 1)!, /plan allows 5 MB/);
  assert.match(checkFileSize(free, 'target', 0)!, /Empty/);
  assert.ok(hasAllowedExtension('model', '/ar-studio/u/1/model/robot_x1.GLB'));
  assert.ok(!hasAllowedExtension('model', 'robot.exe'));
  assert.ok(!hasAllowedExtension('target', 'img.svg'));
});

test('mergeMindFiles concatenates targets in order and rejects junk', () => {
  const a = encode({ v: 2, dataList: [{ id: 'a' }] });
  const b = encode({ v: 2, dataList: [{ id: 'b1' }, { id: 'b2' }] });
  const merged = decode(mergeMindFiles([a, b])) as { v: number; dataList: { id: string }[] };
  assert.equal(merged.v, 2);
  assert.deepEqual(merged.dataList.map((d) => d.id), ['a', 'b1', 'b2']);
  assert.throws(() => mergeMindFiles([encode({ foo: 1 })]), /Not a .mind/);
  assert.throws(() => mergeMindFiles([a, encode({ v: 1, dataList: [] })]), /Mixed/);
});
