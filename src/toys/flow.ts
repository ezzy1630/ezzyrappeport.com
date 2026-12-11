/**
 * A small real flow simulation: 2D lattice Boltzmann (D2Q9, with a Smagorinsky eddy viscosity so it stays
 * calm at wind-tunnel speeds). Air comes in on the left and leaves on the right; anything in `solid` is in
 * the way. It drives both the pixel wind tunnel in the room and the one at the top of Kutta's page.
 *
 * It's a toy next to Kutta (which is 3D, with meshes and turbulence models), and the page says so.
 */

const W0 = 4 / 9, WS = 1 / 9, WD = 1 / 36;
/** Directions: 0 rest, 1 E, 2 N(up, −y), 3 W, 4 S, 5 NE, 6 NW, 7 SW, 8 SE. */
const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1] as const;
const CY = [0, 0, -1, 0, 1, -1, -1, 1, 1] as const;
const OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6] as const;
const WT = [W0, WS, WS, WS, WS, WD, WD, WD, WD] as const;

/** Wind speed, lattice units per step. */
export const WIND = 0.12;

export class Flow {
  readonly w: number;
  readonly h: number;
  readonly solid: Uint8Array;
  readonly ux: Float32Array;
  readonly uy: Float32Array;
  readonly rho: Float32Array;
  /** Force the air puts on the solids: drag (+x) and lift (+ is up), lattice units, smoothed. */
  drag = 0;
  lift = 0;
  private f: Float32Array[];
  private g: Float32Array[];
  /** How fast the solid is being dragged around, so it stirs the air. */
  private sx = 0;
  private sy = 0;
  private readonly tau: number;

  constructor(w: number, h: number, tau = 0.512) {
    this.w = w;
    this.h = h;
    this.tau = tau;
    const n = w * h;
    this.solid = new Uint8Array(n);
    this.ux = new Float32Array(n).fill(WIND);
    this.uy = new Float32Array(n);
    this.rho = new Float32Array(n).fill(1);
    this.f = WT.map(() => new Float32Array(n));
    this.g = WT.map(() => new Float32Array(n));
    for (let i = 0; i < n; i++) this.settle(i, WIND, 0);
  }

  /** Puts a cell at equilibrium, moving at (u, v). */
  private settle(i: number, u: number, v: number) {
    const q = 1.5 * (u * u + v * v);
    for (let k = 0; k < 9; k++) {
      const c = 3 * (CX[k] * u + CY[k] * v);
      this.f[k][i] = this.g[k][i] = WT[k] * (1 + c + 0.5 * c * c - q);
    }
    this.ux[i] = u;
    this.uy[i] = v;
    this.rho[i] = 1;
  }

  /** Replaces the obstacle. Cells it just left start out as still air; `(vx, vy)` is how fast it moved, cells per step. */
  setSolid(mask: ArrayLike<number>, vx = 0, vy = 0) {
    const { solid } = this;
    for (let i = 0; i < solid.length; i++) {
      const v = mask[i] ? 1 : 0;
      if (solid[i] && !v) this.settle(i, 0, 0);
      solid[i] = v;
    }
    const cap = (x: number) => Math.max(-0.12, Math.min(0.12, x));
    this.sx = cap(vx);
    this.sy = cap(vy);
  }

  step() {
    const { w, h, f, g, solid, ux, uy, rho, sx, sy, tau } = this;
    const [f0, f1, f2, f3, f4, f5, f6, f7, f8] = f;
    const [g0, g1, g2, g3, g4, g5, g6, g7, g8] = g;
    const moving = sx !== 0 || sy !== 0;
    let fx = 0, fy = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
        if (solid[i]) {
          ux[i] = uy[i] = 0;
          continue;
        }
        // Pull each direction's air from the cell it came from; off a wall it bounces straight back.
        let a1 = f1[i - 1], a2 = f2[i + w], a3 = f3[i + 1], a4 = f4[i - w];
        let a5 = f5[i + w - 1], a6 = f6[i + w + 1], a7 = f7[i - w + 1], a8 = f8[i - w - 1];
        const near = solid[i - 1] | solid[i + 1] | solid[i - w] | solid[i + w] | solid[i + w - 1] | solid[i + w + 1] | solid[i - w + 1] | solid[i - w - 1];
        if (near) {
          const a = [0, a1, a2, a3, a4, a5, a6, a7, a8];
          for (let k = 1; k < 9; k++) {
            if (!solid[i - CX[k] - CY[k] * w]) continue;
            const back = f[OPP[k]][i];
            a[k] = back + (moving ? 6 * WT[k] * (CX[k] * sx + CY[k] * sy) : 0);
            // What the wall took: the air that hit it, plus the air it threw back.
            fx -= CX[k] * (back + a[k]);
            fy -= CY[k] * (back + a[k]);
          }
          (a1 = a[1]), (a2 = a[2]), (a3 = a[3]), (a4 = a[4]), (a5 = a[5]), (a6 = a[6]), (a7 = a[7]), (a8 = a[8]);
        }
        const a0 = f0[i];
        let r = a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8;
        if (r < 0.6) r = 0.6;
        else if (r > 1.5) r = 1.5;
        let u = (a1 + a5 + a8 - a3 - a6 - a7) / r;
        let v = (a4 + a7 + a8 - a2 - a5 - a6) / r;
        const s2 = u * u + v * v;
        if (s2 > 0.09) {
          const k = 0.3 / Math.sqrt(s2);
          u *= k;
          v *= k;
        }
        rho[i] = r;
        ux[i] = u;
        uy[i] = v;
        const q = 1 - 1.5 * (u * u + v * v);
        const rs = r * WS, rd = r * WD;
        const e0 = r * W0 * q;
        const u3 = 3 * u, v3 = 3 * v;
        const hu = 0.5 * u3 * u3, hv = 0.5 * v3 * v3;
        const e1 = rs * (q + u3 + hu), e3 = rs * (q - u3 + hu);
        const e2 = rs * (q - v3 + hv), e4 = rs * (q + v3 + hv);
        const p = u3 - v3, m = u3 + v3;
        const hp = 0.5 * p * p, hm = 0.5 * m * m;
        const e5 = rd * (q + p + hp), e7 = rd * (q - p + hp);
        const e8 = rd * (q + m + hm), e6 = rd * (q - m + hm);
        // Smagorinsky: where the air shears hard, thicken it a little.
        const d1 = a1 - e1, d2 = a2 - e2, d3 = a3 - e3, d4 = a4 - e4, d5 = a5 - e5, d6 = a6 - e6, d7 = a7 - e7, d8 = a8 - e8;
        const xx = d1 + d3 + d5 + d6 + d7 + d8, yy = d2 + d4 + d5 + d6 + d7 + d8, xy = -d5 + d6 - d7 + d8;
        const Q = Math.sqrt(xx * xx + yy * yy + 2 * xy * xy);
        const om = 1 / (0.5 * (tau + Math.sqrt(tau * tau + (0.72 * Q) / r)));
        g0[i] = a0 + (e0 - a0) * om;
        g1[i] = a1 - d1 * om;
        g2[i] = a2 - d2 * om;
        g3[i] = a3 - d3 * om;
        g4[i] = a4 - d4 * om;
        g5[i] = a5 - d5 * om;
        g6[i] = a6 - d6 * om;
        g7[i] = a7 - d7 * om;
        g8[i] = a8 - d8 * om;
      }
    }
    // Edges: wind at the left, a road and a ceiling that move with it, and an open right end.
    const t = g;
    this.g = f;
    this.f = t;
    for (let y = 0; y < h; y++) {
      const a = y * w, b = a + w - 1;
      for (let k = 0; k < 9; k++) {
        t[k][a] = WT[k] * IN[k];
        t[k][b] = t[k][b - 1];
      }
    }
    const last = (h - 1) * w;
    for (let x = 0; x < w; x++) for (let k = 0; k < 9; k++) t[k][x] = t[k][last + x] = WT[k] * IN[k];
    this.drag += (fx - this.drag) * 0.02;
    this.lift += (-fy - this.lift) * 0.02;
  }

  /** The air's velocity at a point, cells per step (bilinear). Writes [u, v] into `out`. */
  at(x: number, y: number, out: Float32Array) {
    const { w, h, ux, uy } = this;
    const cx = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x;
    const cy = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
    const x0 = cx | 0, y0 = cy | 0, a = cx - x0, b = cy - y0, i = y0 * w + x0;
    out[0] = (ux[i] * (1 - a) + ux[i + 1] * a) * (1 - b) + (ux[i + w] * (1 - a) + ux[i + w + 1] * a) * b;
    out[1] = (uy[i] * (1 - a) + uy[i + 1] * a) * (1 - b) + (uy[i + w] * (1 - a) + uy[i + w + 1] * a) * b;
  }
}

/** The wind's equilibrium, per unit weight. */
const IN = CX.map((c) => {
  const k = 3 * c * WIND;
  return 1 + k + 0.5 * k * k - 1.5 * WIND * WIND;
});

/** Threads of smoke: points let go at the left edge, one after another, carried along by the air. */
export class Smoke {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly lanes: number;
  readonly len: number;
  private head = 0;
  private tick = 0;
  private v = new Float32Array(2);
  readonly flow: Flow;
  readonly ys: readonly number[];
  constructor(flow: Flow, ys: readonly number[], len: number) {
    this.flow = flow;
    this.ys = ys;
    this.lanes = ys.length;
    this.len = len;
    this.x = new Float32Array(this.lanes * len).fill(-1);
    this.y = new Float32Array(this.lanes * len);
  }
  /** Starts with the threads already strung across, `gap` cells between points. */
  fill(gap: number) {
    const { x, y, lanes, len, flow } = this;
    const n = Math.min(len, Math.floor(flow.w / gap));
    for (let l = 0; l < lanes; l++)
      for (let j = 0; j < n; j++) {
        // Oldest first, so the next one let go takes the place of the one furthest along.
        const i = l * len + j;
        const X = (n - j) * gap;
        if (flow.solid[Math.round(this.ys[l]) * flow.w + Math.min(flow.w - 1, Math.round(X))]) continue;
        x[i] = X;
        y[i] = this.ys[l];
      }
    this.head = n % len;
  }
  /** Moves every point by `n` steps' worth of wind. `every` is how many calls pass between new points. */
  move(n: number, every = 1) {
    const { flow, x, y, v, lanes, len } = this;
    const mid = n / 2;
    for (let i = 0; i < x.length; i++) {
      if (x[i] < 0) continue;
      // Midpoint step, so threads don't drift off curved paths.
      flow.at(x[i], y[i], v);
      flow.at(x[i] + v[0] * mid, y[i] + v[1] * mid, v);
      x[i] += v[0] * n;
      y[i] += v[1] * n;
      if (x[i] >= flow.w - 1 || x[i] < 0) x[i] = -1;
    }
    if (this.tick++ % every) return;
    for (let l = 0; l < lanes; l++) {
      const i = l * len + this.head;
      x[i] = 0.5;
      y[i] = this.ys[l];
    }
    this.head = (this.head + 1) % len;
  }
}
