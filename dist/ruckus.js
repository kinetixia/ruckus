var Ruckus = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // web/bundle.js
  var bundle_exports = {};
  __export(bundle_exports, {
    FOOT: () => FOOT,
    Grid: () => Grid,
    Host: () => Host,
    ROAD: () => ROAD,
    Shift: () => Shift,
    Town: () => Town,
    Traffic: () => Traffic,
    WALL: () => WALL,
    acts: () => acts,
    angleTo: () => angleTo,
    gap: () => gap,
    huntMap: () => huntMap,
    isOpen: () => isOpen,
    jobs: () => jobs,
    kindOf: () => kindOf,
    kinds: () => kinds,
    knownLook: () => knownLook,
    links: () => links,
    pair: () => pair,
    plan: () => plan,
    quietPlaces: () => quietPlaces,
    readHours: () => readHours,
    readPlaces: () => readPlaces,
    say: () => say,
    solidTraffic: () => solidTraffic,
    turnTo: () => turnTo,
    words: () => words2
  });

  // web/grid.js
  var WALL = 0;
  var FOOT = 1;
  var ROAD = 2;
  var NEAR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  var EAGER = 1.25;
  var Heap = class {
    constructor(n = 1024) {
      this.k = new Float64Array(n);
      this.v = new Int32Array(n);
      this.size = 0;
    }
    clear() {
      this.size = 0;
      return this;
    }
    push(key, value) {
      if (this.size === this.k.length) {
        const k2 = new Float64Array(this.size * 2), v2 = new Int32Array(this.size * 2);
        k2.set(this.k);
        v2.set(this.v);
        this.k = k2;
        this.v = v2;
      }
      const { k, v } = this;
      let i = this.size++;
      while (i > 0) {
        const up = i - 1 >> 1;
        if (k[up] <= key) break;
        k[i] = k[up];
        v[i] = v[up];
        i = up;
      }
      k[i] = key;
      v[i] = value;
    }
    pop() {
      const { k, v } = this, top = v[0], n = --this.size, key = k[n], value = v[n];
      if (n) {
        let i = 0;
        for (; ; ) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && k[c + 1] < k[c]) c++;
          if (k[c] >= key) break;
          k[i] = k[c];
          v[i] = v[c];
          i = c;
        }
        k[i] = key;
        v[i] = value;
      }
      return top;
    }
  };
  function cutOff(kind, w, h) {
    const seen = new Uint8Array(w * h), out2 = [];
    for (let n = 0; n < kind.length; n++) {
      if (seen[n] || kind[n] === WALL) continue;
      const part = [n];
      let open = false;
      seen[n] = 1;
      for (let k = 0; k < part.length; k++) {
        const m = part[k], i = m % w;
        if (kind[m] === ROAD || i === 0 || i === w - 1 || m < w || m >= w * (h - 1)) open = true;
        for (const o of [i && m - 1, i < w - 1 && m + 1, m - w, m + w]) if (o > 0 && o < kind.length && !seen[o] && kind[o] !== WALL) {
          seen[o] = 1;
          part.push(o);
        }
      }
      if (!open) for (const m of part) out2.push(m);
    }
    return out2;
  }
  function fillInside(kind, w, h) {
    for (const n of cutOff(kind, w, h)) kind[n] = WALL;
  }
  var FENCE = /^(fence|wall|hedge|retaining_wall)([ _.\d]|$)/i;
  var Grid = class _Grid {
    constructor({ x0, z0, cell, w, h, kind, y = null }) {
      Object.assign(this, { x0, z0, cell, w, h, kind, y });
      this.room = this.measureRoom();
      this.busy = new Uint8Array(w * h);
      this.cost = new Float64Array(w * h);
      this.from = new Int32Array(w * h);
      this.mark = new Int32Array(w * h);
      this.round = 0;
      this.heap = new Heap();
      this.tolls = {};
    }
    /** `at(x, z)` answers what is there: 'wall', 'foot', 'road', or { kind, y } with the height. */
    static from({ bounds: [x0, z0, x1, z1], cell = 1, at }) {
      const w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell), kind = new Uint8Array(w * h), y = new Float32Array(w * h), names = { wall: WALL, foot: FOOT, road: ROAD };
      let high = false;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const a = at(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell), o = typeof a === "object" && a ? a : { kind: a };
        kind[j * w + i] = names[o.kind] ?? WALL;
        if (o.y !== void 0) {
          y[j * w + i] = o.y;
          high = true;
        }
      }
      return new _Grid({ x0, z0, cell, w, h, kind, y: high ? y : null });
    }
    /** From the collision boxes of a cobblecat map: { name, tag, surface, box, position, rotation }. */
    static fromSolids(solids, { cell = 1 } = {}) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      const shape = solids.map((s) => {
        const [x, y2, z, w2] = s.rotation ?? [0, 0, 0, 1], X = [1 - 2 * (y2 * y2 + z * z), 2 * (x * y2 + w2 * z), 2 * (x * z - w2 * y2)], Y = [2 * (x * y2 - w2 * z), 1 - 2 * (x * x + z * z), 2 * (y2 * z + w2 * x)], Z = [2 * (x * z + w2 * y2), 2 * (y2 * z - w2 * x), 1 - 2 * (x * x + y2 * y2)], r = Math.hypot(s.box[0], s.box[1], s.box[2]) / 2;
        const tag = String(s.tag ?? "").toLowerCase().replace("smith", "");
        return { s, X, Y, Z, r, building: tag === "building", fence: tag === "building" && FENCE.test(s.name ?? ""), prop: tag === "prop", road: tag === "road" && /asphalt|cobble|concrete/i.test(s.surface ?? "asphalt") };
      }).filter((o) => !o.prop);
      for (const { s, r, building } of shape) if (!building) {
        x0 = Math.min(x0, s.position[0] - r);
        x1 = Math.max(x1, s.position[0] + r);
        z0 = Math.min(z0, s.position[2] - r);
        z1 = Math.max(z1, s.position[2] + r);
      }
      if (!(x1 > x0)) throw new Error("This map has no ground");
      const w = Math.ceil((x1 - x0) / cell), h = Math.ceil((z1 - z0) / cell), kind = new Uint8Array(w * h), y = new Float32Array(w * h).fill(-Infinity);
      const paint = (o, act, more) => {
        const [px, py, pz] = o.s.position, [bw, bh, bd] = o.s.box, i1 = Math.min(w - 1, Math.floor((px + o.r - x0) / cell)), j1 = Math.min(h - 1, Math.floor((pz + o.r - z0) / cell));
        for (let j = Math.max(0, Math.floor((pz - o.r - z0) / cell)); j <= j1; j++) for (let i = Math.max(0, Math.floor((px - o.r - x0) / cell)); i <= i1; i++) {
          const dx = x0 + (i + 0.5) * cell - px, dz = z0 + (j + 0.5) * cell - pz, dy = (bh / 2 - o.Y[0] * dx - o.Y[2] * dz) / (o.Y[1] || 1);
          if (Math.abs(dx * o.X[0] + dy * o.X[1] + dz * o.X[2]) <= bw / 2 + (o.fence && bw > bd ? 0 : more) && Math.abs(dx * o.Z[0] + dy * o.Z[1] + dz * o.Z[2]) <= bd / 2 + (o.fence && bd >= bw ? 0 : more)) act(j * w + i, py + dy);
        }
      };
      for (const o of shape) if (!o.building) paint(o, (i, top) => {
        if (top > y[i] - 0.02) {
          y[i] = Math.max(y[i], top);
          kind[i] = o.road ? ROAD : FOOT;
        }
      }, 0);
      for (const o of shape) if (o.building && !o.fence) paint(o, (i) => {
        kind[i] = WALL;
      }, 0.15);
      for (let i = 0; i < y.length; i++) if (y[i] === -Infinity) y[i] = 0;
      fillInside(kind, w, h);
      for (const o of shape) if (o.fence) paint(o, (i) => {
        kind[i] = WALL;
      }, Math.max(0.15, cell / 2 - Math.min(o.s.box[0], o.s.box[2]) / 2));
      const grid = new _Grid({ x0, z0, cell, w, h, kind, y });
      if (shape.some((o) => o.fence)) grid.closed = new Set(cutOff(kind, w, h));
      return grid;
    }
    // Squares to the nearest wall, up to 6.
    measureRoom() {
      const { w, h, kind } = this, r = new Uint8Array(w * h);
      for (let i = 0; i < r.length; i++) r[i] = kind[i] === WALL ? 0 : 6;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const n = j * w + i;
        if (r[n]) r[n] = Math.min(r[n], 1 + (i ? r[n - 1] : 0), 1 + (j ? r[n - w] : 0), 1 + (i && j ? r[n - w - 1] : 0), 1 + (j && i < w - 1 ? r[n - w + 1] : 0));
      }
      for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) {
        const n = j * w + i;
        if (r[n]) r[n] = Math.min(r[n], 1 + (i < w - 1 ? r[n + 1] : 0), 1 + (j < h - 1 ? r[n + w] : 0), 1 + (i < w - 1 && j < h - 1 ? r[n + w + 1] : 0), 1 + (j < h - 1 && i ? r[n + w - 1] : 0));
      }
      return r;
    }
    index(x, z) {
      const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
      return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
    }
    x(n) {
      return this.x0 + (n % this.w + 0.5) * this.cell;
    }
    z(n) {
      return this.z0 + (Math.floor(n / this.w) + 0.5) * this.cell;
    }
    height(x, z) {
      const n = this.y ? this.index(x, z) : -1;
      return n < 0 ? 0 : this.y[n];
    }
    free(x, z) {
      const n = this.index(x, z);
      return n >= 0 && this.kind[n] !== WALL;
    }
    // How hard a square is to cross. Drivers stay off the pavement unless they must, walkers prefer it.
    toll(n, mode) {
      const t = (this.tolls[mode] ?? this.measureTolls(mode))[n];
      return t && mode === "car" && this.busy[n] ? t + 8 : t;
    }
    measureTolls(mode) {
      const { kind, room, cell } = this, out2 = new Float32Array(kind.length);
      for (let n = 0; n < out2.length; n++) {
        const k = kind[n];
        if (k === WALL) continue;
        if (mode === "car") out2[n] = room[n] * cell < 1.5 ? 0 : k === ROAD ? room[n] * cell < 2.5 ? 1.6 : 1 : 5;
        else if (mode === "run") out2[n] = room[n] < 2 ? 1.3 : 1;
        else out2[n] = (k === ROAD ? 3 : 1) * (room[n] < 2 ? 1.5 : 1);
      }
      return this.tolls[mode] = out2;
    }
    /** One bit for each of the eight neighbours that can be stepped to: no wall, no cut corner, no ledge. */
    get doors() {
      if (this.open) return this.open;
      const { w, h, kind, y, cell } = this, out2 = new Uint8Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const n = j * w + i;
        let bits = 0;
        if (kind[n]) for (let k = 0; k < 8; k++) {
          const [di, dj, d] = NEAR[k], x = i + di, z = j + dj, m = z * w + x;
          if (x < 0 || z < 0 || x >= w || z >= h || !kind[m] || di && dj && (!kind[j * w + x] || !kind[z * w + i]) || y && Math.abs(y[m] - y[n]) > 0.75 * cell * d) continue;
          bits |= 1 << k;
        }
        out2[n] = bits;
      }
      return this.open = out2;
    }
    /** Squares joined by a way carry the same number. */
    zones(mode) {
      const key = mode === "car" ? "car" : "foot";
      if (this.zoned?.[key]) return this.zoned[key];
      const { w, h, doors } = this, out2 = new Int32Array(w * h), line = new Int32Array(w * h);
      let id = 0;
      for (let s = 0; s < out2.length; s++) {
        if (out2[s] || !this.pass(s, key)) continue;
        out2[s] = ++id;
        line[0] = s;
        for (let a = 0, b = 1; a < b; a++) {
          const n = line[a];
          for (let k = 0; k < 8; k++) {
            if (!(doors[n] >> k & 1)) continue;
            const m = n + NEAR[k][0] + NEAR[k][1] * w;
            if (out2[m] || !this.pass(m, key)) continue;
            out2[m] = id;
            line[b++] = m;
          }
        }
      }
      this.zoned = { ...this.zoned, [key]: out2 };
      return out2;
    }
    pass(n, key) {
      return key === "car" ? this.room[n] * this.cell >= 1.5 : this.kind[n] !== WALL;
    }
    /** The nearest usable square within `far` metres, or -1. With `from`, only squares one can reach from there. */
    nearest(x, z, mode = "run", far = 14, from = -1) {
      const zone = from >= 0 ? this.zones(mode) : null;
      const ci = Math.floor((x - this.x0) / this.cell), cj = Math.floor((z - this.z0) / this.cell), R = Math.ceil(far / this.cell);
      for (let r = 0; r <= R; r++) {
        let best = -1, least = Infinity;
        for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i += j === cj - r || j === cj + r ? 1 : Math.max(1, 2 * r)) {
          if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
          const n = j * this.w + i, t = this.toll(n, mode);
          if (!t || zone && zone[n] !== zone[from] || mode === "car" && t > 4 && r < R / 2) continue;
          const d = (i - ci) ** 2 + (j - cj) ** 2;
          if (d < least) {
            least = d;
            best = n;
          }
        }
        if (best >= 0) return best;
      }
      return -1;
    }
    /** A way from a to b as points { x, z }, or null. */
    path(a, b, mode = "walk", most = 9e4) {
      const s = this.nearest(a.x, a.z, mode), e = s < 0 ? -1 : this.nearest(b.x, b.z, mode, mode === "car" ? 40 : 14, s);
      if (s < 0 || e < 0) return null;
      const { w, cost, from, mark, doors, busy: busy2 } = this, tolls = this.tolls[mode] ?? this.measureTolls(mode), car = mode === "car", round = ++this.round, heap = this.heap.clear(), ex = e % w, ey = Math.floor(e / w), rest = (n) => {
        const x = n % w, dx = Math.abs(x - ex), dy = Math.abs((n - x) / w - ey);
        return dx > dy ? dx + 0.4142 * dy : dy + 0.4142 * dx;
      };
      const hop = NEAR.map(([i, j]) => i + j * w);
      cost[s] = 0;
      from[s] = -1;
      mark[s] = round;
      heap.push(rest(s) * EAGER, s);
      let near = s, least = rest(s), steps = 0;
      while (heap.size && steps++ < most) {
        const n = heap.pop();
        if (n === e) {
          near = e;
          break;
        }
        const base = cost[n], way = doors[n];
        for (let k = 0; k < 8; k++) {
          if (!(way >> k & 1)) continue;
          const m = n + hop[k];
          let t = tolls[m];
          if (!t) continue;
          if (car && busy2[m]) t += 8;
          const c = base + (k < 4 ? t : t * Math.SQRT2);
          if (mark[m] === round && cost[m] <= c + 1e-9) continue;
          const r = rest(m);
          if (r < least) {
            least = r;
            near = m;
          }
          mark[m] = round;
          cost[m] = c;
          from[m] = n;
          heap.push(c + r * EAGER, m);
        }
      }
      if (near !== e && least * this.cell > 12) return null;
      const line = [];
      for (let n = near; n >= 0; n = from[n]) line.push(n);
      return this.smooth(line.reverse(), mode);
    }
    // Leaves out the points between which one can simply go straight.
    smooth(line, mode) {
      const out2 = [], far = mode === "car" ? 14 : 30, p = (n) => ({ x: this.x(n), z: this.z(n) });
      let i = 0;
      while (i < line.length - 1) {
        let k = Math.min(line.length - 1, i + far);
        while (k > i + 1 && !this.straight(line[i], line[k], mode)) k -= k - i > 8 ? 4 : 1;
        i = Math.max(k, i + 1);
        out2.push(p(line[i]));
      }
      return out2.length ? out2 : [p(line[0])];
    }
    straight(a, b, mode) {
      const w = this.w, ax = a % w + 0.5, ay = Math.floor(a / w) + 0.5, dx = b % w + 0.5 - ax, dy = Math.floor(b / w) + 0.5 - ay, l = Math.hypot(dx, dy), n = Math.ceil(l * 2.5), sx = -dy / l * 0.35, sy = dx / l * 0.35, most = Math.max(this.toll(a, mode), this.toll(b, mode)) + 0.01;
      for (let k = 1; k < n; k++) for (const s of [-1, 1]) {
        const m = Math.floor(ay + dy * k / n + sy * s) * w + Math.floor(ax + dx * k / n + sx * s), t = this.toll(m, mode);
        if (!t || t > most) return false;
      }
      return true;
    }
    /** Metres of way from the nearest of `starts` (squares) to every square, up to `far`. Infinity where nobody gets. */
    spread(starts, mode = "run", far = Infinity) {
      const { w, h, doors } = this, out2 = new Float32Array(w * h).fill(Infinity), heap = this.heap.clear();
      for (const s of starts) if (s >= 0) {
        out2[s] = 0;
        heap.push(0, s);
      }
      while (heap.size) {
        const n = heap.pop(), base = out2[n], way = doors[n];
        if (base > far) break;
        for (let k = 0; k < 8; k++) {
          if (!(way >> k & 1)) continue;
          const m = n + NEAR[k][0] + NEAR[k][1] * w, t = this.toll(m, mode);
          if (!t) continue;
          const c = base + (mode === "car" ? Math.min(t, 2) : 1) * NEAR[k][2] * this.cell;
          if (c < out2[m] - 1e-4) {
            out2[m] = c;
            heap.push(c, m);
          }
        }
      }
      return out2;
    }
    /** Is there a free line of sight? Walls block it. */
    sight(ax, az, bx, bz) {
      const c = this.cell, dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil(d / (c * 0.6));
      for (let k = 1; k < n; k++) {
        const m = this.index(ax + dx * k / n, az + dz * k / n);
        if (m >= 0 && this.kind[m] === WALL) return false;
      }
      return true;
    }
    /** Metres to the first wall in a direction, and whether a road lies on the way. */
    look(x, z, dx, dz, far) {
      let road = false;
      for (let d = this.cell; d < far; d += this.cell) {
        const n = this.index(x + dx * d, z + dz * d);
        if (n < 0) return { d: far, road };
        if (this.kind[n] === WALL) return { d, road };
        if (this.kind[n] === ROAD) road = true;
      }
      return { d: far, road };
    }
    /**
     * Finds alleys and yards from the shape of the town alone: places few streets can see.
     * Each has the squares it covers, the number of ways out and `trap`, true when there is just one.
     */
    corners({ least = 14, most = 60 } = {}) {
      const step = Math.max(1, Math.round(2 / this.cell)), w = Math.ceil(this.w / step), h = Math.ceil(this.h / step), quiet = new Uint8Array(w * h), open = new Uint8Array(w * h), rays = Array.from({ length: 16 }, (_, k) => [Math.cos(k * Math.PI / 8), Math.sin(k * Math.PI / 8)]), at = (n) => Math.floor(n / w) * step * this.w + n % w * step;
      const at4 = (c) => {
        const out2 = [];
        for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) {
          const x = c % w * step + a, y = Math.floor(c / w) * step + b;
          if (x < this.w && y < this.h && this.kind[y * this.w + x] !== WALL) out2.push(y * this.w + x);
        }
        return out2;
      };
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const n = j * step * this.w + i * step;
        if (this.kind[n] === WALL || this.closed?.has(n)) continue;
        open[j * w + i] = 1;
        if (this.kind[n] === ROAD) continue;
        const x = this.x(n), z = this.z(n);
        let roads = 0, sum = 0, walls = 0;
        for (const [dx, dz] of rays) {
          const l = this.look(x, z, dx, dz, 40);
          if (l.road) roads++;
          if (l.d < 40) walls++;
          sum += l.d;
        }
        if (roads <= 2 && walls >= 13 && sum / 16 < 13) quiet[j * w + i] = 1;
      }
      const seen = new Uint8Array(w * h), found = [], sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let s = 0; s < quiet.length; s++) {
        if (!quiet[s] || seen[s]) continue;
        const cells = [s], edge = /* @__PURE__ */ new Set();
        seen[s] = 1;
        for (let k = 0; k < cells.length && cells.length < most * 6; k++) {
          const i = cells[k] % w, j = Math.floor(cells[k] / w);
          for (const [di, dj] of sides) {
            const x = i + di, y = j + dj, m = y * w + x;
            if (x < 0 || y < 0 || x >= w || y >= h || !open[m]) continue;
            if (quiet[m]) {
              if (!seen[m]) {
                seen[m] = 1;
                cells.push(m);
              }
            } else edge.add(m);
          }
        }
        if (cells.length * step * step * this.cell ** 2 < least) continue;
        let ways = 0;
        const left = new Set(edge);
        for (const e of edge) {
          if (!left.delete(e)) continue;
          ways++;
          const q = [e];
          while (q.length) {
            const n2 = q.pop(), i = n2 % w, j = Math.floor(n2 / w);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
              const m = (j + b) * w + i + a;
              if (i + a >= 0 && i + a < w && left.delete(m)) q.push(m);
            }
          }
        }
        if (!ways) continue;
        let best = cells[0], score = -1;
        for (const c of cells) {
          const i = c % w, j = Math.floor(c / w);
          let d = 0;
          for (const [di, dj] of [...sides, [1, 1], [-1, -1], [1, -1], [-1, 1]]) d += quiet[(j + dj) * w + i + di] ? 1 : 0;
          if (d > score) {
            score = d;
            best = c;
          }
        }
        const n = at(best);
        found.push({ x: this.x(n), z: this.z(n), size: Math.round(cells.length * (step * this.cell) ** 2), ways, trap: ways < 2, squares: cells.flatMap(at4) });
      }
      return found;
    }
    /** Road squares where the map ends, the ways into town. */
    gates() {
      const edge = [], { w, h } = this, near = Math.max(2, Math.round(4 / this.cell));
      for (let n = 0; n < this.kind.length; n++) {
        if (this.kind[n] !== ROAD || this.toll(n, "car") !== 1) continue;
        const i = n % w, j = Math.floor(n / w);
        if (i < near || j < near || i >= w - near || j >= h - near) edge.push(n);
      }
      const out2 = [];
      for (const n of edge) if (!out2.some((m) => Math.hypot(this.x(n) - this.x(m), this.z(n) - this.z(m)) < 12)) out2.push(n);
      if (out2.length > 1) return out2;
      const zone = this.zones("car"), size = /* @__PURE__ */ new Map();
      for (const v of zone) if (v) size.set(v, (size.get(v) ?? 0) + 1);
      const main = [...size].sort((a, b) => b[1] - a[1])[0]?.[0], ends = Array(16).fill(-1), far = (n) => Math.hypot(n % w - w / 2, Math.floor(n / w) - h / 2);
      for (let n = 0; n < this.kind.length; n++) if (this.kind[n] === ROAD && zone[n] === main && this.toll(n, "car") === 1) {
        const k = Math.floor((Math.atan2(Math.floor(n / w) - h / 2, n % w - w / 2) + Math.PI) / (2 * Math.PI) * 16) % 16;
        if (ends[k] < 0 || far(n) > far(ends[k])) ends[k] = n;
      }
      const most = Math.max(0, ...ends.filter((n) => n >= 0).map(far));
      for (const n of ends) if (n >= 0 && far(n) > most * 0.7 && !out2.some((m) => Math.hypot(this.x(n) - this.x(m), this.z(n) - this.z(m)) < 20)) out2.push(n);
      return out2;
    }
    /** Short text for a file. `Grid.load` reads it. */
    save() {
      const runs = [];
      for (let n = 0; n < this.kind.length; ) {
        let k = n;
        while (k < this.kind.length && this.kind[k] === this.kind[n]) k++;
        runs.push("wfr"[this.kind[n]] + (k - n).toString(36));
        n = k;
      }
      const o = { x0: this.x0, z0: this.z0, cell: this.cell, w: this.w, h: this.h, kind: runs.join(" ") };
      if (this.y) {
        const low = this.y.reduce((a, b) => Math.min(a, b), Infinity);
        let last = 0;
        o.low = low;
        o.y = Array.from(this.y, (v) => {
          const c = Math.round((v - low) * 20), d = c - last;
          last = c;
          return d;
        }).join(",").replace(/(?:(?<=^|,)0,){3,}/g, (m) => `z${m.length / 2},`);
      }
      return o;
    }
    static load(o) {
      const kind = new Uint8Array(o.w * o.h);
      let n = 0;
      for (const r of o.kind.split(" ")) {
        const k = "wfr".indexOf(r[0]), c = parseInt(r.slice(1), 36);
        kind.fill(k, n, n + c);
        n += c;
      }
      if (n !== kind.length) throw new Error("The ground file is damaged");
      let y = null;
      if (o.y) {
        y = new Float32Array(kind.length);
        let last = 0, i = 0;
        for (const s of o.y.split(",")) if (s[0] === "z") {
          const c = Number(s.slice(1));
          y.fill(o.low + last / 20, i, i + c);
          i += c;
        } else {
          last += Number(s);
          y[i++] = o.low + last / 20;
        }
      }
      return new _Grid({ ...o, kind, y });
    }
  };

  // web/geo.js
  var TAU = Math.PI * 2;
  var gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  var angleTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
  var turnTo = (a, to, most) => {
    const d = ((to - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return a + Math.max(-most, Math.min(most, d));
  };

  // web/places.js
  var shop = { group: "shop", till: 260, goods: 220, nerve: 0.45, crowd: 1, open: [9, 18] };
  var kinds = {
    shop,
    supermarket: { ...shop, till: 900, safe: 1800, goods: 260, crowd: 3, open: [7, 22], cam: true },
    convenience: { ...shop, till: 420, goods: 160, nerve: 0.6, crowd: 2, open: [6, 23], cam: true },
    clothes: { ...shop, till: 320, goods: 420, sells: "clothes" },
    electronics: { ...shop, till: 480, goods: 1500, cam: true },
    jeweller: { ...shop, till: 700, safe: 3500, goods: 4200, nerve: 0.7, cam: true, quick: 8 },
    pharmacy: { ...shop, till: 420, goods: 380, open: [8, 21], heals: true },
    bakery: { ...shop, till: 180, goods: 40, open: [6, 17] },
    hardware: { ...shop, till: 380, goods: 520 },
    hairdresser: { ...shop, till: 160, goods: 60 },
    laundry: { ...shop, till: 110, goods: 90 },
    pawn: { ...shop, till: 600, goods: 1200, nerve: 0.8, buys: true, open: [10, 19], cam: true },
    bank: { group: "bank", till: 2400, safe: 24e3, nerve: 0.7, crowd: 2, open: [9, 17], cam: true, guard: true, quick: 5 },
    exchange: { group: "bank", till: 2600, nerve: 0.6, crowd: 1, open: [9, 18], cam: true, quick: 8 },
    atm: { group: "street", crowd: 1, open: [0, 24], cam: true },
    fuel: { group: "fuel", till: 650, goods: 180, nerve: 0.55, crowd: 2, open: [0, 24], cam: true },
    garage: { group: "garage", till: 340, goods: 700, nerve: 0.7, crowd: 0.5, open: [8, 18] },
    bar: { group: "food", till: 480, goods: 120, nerve: 0.75, crowd: 3, open: [15, 26], loud: true, buys: "night" },
    club: { group: "food", till: 1400, nerve: 0.8, crowd: 4, open: [20, 28], loud: true, guard: true },
    restaurant: { group: "food", till: 520, nerve: 0.5, crowd: 2, open: [11, 23], sends: true },
    cafe: { group: "food", till: 240, nerve: 0.4, crowd: 2, open: [8, 20], sends: true },
    hotel: { group: "stay", till: 420, nerve: 0.6, crowd: 1, open: [0, 24], cam: true },
    office: { group: "work", goods: 480, nerve: 0.5, crowd: 1, open: [8, 17], gets: true },
    warehouse: { group: "work", goods: 1600, nerve: 0.6, crowd: 0.3, open: [7, 17], gets: true },
    home: { group: "home", goods: 340, nerve: 0.5, crowd: 0.4, open: [0, 24], gets: true },
    police: { group: "police", crowd: 0.5, open: [0, 24], cam: true },
    fire_station: { group: "aid", crowd: 0.3, open: [0, 24] },
    hospital: { group: "aid", crowd: 2, open: [0, 24], heals: true, calm: true },
    clinic: { group: "aid", crowd: 1, open: [8, 18], heals: true, calm: true },
    school: { group: "calm", crowd: 1, open: [8, 16], calm: true },
    church: { group: "calm", crowd: 1, open: [7, 19], calm: true },
    culture: { group: "calm", crowd: 1.5, open: [10, 18], calm: true },
    townhall: { group: "work", crowd: 1, open: [8, 16], cam: true, guard: true },
    parking: { group: "cars", crowd: 0.6, open: [0, 24], flat: true },
    station: { group: "street", crowd: 4, open: [0, 24], cam: true },
    bus_stop: { group: "street", crowd: 2, open: [5, 24], flat: true },
    square: { group: "street", crowd: 4, open: [0, 24], flat: true },
    market: { group: "street", till: 160, goods: 120, nerve: 0.5, crowd: 5, open: [7, 16], flat: true },
    park: { group: "green", crowd: 2, open: [0, 24], flat: true },
    alley: { group: "quiet", crowd: 0, open: [0, 24], flat: true },
    yard: { group: "quiet", crowd: 0, open: [0, 24], flat: true }
  };
  var words = [
    ["atm", /\batm\b/],
    ["fuel", /gas_station|fuel|petrol|filling_station/],
    ["fire_station", /fire_station|fire_department/],
    ["bus_stop", /bus_stop|tram_stop|platform/],
    ["police", /police/],
    ["school", /school|kindergarten|preschool|university|college|place_of_learning|education|child|youth|playground/],
    ["church", /worship|church|mosque|synagogue|temple|religio|cemetery|monument|memorial/],
    ["clinic", /clinic|dental|dentist|doctor|health|medical|rehabilit|diagnostic|veterin|senior_living|nursing|social_facility|care_facility/],
    ["hospital", /hospital|emergency_room/],
    ["pharmacy", /pharmacy|chemist|drug_?store|drugstore/],
    ["exchange", /currency|bureau_de_change|exchange/],
    ["pawn", /pawn|second_hand|used_goods|thrift|antique/],
    ["bank", /bank|credit_union/],
    ["jeweller", /jewel|watch_store|goldsmith/],
    ["electronics", /electronic|computer|mobile_phone|telecom|camera|games_store|video_game/],
    ["garage", /car_repair|auto_repair|automotive|vehicle_service|vehicle_parts|car_wash|tyres|tire_|body_shop|mechanic/],
    ["parking", /parking|car_park/],
    ["supermarket", /supermarket|grocery|warehouse_club|department_store|shopping_mall|\bmall\b|hypermarket/],
    ["convenience", /convenience|kiosk|newsagent|tobacco|alcohol|liquor|discount_store|food_and_beverage_store/],
    ["bakery", /bakery|pastry|confection|butcher|deli\b/],
    ["clothes", /cloth|fashion|apparel|shoe|boutique|tailor/],
    ["hardware", /hardware|home_and_garden|doityourself|furniture|garden_cent|paint/],
    ["laundry", /laundry|dry_clean/],
    ["hairdresser", /hairdress|beauty|barber|wellness|salon|tattoo|massage/],
    ["club", /night_?club|dance_club|music_venue|casino|gaming_venue|gambling/],
    ["bar", /\bbar\b|pub\b|brewery|lounge|biergarten/],
    ["cafe", /cafe|coffee|ice_cream|non_alcoholic|tea_room|dessert/],
    ["restaurant", /restaurant|eatery|fast_food|food_court|food_truck|pizza|diner|catering|food_and_drink/],
    ["hotel", /hotel|hostel|motel|lodging|guest_house|bed_and_breakfast/],
    ["culture", /museum|theat|library|cinema|gallery|arts_centre|cultural|historic|stadium|sport|gym|fitness|recreation|swimming|arcade|skating/],
    ["townhall", /town_?hall|government|courthouse|embassy|civic|community_and/],
    ["station", /train_station|railway_station|bus_station|station\b|airport/],
    ["market", /market/],
    ["square", /square|plaza|pedestrian_area/],
    ["park", /park\b|garden\b|recreation_ground|village_green/],
    ["warehouse", /warehouse|storage|industrial|manufactur|wholesal|depot|factory|logistic|shipping/],
    ["shop", /shop|store|retail|florist|flower|gift|book|toy|optic|pet_/],
    ["office", /office|service|attorney|legal|agency|insurance|company|business|organi[sz]ation|coworking|studio|professional/],
    ["home", /home|house|residential|apartment|condominium|dwelling/]
  ];
  function kindOf(text) {
    if (!text) return null;
    const t = String(text).toLowerCase().trim().replace(/[\s:/.=-]+/g, "_");
    if (Object.hasOwn(kinds, t)) return t;
    const spaced = t.replace(/_/g, " ");
    for (const [k, r] of words) if (r.test(t) || r.test(spaced)) return k;
    return null;
  }
  var days = { mo: 0, tu: 1, we: 2, th: 3, fr: 4, sa: 5, su: 6 };
  function readHours(text) {
    if (Array.isArray(text)) return text.length === 2 && text.every(Number.isFinite) ? [{ days: [0, 1, 2, 3, 4, 5, 6], from: text[0], to: text[1] <= text[0] ? text[1] + 24 : text[1] }] : null;
    if (typeof text !== "string" || !text.trim()) return null;
    if (/^\s*24\/7\s*$/.test(text)) return [{ days: [0, 1, 2, 3, 4, 5, 6], from: 0, to: 24 }];
    let out2 = [];
    for (const rule of text.toLowerCase().split(";")) {
      const list = [], r = rule.trim();
      if (!r || /^(ph|sh)\b/.test(r)) continue;
      const m = r.match(/^((?:(?:mo|tu|we|th|fr|sa|su)(?:\s*-\s*(?:mo|tu|we|th|fr|sa|su))?\s*,?\s*)*)(?:,?\s*ph)?\s*(.*)$/);
      for (const part of m[1].split(",").map((s) => s.trim()).filter(Boolean)) {
        const [a, b = a] = part.split("-").map((s) => days[s.trim()]);
        for (let d = a; ; d = (d + 1) % 7) {
          list.push(d);
          if (d === b) break;
        }
      }
      const on = list.length ? list : [0, 1, 2, 3, 4, 5, 6], times = [...m[2].matchAll(/(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)/g)];
      if (!times.length && !/off|closed/.test(m[2])) return null;
      out2 = out2.map((o) => ({ ...o, days: o.days.filter((d) => !on.includes(d)) })).filter((o) => o.days.length);
      for (const [, a, b, c, d] of times) {
        const from = +a + b / 60, to = +c + d / 60;
        out2.push({ days: on, from, to: to <= from ? to + 24 : to });
      }
    }
    return out2;
  }
  function isOpen(place, day, hour) {
    const list = place.hours ?? [{ days: [0, 1, 2, 3, 4, 5, 6], from: kinds[place.kind].open[0], to: kinds[place.kind].open[1] }], before = (day + 6) % 7;
    return list.some((o) => o.days.includes(day) && hour >= o.from && hour < o.to || o.days.includes(before) && hour + 24 < o.to);
  }
  var num = (v) => Number.isFinite(v) ? v : 0;
  var spot = (p) => Array.isArray(p) ? p.length > 2 ? { x: +p[0], y: num(+p[1]), z: +p[2] } : { x: +p[0], y: 0, z: +p[1] } : { x: +p.x, y: num(+p.y), z: +p.z };
  var middle = (ring) => {
    const n = ring.length;
    return ring.reduce((s, p) => {
      const q = spot(p);
      return { x: s.x + q.x / n, y: 0, z: s.z + q.z / n };
    }, { x: 0, y: 0, z: 0 });
  };
  var inside = (ring, x, z) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = spot(ring[i]), b = spot(ring[j]);
      if (a.z > z !== b.z > z && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) hit = !hit;
    }
    return hit;
  };
  function readPlaces(input, rules = {}) {
    const list = Array.isArray(input) ? input : [...input?.places ?? [], ...(input?.areas ?? []).map((a, i) => ({ id: a.id ?? `${a.kind}-${i + 1}`, ...a, area: a.area, at: a.at ?? (a.ring?.length ? middle(a.ring) : null) }))];
    const places = [], skipped = [], used = /* @__PURE__ */ new Set(), own = rules.places ?? {};
    for (const [i, raw] of [...list, ...Object.entries(own).filter(([id, o]) => o && (o.at || o.ring) && !list.some((p) => String(p.id) === id)).map(([id, o]) => ({ id, source: "rules", ...o }))].entries()) {
      const p = { ...raw, ...own[raw.id] ?? {} }, id = String(p.id ?? `place-${i + 1}`), say2 = (why) => skipped.push({ id, category: p.category ?? p.kind ?? null, why });
      if (own[raw.id] === false || p.off === true) {
        say2("rules");
        continue;
      }
      const kind = kindOf(own[raw.id]?.kind) ?? kindOf(p.kind) ?? kindOf(p.category);
      if (!kind) {
        say2("unknown");
        continue;
      }
      const door = p.entrances?.find((e) => e.kind !== "back") ?? p.entrances?.[0], at = door?.at ?? p.door ?? p.at ?? (p.ring?.length ? middle(p.ring) : null), here = at && spot(at);
      if (!here || !Number.isFinite(here.x) || !Number.isFinite(here.z)) {
        say2("nowhere");
        continue;
      }
      if (used.has(id)) {
        say2("twice");
        continue;
      }
      used.add(id);
      const f = door?.facing ?? p.facing, dir = Array.isArray(f) ? f.length > 2 ? [f[0], f[2]] : f : Number.isFinite(f) ? [-Math.sin(f), -Math.cos(f)] : null, l = dir ? Math.hypot(...dir) : 0, back = p.entrances?.find((e) => e.kind === "back");
      places.push({ id, kind, x: here.x, y: here.y, z: here.z, face: l ? [dir[0] / l, dir[1] / l] : null, back: back ? spot(back.at) : null, building: p.building ?? null, area: num(p.area) || null, hours: readHours(p.hours), known: !!p.hours, times: p.hours ?? null, source: p.source ?? "given", ring: p.ring ?? null, acts: p.acts ?? null, money: Number.isFinite(p.money) ? p.money : 1, head: num(p.head) });
    }
    return { places, skipped };
  }

  // web/acts.js
  var has = (p, ...k) => k.includes(p.kind);
  var prof = (p) => kinds[p.kind];
  var round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
  var looted = (t, p) => (t.memory[p.id]?.takenAt ?? -1e9) > t.time - t.set.shopRest * 60;
  var acts = {
    robbery: {
      crime: "robbery",
      weight: 3,
      sight: 32,
      noise: 9,
      makes: ["money", "description", "search"],
      reach: 3.2,
      armed: true,
      room: 14,
      worth: (p) => prof(p).till,
      fits: (p, c) => prof(p).till && prof(p).group !== "garage" ? { till: prof(p).till } : null,
      takes: (p) => 5 + prof(p).nerve * 7,
      needs: (t, me, p) => me.car ? "oncar" : t.memory[p.id]?.scaredTill > t.time ? "scared" : !t.openNow(p) ? "closed" : true,
      begin(t, me, p, run) {
        const k = prof(p), m = t.recall(p.id), again = m.robbed ?? 0;
        run.brave = t.rnd() < k.nerve * 0.35 + again * 0.12;
        run.guard = k.guard || again >= 2;
        run.paid = 0;
        t.tell("clerk", { place: p.id, does: "handsup" });
      },
      tick(t, me, p, run) {
        if (!run.button && (run.brave && run.at > 1.5 || run.guard && run.at > 2.5)) {
          run.button = true;
          t.alarm(p, me, "button");
        }
        const due = Math.floor(run.at / run.takes * 4), all = prof(p).till * run.pay * (looted(t, p) ? 0.15 : 1) * (0.8 + 0.4 * run.luck);
        while (run.paid < Math.min(due, 4)) {
          run.paid++;
          t.earn(me, round5(all / 4), "robbery");
        }
      },
      done(t, me, p, run) {
        t.robbed(p, me, run);
      },
      broke(t, me, p, run) {
        t.robbed(p, me, run);
      }
    },
    vault: {
      crime: "safe breaking",
      weight: 4,
      lead: 12,
      sight: 32,
      noise: 18,
      makes: ["money", "loot", "description", "search"],
      reach: 3.2,
      armed: true,
      room: 90,
      worth: (p) => prof(p).safe,
      fits: (p) => prof(p).safe ? { safe: prof(p).safe } : null,
      takes: (p) => 14 + prof(p).nerve * 14,
      needs: (t, me, p) => me.car ? "oncar" : t.memory[p.id]?.vaultAt > t.time - t.set.shopRest * 180 ? "emptied" : t.memory[p.id]?.scaredTill > t.time ? "scared" : !t.openNow(p) ? "closed" : true,
      begin(t, me, p, run) {
        t.tell("clerk", { place: p.id, does: "handsup" });
      },
      tick(t, me, p, run) {
        if (!run.button && run.at > 3) {
          run.button = true;
          t.alarm(p, me, "button");
        }
      },
      done(t, me, p, run) {
        t.recall(p.id).vaultAt = t.time;
        const v = prof(p).safe * run.pay * (0.8 + 0.4 * run.luck);
        t.earn(me, round5(v * 0.5), "vault");
        t.loot(me, "valuables", round5(v), p);
        t.robbed(p, me, run);
      },
      broke(t, me, p, run) {
        t.robbed(p, me, run);
      }
    },
    burglary: {
      crime: "burglary",
      weight: 2,
      sight: 26,
      noise: 24,
      makes: ["loot", "description", "search"],
      reach: 3,
      room: 45,
      worth: (p, c) => prof(p).goods / (4 + Math.min(c.hide, 30)),
      fits: (p) => prof(p).goods && !prof(p).flat && (prof(p).group === "home" || p.hours || prof(p).open[1] - prof(p).open[0] < 24) ? { goods: prof(p).goods } : null,
      takes: (p) => 6 + (prof(p).quick ? 6 : 3),
      needs: (t, me, p) => me.car ? "oncar" : t.memory[p.id]?.scaredTill > t.time || looted(t, p) ? "emptied" : prof(p).group === "home" ? t.hour > 8 && t.hour < 16 ? true : "open" : t.openNow(p) ? "open" : true,
      begin(t, me, p) {
        t.tell("sound", { what: "glass", x: p.x, z: p.z });
      },
      tick(t, me, p, run) {
        if (!run.button && prof(p).group !== "home" && run.at > (prof(p).quick ? 1 : 4)) {
          run.button = true;
          t.alarm(p, me, "siren");
        }
      },
      done(t, me, p, run) {
        t.loot(me, prof(p).group === "home" ? "valuables" : p.kind, round5(prof(p).goods * run.pay * (0.7 + 0.6 * run.luck)), p);
        t.robbed(p, me, run);
      }
    },
    cartheft: {
      crime: "car theft",
      weight: 1,
      sight: 20,
      noise: 6,
      makes: ["hotcar", "description", "search"],
      reach: 2.8,
      thing: "car",
      fits: (p, c) => p.kind === "parking" ? { cars: true } : null,
      takes: () => 4.5,
      spots: (t, me) => me.car ? [] : t.cars.filter((c) => c.locked && !c.wreck && c.role !== "police"),
      begin(t, me, c, run) {
        run.takes = 3 + 3 * c.guarded;
        run.beeps = t.rnd() < 0.25 + c.guarded * 0.5;
      },
      tick(t, me, c, run) {
        if (run.beeps && !run.button && run.at > run.takes * 0.45) {
          run.button = true;
          c.siren = t.time + 14;
          t.tell("sound", { what: "caralarm", car: c.id, x: c.x, z: c.z });
          t.heard(c, 30, me);
          c.ownerAt = Math.min(c.ownerAt ?? Infinity, t.time + 9 + 12 * t.rnd());
        }
      },
      done(t, me, c) {
        c.locked = false;
        c.stolen = true;
        c.lostAt = { x: c.x, z: c.z };
        c.ownerAt ?? (c.ownerAt = t.time + 40 + 150 * t.rnd());
        t.enter(me, c);
      }
    },
    getin: { reach: 3, thing: "car", takes: () => 0.7, spots: (t, me) => me.car ? [] : t.cars.filter((c) => !c.locked && !c.wreck && !c.driver && c.role !== "police"), done(t, me, c) {
      t.enter(me, c);
    } },
    getout: { reach: 99, thing: "car", takes: () => 0.5, spots: (t, me) => me.car ? [t.car(me.car)] : [], needs: (t, me) => (me.speed ?? 0) < 2 ? true : "busy", done(t, me) {
      t.leave(me);
    } },
    pickpocket: {
      crime: "theft",
      weight: 1,
      sight: 14,
      noise: 0,
      makes: ["money", "loot", "description", "search"],
      reach: 1.7,
      thing: "person",
      room: 70,
      worth: (p, c) => c.crowd,
      fits: (p, c) => c.crowd >= 2 && !prof(p).calm && !["alley", "yard"].includes(p.kind) ? { crowd: +c.crowd.toFixed(1) } : null,
      takes: () => 2.2,
      spots: (t, me) => me.car ? [] : t.people.filter((q) => q.role === "civil" && ["walk", "stand"].includes(q.does) && !q.robbed && t.behind(me, q)),
      tick(t, me, q, run) {
        if (run.at > 0.8 && !t.behind(me, q)) {
          t.saw(q, me, "theft", 1);
          t.react(q, me);
          return "broke";
        }
      },
      done(t, me, q) {
        q.robbed = true;
        q.missedAt = t.time + 6 + 25 * t.rnd();
        t.earn(me, round5(20 + 110 * t.rnd() ** 2), "pickpocket");
        if (t.rnd() < 0.35) t.loot(me, "phone", round5(90 + 200 * t.rnd()), q);
      }
    },
    hush: {
      crime: "threat",
      weight: 1,
      sight: 16,
      noise: 6,
      takes_up: ["call"],
      reach: 3.2,
      thing: "person",
      takes: () => 1.2,
      spots: (t, me) => me.car ? [] : t.people.filter((q) => q.does === "call" && q.role === "civil"),
      done(t, me, q) {
        q.call = null;
        q.quiet = t.time + 90;
        q.does = "cower";
        q.until = t.time + 8;
        t.tell("hushed", { person: q.id });
      }
    },
    turncoat: {
      takes_up: ["description"],
      reach: 2,
      thing: "self",
      takes: () => 2.5,
      spots: (t, me) => !me.car && !me.turned && t.quietAt(me) ? [me] : [],
      fits: (p) => has(p, "alley", "yard") ? { ways: p.ways ?? 1, size: p.area } : null,
      done(t, me) {
        t.dress(me, { top: me.lining ?? "#6b6f73" });
        me.turned = true;
      }
    },
    newclothes: {
      takes_up: ["description", "money"],
      reach: 3.2,
      price: 60,
      room: 60,
      takes: () => 4,
      hosts: ["shop", "supermarket", "laundry"],
      wants: "clothes",
      fits: (p) => prof(p).sells === "clothes" ? { price: 60 } : null,
      needs: (t, me, p) => me.car ? "oncar" : t.memory[p.id]?.scaredTill > t.time ? "scared" : !t.openNow(p) ? "closed" : me.money < 60 ? "broke" : t.knownHere(p, me) ? "scared" : true,
      done(t, me, p) {
        me.money -= 60;
        t.dress(me, { top: t.pick(["#7a2f2a", "#2f4a63", "#d8d2c4", "#4f5b3c", "#c29a3b", "#1f2226"]), bottom: t.pick(["#2a3140", "#5a4a3a", "#8a8778", "#1c1d20"]), hat: t.rnd() < 0.4 ? t.pick(["#222222", "#9a3b2c", "#e0ddd2"]) : null });
        me.turned = false;
        me.mask = false;
      }
    },
    respray: {
      takes_up: ["hotcar", "money"],
      reach: 6,
      price: 250,
      takes: () => 6,
      hosts: ["parking", "warehouse", "fuel", "hardware"],
      wants: "garage",
      thing: "place",
      drive: true,
      fits: (p, c) => p.kind === "garage" && c.road ? { price: 250 } : null,
      needs: (t, me, p) => !me.car ? "nocar" : me.money < t.price(250, p) ? "broke" : t.contact(me) ? "watched" : true,
      done(t, me, p) {
        const c = t.car(me.car);
        me.money -= t.price(250, p);
        c.color = t.pick(t.set.paints.filter((q) => q !== c.color));
        c.plate = t.plate();
        c.hot = false;
        c.stolen = false;
        c.lostAt = null;
        t.forgetCar(c);
        t.tell("resprayed", { car: c.id, color: c.color, plate: c.plate });
      }
    },
    sell: {
      takes_up: ["loot"],
      makes: ["money"],
      reach: 3.2,
      takes: () => 3,
      hosts: ["jeweller", "bar", "electronics", "hardware", "shop"],
      wants: "pawn",
      fits: (p) => prof(p).buys ? { when: prof(p).buys === "night" ? "night" : "day" } : null,
      needs: (t, me, p) => me.car ? "oncar" : !me.loot.length ? "nothing" : prof(p).buys === "night" && t.hour < 20 && t.hour > 4 ? "closed" : !t.openNow(p) ? "closed" : t.contact(me) || t.knownHere(p, me) ? "watched" : true,
      done(t, me, p) {
        const q = t.wantedBy(me) ? 0.25 : 0.4;
        let sum = 0;
        for (const g of me.loot) sum += g.value * (g.from === p.id ? 0 : q);
        me.loot = [];
        t.earn(me, round5(sum), "sell");
      }
    },
    stash: { takes_up: ["loot"], makes: ["stash"], reach: 3, thing: "self", takes: () => 1.5, spots: (t, me) => !me.car && me.loot.length && t.quietAt(me) ? [me] : [], fits: (p) => has(p, "alley", "yard") ? {} : null, done(t, me) {
      t.stashes.push({ id: t.name("stash"), x: me.x, z: me.z, loot: me.loot });
      me.loot = [];
      t.tell("stashed", { x: me.x, z: me.z });
    } },
    unstash: { takes_up: ["stash"], makes: ["loot"], reach: 2.5, thing: "stash", takes: () => 1.5, spots: (t, me) => me.car ? [] : t.stashes, done(t, me, s) {
      me.loot.push(...s.loot);
      t.stashes.splice(t.stashes.indexOf(s), 1);
    } },
    refuel: {
      makes: ["bill"],
      reach: 7,
      takes: () => 5,
      drive: true,
      fits: (p, c) => p.kind === "fuel" ? { pumps: true } : null,
      needs: (t, me, p) => !me.car ? "nocar" : t.car(me.car).fuel > 0.95 ? "full" : t.memory[p.id]?.blastAt > t.time - 600 ? "closed" : true,
      done(t, me, p) {
        const c = t.car(me.car), cost = round5((1 - c.fuel) * 90);
        c.fuel = 1;
        c.bill = { place: p.id, cost };
        t.tell("bill", { place: p.id, cost });
      }
    },
    pay: { takes_up: ["bill", "money"], reach: 8, takes: () => 1.5, drive: true, fits: (p) => p.kind === "fuel" ? {} : null, needs: (t, me, p) => {
      const c = t.car(me.car ?? me.lastCar);
      return c?.bill?.place !== p.id ? null : me.money < c.bill.cost ? "broke" : true;
    }, done(t, me) {
      const c = t.car(me.car ?? me.lastCar);
      me.money -= c.bill.cost;
      c.bill = null;
      t.tell("paid", {});
    } },
    courier: {
      makes: ["parcel"],
      reach: 3.2,
      room: 40,
      takes: () => 1.5,
      fits: (p) => prof(p).sends ? { sends: true } : null,
      needs: (t, me, p) => me.car ? "oncar" : me.parcel ? "busy" : !t.openNow(p) ? "closed" : t.knownHere(p, me) ? "scared" : true,
      done(t, me, p) {
        const far = t.places.filter((q) => q.id !== p.id && !kinds[q.kind].flat && !kinds[q.kind].calm && q.kind !== "police" && Math.hypot(q.x - p.x, q.z - p.z) > 45), gets = far.filter((q) => kinds[q.kind].gets), to = t.pick(gets.length ? gets : far);
        if (!to) return;
        const d = Math.hypot(to.x - p.x, to.z - p.z);
        me.parcel = { from: p.id, to: to.id, pay: round5(15 + d * 0.35), until: t.time + 25 + d / 1.9 };
        t.tell("parcel", { ...me.parcel });
      }
    },
    handover: { takes_up: ["parcel"], makes: ["money"], reach: 3.2, takes: () => 1, needs: (t, me, p) => me.parcel?.to !== p.id ? null : me.car ? "oncar" : true, anywhere: true, done(t, me) {
      const late = t.time > me.parcel.until;
      t.earn(me, late ? round5(me.parcel.pay * 0.4) : me.parcel.pay, "courier");
      me.parcel = null;
    } },
    heal: { takes_up: ["wounds", "money"], reach: 3.2, takes: () => 3, fits: (p) => prof(p).heals ? { price: 40 } : null, needs: (t, me, p) => me.health > 95 ? null : me.car ? "oncar" : !t.openNow(p) ? "closed" : prof(p).group !== "aid" && me.money < 40 ? "broke" : true, done(t, me, p) {
      if (prof(p).group !== "aid") me.money -= 40;
      me.health = 100;
    } }
  };

  // web/fit.js
  var RUN = 5.2;
  var DRIVE = 11;
  function quietPlaces(grid, places) {
    return grid.corners().filter((c) => !places.some((p) => ["alley", "yard"].includes(p.kind) && Math.hypot(p.x - c.x, p.z - c.z) < 10)).map((c, i) => ({ id: `${c.trap ? "yard" : "alley"}-${i + 1}`, kind: c.trap ? "yard" : "alley", x: c.x, y: grid.height(c.x, c.z), z: c.z, face: null, back: null, building: null, area: c.size, hours: null, known: false, source: "shape", ring: null, acts: null, money: 1, head: 0, ways: c.ways, squares: c.squares }));
  }
  function plan(grid, places, rules = {}) {
    const off = new Set(rules.off ?? []), hideFrom = grid.spread(places.filter((p) => p.squares || p.kind === "alley" || p.kind === "yard").flatMap((p) => p.squares ?? [grid.nearest(p.x, p.z)])), stations = places.filter((p) => p.kind === "police");
    const gates = grid.gates(), starts = [...stations.map((p) => grid.nearest(p.x, p.z, "car", 30)), ...gates].filter((n) => n >= 0), carFrom = starts.length ? grid.spread(starts, "car") : null, all = [], none = [];
    for (const p of places) {
      const n = grid.nearest(p.x, p.z), k = kinds[p.kind], road = grid.nearest(p.x, p.z, "car", 60);
      if (n < 0 || grid.closed?.has(n)) {
        none.push({ id: p.id, kind: p.kind, why: "walled in" });
        continue;
      }
      const hide = hideFrom[n] / RUN, police = 12 + (carFrom && road >= 0 && Number.isFinite(carFrom[road]) ? carFrom[road] / DRIVE + Math.hypot(grid.x(road) - p.x, grid.z(road) - p.z) / 3.5 : 45), near = places.filter((q) => q !== p && !kinds[q.kind].flat && Math.hypot(q.x - p.x, q.z - p.z) < 60), crowd2 = k.crowd + near.reduce((s, q) => s + kinds[q.kind].crowd * 0.15, 0);
      const ctx = { hide, police, crowd: crowd2, road: road >= 0, kind: k };
      let any = false;
      for (const [id, act] of Object.entries(acts)) {
        if (!act.fits || off.has(id) || p.acts && !p.acts.includes(id) || k.calm && act.crime) continue;
        const fit = act.fits(p, ctx);
        if (!fit) continue;
        any = true;
        const margin = act.crime ? police + (k.quick ?? 14) + (act.lead ?? 0) + p.head - (act.takes?.(p) ?? 6) - Math.min(hide, 90) : null, level = margin === null ? null : margin > 18 ? "easy" : margin > 0 ? "fair" : "hard";
        all.push({ score: (act.worth?.(p, ctx) ?? 1) * (p.source === "guess" ? 0.4 : 1), room: act.room ?? 0, p, place: p.id, kind: p.kind, act: id, level, margin: margin === null ? null : Math.round(margin), pay: +(p.money * (rules.money ?? 1) * (level === "hard" ? 1.35 : level === "easy" ? 0.85 : 1)).toFixed(2), why: { ...fit, ...act.crime && { hide: Number.isFinite(hide) ? Math.round(hide) : null, police: Math.round(police), crowd: +crowd2.toFixed(1) } } });
      }
      if (!any) none.push({ id: p.id, kind: p.kind, why: k.calm ? "left in peace" : "nothing fits" });
    }
    const list = [], kept2 = /* @__PURE__ */ new Map();
    let crowded = 0;
    for (const f of all.sort((a, b) => b.score - a.score)) {
      const { score, room, p, ...entry } = f, near = kept2.get(f.act) ?? [];
      if (room && !p.acts && near.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < room * (p.source === "guess" ? 1.8 : 1))) {
        crowded++;
        continue;
      }
      kept2.set(f.act, [...near, p]);
      list.push(entry);
    }
    return { list, none, crowded, police: { station: stations[0]?.id ?? null, gates: gates.length } };
  }
  function links(found, places) {
    const used = new Set(found.list.map((f) => f.act)), has2 = (id) => used.has(id) || !acts[id].fits || !!acts[id].spots, make = /* @__PURE__ */ new Map(), take = /* @__PURE__ */ new Map();
    for (const [id, a] of Object.entries(acts)) {
      if (!has2(id)) continue;
      for (const m of a.makes ?? []) make.set(m, [...make.get(m) ?? [], id]);
      for (const m of a.takes_up ?? []) take.set(m, [...take.get(m) ?? [], id]);
    }
    const chains = [], loose = [];
    if (places.some((p) => p.kind === "alley" || p.kind === "yard")) take.set("search", ["hide"]);
    for (const [thing, from] of make) {
      if (thing === "money" || thing === "parcel") {
        if (thing === "parcel" && !take.has(thing)) loose.push({ thing, from, idea: [] });
        continue;
      }
      const to = take.get(thing) ?? [];
      if (to.length) chains.push({ thing, from, to });
      else loose.push({ thing, from, idea: Object.entries(acts).filter(([, a]) => a.takes_up?.includes(thing) && a.hosts).flatMap(([id, a]) => places.filter((p) => a.hosts.includes(p.kind)).slice(0, 2).map((p) => ({ act: id, place: p.id, kind: p.kind, become: a.wants }))) });
    }
    const spend = [...take.get("money") ?? []];
    if (make.has("money")) (spend.length ? chains : loose).push(spend.length ? { thing: "money", from: make.get("money"), to: spend } : { thing: "money", from: make.get("money"), idea: [] });
    return { chains, loose };
  }

  // web/police.js
  var STEP = 4;
  var UNITS = [0, 1, 2, 3, 4, 5];
  function openCase(t, me, { kind, level, at, delay = 0 }) {
    let c = t.cases.find((q) => q.who === me.id && q.state !== "cold");
    if (!c) {
      c = { id: t.name("case"), who: me.id, kinds: [], level: 0, state: "sent", place: null, looks: [], face: false, cars: [], witnesses: 0, sure: 0, seenAt: -1e9, sendAt: t.time + 2 + delay, last: { x: at.x, z: at.z, at: at.at ?? t.time, vx: 0, vz: 0, car: false }, until: 0, hunt: null };
      t.cases.push(c);
    } else if (c.state === "wanted") {
      c.state = "sent";
      c.sendAt = t.time + 2 + delay;
      c.hunt = null;
    }
    if (kind !== "alarm" && !c.kinds.includes(kind)) {
      if (c.kinds.length) level = Math.max(level, c.level + (c.state === "chase" ? 1 : 0));
      c.kinds.push(kind);
    }
    c.level = Math.min(5, Math.max(c.level, level));
    c.until = Math.max(c.until, t.time + 35 + 14 * c.level);
    if (c.state !== "chase" && (at.at ?? t.time) >= c.last.at) {
      c.last = { ...c.last, x: at.x, z: at.z, at: at.at ?? t.time };
      c.hunt = null;
    }
    if (t.cases.length > 12) t.cases = t.cases.filter((q) => q.state !== "cold");
    return c;
  }
  function know(t, c, look) {
    if (!c.looks.some((l) => l.top === look.top && l.bottom === look.bottom && l.hat === look.hat)) c.looks.push({ top: look.top, bottom: look.bottom, hat: look.hat ?? null });
  }
  function knownLook(l, me) {
    return l.top === me.top ? l.bottom === me.bottom ? l.hat === me.hat ? 1 : 0.7 : 0.45 : l.bottom === me.bottom ? 0.3 : 0;
  }
  function caught(t, me, kind, level) {
    const c = openCase(t, me, { kind, level, at: me });
    c.sendAt = Math.min(c.sendAt, t.time);
    spot2(t, c, me);
  }
  function recognise(t, c, me, d) {
    const car = t.car(me.car);
    if (car) return Math.max(car.hot && d < 13 ? 1 : 0, ...c.cars.map((k) => k.plate && k.plate === car.plate && d < 15 ? 1 : k.color === car.color && k.model === car.model ? 0.6 : 0));
    let r = Math.max(0, ...c.looks.map((l) => knownLook(l, me)));
    if (c.face && !me.mask && d < 7) r = Math.max(r, 0.9);
    if (me.mask) r = Math.max(r, 0.7);
    if (me.speed > 3.4 && t.time - c.last.at < 40 && Math.hypot(me.x - c.last.x, me.z - c.last.z) < 70) r = Math.max(r, 0.35);
    const around = t.people.reduce((n, q) => n + (q.role === "civil" && gap(q, me) < 4 ? 1 : 0), 0);
    if (t.hour < 5 && t.time - c.last.at < 120 && Math.hypot(me.x - c.last.x, me.z - c.last.z) < 130) r = Math.max(r, 0.45);
    r = Math.max(0, r - 0.2) * 1.25;
    return around >= 3 ? r * 0.55 : r;
  }
  function spot2(t, c, me) {
    const car = t.car(me.car);
    if (c.state !== "chase") t.tell("spotted", { case: c.id, who: me.id, x: me.x, z: me.z });
    c.state = "chase";
    c.seenAt = t.time;
    c.sure = 1;
    c.hunt = null;
    c.last = { x: me.x, z: me.z, at: t.time, vx: -Math.sin(me.a) * me.speed, vz: -Math.cos(me.a) * me.speed, car: !!car };
    know(t, c, me);
    if (car && !c.cars.some((k) => k.plate === car.plate && k.color === car.color)) c.cars.push({ id: car.id, color: car.color, model: car.model, plate: car.plate });
  }
  function ground(t) {
    if (t.wide) return t.wide;
    const g = t.grid, s = Math.max(1, Math.round(STEP / g.cell)), w = Math.ceil(g.w / s), h = Math.ceil(g.h / s), open = new Int32Array(w * h).fill(-1), right = new Uint8Array(w * h), down = new Uint8Array(w * h), quiet = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let best = Infinity;
      for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) {
        const x = i * s + a, y = j * s + b, n = y * g.w + x;
        if (x >= g.w || y >= g.h || !g.kind[n]) continue;
        const d = Math.abs(a - s / 2) + Math.abs(b - s / 2);
        if (d < best) {
          best = d;
          open[j * w + i] = n;
        }
        if (t.quiet.has(n)) quiet[j * w + i] = 1;
        if (a === s - 1 && x + 1 < g.w && g.kind[n + 1]) right[j * w + i] = 1;
        if (b === s - 1 && y + 1 < g.h && g.kind[n + g.w]) down[j * w + i] = 1;
      }
    }
    for (let n = 0; n < open.length; n++) {
      if (right[n] && (n % w === w - 1 || open[n + 1] < 0)) right[n] = 0;
      if (down[n] && (n + w >= open.length || open[n + w] < 0)) down[n] = 0;
    }
    return t.wide = { s, w, h, open, right, down, quiet };
  }
  var cellOf = (t, k, x, z) => {
    const g = t.grid, i = Math.floor((x - g.x0) / g.cell / k.s), j = Math.floor((z - g.z0) / g.cell / k.s);
    return i < 0 || j < 0 || i >= k.w || j >= k.h ? -1 : j * k.w + i;
  };
  function beginHunt(t, c) {
    const k = ground(t), p = new Array(k.w * k.h).fill(0), n = cellOf(t, k, c.last.x, c.last.z);
    if (n >= 0) p[n] = 1;
    c.hunt = p;
    spreadHunt(t, c, Math.min(40, Math.floor((t.time - c.last.at) / 0.5)));
  }
  function spreadHunt(t, c, times = 1) {
    const k = ground(t), { w } = k, size = c.hunt.length, r = 0.2;
    if (k.a?.length !== size) {
      k.a = new Float64Array(size);
      k.b = new Float64Array(size);
    }
    let p = k.a, q = k.b;
    p.set(c.hunt);
    let from = 0, to = size - 1;
    while (from < size && p[from] < 1e-7) from++;
    while (to > from && p[to] < 1e-7) to--;
    for (let turn = times * (c.last.car ? 3 : 1); turn > 0; turn--) {
      from = Math.max(0, from - w);
      to = Math.min(size - 1, to + w);
      q.set(p);
      for (let n = from; n <= to; n++) {
        const v = p[n];
        if (k.right[n]) {
          const f = (v - p[n + 1]) * r;
          if (f) {
            q[n] -= f;
            q[n + 1] += f;
          }
        }
        if (k.down[n]) {
          const f = (v - p[n + w]) * r;
          if (f) {
            q[n] -= f;
            q[n + w] += f;
          }
        }
      }
      [p, q] = [q, p];
    }
    for (let n = 0; n < size; n++) c.hunt[n] = p[n] < 1e-7 ? 0 : p[n];
  }
  function lookAround(t, c, eye, far) {
    const k = ground(t), m = cellOf(t, k, eye.x, eye.z), r = Math.ceil(far / STEP);
    if (m < 0) return;
    const ci = m % k.w, cj = Math.floor(m / k.w);
    for (let j = Math.max(0, cj - r); j <= Math.min(k.h - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(k.w - 1, ci + r); i++) {
      const n = j * k.w + i, o = k.open[n];
      if (o < 0 || c.hunt[n] < 1e-6) continue;
      const x = t.grid.x(o), z = t.grid.z(o);
      if (Math.hypot(x - eye.x, z - eye.z) < far && t.grid.sight(eye.x, eye.z, x, z)) c.hunt[n] *= 0.12;
    }
  }
  function likely(t, c, from, taken, car) {
    const k = ground(t);
    let best = -1, most = 0;
    for (let n = 0; n < c.hunt.length; n++) {
      const v = c.hunt[n];
      if (v < 1e-6) continue;
      const x = t.grid.x(k.open[n]), z = t.grid.z(k.open[n]), s = v * (k.quiet[n] && !car ? 1.8 : 1) / (Math.hypot(x - from.x, z - from.z) + 14);
      if (s > most && !taken.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) {
        most = s;
        best = k.open[n];
      }
    }
    return best < 0 ? { x: c.last.x, z: c.last.z } : { x: t.grid.x(best), z: t.grid.z(best) };
  }
  function huntMap(t, c) {
    if (!c?.hunt) return [];
    const k = ground(t), h = c.hunt, out2 = [];
    let top = 0;
    for (let n = 0; n < h.length; n++) if (h[n] > top) top = h[n];
    if (top) {
      for (let n = 0; n < h.length; n++) if (h[n] > top * 0.02 && k.open[n] >= 0) out2.push({ x: t.grid.x(k.open[n]), z: t.grid.z(k.open[n]), p: h[n] / top });
    }
    return out2;
  }
  function sendCar(t, role, to, extra = {}) {
    const g = t.grid, near = (o) => Math.min(Infinity, ...t.players.map((p) => gap(p, o))), from = [...role === "police" ? t.stations.map((p) => g.nearest(p.x, p.z, "car", 30)) : [], ...t.gates].filter((n) => n >= 0).map((n) => ({ x: g.x(n), z: g.z(n) })).sort((a, b) => gap(a, to) - gap(b, to)), fair = from.filter((o) => near(o) > 45), start = fair[t.units.length % Math.min(2, fair.length || 1)] ?? from.at(-1);
    if (!start) return null;
    const car = t.addCar({ role, model: role === "police" ? "Sedan" : "Van", color: role === "police" ? "#e8eaec" : "#b3261e", x: start.x, z: start.z, a: angleTo(start, to), locked: false, fuel: 1, guarded: 1 });
    const u = { id: t.name("unit"), role, car: car.id, case: null, does: "drive", crew: [], way: null, goal: null, planAt: 0, stuck: 0, home: start, ...extra };
    t.units.push(u);
    return u;
  }
  function drive(t, u, goal, top, dt) {
    const c = t.car(u.car), moved = u.goal && gap(u.goal, goal) > 9;
    if ((!u.way || moved) && t.time >= u.planAt) {
      u.way = t.grid.path(c, goal, "car", 6e4);
      u.goal = { x: goal.x, z: goal.z };
      u.planAt = t.time + 0.8;
      if (!u.way) u.planAt = t.time + 3;
    }
    const p = u.way?.[0];
    if (!p) {
      c.v = Math.max(0, c.v - 9 * dt);
      return !!u.way;
    }
    const d = gap(c, p), to = angleTo(c, p), off = Math.abs(turnTo(c.a, to, 9) - c.a), next = u.way[1], bend = next ? Math.abs(turnTo(to, angleTo(p, next), 9) - to) : 0;
    let want = off > 0.7 ? 3.5 : Math.min(top, Math.sqrt(2 * 5 * d + (next ? Math.max(3, top * (1 - bend / 1.4)) ** 2 : 0)));
    const ahead = { x: c.x - Math.sin(c.a) * 5, z: c.z - Math.cos(c.a) * 5 };
    if (t.units.some((q) => q !== u && q.id < u.id && gap(t.car(q.car), ahead) < 3.2)) want = 0;
    for (const q of t.people) if (gap(q, ahead) < 2 && q.role === "civil") want = Math.min(want, 2);
    c.v += Math.max(-9 * dt, Math.min(4.5 * dt, want - c.v));
    c.a = turnTo(c.a, to, dt * (0.9 + 2.2 * Math.min(1, c.v / 5)));
    const s = Math.min(d, c.v * dt);
    if (d > 1e-3) {
      c.x += (p.x - c.x) / d * s;
      c.z += (p.z - c.z) / d * s;
    }
    if (d - s < 1.2) u.way.shift();
    return !u.way.length;
  }
  function out(t, u) {
    const c = t.car(u.car);
    for (const s of [-1, 1]) {
      const q = { id: t.name("officer"), role: "officer", unit: u.id, x: c.x + Math.cos(c.a) * 1.5 * s, z: c.z - Math.sin(c.a) * 1.5 * s, a: c.a, speed: 0, does: "run", way: null, goal: null, planAt: 0, tall: 1.78, build: 1.08, skin: "#c99a7c", top: "#1d2a44", bottom: "#171b26", hat: "#1d2a44", health: 100 };
      const n = t.grid.nearest(q.x, q.z);
      if (n >= 0 && !t.grid.free(q.x, q.z)) {
        q.x = t.grid.x(n);
        q.z = t.grid.z(n);
      }
      q.px = q.x;
      q.pz = q.z;
      q.pa = q.a;
      t.people.push(q);
      u.crew.push(q.id);
    }
    u.does = "foot";
  }
  function stepPolice(t, dt) {
    if (!t.set.police) return;
    for (const c of t.cases) stepCase(t, c, dt);
    if (t.time > t.patrolAt && t.players.length) {
      const calm = !t.units.some((u) => u.role === "police");
      t.patrolAt = t.time + (t.cases.some((c) => c.state === "wanted") ? 45 : 95) + 50 * t.rnd();
      if (calm) {
        const spots = Object.keys(t.memory).filter((id) => t.memory[id].robbed).map((id) => t.byId.get(id)).filter(Boolean), me = t.players[0];
        sendCar(t, "police", me, { does: "patrol", stops: [spots.length && t.rnd() < 0.6 ? t.pick(spots) : me, t.pick(t.places)].map((p) => ({ x: p.x, z: p.z })) });
      }
    }
    for (const u of [...t.units]) if (u.role === "police") stepUnit(t, u, dt);
    for (const me of t.players) if (!t.people.some((q) => q.role === "officer" && gap(q, me) < 6) && !t.units.some((u) => gap(t.car(u.car), me) < 7)) me.held = Math.max(0, me.held - dt * 2);
  }
  function stepCase(t, c, dt) {
    if (c.state === "cold") return;
    const me = t.who(c.who);
    if (!me) {
      c.state = "cold";
      return;
    }
    const mine = t.units.filter((u) => u.role === "police" && u.case === c.id);
    if (c.state !== "wanted" && t.time > c.sendAt && mine.length < Math.ceil(UNITS[c.level] * t.set.police)) {
      const free = t.units.find((u2) => u2.role === "police" && !u2.case && u2.does !== "foot"), u = free ?? sendCar(t, "police", c.last);
      if (u) {
        u.case = c.id;
        u.does = "drive";
        u.way = null;
        u.planAt = 0;
        u.stops = null;
        c.sendAt = t.time + 3.5;
        t.tell("dispatch", { case: c.id, unit: u.id });
      } else c.sendAt = t.time + 10;
    }
    let seen = 0;
    const eyes = [...t.people.filter((q) => q.role === "officer").map((q) => ({ q, far: 45, wide: -0.35 })), ...t.units.filter((u) => u.role === "police" && u.does !== "foot").map((u) => ({ q: t.car(u.car), far: 40, wide: -0.1 }))];
    for (const { q, far, wide } of eyes) {
      const d = gap(q, me);
      if (d > far) continue;
      const front = d < 4 ? 1 : (-Math.sin(q.a) * (me.x - q.x) - Math.cos(q.a) * (me.z - q.z)) / d;
      if (front < wide || !t.grid.sight(q.x, q.z, me.x, me.z) || smoke(t, q, me)) continue;
      seen = Math.max(seen, (c.state === "chase" ? 1 : recognise(t, c, me, d)) * (1.25 - d / far));
    }
    if (c.state === "chase") {
      if (seen > 0) spot2(t, c, me);
      else if (t.time - c.seenAt > 2.2) {
        c.state = "search";
        c.sure = 0;
        c.until = t.time + 22 + 14 * c.level;
        beginHunt(t, c);
        t.tell("lost", { case: c.id, who: me.id, x: c.last.x, z: c.last.z });
      }
    } else {
      c.sure = Math.max(0, Math.min(1, c.sure + (seen > 0 ? seen * dt * 1.6 : -dt * 0.35)));
      if (c.sure >= 1) spot2(t, c, me);
      if (["sent", "search"].includes(c.state) && !c.hunt) beginHunt(t, c);
      if (c.state === "sent" && mine.some((u) => gap(t.car(u.car), c.last) < 28 || u.does === "foot")) {
        c.state = "search";
        c.until = t.time + 22 + 14 * c.level;
        t.tell("arrived", { case: c.id, x: c.last.x, z: c.last.z });
      }
      if (c.state === "search" || c.state === "sent") {
        c.huntAt = (c.huntAt ?? 0) - dt;
        if (c.huntAt <= 0) {
          c.huntAt = 0.5;
          spreadHunt(t, c);
          for (const e of eyes) lookAround(t, c, e.q, 26);
        }
        if (t.time > c.until && (c.state === "search" || t.time > c.until + 60)) {
          c.state = "wanted";
          c.hunt = null;
          c.until = t.time + 60 * c.level;
          t.tell("gone", { case: c.id, who: me.id, until: c.until });
        }
      } else if (c.state === "wanted" && (t.time > c.until || !c.face && !c.cars.length && !c.looks.some((l) => knownLook(l, me) > 0.3) && t.time > c.until - 30 * c.level)) {
        c.state = "cold";
        t.tell("cold", { case: c.id, who: me.id });
      }
    }
  }
  function seek(t, u, c, car, taken) {
    if (!u.look || gap(car, u.look) < 14 && t.time > u.lookAt - 12 || t.time > u.lookAt) {
      u.look = likely(t, c, car, taken, true);
      u.lookAt = t.time + 14;
    }
    return u.look;
  }
  function stepUnit(t, u, dt) {
    const car = t.car(u.car), c = t.cases.find((q) => q.id === u.case && ["sent", "chase", "search"].includes(q.state)), me = c && t.who(c.who), crew = u.crew.map((id) => t.people.find((q) => q.id === id)).filter(Boolean);
    const taken = t.units.filter((q) => q !== u && q.goal && q.case === u.case).map((q) => q.goal);
    if (u.does === "patrol") {
      if (drive(t, u, u.stops[0], 8, dt) || (u.lost = (u.lost ?? 0) + (car.v < 0.3 ? dt : 0)) > 12) {
        u.stops.shift();
        u.way = null;
        u.planAt = 0;
        u.lost = 0;
        if (!u.stops.length) u.does = "leave";
      }
      return;
    }
    if (!c) {
      if (u.case) {
        u.case = null;
        u.way = null;
        u.planAt = 0;
      }
      if (crew.length) {
        car.v = 0;
        for (const q of crew) {
          q.does = "walk";
          if (goTo(t, q, car, 2, dt, 4) || gap(q, car) < 3 || q.lostFor > 20) {
            t.people.splice(t.people.indexOf(q), 1);
            u.crew.splice(u.crew.indexOf(q.id), 1);
          }
        }
        return;
      }
      u.does = "leave";
      const end = drive(t, u, u.home, 10, dt);
      u.idle = car.v < 0.3 ? (u.idle ?? 0) + dt : 0;
      if (end || u.idle > 15 || t.players.every((p) => gap(p, car) > 110)) remove(t, u);
      return;
    }
    const hot = c.state === "chase", aim = hot ? { x: c.last.x + c.last.vx * 0.8, z: c.last.z + c.last.vz * 0.8 } : null;
    if (crew.length) {
      car.v = 0;
      if (hot && c.last.car && gap(car, c.last) > 22 || hot && crew.every((q) => gap(q, c.last) > 75)) {
        for (const q of crew) if (goTo(t, q, car, 5.6, dt, 3) || gap(q, car) < 3) {
          t.people.splice(t.people.indexOf(q), 1);
          u.crew.splice(u.crew.indexOf(q.id), 1);
        }
        if (!u.crew.length) {
          u.does = "drive";
          u.way = null;
          u.planAt = 0;
        }
        return;
      }
      for (const [i, q] of crew.entries()) {
        if (c.closed) return;
        if (hot) {
          goTo(t, q, gap(q, me) < 9 && t.time - c.seenAt < 0.5 ? me : aim, 5.5, dt, 1.1);
          hold(t, me, q, dt);
        } else {
          if (!q.goal || gap(q, q.goal) < 3 && t.time > q.goalAt - 8 || t.time > q.goalAt) {
            q.goal = c.hunt ? likely(t, c, q, [...taken, ...crew.filter((o) => o !== q && o.goal).map((o) => o.goal)], false) : { x: c.last.x + i * 2, z: c.last.z };
            q.goalAt = t.time + 9;
          }
          goTo(t, q, q.goal, 3.1, dt, 2);
        }
      }
      return;
    }
    const n = t.units.filter((q) => q.case === c.id).indexOf(u), lead = c.last.car ? 0.8 + n * 1.6 : 0, to = hot ? { x: c.last.x + c.last.vx * lead, z: c.last.z + c.last.vz * lead } : c.state === "sent" || !c.hunt ? c.last : seek(t, u, c, car, taken), here = drive(t, u, to, hot ? 17 : 13, dt), d = gap(car, c.last);
    u.stuck = car.v < 0.4 ? u.stuck + dt : 0;
    if (hot && c.last.car) {
      if (me.car && gap(car, me) < 7) hold(t, me, car, dt * 0.5);
      if (u.stuck > 6 && d < 25) out(t, u);
    } else if (hot && d < 24 || here && car.v < 1 || u.stuck > 2.5 && d < 60 || c.state !== "chase" && d < 12) {
      car.v = 0;
      out(t, u);
    }
  }
  function hold(t, me, q, dt) {
    const near = gap(q, me) < (me.car ? 7 : 1.8);
    if (!near || me.speed > (me.car ? 1.2 : 2.6)) return;
    if (!me.held) t.tell("grab", { who: me.id, by: q.id });
    me.held += dt;
    if (me.held > 1.3) {
      if (t.set.bust) t.lost(me, "police");
      else {
        me.held = 0;
        t.tell("arrested", { who: me.id, fine: 0, taken: 0, moved: false });
      }
    }
  }
  function goTo(t, q, goal, speed, dt, near) {
    if (gap(q, goal) < near) {
      q.speed = 0;
      q.a = turnTo(q.a, angleTo(q, goal), dt * 6);
      return true;
    }
    if (gap(q, goal) < 14 && t.grid.sight(q.x, q.z, goal.x, goal.z)) q.way = [{ x: goal.x, z: goal.z }];
    else if ((!q.way?.length || !q.to || gap(q.to, goal) > 5) && t.time >= (q.planAt ?? 0)) {
      q.way = t.grid.path(q, goal, "run", 25e3);
      q.to = { x: goal.x, z: goal.z };
      q.planAt = t.time + 0.7;
    }
    const x = q.x, z = q.z;
    follow(t, q, speed, dt);
    q.lostFor = Math.hypot(q.x - x, q.z - z) < 0.02 ? (q.lostFor ?? 0) + dt : 0;
    return false;
  }
  function remove(t, u) {
    t.units.splice(t.units.indexOf(u), 1);
    t.cars.splice(t.cars.findIndex((c) => c.id === u.car), 1);
    t.people = t.people.filter((q) => !u.crew.includes(q.id));
  }

  // web/people.js
  var SKIN = ["#c99a7c", "#8a5a3f", "#b98868", "#e0b79a"];
  var TOP = ["#39444d", "#7c2f2b", "#55604a", "#c5b79f", "#28384f", "#8d8f8c", "#6b4a63", "#b0793a", "#1f2124", "#d9d5cb"];
  var LOW = ["#27303f", "#23262c", "#3c3a37", "#5b5548", "#2c3a52", "#8a8573"];
  var busy = (h) => h < 5 ? 0.08 : h < 7 ? 0.3 : h < 9 ? 0.8 : h < 20 ? 1 : h < 23 ? 0.6 : 0.25;
  function crowd(t, dt) {
    t.crowdAt -= dt;
    if (t.crowdAt > 0 || !t.players.length) return;
    t.crowdAt = 0.4;
    const S = t.set, me = t.players[Math.floor(t.rnd() * t.players.length)], civil = t.people.filter((q) => q.role === "civil");
    const near = t.around(me, S.near * 1.3).filter((p) => Math.hypot(p.x - me.x, p.z - me.z) < S.near * 1.3 && !p.squares), pull = near.reduce((s, p) => s + kinds[p.kind].crowd * (t.openNow(p) ? 1 : 0.1), 0), want = Math.min(S.people, Math.round((6 + pull * 1.6) * busy(t.hour) * S.crowd * (t.fires.length ? 0.4 : 1)));
    for (const q of civil) if (!q.saw && !q.missedAt && ["walk", "stand"].includes(q.does)) {
      const d = Math.min(...t.players.map((p) => gap(p, q)));
      if (d > S.near * 1.6 || civil.length > want + 6 && d > 40 && t.rnd() < 0.2) t.people.splice(t.people.indexOf(q), 1);
    }
    for (let n = 0; n < 3 && civil.length + n < want; n++) {
      const first = t.time < 1, p = first || t.rnd() < 0.5 ? null : t.pick(near.filter((p2) => !kinds[p2.kind].flat && gap(p2, me) > 14 && t.openNow(p2)));
      let x, z;
      if (p) {
        x = p.x;
        z = p.z;
      } else {
        const a = t.rnd() * Math.PI * 2, d = first ? 8 + t.rnd() * S.near : S.near * (0.55 + 0.45 * t.rnd()), at = t.grid.nearest(me.x + Math.cos(a) * d, me.z + Math.sin(a) * d, "walk", 10);
        if (at < 0 || t.grid.kind[at] !== 1) continue;
        x = t.grid.x(at);
        z = t.grid.z(at);
        if (!first && t.grid.sight(me.x, me.z, x, z) && d < S.near * 0.9) continue;
      }
      addPerson(t, { x, z });
    }
  }
  function addPerson(t, o = {}) {
    const long = t.rnd() < 0.5, q = { id: t.name("person"), role: "civil", x: 0, z: 0, a: t.rnd() * 6.28, speed: 0, pace: 1.1 + 0.5 * t.rnd(), nerve: t.rnd(), honest: t.rnd() < 0.86, does: "walk", until: 0, way: null, tall: long ? 1.58 + 0.16 * t.rnd() : 1.68 + 0.2 * t.rnd(), long, build: 0.9 + 0.25 * t.rnd(), skin: t.pick(SKIN), top: t.pick(TOP), bottom: t.pick(LOW), health: 100, saw: null, call: null, ...o };
    q.px = q.x;
    q.pz = q.z;
    q.pa = q.a;
    t.people.push(q);
    return q;
  }
  function saw(t, q, me, kind, level) {
    const c = t.car(me.car);
    q.saw = { who: me.id, kind, level: Math.max(level, q.saw?.level ?? 0), top: me.top, bottom: me.bottom, hat: me.hat, face: !me.mask && gap(q, me) < 14, car: c ? { id: c.id, color: c.color, model: c.model, plate: gap(q, me) < 12 ? c.plate : null } : q.saw?.car ?? null, x: me.x, z: me.z, at: t.time };
    t.tell("noticed", { person: q.id, who: me.id, kind });
  }
  function react(t, q, me) {
    const d = gap(q, me);
    q.eye = me.id;
    q.way = null;
    if (q.saw?.level >= 2 && d < 7 && q.nerve < 0.8) {
      q.does = "freeze";
      q.until = t.time + 20;
      return;
    }
    if (q.saw?.level >= 2 && d < 18) {
      q.does = "flee";
      q.until = t.time + 5 + 4 * t.rnd();
      return;
    }
    q.does = "look";
    q.until = t.time + 1.2 + 2 * t.rnd();
  }
  function notice(t, me, { kind, level, sight, noise = 0, x, z, quiet, all }) {
    for (const q of t.people) {
      if (q.role === "officer" && Math.hypot(q.x - x, q.z - z) < sight * 1.2 && t.grid.sight(q.x, q.z, x, z) && !smoke(t, q, me)) {
        caught(t, me, kind, level);
        continue;
      }
      if (q.role !== "civil" || (q.quiet ?? 0) > t.time) continue;
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < noise && ["walk", "stand"].includes(q.does)) {
        q.does = level >= 4 ? "flee" : "look";
        q.until = t.time + (level >= 4 ? 7 : 2.5);
        q.eye = me.id;
        q.way = null;
      }
      if (d > sight || q.saw?.who === me.id && q.saw.kind === kind) continue;
      const front = !t.behind(me, q) || q.does === "look";
      if (!t.grid.sight(q.x, q.z, x, z) || smoke(t, q, me)) continue;
      q.sees = (q.seesAt > t.time - 1 ? q.sees : 0) + (all ? 1 : 0.1 * (front ? 1.6 : 0.12) * (1.25 - d / sight) / (quiet ? 2.4 : 0.5));
      q.seesAt = t.time;
      if (q.sees >= 1) {
        q.sees = 0;
        saw(t, q, me, kind, level);
        react(t, q, me);
      }
    }
  }
  var smoke = (t, a, b) => t.fires.some((f) => {
    const r = f.size * 1.6;
    if (r < 2) return false;
    const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.z - a.z) * dz) / l));
    return Math.hypot(a.x + dx * k - f.x, a.z + dz * k - f.z) < r;
  });
  function follow(t, q, speed, dt) {
    const p = q.way?.[0];
    if (!p) {
      q.speed = 0;
      return true;
    }
    const d = gap(q, p);
    q.speed += (speed - q.speed) * Math.min(1, dt * 5);
    const s = Math.min(d, q.speed * dt);
    if (d > 1e-3) {
      q.a = turnTo(q.a, angleTo(q, p), dt * 7);
      const x = q.x + (p.x - q.x) / d * s, z = q.z + (p.z - q.z) / d * s;
      if (!t.grid.free(x, z) && t.grid.free(q.x, q.z)) {
        q.way = null;
        q.speed = 0;
        return true;
      }
      q.x = x;
      q.z = z;
    }
    if (d - s < 0.2) q.way.shift();
    return !q.way.length;
  }
  function stepPeople(t, dt) {
    let ways = t.time < 1 ? 3 : 1;
    for (const q of [...t.people]) {
      if (q.role !== "civil") continue;
      const eye = q.eye ? t.who(q.eye) : null;
      if (q.saw?.told && t.time - q.saw.at > 60) q.saw = null;
      if (q.does === "walk") {
        if (!q.way?.length) {
          if (q.goal && q.way) {
            const p2 = t.byId.get(q.goal);
            q.goal = null;
            q.way = null;
            if (p2 && !kinds[p2.kind].flat && t.rnd() < 0.55) {
              t.people.splice(t.people.indexOf(q), 1);
              continue;
            }
            q.does = "stand";
            q.until = t.time + 2 + 9 * t.rnd();
            continue;
          }
          if (ways-- <= 0) continue;
          const near = t.around(q, 110).filter((p2) => !p2.squares && gap(p2, q) < 110 && gap(p2, q) > 8 && (t.openNow(p2) || t.rnd() < 0.15)), p = near.length ? near.reduce((a, b) => kinds[b.kind].crowd * t.rnd() > kinds[a.kind].crowd * t.rnd() ? b : a) : null;
          q.goal = p?.id ?? null;
          q.way = p ? t.grid.path(q, { x: p.x + (t.rnd() - 0.5) * 2, z: p.z + (t.rnd() - 0.5) * 2 }, "walk", 2e4) : null;
          if (!q.way) {
            q.does = "stand";
            q.until = t.time + 3 + 5 * t.rnd();
            q.goal = null;
          }
          continue;
        }
        follow(t, q, q.pace, dt);
        for (const f of t.fires) if (Math.hypot(f.x - q.x, f.z - q.z) < 6 + f.size * 3) {
          q.does = "flee";
          q.until = t.time + 6;
          q.at = { x: f.x, z: f.z };
          q.eye = null;
          q.way = null;
        }
      } else if (q.does === "stand") {
        q.speed = 0;
        if (t.time > q.until) q.does = "walk";
      } else if (q.does === "look") {
        q.speed = 0;
        const at = eye && gap(q, eye) < 40 ? eye : q.at;
        if (at) q.a = turnTo(q.a, angleTo(q, at), dt * 6);
        if (t.time > q.until) after(t, q);
      } else if (q.does === "freeze" || q.does === "cower") {
        q.speed = 0;
        if (eye && q.does === "freeze") q.a = turnTo(q.a, angleTo(q, eye), dt * 6);
        if (t.time > q.until || q.does === "freeze" && (!eye || gap(q, eye) > 13 || !t.grid.sight(q.x, q.z, eye.x, eye.z))) after(t, q);
      } else if (q.does === "flee") {
        const from = eye ?? q.at ?? q;
        if (!q.way?.length && ways-- > 0) {
          const a = angleTo(from, q) + (t.rnd() - 0.5) * 1.6, n = t.grid.nearest(q.x - Math.sin(a) * 22, q.z - Math.cos(a) * 22, "run", 12);
          q.way = n < 0 ? null : t.grid.path(q, { x: t.grid.x(n), z: t.grid.z(n) }, "run", 6e3);
        }
        follow(t, q, 4.2 + q.nerve, dt);
        if (t.time > q.until && gap(q, from) > 16) after(t, q);
      } else if (q.does === "call") {
        q.speed = 0;
        if (eye && t.grid.sight(q.x, q.z, eye.x, eye.z) && gap(q, eye) < 40) {
          q.a = turnTo(q.a, angleTo(q, eye), dt * 4);
          const c = t.car(eye.car);
          if (q.saw) {
            q.saw.x = eye.x;
            q.saw.z = eye.z;
            q.saw.at = t.time;
            if (c && !q.saw.car) q.saw.car = { id: c.id, color: c.color, model: c.model, plate: gap(q, eye) < 12 ? c.plate : null };
          }
        }
        if (eye && q.saw?.level >= 2 && gap(q, eye) < 5 && q.nerve < 0.7) {
          q.call = null;
          q.does = "flee";
          q.way = null;
          q.until = t.time + 5;
          continue;
        }
        if (t.time > q.call) report(t, q);
      } else if (q.does === "down") {
        q.speed = 0;
        if (t.time > q.until) q.does = "walk";
      }
    }
  }
  function after(t, q) {
    q.way = null;
    q.goal = null;
    if (q.saw && !q.saw.told && q.honest && (q.quiet ?? 0) < t.time) {
      q.does = "call";
      q.call = t.time + 4.5 + 4 * t.rnd();
      t.tell("call", { person: q.id, until: q.call });
      return;
    }
    q.does = "walk";
    if (!q.saw || q.saw.told) q.eye = null;
  }
  function report(t, q) {
    const s = q.saw, me = s && t.who(s.who);
    q.call = null;
    q.does = "stand";
    q.until = t.time + 4;
    if (!me) {
      q.saw = null;
      return;
    }
    s.told = true;
    const c = openCase(t, me, { kind: s.kind, level: s.level, at: s });
    know(t, c, s);
    if (s.face) c.face = true;
    if (s.car) c.cars.push(s.car);
    c.witnesses++;
    t.tell("report", { case: c.id, by: "witness", person: q.id });
  }

  // web/fire.js
  function impact(t, x, z, force, by = null) {
    for (const p of t.pumps) if (!p.gone && Math.hypot(p.x - x, p.z - z) < 3 && force > 60) {
      if (!p.leak) t.tell("leak", { pump: p.id, x: p.x, z: p.z });
      p.leak = 1;
      p.by = by?.id ?? by ?? null;
      if (force > 140 && t.rnd() < 0.55) t.later(0.6 + 2 * t.rnd(), "spark", { x: p.x, z: p.z, by: p.by });
    }
    for (const c of t.cars) if (Math.hypot(c.x - x, c.z - z) < 3.5 && force > 40) {
      c.health = Math.max(0, c.health - (force - 40) * 0.25);
      if (c.health < 25 && !c.wreck && t.rnd() < 0.5) t.later(2 + 4 * t.rnd(), "spark", { x: c.x, z: c.z, by: by?.id ?? by ?? null });
    }
  }
  function ignite(t, x, z, by = null, size = 0.6) {
    const near = t.fires.find((f2) => Math.hypot(f2.x - x, f2.z - z) < 1.5);
    if (near) {
      near.size = Math.min(4, near.size + 0.3);
      return near;
    }
    if (t.fires.length > 40) return null;
    const f = { id: t.name("fire"), x, z, size, by, at: t.time };
    t.fires.push(f);
    t.tell("fire", { id: f.id, x, z });
    return f;
  }
  function blast(t, x, z, power, by) {
    const radius = 5 + power * 3.2;
    t.tell("blast", { x, z, radius, power, who: by });
    for (const o of [...t.people, ...t.players]) {
      const d = Math.hypot(o.x - x, o.z - z);
      if (d < radius && t.grid.sight(x, z, o.x, o.z)) {
        const hit = (1 - d / radius) * 40 * power;
        if (o.role === "civil") {
          o.does = "down";
          o.until = t.time + 6 + hit * 0.1;
          o.call = null;
          o.way = null;
        }
        if (!o.car) t.hurt(o, Math.round(o.role === "player" ? Math.min(hit, 85) : hit), "blast");
      }
    }
    for (const c of t.cars) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < radius && d > 0.5) {
        c.health = Math.max(0, c.health - (1 - d / radius) * 60 * power);
        c.heat += (1 - d / radius) * 0.35 * power;
      }
    }
    for (const p of t.pumps) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (!p.gone && d > 0.5 && d < radius) {
        p.leak = 1;
        p.heat += (1 - d / radius) * 0.5;
      }
    }
    for (let i = 0; i < 2 + power * 2; i++) {
      const a = t.rnd() * 6.28, d = t.rnd() * radius * 0.55, q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
      if (t.grid.free(q.x, q.z)) ignite(t, q.x, q.z, by, 0.8 + t.rnd());
    }
    const me = by && t.who(by);
    if (me) notice(t, me, { kind: "explosion", level: 4, sight: 60, noise: 90, x, z, all: gap(me, { x, z }) < 45 });
  }
  function stepFire(t, dt) {
    for (const p of t.pumps) if (p.leak && !p.gone) {
      let s = t.spills.find((q) => q.pump === p.id);
      if (!s) {
        s = { id: t.name("spill"), pump: p.id, x: p.x, z: p.z, size: 0.3 };
        t.spills.push(s);
      }
      if (s.size < 4.5) s.size += 0.22 * dt;
      if (t.cars.some((c) => c.wreck === false && c.health < 20 && gap(c, s) < s.size)) ignite(t, s.x, s.z, p.by, 1);
    }
    for (const f of [...t.fires]) {
      const fed = t.spills.find((s) => Math.hypot(s.x - f.x, s.z - f.z) < s.size + f.size * 0.6), age = t.time - f.at;
      f.size += (fed ? 0.35 : age < 8 ? 0.05 : -0.05) * dt;
      f.size = Math.min(fed ? 4 : 2.6, f.size);
      if (fed) {
        fed.size -= 0.12 * dt;
        if (fed.size <= 0) t.spills.splice(t.spills.indexOf(fed), 1);
      }
      for (const p of t.pumps) if (!p.gone && Math.hypot(p.x - f.x, p.z - f.z) < 2.5 + f.size) {
        p.heat += f.size * 0.03 * dt;
        if (p.heat >= 1) {
          p.gone = true;
          p.leak = 0;
          const s = t.spills.find((q) => q.pump === p.id);
          if (s) t.spills.splice(t.spills.indexOf(s), 1);
          t.recall(p.place).blastAt = t.time;
          t.recall(p.place).scaredTill = t.time + 900;
          blast(t, p.x, p.z, 3, f.by ?? p.by);
        }
      }
      for (const c of t.cars) if (!c.wreck && Math.hypot(c.x - f.x, c.z - f.z) < 2 + f.size) {
        c.heat += f.size * 0.035 * dt;
        c.fireBy = f.by;
      }
      for (const me of t.players) if (!me.car && Math.hypot(me.x - f.x, me.z - f.z) < 0.5 + f.size * 0.6 && t.time > (me.burnAt ?? 0)) {
        me.burnAt = t.time + 0.5;
        t.hurt(me, 4, "fire");
      }
      if (f.size <= 0.05) {
        t.fires.splice(t.fires.indexOf(f), 1);
        t.tell("fireout", { id: f.id });
      }
    }
    for (const c of t.cars) if (!c.wreck && c.heat >= 1) {
      c.wreck = true;
      c.locked = false;
      c.health = 0;
      const me = c.driver && t.who(c.driver);
      if (me) {
        t.leave(me);
        t.hurt(me, 45, "blast");
      }
      t.tell("wreck", { car: c.id });
      blast(t, c.x, c.z, 1.4, c.fireBy);
      ignite(t, c.x, c.z, c.fireBy, 1.8);
    }
    const big = t.fires.reduce((s, f) => s + f.size, 0);
    if (big > 1.2 && !t.units.some((u) => u.role === "fire")) {
      t.fireCall ?? (t.fireCall = t.time + 14);
      if (t.time > t.fireCall) {
        t.fireCall = null;
        const f = t.fires[0], u = sendCar(t, "fire", f, { target: { x: f.x, z: f.z } });
        if (u) t.tell("dispatch", { unit: u.id, role: "fire" });
      }
    } else if (!big) t.fireCall = null;
    for (const u of [...t.units]) {
      if (u.role !== "fire") continue;
      const car = t.car(u.car), near = t.fires.filter((f2) => gap(f2, car) < 26).sort((a, b) => gap(a, car) - gap(b, car)), f = near[0] ?? t.fires[0];
      if (!f && !t.spills.some((s) => gap(s, car) < 26)) {
        const end = drive(t, u, u.home, 10, dt);
        u.idle = car.v < 0.3 ? (u.idle ?? 0) + dt : 0;
        u.hose = null;
        if (end || u.idle > 15) remove(t, u);
        continue;
      }
      if (near.length && (car.v < 0.5 || gap(f, car) < 14)) {
        car.v = Math.max(0, car.v - 9 * dt);
        f.size -= 0.6 * dt;
        u.hose = { x: f.x, z: f.z };
        u.way = null;
      } else if (f) {
        u.hose = null;
        drive(t, u, f, 14, dt);
      } else {
        const s = t.spills.find((q) => gap(q, car) < 26);
        s.size -= 0.5 * dt;
        const p = t.pumps.find((q) => q.id === s.pump);
        if (p) p.leak = 0;
        if (s.size <= 0) t.spills.splice(t.spills.indexOf(s), 1);
      }
    }
  }

  // web/town.js
  var TICK = 0.1;
  var defaults = {
    crowd: 1,
    people: 46,
    near: 75,
    minutesPerSecond: 1,
    police: 1,
    shopRest: 10,
    wounds: true,
    bust: true,
    paints: ["#7d1f22", "#1f3350", "#b9bcbd", "#17181a", "#e6e5df", "#3d4a3a", "#6d2b1f", "#5b6770", "#c9a227", "#2f6f73"]
  };
  var Town = class {
    /** @param {{grid?:object,places?:object[]|object,rules?:object,seed?:number,hour?:number,day?:number,set?:object,like?:Town,study?:object}} [options] */
    constructor({ grid, places = [], rules = {}, seed = 1, hour = 14, day = 2, set = {}, like = null, study = null } = {}) {
      if (like) {
        grid = like.grid;
        rules = like.rules;
      }
      this.grid = grid instanceof Grid ? grid : grid.kind instanceof Uint8Array ? new Grid(grid) : Grid.load(grid);
      this.rules = rules;
      this.set = { ...defaults, ...rules.set ?? {}, ...set };
      if (like) for (const k of ["places", "skipped", "plan", "byId", "fits", "quiet", "gates", "stations", "wide", "squares"]) this[k] = like[k];
      else if (study) this.known(study);
      else this.study(places);
      if (!this.grid.ready) this.warm();
      this.grid.busy.fill(0);
      this.off = new Set(rules.off ?? []);
      this.ears = /* @__PURE__ */ new Map();
      this.seed = seed >>> 0 || 1;
      this.time = 0;
      this.rest = 0;
      this.hour = hour;
      this.day = day;
      this.last = 0;
      this.players = [];
      this.people = [];
      this.cars = [];
      this.units = [];
      this.cases = [];
      this.fires = [];
      this.spills = [];
      this.pumps = [];
      this.stashes = [];
      this.memory = {};
      this.running = [];
      this.plans = [];
      this.patrolAt = 20;
      this.crowdAt = 0;
      this.fireCall = null;
      for (const p of this.places) if (p.kind === "fuel") this.addPumps(p);
    }
    study(places) {
      const read = readPlaces(places, this.rules);
      this.places = [...read.places, ...this.rules.quiet === false ? [] : quietPlaces(this.grid, read.places)];
      this.skipped = read.skipped;
      this.plan = plan(this.grid, this.places, this.rules);
      this.gates = this.grid.gates();
      this.index();
    }
    /** Works out while the game loads what would otherwise make the first chase stutter. */
    warm() {
      const g = this.grid;
      g.zones("foot");
      g.zones("car");
      ground(this);
      g.ready = true;
      const far = this.places.filter((p) => !p.squares), a = this.gates.map((n) => ({ x: g.x(n), z: g.z(n) }));
      for (let i = 0; i < 12 && far.length > 1; i++) g.path(far[i * 7 % far.length], far[(i * 13 + 1) % far.length], i % 2 ? "run" : "walk");
      for (let i = 0; i < 6 && a.length > 1; i++) g.path(a[i % a.length], a[(i + 1 + (i >> 1)) % a.length], "car");
    }
    // Places by squares of 32 m, so that a city of ten thousand places costs no more in a frame than a street.
    around({ x, z }, r) {
      const out2 = [];
      for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) for (const n of this.squares.get(i * 65536 + j) ?? []) out2.push(n);
      return out2.sort((a, b) => a - b).map((n) => this.places[n]).filter((p) => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r);
    }
    index() {
      this.squares = /* @__PURE__ */ new Map();
      this.places.forEach((p, n) => {
        const k = Math.floor(p.x / 32) * 65536 + Math.floor(p.z / 32);
        if (!this.squares.has(k)) this.squares.set(k, []);
        this.squares.get(k).push(n);
      });
      this.byId = new Map(this.places.map((p) => [p.id, p]));
      this.fits = new Map(this.plan.list.map((f) => [f.place + "/" + f.act, f]));
      this.quiet = new Set(this.places.flatMap((p) => p.squares ?? []));
      this.stations = this.places.filter((p) => p.kind === "police");
    }
    /** The whole town as plain data for a file. `new Town(file)` and all commands read it. */
    file(name = "Town") {
      const places = this.places.filter((p) => !p.squares).map((p) => ({ id: p.id, kind: p.kind, at: [p.x, p.y, p.z].map((v) => +v.toFixed(2)), ...p.face && { facing: p.face.map((v) => +v.toFixed(3)) }, ...p.times && { hours: p.times }, source: p.source, ...p.ring && { ring: p.ring }, ...p.head && { head: p.head } }));
      return { format: "ruckus-town", version: 1, name, grid: this.grid.save(), places, rules: this.rules, study: this.notes() };
    }
    /** What `study` found out, for a file, so that a game does not work it out again at every start. */
    notes() {
      const runs = (l) => {
        const out2 = [];
        for (const n of [...l].sort((a, b) => a - b)) {
          if (out2.length && out2.at(-2) + out2.at(-1) === n) out2[out2.length - 1]++;
          else out2.push(n, 1);
        }
        return out2;
      };
      return { places: this.places.map((p) => p.squares ? { ...p, squares: runs(p.squares) } : p), plan: this.plan, gates: this.gates };
    }
    known(s) {
      this.skipped = [];
      this.plan = s.plan;
      this.gates = s.gates;
      this.places = s.places.map((p) => {
        if (!p.squares) return p;
        const squares = [];
        for (let i = 0; i < p.squares.length; i += 2) for (let k = 0; k < p.squares[i + 1]; k++) squares.push(p.squares[i] + k);
        return { ...p, squares };
      });
      this.index();
    }
    // Events. `on('*')` hears all of them.
    on(name, fn) {
      if (!this.ears.has(name)) this.ears.set(name, /* @__PURE__ */ new Set());
      this.ears.get(name).add(fn);
      return () => this.ears.get(name).delete(fn);
    }
    tell(name, data = {}) {
      const e = { name, time: this.time, ...data };
      for (const f of this.ears.get(name) ?? []) f(e);
      for (const f of this.ears.get("*") ?? []) f(e);
    }
    // Chance comes from the seed, so the same seed and the same moves give the same story.
    rnd() {
      this.seed = this.seed + 1831565813 >>> 0;
      let t = this.seed;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    pick(list) {
      return list[Math.floor(this.rnd() * list.length)];
    }
    name(kind) {
      return `${kind}-${++this.last}`;
    }
    plate() {
      const L = "ABCDEFGHJKLMNPRSTUWXYZ";
      return `R${this.pick(L)}${this.pick(L)} ${Array.from({ length: 5 }, (_, i) => i < 4 ? Math.floor(this.rnd() * 10) : this.pick(L)).join("")}`;
    }
    addPlayer(o = {}) {
      const me = { id: o.id ?? this.name("player"), role: "player", x: o.x ?? 0, z: o.z ?? 0, a: o.a ?? 0, top: o.top ?? "#8a3b2a", bottom: o.bottom ?? "#2b3038", hat: o.hat ?? null, lining: o.lining ?? "#5e6a58", mask: false, turned: false, money: o.money ?? 80, loot: [], parcel: null, health: 100, car: null, lastCar: null, speed: 0, held: 0, does: "free" };
      me.px = me.x;
      me.pz = me.z;
      this.players.push(me);
      return me;
    }
    addCar(o = {}) {
      const c = { id: o.id ?? this.name("car"), role: o.role ?? "civil", model: o.model ?? "Hatchback", color: o.color ?? this.pick(this.set.paints), plate: o.plate ?? this.plate(), x: o.x ?? 0, z: o.z ?? 0, a: o.a ?? 0, v: 0, locked: o.locked ?? true, guarded: o.guarded ?? this.rnd(), fuel: o.fuel ?? 0.25 + 0.7 * this.rnd(), driver: null, hot: false, stolen: false, health: 100, heat: 0, wreck: false };
      c.px = c.x;
      c.pz = c.z;
      c.pa = c.a;
      this.cars.push(c);
      this.stands(c, 1);
      return c;
    }
    removeCar(c) {
      const i = this.cars.indexOf(c);
      if (i < 0) return;
      if (!c.driver) this.stands(c, -1);
      this.cars.splice(i, 1);
    }
    addPumps(p, spots) {
      for (const [i, s] of (spots ?? this.rules.pumps?.[p.id] ?? [this.besideRoad(p)]).entries()) this.pumps.push({ id: `${p.id}/pump-${i + 1}`, place: p.id, x: s.x ?? s[0], z: s.z ?? s[1], leak: 0, heat: 0, gone: false });
    }
    besideRoad(p) {
      const n = this.grid.nearest(p.x, p.z, "car", 25), g = this.grid;
      return n < 0 ? { x: p.x, z: p.z } : { x: (g.x(n) + p.x) / 2, z: (g.z(n) + p.z) / 2 };
    }
    /** Fills car parks and kerbs with parked cars. Give your own cars with addCar instead if the map has them. */
    parkCars(count = 14) {
      const g = this.grid, lots = this.places.filter((p) => p.kind === "parking"), kerb = [];
      for (let n = 0; n < g.kind.length; n++) if (g.kind[n] === 2 && g.toll(n, "car") && [1, -1, g.w, -g.w].some((d) => g.kind[n + 2 * d] === 1)) kerb.push(n);
      for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
        const lot = lots.length && this.rnd() < 0.6 ? this.pick(lots) : null, n = lot ? g.nearest(lot.x + (this.rnd() - 0.5) * 24, lot.z + (this.rnd() - 0.5) * 24, "car", 10) : kerb.length ? this.pick(kerb) : -1;
        if (n < 0) continue;
        const a = this.along(g.x(n), g.z(n)), side = (s) => {
          let d = 0;
          while (d < 12 && g.kind[g.index(g.x(n) + Math.cos(a) * s * d, g.z(n) - Math.sin(a) * s * d)] === 2) d += 0.5;
          return d;
        }, r = side(1), l = side(-1), to = r < l ? r - 1.3 : 1.3 - l;
        if (!lot && r + l < 6.5) continue;
        const x = g.x(n) + (lot ? 0 : Math.cos(a) * to), z = g.z(n) - (lot ? 0 : Math.sin(a) * to);
        if (this.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 6) || this.pumps.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue;
        this.addCar({ x, z, a: a + (!lot && r >= l ? Math.PI : 0) });
        i++;
      }
    }
    /** The direction in which a road runs at a point. */
    along(x, z) {
      let best = 0, far = -1;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 8, run = (s) => {
          let d = 0;
          while (d < 24) {
            const n = this.grid.index(x - Math.sin(a) * s * (d + 1), z - Math.cos(a) * s * (d + 1));
            if (n < 0 || this.grid.kind[n] !== 2) break;
            d++;
          }
          return d;
        }, l = run(1) + run(-1);
        if (l > far) {
          far = l;
          best = a;
        }
      }
      return best;
    }
    // Parked cars make a square harder to drive over.
    stands(c, by) {
      if (c.role !== "civil") return;
      const g = this.grid;
      for (let dx = -2; dx <= 2; dx += 0.5) for (let dz = -2; dz <= 2; dz += 0.5) {
        const n = g.index(c.x + dx, c.z + dz);
        if (n >= 0) g.busy[n] = Math.max(0, g.busy[n] + by);
      }
    }
    // Small questions the mechanics ask.
    car(id) {
      return id ? this.cars.find((c) => c.id === id) : void 0;
    }
    who(id) {
      return this.players.find((p) => p.id === id) ?? this.people.find((p) => p.id === id);
    }
    recall(id) {
      var _a;
      return (_a = this.memory)[id] ?? (_a[id] = {});
    }
    openNow(p) {
      return isOpen(p, this.day, this.hour);
    }
    quietAt(o) {
      return this.quiet.has(this.grid.index(o.x, o.z));
    }
    price(v, p) {
      return this.openNow(p) ? v : v * 1.6;
    }
    behind(me, q) {
      const d = gap(me, q);
      if (d < 0.05) return true;
      return (-Math.sin(q.a) * (me.x - q.x) - Math.cos(q.a) * (me.z - q.z)) / d < 0.25;
    }
    contact(me) {
      return this.cases.some((c) => c.who === me.id && c.state === "chase");
    }
    wantedBy(me) {
      return this.cases.find((c) => c.who === me.id && c.state !== "cold") ?? null;
    }
    /** 0 to 5, what most games show as stars. It falls to 0 once nobody looks for the player any more. */
    heat(me) {
      const c = this.wantedBy(me);
      return !c ? 0 : c.state === "chase" ? c.level : c.state === "wanted" ? 0 : Math.max(1, c.level - 1);
    }
    knownHere(p, me) {
      const m = this.memory[p.id];
      return !!m?.looks?.some((l) => knownLook(l, me) >= 1);
    }
    // What the mechanics do to the player and the town.
    earn(me, sum, from) {
      me.money += sum;
      if (sum) this.tell("money", { who: me.id, sum, from });
    }
    loot(me, what, value, from) {
      me.loot.push({ what, value, from: from.id, hot: true });
      this.tell("loot", { who: me.id, what, value });
    }
    dress(me, look) {
      Object.assign(me, look);
      const seen = [...this.people, ...this.players].some((q) => q !== me && (q.role === "officer" || q.saw) && gap(q, me) < 30 && this.grid.sight(q.x, q.z, me.x, me.z));
      if (seen) {
        for (const c of this.cases) if (c.who === me.id && c.state !== "cold") know(this, c, me);
      }
      this.tell("dressed", { who: me.id, seen });
    }
    enter(me, c) {
      me.car = c.id;
      me.lastCar = c.id;
      if (!c.driver) this.stands(c, -1);
      c.driver = me.id;
      c.locked = false;
      for (const q of this.people) if (q.saw?.who === me.id && gap(q, me) < 35 && this.grid.sight(q.x, q.z, me.x, me.z)) q.saw.car = { color: c.color, model: c.model, plate: gap(q, me) < 12 ? c.plate : null };
      this.tell("entered", { who: me.id, car: c.id });
    }
    leave(me) {
      const c = this.car(me.car);
      if (!c) return;
      c.driver = null;
      me.car = null;
      this.stands(c, 1);
      const n = this.grid.nearest(c.x + Math.cos(c.a) * -1.6, c.z + Math.sin(c.a) * 1.6);
      if (n >= 0) {
        me.x = me.px = this.grid.x(n);
        me.z = me.pz = this.grid.z(n);
      }
      this.tell("left", { who: me.id, car: c.id, x: me.x, z: me.z });
    }
    forgetCar(c) {
      for (const k of this.cases) k.cars = k.cars.filter((q) => q.id !== c.id);
    }
    heard(at, radius, by) {
      for (const q of this.people) if (q.role === "civil" && gap(q, at) < radius && ["walk", "stand"].includes(q.does) && this.rnd() < 0.6) {
        q.does = "look";
        q.until = this.time + 2 + this.rnd() * 2;
        q.at = { x: at.x, z: at.z };
        if (by) q.eye = by.id;
      }
    }
    alarm(p, me, how) {
      const quick = kinds[p.kind].quick ?? 14;
      this.tell("alarm", { place: p.id, how });
      const c = openCase(this, me, { kind: "alarm", level: 2, at: p, delay: Math.max(0, quick * 0.5 + (acts[this.doing(me)?.act]?.lead ?? 0) + p.head) });
      c.place = p.id;
      if (how === "button" || kinds[p.kind].cam) know(this, c, me);
    }
    robbed(p, me, run) {
      const m = this.recall(p.id), k = kinds[p.kind];
      m.robbed = (m.robbed ?? 0) + 1;
      m.takenAt = this.time;
      m.scaredTill = this.time + this.set.shopRest * 60;
      if (run.act !== "burglary" || k.cam) (m.looks ?? (m.looks = [])).push({ top: me.top, bottom: me.bottom, hat: me.hat });
      if (!run.button && (run.act !== "burglary" || this.rnd() < 0.5)) this.later(6 + 6 * this.rnd(), "staffcall", { place: p.id, who: me.id, look: { top: me.top, bottom: me.bottom, hat: me.hat }, kind: run.act });
      this.tell("robbed", { place: p.id, who: me.id, act: run.act });
    }
    later(after2, what, data) {
      this.plans.push({ at: this.time + after2, what, data });
    }
    /** Tell the town about a crime your own game made up: town.crime(me, { kind: 'shooting', level: 4, sight: 60, noise: 90 }). */
    /**
     * @param {any} me
     * @param {{kind?:string,level?:number,sight?:number,noise?:number,x?:number,z?:number}} [options]
     */
    crime(me, { kind, level = 2, sight = 35, noise = 20, x = me.x, z = me.z } = {}) {
      this.tell("crime", { who: me.id, kind, x, z, level });
      notice(this, me, { kind, level, sight, noise, x, z, all: true });
    }
    /** Tell the town about a hard hit, for example from a crash in kimpact. `force` in kilonewtons. */
    impact(x, z, force, by) {
      impact(this, x, z, force, by);
    }
    ignite(x, z) {
      ignite(this, x, z);
    }
    hurt(who, amount, why) {
      if (!this.set.wounds) return;
      who.health = Math.max(0, who.health - amount);
      this.tell("hurt", { who: who.id, amount, health: who.health, why });
      if (who.role === "player" && who.health === 0) this.lost(who, "hospital");
    }
    saw(q, me, kind, level) {
      saw(this, q, me, kind, level);
    }
    react(q, me) {
      react(this, q, me);
    }
    // Arrested or badly hurt: the player loses what they carry and starts again at the station or the hospital.
    lost(me, where) {
      const p = where === "hospital" ? this.places.find((q) => q.kind === "hospital") ?? this.places.find((q) => kinds[q.kind].heals) : this.stations[0], fine = Math.round(Math.min(me.money, where === "hospital" ? 100 : 60 + me.money * 0.2)), taken = where === "police" ? me.loot.reduce((s, g) => s + g.value, 0) : 0;
      this.stop(me);
      if (me.car) this.leave(me);
      me.money -= fine;
      if (where === "police") me.loot = [];
      me.parcel = null;
      me.health = 100;
      me.held = 0;
      me.mask = false;
      for (const c of this.cases) if (c.who === me.id) {
        c.state = "cold";
        c.closed = true;
      }
      const far = p ? null : this.gates.map((n) => ({ x: this.grid.x(n), z: this.grid.z(n) })).sort((a, b) => gap(b, me) - gap(a, me))[0], to = p ? this.grid.nearest(p.x + (p.face?.[0] ?? 0) * 1.5, p.z + (p.face?.[1] ?? 0) * 1.5) : far ? this.grid.nearest(far.x, far.z) : -1;
      if (to >= 0) {
        me.x = me.px = this.grid.x(to);
        me.z = me.pz = this.grid.z(to);
      }
      this.pass(where === "hospital" ? 4 : 8);
      this.tell(where === "hospital" ? "patched" : "arrested", { who: me.id, fine, taken, x: me.x, z: me.z, moved: to >= 0 });
    }
    /** Lets hours go by at once. */
    pass(hours) {
      this.hour += hours;
      while (this.hour >= 24) {
        this.hour -= 24;
        this.day = (this.day + 1) % 7;
      }
      for (const m of Object.values(this.memory)) for (const k of ["takenAt", "scaredTill", "vaultAt"]) if (m[k] !== void 0) m[k] -= hours * 60 / this.set.minutesPerSecond;
    }
    /**
     * What the player can do here and now, nearest first. `ready` is false when something is missing, then `why` holds the code
     * (texts for all codes are in words.js). Draw the first few as prompts and call begin with the one that was chosen.
     */
    offers(me) {
      if (me.held > 0 || this.doing(me)) return [];
      const out2 = [], add = (id, act, target, at) => {
        const d = gap(me, at);
        if (d > act.reach) return;
        const ok = act.needs ? act.needs(this, me, target) : true;
        if (ok === null) return;
        out2.push({ act: id, id: `${id}:${target.id}`, target: target.id, x: at.x, z: at.z, d, ready: ok === true, why: ok === true ? null : ok, crime: !!act.crime });
      };
      for (const [id, act] of Object.entries(acts)) {
        if (this.off.has(id) || (act.drive ? false : me.car && id !== "getout")) continue;
        if (act.spots) {
          for (const s of act.spots(this, me)) add(id, act, s, s);
          continue;
        }
        for (const p of this.around(me, act.reach + 6)) if (act.anywhere || this.fits.has(p.id + "/" + id)) {
          const pump = act.drive && p.kind === "fuel" ? this.pumps.find((q) => q.place === p.id && !q.gone && gap(q, me) < act.reach) : null;
          add(id, act, p, pump ?? p);
        }
      }
      return out2.sort((a, b) => b.ready - a.ready || a.d - b.d);
    }
    doing(me) {
      return this.running.find((r) => r.who === me.id) ?? null;
    }
    begin(me, offer) {
      const o = typeof offer === "string" ? this.offers(me).find((q) => q.act === offer || q.id === offer) : offer, act = o && acts[o.act];
      if (!act || !this.offers(me).some((q) => q.id === o.id && q.ready)) return false;
      const target = this.target(o), run = { who: me.id, act: o.act, target: o.target, x: o.x, z: o.z, at: 0, takes: act.takes?.(target) ?? 1, pay: this.fits.get(o.target + "/" + o.act)?.pay ?? this.rules.money ?? 1, luck: this.rnd() };
      act.begin?.(this, me, target, run);
      this.running.push(run);
      this.tell("begin", { who: me.id, act: o.act, target: o.target, takes: run.takes });
      if (act.crime && act.armed) notice(this, me, { kind: act.crime, level: act.weight, sight: act.sight, noise: act.noise, x: me.x, z: me.z });
      return true;
    }
    target(o) {
      return this.byId.get(o.target) ?? this.who(o.target) ?? this.car(o.target) ?? this.stashes.find((s) => s.id === o.target);
    }
    stop(me) {
      const r = this.doing(me);
      if (!r) return;
      this.running.splice(this.running.indexOf(r), 1);
      const t = this.target(r);
      if (t && r.at > 0.5) acts[r.act].broke?.(this, me, t, r);
      this.tell("broke", { who: me.id, act: r.act, target: r.target });
    }
    stepActs(dt) {
      for (const r of [...this.running]) {
        const me = this.who(r.who), act = acts[r.act], t = this.target(r), moving = act.thing === "person" ? t : r;
        if (!me || !t || gap(me, moving) > act.reach * 1.35 + 0.4) {
          if (me) this.stop(me);
          continue;
        }
        r.at += dt;
        const out2 = act.tick?.(this, me, t, r);
        if (out2 === "broke") {
          this.stop(me);
          continue;
        }
        if (act.crime) notice(this, me, { kind: act.crime, level: act.weight, sight: act.sight, noise: 0, x: me.x, z: me.z, quiet: !act.armed });
        if (r.at >= r.takes && this.running.includes(r)) {
          this.running.splice(this.running.indexOf(r), 1);
          act.done?.(this, me, t, r);
          this.tell("done", { who: me.id, act: r.act, target: r.target });
        }
      }
    }
    /** Moves the town on. Call it every frame with the frame time in seconds. It works in fixed steps, so the frame rate changes nothing. */
    step(dt) {
      this.rest += Math.min(dt, 0.5);
      while (this.rest >= TICK - 1e-9) {
        this.rest -= TICK;
        this.tick(TICK);
      }
    }
    tick(dt) {
      this.time += dt;
      this.hour += dt * this.set.minutesPerSecond / 60;
      if (this.hour >= 24) {
        this.hour -= 24;
        this.day = (this.day + 1) % 7;
      }
      for (const me of this.players) {
        const c = this.car(me.car);
        if (c) {
          me.x = c.x;
          me.z = c.z;
          me.a = c.a;
        }
        const v = Math.hypot(me.x - me.px, me.z - me.pz) / dt;
        me.speed = v > 80 ? 0 : me.speed + (v - me.speed) * 0.5;
        if (me.speed < 1e-3) me.speed = 0;
        if (c) {
          c.v = me.speed;
          c.fuel = Math.max(0, c.fuel - me.speed * dt * 12e-5);
          this.unpaid(me, c);
          this.runOver(me, c);
        }
        me.px = me.x;
        me.pz = me.z;
      }
      for (const o of [this.people, this.cars]) for (const q of o) if (q.driver == null || o === this.people) {
        q.px = q.x;
        q.pz = q.z;
        q.pa = q.a;
      }
      {
        const due = this.plans.filter((p) => p.at <= this.time);
        if (due.length) {
          this.plans = this.plans.filter((p) => p.at > this.time);
          for (const p of due) this.happen(p);
        }
      }
      this.stepActs(dt);
      this.owners();
      crowd(this, dt);
      stepPeople(this, dt);
      stepPolice(this, dt);
      stepFire(this, dt);
    }
    // A resident managed by another plugin saw the incident. Capture appearance now,
    // since the suspect may have moved or changed clothes before the witness calls.
    witness(person, event, delay = 5) {
      const me = this.who(event.who);
      if (!me || !this.grid.sight(person.x, person.z, event.x, event.z)) return false;
      this.later(delay, "resident", {
        person: person.id,
        who: me.id,
        kind: event.kind,
        level: event.level ?? 1,
        x: event.x,
        z: event.z,
        top: me.top,
        bottom: me.bottom,
        hat: me.hat,
        face: !me.mask && gap(person, me) < 8
      });
      return true;
    }
    happen({ what, data }) {
      if (what === "resident") {
        const me = this.who(data.who);
        if (!me) return;
        const c = openCase(this, me, { kind: data.kind, level: data.level, at: data });
        know(this, c, data);
        if (data.face) c.face = true;
        c.witnesses++;
        this.tell("report", { case: c.id, by: "witness", person: data.person });
      }
      if (what === "staffcall") {
        const me = this.who(data.who), p = this.byId.get(data.place);
        if (!me) return;
        const c = openCase(this, me, { kind: data.kind, level: acts[data.kind].weight, at: p });
        c.place = p.id;
        know(this, c, data.look);
        this.tell("report", { case: c.id, by: "staff", place: p.id });
      }
      if (what === "spark") ignite(this, data.x, data.z, data.by, 0.8);
      if (what === "camera") {
        const me = this.who(data.who);
        if (me) {
          const c = openCase(this, me, { kind: data.kind, level: 1, at: data });
          if (data.car) c.cars.push(data.car);
          this.tell("report", { case: c.id, by: "camera" });
        }
      }
    }
    /** Whoever stands in front of a moving car goes down. The event `struck` tells your game to throw a body. */
    runOver(me, c) {
      if (me.speed < 3) return;
      const s = Math.sin(c.a), k = Math.cos(c.a), long = c.model === "Van" ? 3 : 2.4;
      for (const q of this.people) {
        const x = q.x - c.x, z = q.z - c.z;
        if (q.does === "down" || Math.abs(x) > 4 || Math.abs(z) > 4 || Math.abs(x * k - z * s) > 1.15 || Math.abs(x * s + z * k) > long) continue;
        q.does = "down";
        q.until = this.time + 6 + me.speed;
        q.call = null;
        q.way = null;
        this.hurt(q, Math.round(Math.min(100, me.speed * 5)), "car");
        this.tell("struck", { person: q.id, who: me.id, car: c.id, speed: me.speed });
        this.crime(me, { kind: "hit and run", level: 2, sight: 40, noise: 25 });
      }
    }
    // Driving off without paying: the camera at the pump has the plate.
    unpaid(me, c) {
      if (!c.bill) return;
      const p = this.byId.get(c.bill.place);
      if (gap(c, p) < 26) return;
      c.bill = null;
      c.hot = true;
      this.tell("crime", { who: me.id, kind: "fuel theft", x: c.x, z: c.z });
      this.later(8, "camera", { who: me.id, kind: "fuel theft", x: p.x, z: p.z, car: { id: c.id, color: c.color, model: c.model, plate: c.plate } });
    }
    // Owners come back to an empty space, and people feel for their wallet.
    owners() {
      for (const c of this.cars) if (c.ownerAt && c.ownerAt < this.time) {
        c.ownerAt = null;
        if (c.stolen && !c.hot) {
          c.hot = true;
          const me = this.who(c.driver) ?? this.players.find((p) => p.lastCar === c.id);
          if (me) {
            const k = openCase(this, me, { kind: "car theft", level: 1, at: c.lostAt ?? c });
            k.cars.push({ id: c.id, color: c.color, model: c.model, plate: c.plate });
            this.tell("report", { case: k.id, by: "owner", car: c.id });
          }
        }
      }
      for (const q of this.people) if (q.missedAt && q.missedAt < this.time) {
        q.missedAt = null;
        const me = this.players.find((p) => gap(p, q) < 9 && this.grid.sight(p.x, p.z, q.x, q.z));
        if (me) {
          saw(this, q, me, "theft", 1);
          react(this, q, me);
        } else this.tell("missed", { person: q.id });
      }
    }
    /** Position between two steps, for smooth drawing: people and cars move ten times a second. */
    shown(o) {
      const k = this.rest / TICK;
      return { x: o.px + (o.x - o.px) * k, z: o.pz + (o.z - o.pz) * k, a: (o.pa ?? o.a) + (turnTo(o.pa ?? o.a, o.a, 9) - (o.pa ?? o.a)) * k, y: this.grid.height(o.x, o.z) };
    }
    links() {
      return links(this.plan, this.places);
    }
    isIn(p, o) {
      return p.ring ? inside(p.ring, o.x, o.z) : gap(p, o) < 12;
    }
    /** Everything needed to go on later, as plain data. The map and the rules are not in it. */
    save() {
      const o = { version: 1 };
      for (const k of kept) o[k] = this[k];
      return JSON.parse(JSON.stringify(o));
    }
    load(o) {
      if (o?.version !== 1) throw new Error("This saved game is from another version");
      const c = JSON.parse(JSON.stringify(o));
      for (const k of kept) this[k] = c[k];
      this.grid.busy.fill(0);
      for (const q of this.cars) if (!q.driver) this.stands(q, 1);
      return this;
    }
  };
  var kept = ["seed", "time", "rest", "hour", "day", "last", "players", "people", "cars", "units", "cases", "fires", "spills", "pumps", "stashes", "memory", "running", "plans", "patrolAt", "crowdAt", "fireCall"];

  // web/words.js
  var words2 = {
    en: {
      acts: { robbery: "Rob the place", vault: "Break the safe", burglary: "Break in", cartheft: "Steal this car", getin: "Get in", getout: "Get out", pickpocket: "Pick a pocket", hush: "Stop the call", turncoat: "Turn your jacket inside out", newclothes: "Buy other clothes", respray: "New paint and plates", sell: "Sell stolen goods", stash: "Hide the loot", unstash: "Take the loot back", refuel: "Fill up", pay: "Pay for the fuel", courier: "Take a parcel", handover: "Hand over the parcel", heal: "Get patched up" },
      kinds: { shop: "shop", supermarket: "supermarket", convenience: "corner shop", clothes: "clothes shop", electronics: "electronics shop", jeweller: "jeweller", pharmacy: "pharmacy", bakery: "bakery", hardware: "hardware shop", hairdresser: "hairdresser", laundry: "laundry", pawn: "second-hand shop", bank: "bank", exchange: "currency exchange", atm: "cash machine", fuel: "petrol station", garage: "car workshop", bar: "bar", club: "club", restaurant: "restaurant", cafe: "caf\xE9", hotel: "hotel", office: "office", warehouse: "warehouse", home: "flats", police: "police station", fire_station: "fire station", hospital: "hospital", clinic: "clinic", school: "school", church: "church", culture: "culture and sport", townhall: "town hall", parking: "car park", station: "station", bus_stop: "bus stop", square: "square", market: "market", park: "park", alley: "alley", yard: "courtyard" },
      why: { closed: "closed now", open: "still open", broke: "not enough money", nothing: "nothing to sell", watched: "police are watching", scared: "closed after a robbery", emptied: "already emptied", full: "the tank is full", busy: "your hands are full", nocar: "needs a car", oncar: "not from a car" },
      news: { alarm: "The alarm is ringing", button: "The clerk pressed the silent alarm", noticed: "Somebody saw that", call: "A witness is calling the police", hushed: "The witness hung up", dispatch: "A patrol is on its way", fire: "The fire brigade is on its way", spotted: "The police can see you", lost: "They lost you and start searching", gone: "They stopped searching but keep your description", cold: "The case has gone cold", arrested: "Arrested. Fine {sum}", patched: "Hospital. Bill {sum}", resprayed: "New paint, new plates", bill: "To pay: {sum}. Or drive off", leak: "Fuel is leaking from the pump", burning: "Something is on fire", fireout: "The fire is out", missed: "Somebody misses their wallet", stashed: "Loot hidden", struck: "Somebody was run over", parcel: "Take the parcel here: {place}. Pay {sum}", dressed: "You look different now", watched: "They saw you change", owner: "The owner reported the car stolen", camera: "A camera has the number plate", staff: "The clerk described you" },
      slip: { clean: "The police know nothing", sent: "A patrol is coming", chase: "They see you", search: "They search for you", wanted: "They have your description", same: "You look the same", alike: "A little alike", other: "You look different", carknown: "They know this car", carnew: "They do not know this car", nolook: "No description", left: "{s} s left", hide: "Get out of their sight", away: "Walk away calmly", noplate: "no plate", loot: "loot worth {sum}", stop: "Stop" }
    },
    pl: {
      acts: { robbery: "Napadnij", vault: "Rozbij sejf", burglary: "W\u0142am si\u0119", cartheft: "Ukradnij auto", getin: "Wsi\u0105d\u017A", getout: "Wysi\u0105d\u017A", pickpocket: "Wyci\u0105gnij portfel", hush: "Przerwij telefon", turncoat: "Wywr\xF3\u0107 kurtk\u0119 na lew\u0105 stron\u0119", newclothes: "Kup inne ubranie", respray: "Nowy lakier i tablice", sell: "Sprzedaj \u0142up", stash: "Schowaj \u0142up", unstash: "Zabierz \u0142up", refuel: "Zatankuj", pay: "Zap\u0142a\u0107 za paliwo", courier: "We\u017A paczk\u0119", handover: "Oddaj paczk\u0119", heal: "Opatrz rany" },
      kinds: { shop: "sklep", supermarket: "supermarket", convenience: "sklep osiedlowy", clothes: "sklep z ubraniami", electronics: "elektronika", jeweller: "jubiler", pharmacy: "apteka", bakery: "piekarnia", hardware: "sklep budowlany", hairdresser: "fryzjer", laundry: "pralnia", pawn: "komis", bank: "bank", exchange: "kantor", atm: "bankomat", fuel: "stacja paliw", garage: "warsztat", bar: "bar", club: "klub", restaurant: "restauracja", cafe: "kawiarnia", hotel: "hotel", office: "biuro", warehouse: "magazyn", home: "mieszkania", police: "komisariat", fire_station: "stra\u017C po\u017Carna", hospital: "szpital", clinic: "przychodnia", school: "szko\u0142a", church: "ko\u015Bci\xF3\u0142", culture: "kultura i sport", townhall: "urz\u0105d", parking: "parking", station: "dworzec", bus_stop: "przystanek", square: "plac", market: "targ", park: "park", alley: "uliczka", yard: "podw\xF3rko" },
      why: { closed: "teraz zamkni\u0119te", open: "jeszcze otwarte", broke: "za ma\u0142o pieni\u0119dzy", nothing: "nie ma czego sprzeda\u0107", watched: "patrzy policja", scared: "zamkni\u0119te po napadzie", emptied: "ju\u017C opr\xF3\u017Cnione", full: "bak jest pe\u0142ny", busy: "masz zaj\u0119te r\u0119ce", nocar: "potrzebne auto", oncar: "nie z auta" },
      news: { alarm: "Wyje alarm", button: "Sprzedawca wcisn\u0105\u0142 cichy alarm", noticed: "Kto\u015B to widzia\u0142", call: "\u015Awiadek dzwoni na policj\u0119", hushed: "\u015Awiadek od\u0142o\u017Cy\u0142 telefon", dispatch: "Wyjecha\u0142 patrol", fire: "Jedzie stra\u017C po\u017Carna", spotted: "Policja ci\u0119 widzi", lost: "Zgubili ci\u0119. Teraz szukaj\u0105", gone: "Przestali szuka\u0107, ale rysopis zosta\u0142", cold: "Sprawa ucich\u0142a", arrested: "Zatrzymanie. Grzywna {sum}", patched: "Szpital. Rachunek {sum}", resprayed: "Nowy lakier, nowe tablice", bill: "Do zap\u0142aty {sum}. Albo gaz do dechy", leak: "Z dystrybutora leje si\u0119 paliwo", burning: "Pali si\u0119", fireout: "Stra\u017Cacy ugasili ogie\u0144", missed: "Kto\u015B zauwa\u017Cy\u0142 brak portfela", stashed: "\u0141up schowany", struck: "Potr\u0105cony cz\u0142owiek le\u017Cy na ulicy", parcel: "Zanie\u015B paczk\u0119: {place}. Zap\u0142ata {sum}", dressed: "Wygl\u0105dasz inaczej", watched: "Widzieli, jak si\u0119 przebierasz", owner: "W\u0142a\u015Bciciel zg\u0142osi\u0142 kradzie\u017C auta", camera: "Kamera zapisa\u0142a tablice", staff: "Sprzedawca poda\u0142 tw\xF3j rysopis" },
      slip: { clean: "Policja nic nie wie", sent: "Patrol jedzie", chase: "Widz\u0105 ci\u0119", search: "Szukaj\u0105 ci\u0119", wanted: "Maj\u0105 rysopis", same: "Wygl\u0105dasz tak samo", alike: "Troch\u0119 podobnie", other: "Wygl\u0105dasz inaczej", carknown: "Znaj\u0105 to auto", carnew: "Nie znaj\u0105 tego auta", nolook: "Bez rysopisu", left: "Jeszcze {s} s", hide: "Zniknij im z oczu", away: "Odejd\u017A spokojnie", noplate: "bez tablic", loot: "\u0142up za {sum}", stop: "Przerwij" }
    }
  };
  var say = (lang, group, key) => words2[lang]?.[group]?.[key] ?? words2.en[group]?.[key] ?? key;

  // web/traffic.js
  function route({ line, width = 6, speedKph = 40, stops = [], lights = [] }, reverse) {
    const path = reverse ? [...line].reverse() : line, parts = [];
    let length = 0;
    for (let i = 1; i < path.length; i++) {
      const [x, y, z] = path[i - 1], [a, b, c] = path[i], size = Math.hypot(a - x, c - z);
      if (size < 0.01) continue;
      parts.push({ x, y, z, at: length, dx: (a - x) / size, dy: (b - y) / size, dz: (c - z) / size });
      length += size;
    }
    if (!length) throw Error("Empty road");
    return {
      parts,
      length,
      limit: Math.min(33, Math.max(3, (Number(speedKph) || 40) / 3.6)),
      offset: Math.min(1.7, width / 4),
      stops,
      lights
    };
  }
  function locate(car, lane) {
    const seg = lane.parts.findLast((s) => s.at <= car.at), { x, y, z, dx, dy, dz } = seg;
    const d = car.at - seg.at;
    Object.assign(car, {
      x: x + dx * d - dz * lane.offset,
      y: y + dy * d,
      z: z + dz * d + dx * lane.offset,
      angle: Math.atan2(-dx, -dz),
      vx: dx * car.speed,
      vz: dz * car.speed
    });
  }
  var Traffic = class {
    constructor(roads, { spacing = 50, max = 100 } = {}) {
      this.time = 0;
      this.lanes = [];
      this.cars = [];
      for (const road of roads) {
        if (road.foot || road.line.length < 2 || this.cars.length >= max) continue;
        const first = road.line[0], last = road.line.at(-1);
        if (Math.hypot(first[0] - last[0], first[2] - last[2]) > 0.01) continue;
        for (const reverse of road.oneway ? [false] : [false, true]) {
          const lane = route(road, reverse), index = this.lanes.push(lane) - 1;
          const n = Math.min(max - this.cars.length, Math.floor(lane.length / Math.max(9, spacing)));
          for (let i = 0; i < n; i++) {
            const car = {
              lane: index,
              at: (i + 0.45) * lane.length / n,
              speed: 0,
              waiting: 0,
              stop: -1,
              type: road.service ?? "car"
            };
            locate(car, lane);
            this.cars.push(car);
          }
        }
      }
    }
    step(dt, walkers = []) {
      this.time += dt;
      let first = 0;
      for (let i = 0; i < this.cars.length; i++) {
        const c = this.cars[i], lane = this.lanes[c.lane], wrap = (d) => (d + lane.length) % lane.length;
        if (this.cars[i - 1]?.lane !== c.lane) first = i;
        const lead = this.cars[i + 1]?.lane === c.lane ? this.cars[i + 1] : this.cars[first];
        let gap2 = lead === c ? Infinity : wrap(lead.at - c.at) - 5.8;
        for (const light of lane.lights)
          if ((this.time + (light.phase ?? 0)) % 20 < 9) gap2 = Math.min(gap2, wrap(light.at - c.at));
        if (c.stop >= 0 && wrap(c.at - lane.stops[c.stop]) > 5 && wrap(lane.stops[c.stop] - c.at) > 5) c.stop = -1;
        for (let j = 0; j < lane.stops.length; j++) {
          if (c.stop === j) continue;
          const d = wrap(lane.stops[j] - c.at);
          gap2 = Math.min(gap2, d);
          if (d < 0.2) {
            c.waiting = 4;
            c.stop = j;
          }
        }
        const dx = -Math.sin(c.angle), dz = -Math.cos(c.angle);
        for (const p of walkers) {
          const x = p.x - c.x, z = p.z - c.z, along = x * dx + z * dz;
          if (along > 0 && Math.abs(z * dx - x * dz) < 1.45) gap2 = Math.min(gap2, along - 3.1);
        }
        c.waiting = Math.max(0, c.waiting - dt);
        const target = c.waiting ? 0 : Math.min(lane.limit, Math.sqrt(Math.max(0, 7 * gap2)));
        c.speed = Math.max(0, Math.min(c.speed + 2.2 * dt, Math.max(target, c.speed - 6 * dt), gap2 / dt));
        c.at = wrap(c.at + c.speed * dt);
        locate(c, lane);
      }
    }
    save() {
      return structuredClone({ time: this.time, cars: this.cars });
    }
    load(data) {
      if (data.cars.some((c) => !this.lanes[c.lane])) throw Error("Roads changed");
      this.time = data.time;
      this.cars = structuredClone(data.cars);
    }
  };

  // web/jobs.js
  var jobs = {
    courier: ["Odbierz paczk\u0119", "Dor\u0119cz przesy\u0142k\u0119"],
    taxi: ["Zabierz pasa\u017Cera", "Dowie\u017A pasa\u017Cera"],
    tow: ["Odbierz zg\u0142oszenie", "Odstaw auto do warsztatu"],
    bus: ["Pocz\u0105tek kursu", "Przystanek", "P\u0119tla"],
    wash: ["Odbierz klucze", "Umyj auto", "Oddaj klucze"],
    market: ["Odbierz towar", "Rozstaw stoisko"],
    pitch: ["Odbierz sprz\u0119t", "Dostarcz pi\u0142ki"],
    garden: ["Odbierz sadzonki", "Posad\u017A drzewa"]
  };
  var Shift = class {
    constructor(town) {
      this.town = town;
      this.done = 0;
      this.active = null;
    }
    begin(kind, from, stops) {
      if (this.active || !Object.hasOwn(jobs, kind) || jobs[kind].length !== stops.length) return false;
      const points = [];
      for (const target of stops) {
        const p = this.town.places.find((p2) => p2.id === target && !p2.squares);
        if (!p || !this.town.grid.path(from, p, "walk", 3e4)?.length) return false;
        points.push({ id: p.id, x: p.x, z: p.z });
        from = p;
      }
      this.active = { kind, points, index: 0 };
      return true;
    }
    target() {
      const a = this.active;
      if (!a) return null;
      return { ...a.points[a.index], label: jobs[a.kind][a.index] };
    }
    act(player) {
      const t = this.target();
      if (!t || Math.hypot(player.x - t.x, player.z - t.z) > 3 || !this.town.grid.sight(player.x, player.z, t.x, t.z))
        return false;
      const a = this.active;
      if (++a.index === a.points.length) {
        this.active = null;
        this.done++;
        this.town.earn(player, 15 + 5 * a.points.length, a.kind);
        this.town.tell("delivery", { who: player.id, kind: a.kind, place: t.id });
      }
      return true;
    }
    save() {
      return structuredClone({ active: this.active, done: this.done });
    }
    load(data) {
      this.active = structuredClone(data.active);
      this.done = data.done;
    }
  };

  // web/peer.js
  function pair() {
    let connection, channel, last = 0, remote = null, localChannel = null, transport = null;
    function receive(data, source) {
      if (typeof data !== "string" || data.length > 180) return;
      try {
        const values = JSON.parse(data);
        if (!Array.isArray(values) || values.length !== 5 || !values.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6))
          return;
        const [x, z, angle, speed, phase] = values;
        remote = { x, z, angle, speed, phase };
        last = performance.now();
        transport = source;
      } catch {
      }
    }
    function bind(c) {
      channel = c;
      c.onmessage = ({ data }) => receive(data, "webrtc");
    }
    function connect() {
      if (!connection) {
        connection = new RTCPeerConnection({ iceServers: [] });
        connection.ondatachannel = (e) => bind(e.channel);
      }
      return connection;
    }
    function sameBrowser(id) {
      if (typeof id !== "string" || !/^[a-f0-9]{32}$/.test(id)) throw Error("Invalid local room");
      localChannel?.close();
      localChannel = new BroadcastChannel("ruckus-" + id);
      localChannel.onmessage = ({ data }) => receive(data, "tabs");
    }
    async function local(desc) {
      await connection.setLocalDescription(desc);
      if (connection.iceGatheringState !== "complete")
        await new Promise((resolve) => {
          const done = () => {
            clearTimeout(timer);
            connection.onicegatheringstatechange = null;
            resolve();
          };
          const timer = setTimeout(done, 4e3);
          connection.onicegatheringstatechange = () => {
            if (connection.iceGatheringState === "complete") done();
          };
        });
      return JSON.stringify(connection.localDescription);
    }
    return {
      tabs() {
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
        sameBrowser(id);
        return JSON.stringify({ type: "tabs", id });
      },
      async offer() {
        bind(connect().createDataChannel("street", { ordered: false, maxRetransmits: 0 }));
        return local(await connection.createOffer());
      },
      async accept(text) {
        const d = JSON.parse(text);
        if (d.type === "tabs") {
          sameBrowser(d.id);
          return "";
        }
        if (!["offer", "answer"].includes(d.type) || typeof d.sdp !== "string" || d.sdp.length > 2e4)
          throw Error("Invalid invitation");
        await connect().setRemoteDescription({ type: d.type, sdp: d.sdp });
        return d.type === "offer" ? local(await connection.createAnswer()) : "";
      },
      send(p) {
        const data = JSON.stringify([p.x, p.z, p.a, p.speed, p.phase]);
        if (localChannel) localChannel.postMessage(data);
        else if (channel?.readyState === "open" && channel.bufferedAmount < 2048) channel.send(data);
      },
      guests() {
        return remote && performance.now() - last < 2e3 ? [remote] : [];
      },
      get transport() {
        return remote && performance.now() - last < 2e3 ? transport : null;
      },
      close() {
        connection?.close();
        localChannel?.close();
        localChannel = null;
        remote = null;
      }
    };
  }

  // web/lanes.js
  function solidTraffic(traffic, physics, { radius = 65 } = {}) {
    const live = /* @__PURE__ */ new Map(), { R, world } = physics;
    function release(i) {
      const { body, collider } = live.get(i);
      physics.forget(collider);
      world.removeRigidBody(body);
      live.delete(i);
    }
    return {
      step(eye) {
        traffic.cars.forEach((c, i) => {
          const d = (eye.x - c.x) ** 2 + (eye.z - c.z) ** 2;
          if (d > radius ** 2) {
            if (live.has(i) && d > (radius + 6) ** 2) release(i);
            return;
          }
          const p = { x: c.x, y: c.y + 0.7, z: c.z }, q = { x: 0, y: Math.sin(c.angle / 2), z: 0, w: Math.cos(c.angle / 2) };
          if (!live.has(i)) {
            const body = world.createRigidBody(
              R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q)
            );
            const collider = physics.describe(world.createCollider(R.ColliderDesc.cuboid(0.89, 0.64, 2.1), body), {
              surface: "Metal"
            });
            live.set(i, { body, collider });
          } else {
            const { body } = live.get(i);
            body.setNextKinematicTranslation(p);
            body.setNextKinematicRotation(q);
          }
        });
      },
      dispose() {
        for (const i of live.keys()) release(i);
      }
    };
  }

  // web/host.js
  var does = (q) => q.role === "officer" ? "officer" : q.does;
  var Host = class {
    constructor(town, options = "{}") {
      const o = JSON.parse(options), file = JSON.parse(town);
      this.lang = o.lang ?? "en";
      this.heard = [];
      this.town = new Town({ ...file, ...o, study: o.rules ? null : file.study, rules: { ...file.rules, ...o.rules } });
      this.town.on("*", (e) => {
        const { name, time, ...rest } = e;
        this.heard.push({ name, time, x: e.x ?? 0, z: e.z ?? 0, data: JSON.stringify(rest) });
      });
      if (o.cars) this.town.parkCars(o.cars);
    }
    addPlayer(x, z) {
      return this.town.addPlayer({ x, z }).id;
    }
    addCar(x, z, a, model, color) {
      return this.town.addCar({ x, z, a, model, color }).id;
    }
    move(id, x, z, a) {
      const o = this.town.who(id), c = this.town.car(o?.car) ?? this.town.car(id) ?? o;
      if (c) {
        c.x = x;
        c.z = z;
        c.a = a;
      }
    }
    step(dt) {
      this.town.step(dt);
    }
    people() {
      const t = this.town;
      return t.people.map((q) => {
        const s = t.shown(q);
        return {
          id: q.id,
          does: does(q),
          x: s.x,
          y: s.y,
          z: s.z,
          a: s.a,
          speed: q.speed,
          top: q.top,
          bottom: q.bottom,
          tall: q.tall ?? 1.75
        };
      });
    }
    cars() {
      const t = this.town;
      return t.cars.map((c) => {
        const s = t.shown(c);
        return {
          id: c.id,
          does: c.wreck ? "wreck" : c.siren > t.time ? "alarm" : c.role,
          x: s.x,
          y: s.y,
          z: s.z,
          a: s.a,
          speed: c.v,
          top: c.color,
          bottom: c.model,
          tall: 1.5
        };
      });
    }
    fires() {
      return this.town.fires.map((f) => ({
        id: f.id,
        does: "fire",
        x: f.x,
        y: this.town.grid.height(f.x, f.z),
        z: f.z,
        a: 0,
        speed: f.size,
        top: "",
        bottom: "",
        tall: f.size
      }));
    }
    offers(id) {
      const t = this.town, me = t.who(id);
      return me ? t.offers(me).map((o) => ({
        id: o.id,
        text: say(this.lang, "acts", o.act) + (o.ready ? "" : ` (${say(this.lang, "why", o.why)})`),
        ready: o.ready,
        x: o.x,
        z: o.z
      })) : [];
    }
    begin(id, offer) {
      const me = this.town.who(id);
      return !!me && this.town.begin(me, offer);
    }
    stop(id) {
      const me = this.town.who(id);
      if (me) this.town.stop(me);
    }
    status(id) {
      const t = this.town, me = t.who(id), r = t.doing(me), c = t.wantedBy(me);
      return {
        x: me.x,
        z: me.z,
        money: me.money,
        health: me.health,
        heat: t.heat(me),
        search: c?.state ?? "",
        car: me.car ?? "",
        doing: r?.act ?? "",
        part: r ? r.at / r.takes : 0,
        hour: t.hour
      };
    }
    crime(id, kind, level, sight, noise) {
      const me = this.town.who(id);
      if (me) this.town.crime(me, { kind, level, sight, noise });
    }
    impact(x, z, force, by) {
      this.town.impact(x, z, force, by || null);
    }
    events() {
      const e = this.heard;
      this.heard = [];
      return e;
    }
    save() {
      return JSON.stringify(this.town.save());
    }
    load(text) {
      this.town.load(JSON.parse(text));
      this.heard.length = 0;
    }
  };
  return __toCommonJS(bundle_exports);
})();
