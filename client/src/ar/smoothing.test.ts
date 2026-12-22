// Run: npx tsx --test client/src/ar/smoothing.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { PoseSmoother, blend } from './smoothing';

const pose = (x: number, y = 0, z = -5, rotZ = 0, s = 1) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), rotZ), new Vector3(s, s, s));

test('blend is frame-rate independent', () => {
  // two 8ms steps == one 16ms step
  const two = 1 - (1 - blend(8, 50)) ** 2;
  assert.ok(Math.abs(two - blend(16, 50)) < 1e-12);
  assert.equal(blend(50, 50), 0.5);
});

test('first update snaps, noise is damped, motion is followed', () => {
  const s = new PoseSmoother();
  s.update(pose(0), 16);
  assert.equal(s.position.x, 0);

  // jitter of ±0.01 target widths around 0: output stays much closer to 0 than the input swings
  let maxOut = 0;
  for (let i = 0; i < 120; i++) {
    s.update(pose(i % 2 ? 0.01 : -0.01), 16);
    maxOut = Math.max(maxOut, Math.abs(s.position.x));
  }
  assert.ok(maxOut < 0.005, `jitter passed through: ${maxOut}`);

  // a real move of 0.5 widths is mostly followed within ~150ms
  for (let i = 0; i < 10; i++) s.update(pose(0.5), 16);
  assert.ok(s.position.x > 0.45, `lagging: ${s.position.x}`);
});

test('large jump snaps once it holds, instead of sliding across the screen', () => {
  const s = new PoseSmoother();
  s.update(pose(0), 16);
  for (let i = 0; i < 9; i++) s.update(pose(3), 16);
  assert.equal(s.position.x, 3);
});

test('a one-frame outlier or pose flip is ignored', () => {
  const s = new PoseSmoother();
  s.update(pose(0), 16);
  s.update(pose(3), 16);
  s.update(pose(0, 0, -5, Math.PI), 16);
  s.update(pose(0), 16);
  assert.equal(s.position.x, 0);
  assert.ok(s.quaternion.angleTo(new Quaternion()) < 1e-6);
});

test('rotation is smoothed and converges', () => {
  const s = new PoseSmoother();
  s.update(pose(0, 0, -5, 0), 16);
  for (let i = 0; i < 40; i++) s.update(pose(0, 0, -5, Math.PI / 2), 16);
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  assert.ok(s.quaternion.angleTo(q) < 0.01);
});
