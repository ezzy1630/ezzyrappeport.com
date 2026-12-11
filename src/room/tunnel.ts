/**
 * The wind tunnel on the shelf runs for real: the same small flow simulation as the top of Kutta's page
 * (src/toys/flow.ts), at two cells per art pixel. The car can be picked up with the pointer; let go, it
 * drops back onto the road.
 */
import { Flow, Smoke, WIND } from '../toys/flow.ts';
import { C } from './palette.ts';
import { CAR, CAR_AT } from './sprites/objects.ts';

/** The test section inside the tunnel's sprite: [x, y, w, h], art px. */
export const SECTION = [9, 2, 34, 13] as const;
const [SX, SY, SW, SH] = SECTION;

/** What the scene draws: the air, and how far the car is from where it rests. */
export interface TunnelView {
  px: Uint8Array;
  x: number;
  y: number;
  /** How hard the air pushes on the car, next to sitting on the road (1). */
  drag: number;
}

export class Tunnel implements TunnelView {
  readonly px = new Uint8Array(SW * SH);
  x = 0;
  y = 0;
  drag = 1;
  private base = 0;
  private fx = 0;
  private fy = 0;
  private vy = 0;
  private flow = new Flow(SW * 2, SH * 2);
  private smoke = new Smoke(this.flow, [4, 11, 18], 12);
  private mask = new Uint8Array(SW * 2 * SH * 2);

  constructor() {
    this.place(0, 0);
    for (let i = 0; i < 160; i++) this.flow.step();
    for (let i = 0; i < 300; i++) this.flow.step();
    this.base = Math.max(0.01, this.flow.drag);
    this.smoke.fill(7);
    this.paint(false);
  }

  private place(vx: number, vy: number) {
    const { mask } = this;
    mask.fill(0);
    const ox = (CAR_AT[0] - SX + this.x) * 2, oy = (CAR_AT[1] - SY + this.y) * 2;
    for (let y = 0; y < CAR.h * 2; y++)
      for (let x = 0; x < CAR.w * 2; x++) {
        if (!CAR.d[(y >> 1) * CAR.w + (x >> 1)]) continue;
        const X = ox + x, Y = oy + y;
        if (X > 0 && Y > 0 && X < SW * 2 - 1 && Y < SH * 2 - 1) mask[Y * SW * 2 + X] = 1;
      }
    this.flow.setSolid(mask, vx, vy);
  }

  /**
   * One frame. `held` is where the pointer has the car (art px inside the section), if it does.
   * Returns how hard the car just hit the road, 0 to 1.
   */
  step(dt: number, on: boolean, held: readonly [number, number] | null): number {
    const s = Math.min(dt, 50) / 1000;
    let hit = 0;
    if (held) {
      const tx = Math.max(-8, Math.min(3, held[0] - (CAR_AT[0] - SX) - CAR.w / 2));
      const ty = Math.max(-4, Math.min(0, held[1] - (CAR_AT[1] - SY) - CAR.h / 2));
      const k = 1 - Math.exp(-s * 16);
      this.fx += (tx - this.fx) * k;
      this.fy += (ty - this.fy) * k;
      this.vy = 0;
    } else {
      this.fx += (0 - this.fx) * (1 - Math.exp(-s * 6));
      if (this.fy < 0 || this.vy < 0) {
        this.vy += 60 * s;
        this.fy += this.vy * s;
        if (this.fy >= 0) {
          hit = Math.min(1, this.vy / 22);
          this.fy = 0;
          this.vy = this.vy > 9 ? -this.vy * 0.35 : 0;
        }
      }
    }
    const x = Math.round(this.fx), y = Math.round(this.fy);
    const n = on ? 6 : 2;
    if (x !== this.x || y !== this.y) {
      const dx = x - this.x, dy = y - this.y;
      this.x = x;
      this.y = y;
      this.place((dx * 2) / (n * 4), (dy * 2) / (n * 4));
    }
    for (let i = 0; i < n; i++) this.flow.step();
    this.smoke.move(n, on ? 8 : 28);
    this.drag += (Math.max(0, this.flow.drag / this.base) - this.drag) * 0.12;
    this.paint(on);
    return hit;
  }

  private paint(on: boolean) {
    const { flow, px, smoke } = this;
    for (let y = 0; y < SH; y++)
      for (let x = 0; x < SW; x++) {
        const i = (y * 2 + 1) * SW * 2 + x * 2 + 1;
        let c = C.b;
        // Running, the air is colored by its speed, like a real run's contours: navy is still, red is fastest.
        if (on && !flow.solid[i]) {
          const v = Math.hypot(flow.ux[i], flow.uy[i]) / WIND;
          c = v < 0.4 ? C.D : v < 0.8 ? C.B : v < 1.1 ? C.b : v < 1.24 ? C.g : v < 1.4 ? C.y : C.X;
        }
        px[y * SW + x] = c;
      }
    for (let i = 0; i < smoke.x.length; i++) {
      if (smoke.x[i] < 0) continue;
      // A short dash of smoke.
      const y = smoke.y[i] >> 1;
      for (let x = (smoke.x[i] >> 1) - 2; x <= smoke.x[i] >> 1; x++) if (x >= 0 && x < SW && y >= 0 && y < SH) px[y * SW + x] = C.p;
    }
  }
}
