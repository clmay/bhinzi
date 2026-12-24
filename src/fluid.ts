// Water that can break, splash, and fall back: a fluid simulation, not a drawing of waves. It's the "FLIP" method: thousands
// of drops carry the movement, and a grid under them works out the pressure that keeps water from being squeezed.
// Distances are in screen pixels, and y grows downwards.

/** About how many cells the screen is divided into, from the finest to what a slow phone can manage. */
export const CELLS = [1300, 800, 480];
/** A drop's radius, in cells. */
const RADIUS = 0.3;
/** How much of its own movement a drop keeps, rather than its neighbours'. All of it is noisy; none is syrup. Less once it's slow, to settle. */
const LIVELY = 0.97;
const SETTLING = 0.1;
/** How full a cell should be, of what it could hold. */
const ROOMY = 0.95;
/** Below this flow, in pixels a second, it starts to settle. */
const SLOWING = 800;
/** How much of the last step's spreading out the next one starts from. */
const CARRY = 0.9;
/** No drop crosses the screen faster than this, in pixels a second. */
const FASTEST = 5200;

export function fluid(w: number, h: number, about = CELLS[0]) {
  const across = Math.max(8, Math.round(Math.sqrt((about * w) / h)));
  const size = w / across;
  const down = Math.max(8, Math.round(h / size));
  /** The cells are square, so the last row might not end quite at the edge: everything is stretched by a hair to fit. */
  const stretch = h / (down * size);
  // One more cell all round, for the walls.
  const nx = across + 2;
  const ny = down + 2;
  const cells = nx * ny;
  const r = RADIUS * size;
  const each = 2 * r * Math.sqrt(3) * r;
  const most = Math.ceil((across * down * size * size) / each) + 400;

  const px = new Float32Array(most);
  const py = new Float32Array(most);
  const vx = new Float32Array(most);
  const vy = new Float32Array(most);
  let count = 0;

  const u = new Float32Array(cells);
  const v = new Float32Array(cells);
  const du = new Float32Array(cells);
  const dv = new Float32Array(cells);
  const wasU = new Float32Array(cells);
  const wasV = new Float32Array(cells);
  const crowd = new Float32Array(cells);
  const wet = new Uint8Array(cells);
  /** The pressure in each cell, and how long a step it was worked out for. */
  const weight = new Float32Array(cells);
  const squash = new Float32Array(cells);
  let held = 0;
  let flow = 0;
  const open = (i: number, j: number) => (i > 0 && i < nx - 1 && j > 0 && j < ny - 1 ? 1 : 0);
  /** How many drops a full cell holds. */
  const full = (size * size) / each;

  // Drops find their neighbours by the small square they're in.
  const near = 2.2 * r;
  const mx = Math.floor((nx * size) / near) + 1;
  const my = Math.floor((ny * size) / near) + 1;
  const first = new Int32Array(mx * my + 1);
  const order = new Int32Array(most);

  const [minX, maxX, minY, maxY] = [size + r, (nx - 1) * size - r, size + r, (ny - 1) * size - r];

  const move = (dt: number, gx: number, gy: number) => {
    for (let i = 0; i < count; i++) {
      vx[i] += gx * dt;
      vy[i] += gy * dt;
      const speed = Math.hypot(vx[i], vy[i]);
      if (speed > FASTEST) {
        vx[i] *= FASTEST / speed;
        vy[i] *= FASTEST / speed;
      }
      px[i] += vx[i] * dt;
      py[i] += vy[i] * dt;
    }
  };

  /** Two drops can't be in one place. */
  const separate = () => {
    first.fill(0);
    const at = (i: number) => Math.min(mx - 1, Math.max(0, Math.floor(px[i] / near))) * my + Math.min(my - 1, Math.max(0, Math.floor(py[i] / near)));
    for (let i = 0; i < count; i++) first[at(i)]++;
    let sum = 0;
    for (let c = 0; c < mx * my; c++) first[c] = sum += first[c];
    first[mx * my] = sum;
    for (let i = 0; i < count; i++) order[--first[at(i)]] = i;
    const least = 4 * r * r;
    for (let i = 0; i < count; i++) {
      const cx = Math.floor(px[i] / near);
      const cy = Math.floor(py[i] / near);
      for (let a = Math.max(0, cx - 1); a <= Math.min(mx - 1, cx + 1); a++)
        for (let b = Math.max(0, cy - 1); b <= Math.min(my - 1, cy + 1); b++)
          for (let k = first[a * my + b]; k < first[a * my + b + 1]; k++) {
            const o = order[k];
            if (o === i) continue;
            const dx = px[o] - px[i];
            const dy = py[o] - py[i];
            const d2 = dx * dx + dy * dy;
            if (d2 > least || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const push = (0.5 * (2 * r - d)) / d;
            px[i] -= dx * push;
            py[i] -= dy * push;
            px[o] += dx * push;
            py[o] += dy * push;
          }
    }
  };

  const walls = () => {
    for (let i = 0; i < count; i++) {
      if (px[i] < minX) [px[i], vx[i]] = [minX, 0];
      else if (px[i] > maxX) [px[i], vx[i]] = [maxX, 0];
      if (py[i] < minY) [py[i], vy[i]] = [minY, 0];
      else if (py[i] > maxY) [py[i], vy[i]] = [maxY, 0];
    }
  };

  // The four grid points around a drop, and its share in each. One set of variables, so nothing is made and thrown away.
  const shares = { a: 0, b: 0, c: 0, d: 0, wa: 0, wb: 0, wc: 0, wd: 0 };
  const share = (x: number, y: number, ox: number, oy: number) => {
    const gx = Math.min((nx - 1) * size, Math.max(size, x)) - ox;
    const gy = Math.min((ny - 1) * size, Math.max(size, y)) - oy;
    const i = Math.min(nx - 2, Math.floor(gx / size));
    const j = Math.min(ny - 2, Math.floor(gy / size));
    const tx = gx / size - i;
    const ty = gy / size - j;
    shares.a = i * ny + j;
    shares.b = shares.a + ny;
    shares.c = shares.b + 1;
    shares.d = shares.a + 1;
    shares.wa = (1 - tx) * (1 - ty);
    shares.wb = tx * (1 - ty);
    shares.wc = tx * ty;
    shares.wd = (1 - tx) * ty;
    return shares;
  };

  /** From the drops to the grid. */
  const gather = () => {
    for (const f of [u, v, du, dv, crowd]) f.fill(0);
    wet.fill(0);
    for (let i = 0; i < count; i++) {
      wet[Math.min(nx - 2, Math.floor(px[i] / size)) * ny + Math.min(ny - 2, Math.floor(py[i] / size))] = 1;
      let s = share(px[i], py[i], 0, size / 2);
      u[s.a] += vx[i] * s.wa; du[s.a] += s.wa;
      u[s.b] += vx[i] * s.wb; du[s.b] += s.wb;
      u[s.c] += vx[i] * s.wc; du[s.c] += s.wc;
      u[s.d] += vx[i] * s.wd; du[s.d] += s.wd;
      s = share(px[i], py[i], size / 2, 0);
      v[s.a] += vy[i] * s.wa; dv[s.a] += s.wa;
      v[s.b] += vy[i] * s.wb; dv[s.b] += s.wb;
      v[s.c] += vy[i] * s.wc; dv[s.c] += s.wc;
      v[s.d] += vy[i] * s.wd; dv[s.d] += s.wd;
      s = share(px[i], py[i], size / 2, size / 2);
      crowd[s.a] += s.wa;
      crowd[s.b] += s.wb;
      crowd[s.c] += s.wc;
      crowd[s.d] += s.wd;
    }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const c = i * ny + j;
        u[c] = du[c] > 0 && open(i, j) && open(i - 1, j) ? u[c] / du[c] : 0;
        v[c] = dv[c] > 0 && open(i, j) && open(i, j - 1) ? v[c] / dv[c] : 0;
      }
    wasU.set(u);
    wasV.set(v);
  };

  /**
   * As much water has to leave each cell as comes in. It starts from the last step's pressure, which is nearly right already:
   * from nothing, the weight of deep water would never reach the bottom in time, and it would be squashed.
   */
  const press = (rounds: number, dt: number) => {
    const same = held ? dt / held : 0;
    held = dt;
    for (let i = 1; i < nx - 1; i++)
      for (let j = 1; j < ny - 1; j++) {
        const c = i * ny + j;
        const p = (weight[c] = wet[c] ? weight[c] * same : 0);
        if (!p) continue;
        if (i > 1) u[c] -= p;
        if (i < nx - 2) u[c + ny] += p;
        if (j > 1) v[c] -= p;
        if (j < ny - 2) v[c + 1] += p;
      }
    for (let n = 0; n < rounds; n++)
      for (let i = 1; i < nx - 1; i++)
        for (let j = 1; j < ny - 1; j++) {
          const c = i * ny + j;
          if (!wet[c]) continue;
          const left = i > 1 ? 1 : 0;
          const right = i < nx - 2 ? 1 : 0;
          const top = j > 1 ? 1 : 0;
          const bottom = j < ny - 2 ? 1 : 0;
          const out = u[c + ny] - u[c] + v[c + 1] - v[c];
          const p = (-out / (left + right + top + bottom)) * 1.9;
          weight[c] += p;
          u[c] -= left * p;
          u[c + ny] += right * p;
          v[c] -= top * p;
          v[c + 1] += bottom * p;
        }
  };

  /**
   * Drops drift together and apart, so they're moved to where there's room. Only moved: given a push instead, they'd keep the speed,
   * and still water would never be still.
   */
  const spread = () => {
    du.fill(0);
    dv.fill(0);
    // From where the last step got to, as with the pressure.
    for (let i = 1; i < nx - 1; i++)
      for (let j = 1; j < ny - 1; j++) {
        const c = i * ny + j;
        const p = (squash[c] = wet[c] ? squash[c] * CARRY : 0);
        if (i > 1) du[c] -= p;
        if (i < nx - 2) du[c + ny] += p;
        if (j > 1) dv[c] -= p;
        if (j < ny - 2) dv[c + 1] += p;
      }
    for (let n = 0; n < 14; n++)
      for (let i = 1; i < nx - 1; i++)
        for (let j = 1; j < ny - 1; j++) {
          const c = i * ny + j;
          if (!wet[c]) continue;
          const left = i > 1 ? 1 : 0;
          const right = i < nx - 2 ? 1 : 0;
          const top = j > 1 ? 1 : 0;
          const bottom = j < ny - 2 ? 1 : 0;
          const inside = (!left || wet[c - ny]) && (!right || wet[c + ny]) && (!top || wet[c - 1]) && (!bottom || wet[c + 1]);
          const extra = Math.min(0.5, Math.max(inside ? -0.15 : 0, crowd[c] / full - ROOMY)) * size;
          const p = (-(du[c + ny] - du[c] + dv[c + 1] - dv[c] - extra) / (left + right + top + bottom)) * 1.7;
          squash[c] += p;
          du[c] -= left * p;
          du[c + ny] += right * p;
          dv[c] -= top * p;
          dv[c + 1] += bottom * p;
        }
    const far = size * 0.4;
    for (let i = 0; i < count; i++) {
      let s = share(px[i], py[i], 0, size / 2);
      const x = s.wa * du[s.a] + s.wb * du[s.b] + s.wc * du[s.c] + s.wd * du[s.d];
      s = share(px[i], py[i], size / 2, 0);
      const y = s.wa * dv[s.a] + s.wb * dv[s.b] + s.wc * dv[s.c] + s.wd * dv[s.d];
      px[i] += Math.max(-far, Math.min(far, x));
      py[i] += Math.max(-far, Math.min(far, y));
    }
  };

  /** And back to the drops: only from places that had water in them. */
  const scatter = (lively: number) => {
    for (let i = 0; i < count; i++) {
      for (const flat of [true, false]) {
        const s = flat ? share(px[i], py[i], 0, size / 2) : share(px[i], py[i], size / 2, 0);
        const [f, was, seen] = flat ? [u, wasU, du] : [v, wasV, dv];
        const wa = seen[s.a] > 0 ? s.wa : 0;
        const wb = seen[s.b] > 0 ? s.wb : 0;
        const wc = seen[s.c] > 0 ? s.wc : 0;
        const wd = seen[s.d] > 0 ? s.wd : 0;
        const all = wa + wb + wc + wd;
        if (!all) continue;
        const now = (wa * f[s.a] + wb * f[s.b] + wc * f[s.c] + wd * f[s.d]) / all;
        const before = (wa * was[s.a] + wb * was[s.b] + wc * was[s.c] + wd * was[s.d]) / all;
        const own = flat ? vx : vy;
        own[i] = (1 - lively) * now + lively * (own[i] + now - before);
      }
    }
  };

  // ---------- What it looks like ----------

  /** How much water there is around each point of a finer grid, from 0 to 1. The edge of the water is where that's half. */
  const fine = size / 2;
  // Two points beyond the screen on every side, so the outline closes out of sight.
  const fx = 2 * across + 5;
  const fy = 2 * down + 5;
  const body = new Float32Array(fx * fy);
  const mixed = new Float32Array(fx * fy);
  const reach = 1.15 * size;
  /** What a point deep in the water adds up to; less by a wall, where half of what's around it is wall. */
  const deep = new Float32Array(fx * fy);
  {
    const grain = size / 6;
    for (let a = 0; a < fx; a++)
      for (let b = 0; b < fy; b++) {
        const x = (Math.min(fx - 3, Math.max(2, a)) - 2) * fine;
        const y = (Math.min(fy - 3, Math.max(2, b)) - 2) * fine;
        let sum = 0;
        for (let dx = -reach + grain / 2; dx < reach; dx += grain)
          for (let dy = -reach + grain / 2; dy < reach; dy += grain) {
            const q = 1 - (dx * dx + dy * dy) / (reach * reach);
            if (q > 0 && x + dx > 0 && x + dx < across * size && y + dy > 0 && y + dy < down * size) sum += q * q;
          }
        deep[a * fy + b] = (sum * grain * grain) / each;
      }
  }
  const measure = () => {
    body.fill(0);
    const span = Math.ceil(reach / fine);
    for (let i = 0; i < count; i++) {
      const x = px[i] - size;
      const y = py[i] - size;
      const a0 = Math.round(x / fine) + 2;
      const b0 = Math.round(y / fine) + 2;
      for (let a = Math.max(2, a0 - span); a <= Math.min(fx - 3, a0 + span); a++)
        for (let b = Math.max(2, b0 - span); b <= Math.min(fy - 3, b0 + span); b++) {
          const dx = (a - 2) * fine - x;
          const dy = (b - 2) * fine - y;
          const q = 1 - (dx * dx + dy * dy) / (reach * reach);
          if (q > 0) body[a * fy + b] += q * q;
        }
    }
    for (let c = 0; c < body.length; c++) body[c] = Math.min(1, body[c] / deep[c]);
    // What's past the edge is as it is at the edge.
    for (let a = 2; a < fx - 2; a++) {
      body[a * fy + 1] = body[a * fy + 2];
      body[a * fy + fy - 2] = body[a * fy + fy - 3];
    }
    for (let b = 1; b < fy - 1; b++) {
      body[fy + b] = body[2 * fy + b];
      body[(fx - 2) * fy + b] = body[(fx - 3) * fy + b];
    }
  };

  // The outline goes from one side of a small square to another. Each side is known by the point it starts from.
  const next = new Int32Array(fx * fy * 2);
  /** The edge of the water as a path: where the field crosses `line`, joined up and rounded. */
  const trace = (field: Float32Array, line: number) => {
    next.fill(-1);
    const flat = (a: number, b: number) => (a * fy + b) * 2;
    const tall = (a: number, b: number) => (a * fy + b) * 2 + 1;
    for (let a = 0; a < fx - 1; a++)
      for (let b = 0; b < fy - 1; b++) {
        const c = a * fy + b;
        const kind = (field[c] > line ? 1 : 0) | (field[c + fy] > line ? 2 : 0) | (field[c + fy + 1] > line ? 4 : 0) | (field[c + 1] > line ? 8 : 0);
        if (kind === 0 || kind === 15) continue;
        const [T, R, B, L] = [flat(a, b), tall(a + 1, b), flat(a, b + 1), tall(a, b)];
        // Always with the water on the same hand, so every side is entered once and left once.
        switch (kind) {
          case 1: next[T] = L; break;
          case 2: next[R] = T; break;
          case 3: next[R] = L; break;
          case 4: next[B] = R; break;
          case 5: next[T] = L; next[B] = R; break;
          case 6: next[B] = T; break;
          case 7: next[B] = L; break;
          case 8: next[L] = B; break;
          case 9: next[T] = B; break;
          case 10: next[R] = T; next[L] = B; break;
          case 11: next[R] = B; break;
          case 12: next[L] = R; break;
          case 13: next[T] = R; break;
          case 14: next[L] = T; break;
        }
      }
    const point = (side: number): [number, number] => {
      const c = side >> 1;
      const a = Math.floor(c / fy);
      const b = c % fy;
      const other = side & 1 ? c + 1 : c + fy;
      const t = (line - field[c]) / (field[other] - field[c]);
      return [(a - 2 + (side & 1 ? 0 : t)) * fine, (b - 2 + (side & 1 ? t : 0)) * fine * stretch];
    };
    let d = '';
    for (let s = 0; s < next.length; s++) {
      if (next[s] < 0) continue;
      const loop: [number, number][] = [];
      let at = s;
      while (next[at] >= 0) {
        loop.push(point(at));
        const to = next[at];
        next[at] = -1;
        at = to;
      }
      if (loop.length < 3) continue;
      const n = loop.length;
      const half = (i: number) => `${((loop[i % n][0] + loop[(i + 1) % n][0]) / 2).toFixed(1)} ${((loop[i % n][1] + loop[(i + 1) % n][1]) / 2).toFixed(1)}`;
      d += `M${half(0)}`;
      for (let i = 1; i <= n; i++) d += `Q${loop[i % n][0].toFixed(1)} ${loop[i % n][1].toFixed(1)} ${half(i)}`;
      d += 'Z';
    }
    return d;
  };

  return {
    /** Fills it. `under`: how far a place is below the top, less than nothing if it's above. The water is still, unless `going` says how it moves. */
    pour(under: (x: number, y: number) => number, going?: (x: number, y: number) => [number, number]) {
      count = 0;
      weight.fill(0);
      squash.fill(0);
      flow = 0;
      for (let row = 0, y = r; y <= down * size - r; row++, y += Math.sqrt(3) * r)
        for (let x = r + (row % 2 ? r : 0); x <= across * size - r; x += 2 * r) {
          if (count >= most || under(x, y * stretch) < 0) continue;
          px[count] = x + size;
          py[count] = y + size;
          [vx[count], vy[count]] = going?.(x, y * stretch) ?? [0, 0];
          count++;
        }
    },
    /** Keeps it `level` full, a few drops at a time, let in where the water is deepest. */
    keep(level: number, gx: number, gy: number) {
      const want = Math.min(most, Math.round((level * across * down * size * size) / each));
      for (let n = 0; n < 6 && count < want && count > 0; n++) {
        let at = 0;
        for (let k = 0; k < 12; k++) {
          const o = Math.floor(Math.random() * count);
          if (px[o] * gx + py[o] * gy > px[at] * gx + py[at] * gy) at = o;
        }
        px[count] = px[at] + (Math.random() - 0.5) * r;
        py[count] = py[at] + (Math.random() - 0.5) * r;
        vx[count] = vx[at];
        vy[count] = vy[at];
        count++;
      }
    },
    /** Lets `dt` seconds go by, with the water pulled by (gx, gy) pixels per second per second. */
    step(dt: number, gx: number, gy: number) {
      let quickest = 0;
      for (let i = 0; i < count; i++) quickest = Math.max(quickest, vx[i] * vx[i] + vy[i] * vy[i]);
      // In small enough steps that nothing jumps over its neighbours.
      const steps = Math.min(4, Math.max(2, Math.ceil(((Math.sqrt(quickest) + Math.hypot(gx, gy) * dt) * dt) / (1.4 * size))));
      const lively = SETTLING + (LIVELY - SETTLING) * Math.min(1, flow / SLOWING);
      for (let n = 0; n < steps; n++) {
        move(dt / steps, gx, gy);
        separate();
        walls();
        gather();
        press(24, dt / steps);
        scatter(lively);
        spread();
      }
      // From the grid, where the jostling of one drop against the next has evened out.
      let sum = 0;
      let cellsWet = 0;
      for (let i = 1; i < nx - 1; i++)
        for (let j = 1; j < ny - 1; j++) {
          const c = i * ny + j;
          if (!wet[c]) continue;
          cellsWet++;
          sum += ((u[c] + u[c + ny]) / 2) ** 2 + ((v[c] + v[c + 1]) / 2) ** 2;
        }
      flow = Math.sqrt(sum / Math.max(1, cellsWet));
    },
    /** How fast it's flowing on the whole, in pixels a second. */
    speed: () => flow,
    /** Which way it's going at a place, in pixels a second. */
    going(x: number, y: number): [number, number] {
      const c = Math.min(nx - 2, Math.max(1, Math.floor(x / size) + 1)) * ny + Math.min(ny - 2, Math.max(1, Math.floor(y / stretch / size) + 1));
      return [(u[c] + u[c + ny]) / 2, (v[c] + v[c + 1]) / 2];
    },
    /**
     * What to draw: the water, and a paler rim around it. `under` is as in pour, for calm water; `wild` is how far to go from that
     * to what the drops say, 0 to 1.
     */
    outline(under: (x: number, y: number) => number, wild: number) {
      measure();
      for (let a = 1; a < fx - 1; a++)
        for (let b = 1; b < fy - 1; b++) {
          const c = a * fy + b;
          const calm = wild < 1 ? Math.min(1, Math.max(0, 0.5 + under((a - 2) * fine, (b - 2) * fine * stretch) / (2 * reach))) : 0;
          mixed[c] = body[c] * wild + calm * (1 - wild);
        }
      let water = trace(mixed, 0.5);
      const rim = trace(mixed, 0.2);
      // Drops on their own, drawn out along the way they're going.
      let loose = 0;
      for (let i = 0; i < count && loose < 160; i++) {
        const x = px[i] - size;
        const y = py[i] - size;
        // Any nearer to the rest and it's a bump on the water, not a drop.
        if (mixed[(Math.round(x / fine) + 2) * fy + Math.round(y / fine) + 2] > 0.3) continue;
        loose++;
        const speed = Math.hypot(vx[i], vy[i]);
        const wide = r * (0.45 + ((i * 7) % 11) / 18) * wild;
        if (wide < 0.6) continue;
        const long = wide * Math.min(2.4, 1 + speed / 2200);
        const [cos, sin] = speed > 1 ? [vx[i] / speed, vy[i] / speed] : [1, 0];
        const turn = ((Math.atan2(sin, cos) * 180) / Math.PI).toFixed(0);
        const [ex, ey] = [cos * long, sin * long];
        const arc = `${long.toFixed(1)} ${wide.toFixed(1)} ${turn} 1 0`;
        water += `M${(x - ex).toFixed(1)} ${(y * stretch - ey).toFixed(1)}a${arc} ${(2 * ex).toFixed(1)} ${(2 * ey).toFixed(1)}a${arc} ${(-2 * ex).toFixed(1)} ${(-2 * ey).toFixed(1)}Z`;
      }
      return { water, rim, loose };
    },
    /** How much water there is at a place, 0 to 1, as last drawn. */
    at(x: number, y: number) {
      const a = Math.min(fx - 2, Math.max(1, Math.round(x / fine) + 2));
      const b = Math.min(fy - 2, Math.max(1, Math.round(y / stretch / fine) + 2));
      return mixed[a * fy + b];
    },
    get count() {
      return count;
    },
  };
}
