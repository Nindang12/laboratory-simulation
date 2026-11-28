import type { CustomLabParams, DeviceType, LabItem, LabWire, SimulationOutput, SimWarning, TerminalSpec } from '../../../core/types/lab';

export interface DeviceMetaSpec {
  name: string;
  category: 'power' | 'load' | 'meter' | 'magnetic';
  pre: string;
  w: number;
  h: number;
  R?: number;
  init: Partial<LabItem>;
  terms: (it: LabItem) => TerminalSpec[];
}

export const METER_SPEC = {
  amm: {
    u: 'A' as const,
    ranges: [0.6, 10],
    major: [0.2, 2],
    minor: [0.02, 0.2],
    lab: ['−', '0,6', '10'],
    name: 'Ampe kế',
  },
  vol: {
    u: 'V' as const,
    ranges: [3, 30],
    major: [1, 10],
    minor: [0.1, 1],
    lab: ['−', '3', '30'],
    name: 'Vôn kế',
  },
};

export const DEVICE_SPECS: Record<DeviceType, DeviceMetaSpec> = {
  pin: {
    name: 'Nguồn Pin DC',
    category: 'power',
    pre: 'Pin ',
    w: 150,
    h: 54,
    init: { flip: false },
    terms: (it) => [
      { k: 'l', x: 10, y: 27, col: it.flip ? 'red' : 'black', lab: it.flip ? '+' : '−' },
      { k: 'r', x: 140, y: 27, col: it.flip ? 'black' : 'red', lab: it.flip ? '−' : '+' },
    ],
  },
  sw: {
    name: 'Công tắc K',
    category: 'power',
    pre: 'K',
    w: 106,
    h: 54,
    init: { closed: false },
    terms: () => [
      { k: 'a', x: 14, y: 36, col: 'black' },
      { k: 'b', x: 92, y: 36, col: 'black' },
    ],
  },
  bulb: {
    name: 'Bóng đèn dây tóc',
    category: 'load',
    pre: 'Đ',
    w: 114,
    h: 64,
    init: { R: 10 },
    terms: () => [
      { k: 'a', x: 12, y: 36, col: 'black' },
      { k: 'b', x: 102, y: 36, col: 'red' },
    ],
  },
  res: {
    name: 'Điện trở vòng màu',
    category: 'load',
    pre: 'R',
    w: 114,
    h: 64,
    init: { R: 10 },
    terms: () => [
      { k: 'a', x: 12, y: 36, col: 'black' },
      { k: 'b', x: 102, y: 36, col: 'red' },
    ],
  },
  dayR: {
    name: 'Biến trở con chạy (100 cm)',
    category: 'load',
    pre: 'Dây',
    w: 270,
    h: 86,
    init: { pos: 20 },
    terms: (it) => [
      { k: 'a', x: 12, y: 68, col: 'black', lab: 'A' },
      { k: 'c', x: 20 + (it.pos ?? 20) * 2.3, y: 68, col: 'red', lab: 'C' },
      { k: 'b', x: 258, y: 68, col: 'black', lab: 'B' },
    ],
  },
  amm: {
    name: 'Ampe kế',
    category: 'meter',
    pre: 'A',
    w: 144,
    h: 154,
    init: { nf: 0, range: null },
    terms: () => [
      { k: 'n', x: 26, y: 140, col: 'black', lab: '−' },
      { k: 'p1', x: 72, y: 140, col: 'red', lab: '0,6' },
      { k: 'p2', x: 118, y: 140, col: 'red', lab: '10' },
    ],
  },
  vol: {
    name: 'Vôn kế',
    category: 'meter',
    pre: 'V',
    w: 144,
    h: 154,
    init: { nf: 0, range: null },
    terms: () => [
      { k: 'n', x: 26, y: 140, col: 'black', lab: '−' },
      { k: 'p1', x: 72, y: 140, col: 'red', lab: '3' },
      { k: 'p2', x: 118, y: 140, col: 'red', lab: '30' },
    ],
  },
  coil: {
    name: 'Ống dây từ trường',
    category: 'magnetic',
    pre: 'Cuộn ',
    w: 210,
    h: 92,
    R: 2,
    init: { core: false, turns: 8 },
    terms: () => [
      { k: 'a', x: 10, y: 64, col: 'black', lab: 'A' },
      { k: 'b', x: 200, y: 64, col: 'black', lab: 'B' },
    ],
  },
  eCore: {
    name: 'Cuộn dây lõi sắt',
    category: 'magnetic',
    pre: 'Lõi điện từ',
    w: 130,
    h: 160,
    R: 2,
    init: { turns: 8 },
    terms: () => [
      { k: 'a', x: 18, y: 145, col: 'black', lab: 'A' },
      { k: 'b', x: 112, y: 145, col: 'black', lab: 'B' },
    ],
  },
  uMag: {
    name: 'Nam châm chữ U',
    category: 'magnetic',
    pre: 'Nam châm U',
    w: 250,
    h: 220,
    init: { flip: false },
    terms: () => [],
  },
  compass: {
    name: 'La bàn từ',
    category: 'magnetic',
    pre: 'L',
    w: 64,
    h: 64,
    init: { ang: -Math.PI / 2 },
    terms: () => [],
  },
  bar: {
    name: 'Nam châm xe lăn',
    category: 'magnetic',
    pre: 'NC',
    w: 144,
    h: 82,
    init: { flip: false },
    terms: () => [],
  },
  kit: {
    name: 'Khung lực từ U + dây',
    category: 'magnetic',
    pre: 'Khung từ',
    w: 250,
    h: 190,
    R: 0.5,
    init: { flip: false, dy: 0 },
    terms: () => [
      { k: 'a', x: 50, y: 166, col: 'black', lab: 'A' },
      { k: 'b', x: 200, y: 166, col: 'red', lab: 'B' },
    ],
  },
  railMotor: {
    name: 'Thanh dẫn trượt trên ray',
    category: 'magnetic',
    pre: 'Thanh trượt',
    w: 450,
    h: 210,
    R: 2,
    init: { flip: false, pos: 310 },
    terms: () => [
      { k: 'a', x: 26, y: 82, col: 'red', lab: 'A' },
      { k: 'b', x: 26, y: 148, col: 'black', lab: 'B' },
    ],
  },
};

export function fmtNum(x: number | null | undefined, d = 2): string {
  if (x == null || Number.isNaN(x)) return '—';
  let s = Number(x).toFixed(d);
  if (/^-0(\.0+)?$/.test(s)) s = s.slice(1);
  return s.replace('.', ',');
}

export function getTermList(it: LabItem): TerminalSpec[] {
  return DEVICE_SPECS[it.type].terms(it);
}

export function getLabelOf(it: LabItem): string {
  if (it.label !== undefined && it.label.trim() !== '') return it.label;
  return it.tag || DEVICE_SPECS[it.type].name;
}

export function solveCircuit(
  items: LabItem[],
  wires: LabWire[],
  params: CustomLabParams,
  noiseEnabled = false
): SimulationOutput {
  const par: Record<string, string> = {};
  const find = (x: string): string => {
    if (par[x] === undefined) par[x] = x;
    while (par[x] !== x) {
      par[x] = par[par[x]];
      x = par[x];
    }
    return x;
  };
  const uni = (a: string, b: string) => {
    par[find(a)] = find(b);
  };

  const wired = new Set<string>();
  wires.forEach((w) => {
    uni(w.a, w.b);
    wired.add(w.a);
    wired.add(w.b);
  });

  items.forEach((it) =>
    getTermList(it).forEach((t) => {
      find(`${it.id}:${t.k}`);
    })
  );

  items.forEach((it) => {
    if (it.type === 'amm' || it.type === 'vol') {
      uni(`${it.id}:p1`, `${it.id}:p2`);
    }
    if (it.type === 'sw' && it.closed) {
      uni(`${it.id}:a`, `${it.id}:b`);
    }
  });

  const idx: Record<string, number> = {};
  let n = 0;
  Object.keys(par).forEach((k) => {
    const r = find(k);
    if (idx[r] === undefined) idx[r] = n++;
  });

  if (n === 0) {
    return { res: {}, warn: [], wired, nodeVoltages: {} };
  }

  const nd = (id: number, k: string) => idx[find(`${id}:${k}`)];
  const G = Array.from({ length: n }, () => new Float64Array(n));
  const b = new Float64Array(n);
  const addConductance = (i: number, j: number, v: number) => {
    G[i][i] += v;
    G[j][j] += v;
    G[i][j] -= v;
    G[j][i] -= v;
  };

  const E = params.voltage || 9;
  const R0 = params.wireR || 0.25;
  const rb = 0.3;

  interface ElementRecord {
    it: LabItem;
    p?: number;
    m?: number;
    a?: number;
    c?: number;
    e?: number;
    R?: number;
    R1?: number;
    R2?: number;
    rg?: number;
  }

  const els: ElementRecord[] = [];

  items.forEach((it) => {
    const id = it.id;
    if (it.type === 'pin') {
      const p = nd(id, it.flip ? 'l' : 'r');
      const m = nd(id, it.flip ? 'r' : 'l');
      addConductance(p, m, 1 / rb);
      b[p] += E / rb;
      b[m] -= E / rb;
      els.push({ it, p, m });
    } else if (it.type === 'bulb' || it.type === 'res') {
      const a = nd(id, 'a');
      const c = nd(id, 'b');
      const R = it.R || 10;
      addConductance(a, c, 1 / R);
      els.push({ it, a, c, R });
    } else if (
      it.type === 'coil' ||
      it.type === 'eCore' ||
      it.type === 'kit' ||
      it.type === 'railMotor'
    ) {
      const a = nd(id, 'a');
      const c = nd(id, 'b');
      const R = DEVICE_SPECS[it.type].R || 2;
      addConductance(a, c, 1 / R);
      els.push({ it, a, c, R });
    } else if (it.type === 'dayR') {
      const a = nd(id, 'a');
      const c = nd(id, 'c');
      const e = nd(id, 'b');
      const pos = it.pos ?? 20;
      const R1 = Math.max(0.005, R0 * pos);
      const R2 = Math.max(0.005, R0 * (100 - pos));
      addConductance(a, c, 1 / R1);
      addConductance(c, e, 1 / R2);
      els.push({ it, a, c, e, R1, R2 });
    } else if (it.type === 'amm') {
      const p = nd(id, 'p1');
      const m = nd(id, 'n');
      const connected = wired.has(`${id}:p1`) || wired.has(`${id}:p2`);
      const rg = connected ? (it.range === 1 ? 1 : 0) : -1;
      const R = rg === 1 ? 0.05 : 0.1;
      addConductance(p, m, 1 / R);
      els.push({ it, p, m, R, rg });
    } else if (it.type === 'vol') {
      const p = nd(id, 'p1');
      const m = nd(id, 'n');
      const connected = wired.has(`${id}:p1`) || wired.has(`${id}:p2`);
      const rg = connected ? (it.range === 1 ? 1 : 0) : -1;
      const R = rg === 1 ? 15000 : 3000;
      addConductance(p, m, 1 / R);
      els.push({ it, p, m, R, rg });
    }
  });

  for (let i = 0; i < n; i++) G[i][i] += 1e-9;

  // Gaussian elimination with partial pivoting
  const A = G.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    }
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c];
    if (Math.abs(d) < 1e-15) continue;
    for (let r = c + 1; r < n; r++) {
      const m = A[r][c] / d;
      if (m) {
        for (let k = c; k <= n; k++) A[r][k] -= m * A[c][k];
      }
    }
  }

  const V = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = A[r][n];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * V[k];
    V[r] = Math.abs(A[r][r]) < 1e-15 ? 0 : s / A[r][r];
  }

  // Normalize reference node minimum voltage to 0V for intuitive probing
  let minV = Infinity;
  for (let i = 0; i < n; i++) {
    if (V[i] < minV) minV = V[i];
  }
  if (Number.isFinite(minV)) {
    for (let i = 0; i < n; i++) V[i] -= minV;
  }

  const nodeVoltages: Record<string, number> = {};
  Object.keys(par).forEach((termKey) => {
    nodeVoltages[termKey] = V[idx[find(termKey)]] || 0;
  });

  const res: Record<number, any> = {};
  const warn: SimWarning[] = [];
  let ipin = 0;
  let pins = 0;

  const totalV = E * Math.max(1, items.filter((it) => it.type === 'pin').length);

  els.forEach((e) => {
    const it = e.it;
    // Deterministic slight measurement jitter if realistic noise is enabled
    const jitter = noiseEnabled ? 1 + Math.sin(it.id * 17.3 + totalV) * 0.012 : 1;

    if (it.type === 'pin' && e.p !== undefined && e.m !== undefined) {
      const I = (E - (V[e.p] - V[e.m])) / rb;
      res[it.id] = { I, V_drop: V[e.p] - V[e.m], P: Math.abs(I * (V[e.p] - V[e.m])) };
      ipin = Math.max(ipin, Math.abs(I));
      pins++;
    } else if (
      (it.type === 'bulb' ||
        it.type === 'res' ||
        it.type === 'coil' ||
        it.type === 'eCore' ||
        it.type === 'kit' ||
        it.type === 'railMotor') &&
      e.a !== undefined &&
      e.c !== undefined &&
      e.R !== undefined
    ) {
      const I = (V[e.a] - V[e.c]) / e.R;
      res[it.id] = { I, P: I * I * e.R, V_drop: Math.abs(V[e.a] - V[e.c]) };
    } else if (
      it.type === 'dayR' &&
      e.a !== undefined &&
      e.c !== undefined &&
      e.e !== undefined &&
      e.R1 !== undefined &&
      e.R2 !== undefined
    ) {
      const I = (V[e.a] - V[e.c]) / e.R1;
      res[it.id] = {
        I,
        I2: (V[e.c] - V[e.e]) / e.R2,
        V_drop: Math.abs(V[e.a] - V[e.c]),
        P: I * I * e.R1,
      };
    } else if ((it.type === 'amm' || it.type === 'vol') && e.p !== undefined && e.m !== undefined && e.R !== undefined) {
      const isA = it.type === 'amm';
      const rawV = isA ? (V[e.p] - V[e.m]) / e.R : V[e.p] - V[e.m];
      const v = Math.abs(rawV) > 1e-4 ? rawV * jitter : rawV;
      const rg = e.rg ?? -1;
      const mx = rg < 0 ? null : (isA ? [0.6, 10] : [3, 30])[rg];
      const over = mx != null && Math.abs(v) > mx * 1.03;
      const r = { v, rg, max: mx, unit: (isA ? 'A' : 'V') as 'A' | 'V', over };
      res[it.id] = r;

      if (rg >= 0) {
        if (v < -(isA ? 0.004 : 0.03)) {
          warn.push({
            c: 'bad',
            t: `${getLabelOf(it)}: đấu ngược cực (kim quay ngược). Hãy đổi hai đầu dây.`,
          });
        }
        if (over) {
          warn.push({
            c: 'bad',
            t: `${getLabelOf(it)}: quá tải (${fmtNum(Math.abs(v), isA ? 2 : 1)} ${r.unit} > ${fmtNum(mx, isA ? 1 : 0)} ${r.unit}). Hãy chuyển sang chốt thang lớn hơn.`,
          });
        }
      }
    }
  });

  if (pins && wires.length && ipin > Math.max(3, totalV / 1.2)) {
    warn.push({
      c: 'bad',
      t: 'CẢNH BÁO ĐOẢN MẠCH! Dòng điện quá lớn qua nguồn, hãy ngắt khóa K hoặc tháo dây nối tắt.',
    });
  } else if (pins && wires.length && ipin < 1e-4) {
    warn.push({
      c: 'warn',
      t: 'Mạch chưa kín hoặc công tắc K đang mở nên chưa có dòng điện chạy qua.',
    });
  }

  return { res, warn, wired, nodeVoltages };
}

export function fieldAt(x: number, y: number, items: LabItem[], sim: SimulationOutput) {
  let bx = 0;
  let by = -1;
  items.forEach((it) => {
    let m = 0;
    let cx = 0;
    let cy = 0;
    if (it.type === 'coil') {
      const r = sim.res[it.id];
      if (!r || !r.I) return;
      m = r.I * (it.core ? 3 : 1) * ((it.turns || 8) / 8);
      cx = it.x + 105;
      cy = it.y + 42;
    } else if (it.type === 'bar') {
      m = it.flip ? 0.35 : -0.35;
      cx = it.x + 70;
      cy = it.y + 20;
    } else {
      return;
    }
    const dx = x - cx;
    const dy = y - cy;
    const r2 = dx * dx + dy * dy + 45 * 45;
    const rr = Math.sqrt(r2);
    const ux = dx / rr;
    const uy = dy / rr;
    const s = Math.sign(m) || 1;
    const a = Math.abs(m);
    const k = (3.5 * a) / Math.pow(r2 / 1e4, 1.5);
    bx += k * (3 * (s * ux) * ux - s);
    by += k * (3 * (s * ux) * uy);
  });
  return { x: bx, y: by };
}

export function barInteraction(bar: LabItem, items: LabItem[], sim: SimulationOutput) {
  const coil = items.find((it) => it.type === 'coil');
  const r = coil && sim.res[coil.id];
  if (!coil || !r || !r.I || Math.abs(r.I) < 0.05) return null;
  const side = bar.x + 70 >= coil.x + 105 ? 1 : -1;
  const coilPole = (r.I > 0) === (side > 0) ? 'N' : 'S';
  const facingPole = side > 0 ? (bar.flip ? 'S' : 'N') : bar.flip ? 'N' : 'S';
  const gap = side > 0 ? bar.x - (coil.x + 210) : coil.x - (bar.x + 140);
  if (gap > 220) return null;
  const attract = coilPole !== facingPole;
  return {
    attract,
    gap,
    dir: side > 0 ? (attract ? -1 : 1) : attract ? 1 : -1,
    coilPole,
    facingPole,
  };
}

export function coreInteraction(core: LabItem, items: LabItem[], sim: SimulationOutput) {
  const magnet = items.find((it) => it.type === 'uMag');
  const r = sim.res[core.id];
  if (!magnet || !r || !r.I || Math.abs(r.I) < 0.05) return null;
  const magnetTop = magnet.flip ? 'S' : 'N';
  const coreTop = r.I > 0 ? 'S' : 'N';
  return { attract: magnetTop !== coreTop, magnetTop, coreTop };
}

export function railMotorState(motor: LabItem, sim: SimulationOutput) {
  const r = sim.res[motor.id];
  if (!r || !r.I || Math.abs(r.I) < 0.02) return null;
  const toward = (r.I > 0) !== Boolean(motor.flip);
  return { toward, dir: toward ? -1 : 1, I: r.I };
}
