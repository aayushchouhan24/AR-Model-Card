import { Matrix4, Quaternion, Vector3 } from 'three';

/** Frame-rate independent blend factor: after `halfLife` ms the gap to the target is halved. */
export const blend = (dtMs: number, halfLifeMs: number) => 1 - Math.pow(2, -Math.max(dtMs, 0) / halfLifeMs);

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/**
 * Adaptive pose smoother for the anchor matrix MindAR reports (units: target widths).
 * Small differences (sensor noise) are smoothed hard; big ones (real motion) follow quickly,
 * like a one-euro filter: half-life shrinks as the error grows. Huge jumps (moved far, or flipped)
 * snap only once they persist: MindAR sometimes reports one wildly wrong pose, which used to teleport the model.
 * It also runs at render rate, so the model glides between camera frames instead of stepping.
 */
export class PoseSmoother {
  readonly position = new Vector3();
  readonly quaternion = new Quaternion();
  readonly scale = new Vector3(1, 1, 1);
  private ready = false;
  private tp = new Vector3();
  private tq = new Quaternion();
  private ts = new Vector3();
  private jumpMs = 0;

  constructor(
    private opts = {
      // MindAR already runs a one-euro filter; stacked on top, the old 90/18 ms made the model trail the card
      slowHalfLife: 55, // ms, when nearly still
      fastHalfLife: 8, // ms, when moving fast
      fullSpeedError: 0.06, // error (target widths / radians) treated as "fast"
      snapError: 1.5, // farther than this = re-detected elsewhere, jump straight there
      snapAngle: 1.2, // radians; a bigger turn in one go is a pose flip, same rule
      confirmMs: 120, // a jump must hold this long before it is believed
    },
  ) {}

  reset() {
    this.ready = false;
    this.jumpMs = 0;
  }

  update(target: Matrix4, dtMs: number): void {
    target.decompose(this.tp, this.tq, this.ts);
    const size = this.ts.x || 1;
    if (!this.ready) {
      this.position.copy(this.tp);
      this.quaternion.copy(this.tq);
      this.scale.copy(this.ts);
      this.ready = true;
      return;
    }
    const posErr = this.position.distanceTo(this.tp) / size;
    const rotErr = this.quaternion.angleTo(this.tq);
    if (posErr > this.opts.snapError || rotErr > this.opts.snapAngle) {
      this.jumpMs += dtMs;
      if (this.jumpMs < this.opts.confirmMs) return; // hold the last good pose
      this.ready = false;
      return this.update(target, dtMs);
    }
    this.jumpMs = 0;
    const { slowHalfLife, fastHalfLife, fullSpeedError } = this.opts;
    const hl = (err: number) => slowHalfLife + (fastHalfLife - slowHalfLife) * clamp01(err / fullSpeedError);
    const aPos = blend(dtMs, hl(posErr));
    this.position.lerp(this.tp, aPos);
    this.scale.lerp(this.ts, aPos);
    this.quaternion.slerp(this.tq, blend(dtMs, hl(rotErr)));
  }

  compose(out: Matrix4) {
    return out.compose(this.position, this.quaternion, this.scale);
  }
}
