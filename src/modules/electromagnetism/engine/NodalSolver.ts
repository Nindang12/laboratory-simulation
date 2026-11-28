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

export interface MagneticDipoleSource {
  item: LabItem;
  cx: number;
  cy: number;
  mx: number; // unit vector pointing from South to North pole
  my: number;
  strength: number;
  northX: number;
  northY: number;
  southX: number;
  southY: number;
  halfSpan: number;
}

export function getMagneticSources(items: LabItem[], sim: SimulationOutput): MagneticDipoleSource[] {
  const sources: MagneticDipoleSource[] = [];

  items.forEach((it) => {
    const sp = DEVICE_SPECS[it.type];
    const cx = it.x + sp.w / 2;
    const cy = it.y + sp.h / 2;
    const rad = ((it.angle || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Helper to transform local offset (dx, dy) relative to item center (sp.w/2, sp.h/2) into rotated world coordinates
    const toWorld = (dx: number, dy: number) => ({
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
    });

    if (it.type === 'bar') {
      // Bar magnet body is at y=20 (offset dy = 20 - 41 = -21 from item center 72,41)
      const bodyCenter = toWorld(0, -21);
      const dir = it.flip ? 1 : -1;
      const mx = dir * cos;
      const my = dir * sin;
      const halfSpan = 52;
      sources.push({
        item: it,
        cx: bodyCenter.x,
        cy: bodyCenter.y,
        mx,
        my,
        strength: 0.65,
        northX: bodyCenter.x + mx * halfSpan,
        northY: bodyCenter.y + my * halfSpan,
        southX: bodyCenter.x - mx * halfSpan,
        southY: bodyCenter.y - my * halfSpan,
        halfSpan,
      });
    } else if (it.type === 'coil') {
      const r = sim.res[it.id];
      if (!r || !r.I || Math.abs(r.I) < 0.01) return;
      const bodyCenter = toWorld(0, -4);
      const dir = r.I > 0 ? 1 : -1;
      const mx = dir * cos;
      const my = dir * sin;
      const strength = Math.abs(r.I) * (it.core ? 2.6 : 1.1) * ((it.turns || 8) / 8);
      const halfSpan = 72;
      sources.push({
        item: it,
        cx: bodyCenter.x,
        cy: bodyCenter.y,
        mx,
        my,
        strength,
        northX: bodyCenter.x + mx * halfSpan,
        northY: bodyCenter.y + my * halfSpan,
        southX: bodyCenter.x - mx * halfSpan,
        southY: bodyCenter.y - my * halfSpan,
        halfSpan,
      });
    } else if (it.type === 'eCore') {
      const r = sim.res[it.id];
      if (!r || !r.I || Math.abs(r.I) < 0.01) return;
      const localY = r.I > 0 ? 1 : -1;
      const mx = -localY * sin;
      const my = localY * cos;
      const strength = Math.abs(r.I) * 2.2 * ((it.turns || 8) / 8);
      const halfSpan = 62;
      sources.push({
        item: it,
        cx,
        cy,
        mx,
        my,
        strength,
        northX: cx + mx * halfSpan,
        northY: cy + my * halfSpan,
        southX: cx - mx * halfSpan,
        southY: cy - my * halfSpan,
        halfSpan,
      });
    } else if (it.type === 'uMag') {
      const localY = it.flip ? 1 : -1;
      const mx = -localY * sin;
      const my = localY * cos;
      const halfSpan = 66;
      const tipCenter = toWorld(45, 0);
      sources.push({
        item: it,
        cx: tipCenter.x,
        cy: tipCenter.y,
        mx,
        my,
        strength: 0.75,
        northX: tipCenter.x + mx * halfSpan,
        northY: tipCenter.y + my * halfSpan,
        southX: tipCenter.x - mx * halfSpan,
        southY: tipCenter.y - my * halfSpan,
        halfSpan,
      });
    } else if (it.type === 'kit') {
      const bodyCenter = toWorld(0, -17);
      const dir = it.flip ? -1 : 1;
      const mx = dir * cos;
      const my = dir * sin;
      const halfSpan = 74;
      sources.push({
        item: it,
        cx: bodyCenter.x,
        cy: bodyCenter.y,
        mx,
        my,
        strength: 0.65,
        northX: bodyCenter.x - mx * halfSpan,
        northY: bodyCenter.y - my * halfSpan,
        southX: bodyCenter.x + mx * halfSpan,
        southY: bodyCenter.y + my * halfSpan,
        halfSpan,
      });
    }
  });

  return sources;
}

export function fieldAt(
  x: number,
  y: number,
  items: LabItem[],
  sim: SimulationOutput,
  includeEarthField = false
) {
  const sources = getMagneticSources(items, sim);
  // Only apply subtle Earth North field when there are NO active magnetic sources on the bench (or when explicitly requested)
  let bx = 0;
  let by = sources.length === 0 || includeEarthField ? -0.008 : 0;

  sources.forEach((src) => {
    const dxN = x - src.northX;
    const dyN = y - src.northY;
    const r2N = dxN * dxN + dyN * dyN + 14 * 14;
    const r3N = Math.pow(r2N, 1.5);

    const dxS = x - src.southX;
    const dyS = y - src.southY;
    const r2S = dxS * dxS + dyS * dyS + 14 * 14;
    const r3S = Math.pow(r2S, 1.5);

    const k = 32000 * src.strength;
    bx += k * (dxN / r3N - dxS / r3S);
    by += k * (dyN / r3N - dyS / r3S);
  });

  return { x: bx, y: by };
}

export function traceMagneticFieldLines(
  items: LabItem[],
  sim: SimulationOutput
): { d: string; arrowX: number; arrowY: number; arrowDeg: number; isInternal?: boolean }[] {
  const sources = getMagneticSources(items, sim);
  if (sources.length === 0) return [];

  const lines: { d: string; arrowX: number; arrowY: number; arrowDeg: number; isInternal?: boolean }[] = [];
  // Symmetric seed angles around the North pole axis so field lines form closed symmetric loops on both sides!
  const relativeAnglesDeg = [-135, -108, -80, -52, -26, 26, 52, 80, 108, 135];
  const stepLen = 8;
  const maxSteps = 260;

  sources.forEach((src) => {
    const poleAngle = Math.atan2(src.my, src.mx);

    // 1. Internal closed-loop return lines inside the magnet/coil (South -> North)
    const perpX = -src.my;
    const perpY = src.mx;
    [-7, 0, 7].forEach((offset) => {
      const sx = src.southX + perpX * offset;
      const sy = src.southY + perpY * offset;
      const nx = src.northX + perpX * offset;
      const ny = src.northY + perpY * offset;
      lines.push({
        d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${nx.toFixed(1)} ${ny.toFixed(1)}`,
        arrowX: (sx + nx) / 2,
        arrowY: (sy + ny) / 2,
        arrowDeg: (poleAngle * 180) / Math.PI,
        isInternal: true,
      });
    });

    // 2. External closed field loops integrated via 2nd-order Midpoint RK2 from North pole to South pole
    relativeAnglesDeg.forEach((relDeg) => {
      const seedAngle = poleAngle + (relDeg * Math.PI) / 180;
      let px = src.northX + Math.cos(seedAngle) * 14;
      let py = src.northY + Math.sin(seedAngle) * 14;
      const pts: [number, number][] = [
        [src.northX, src.northY],
        [px, py],
      ];

      let reachedSouth: MagneticDipoleSource | null = null;

      for (let step = 0; step < maxSteps; step++) {
        const b1 = fieldAt(px, py, items, sim, false);
        const m1 = Math.hypot(b1.x, b1.y);
        if (m1 < 1e-5) break;
        const u1x = b1.x / m1;
        const u1y = b1.y / m1;

        // RK2 midpoint evaluation for smooth, accurate curvature
        const midX = px + u1x * (stepLen * 0.5);
        const midY = py + u1y * (stepLen * 0.5);
        const b2 = fieldAt(midX, midY, items, sim, false);
        const m2 = Math.hypot(b2.x, b2.y);
        if (m2 < 1e-5) break;
        const ux = b2.x / m2;
        const uy = b2.y / m2;

        px += ux * stepLen;
        py += uy * stepLen;
        pts.push([px, py]);

        const hit = sources.find(
          (other) => Math.hypot(px - other.southX, py - other.southY) < 18
        );
        if (hit) {
          reachedSouth = hit;
          pts.push([hit.southX, hit.southY]);
          break;
        }
      }

      if (pts.length >= 6) {
        const midIdx = Math.floor(pts.length / 2);
        const pPrev = pts[Math.max(0, midIdx - 1)];
        const pNext = pts[Math.min(pts.length - 1, midIdx + 1)];
        const arrowDeg = (Math.atan2(pNext[1] - pPrev[1], pNext[0] - pPrev[0]) * 180) / Math.PI;
        const d =
          `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ` +
          pts
            .slice(1)
            .map((p) => `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
            .join(' ');
        lines.push({
          d,
          arrowX: pts[midIdx][0],
          arrowY: pts[midIdx][1],
          arrowDeg,
          isInternal: false,
        });
      }
    });
  });

  return lines;
}

export function barInteraction(bar: LabItem, items: LabItem[], sim: SimulationOutput) {
  const sources = getMagneticSources(items, sim);
  const barSrc = sources.find((s) => s.item.id === bar.id);
  const otherSources = sources.filter((s) => s.item.id !== bar.id);
  if (!barSrc || otherSources.length === 0) return null;

  // Pairwise monopole Coulomb-like magnetic force vector F = (fx, fy) on bar magnet from all other active magnetic sources
  let totalFx = 0;
  let totalFy = 0;
  let minPoleGap = Infinity;
  let nearestOther: MagneticDipoleSource | null = null;
  let nearestBarPole: 'N' | 'S' = 'N';
  let nearestOtherPole: 'N' | 'S' = 'S';

  const barPoles: { p: 'N' | 'S'; x: number; y: number; q: number }[] = [
    { p: 'N', x: barSrc.northX, y: barSrc.northY, q: 1 },
    { p: 'S', x: barSrc.southX, y: barSrc.southY, q: -1 },
  ];

  otherSources.forEach((other) => {
    const otherPoles: { p: 'N' | 'S'; x: number; y: number; q: number }[] = [
      { p: 'N', x: other.northX, y: other.northY, q: 1 },
      { p: 'S', x: other.southX, y: other.southY, q: -1 },
    ];

    barPoles.forEach((bp) => {
      otherPoles.forEach((op) => {
        const dx = bp.x - op.x;
        const dy = bp.y - op.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minPoleGap) {
          minPoleGap = dist;
          nearestOther = other;
          nearestBarPole = bp.p;
          nearestOtherPole = op.p;
        }
        // Softened inverse-square force: like poles (bp.q * op.q > 0) repel along (dx, dy), opposite poles attract!
        const r2 = dist * dist + 24 * 24;
        const r = Math.sqrt(r2);
        const fMag = (18000 * barSrc.strength * other.strength * (bp.q * op.q)) / r2;
        totalFx += fMag * (dx / r);
        totalFy += fMag * (dy / r);
      });
    });
  });

  if (!nearestOther || minPoleGap > 280) return null;
  const target: MagneticDipoleSource = nearestOther;

  // Vector from bar center to target center
  const toTargetX = target.cx - barSrc.cx;
  const toTargetY = target.cy - barSrc.cy;
  const centerDist = Math.hypot(toTargetX, toTargetY) || 1;

  // Project net magnetic force onto the vector pointing towards target:
  // If radialForce > 0, the net 2D magnetic force is pulling the bar magnet TOWARDS the target (ATTRACT).
  // If radialForce < 0, the net 2D magnetic force is pushing the bar magnet AWAY from the target (REPEL).
  const radialForce = (totalFx * toTargetX + totalFy * toTargetY) / centerDist;
  const attract = radialForce > 0;

  // Project net magnetic force onto the bar magnet's wheel rolling axis (cos(angle), sin(angle))
  const rad = ((bar.angle || 0) * Math.PI) / 180;
  const wheelAxisX = Math.cos(rad);
  const wheelAxisY = Math.sin(rad);
  const fAlongWheels = totalFx * wheelAxisX + totalFy * wheelAxisY;
  const fMagTotal = Math.hypot(totalFx, totalFy) || 1;

  // Normalized unit force vector for realistic 2D movement
  const dir = Math.sign(fAlongWheels) || 1;

  return {
    attract,
    gap: minPoleGap,
    dir,
    fx: totalFx / fMagTotal,
    fy: totalFy / fMagTotal,
    wheelSpeed: Math.max(-1.6, Math.min(1.6, fAlongWheels * 0.45)),
    coilPole: nearestOtherPole,
    facingPole: nearestBarPole,
  };
}

export function coreInteraction(core: LabItem, items: LabItem[], sim: SimulationOutput) {
  const sources = getMagneticSources(items, sim);
  const coreSrc = sources.find((s) => s.item.id === core.id);
  const otherSources = sources.filter((s) => s.item.id !== core.id);
  if (!coreSrc || otherSources.length === 0) return null;

  let totalFx = 0;
  let totalFy = 0;
  let minGap = Infinity;
  let nearestOther: MagneticDipoleSource | null = null;
  let nearestCorePole: 'N' | 'S' = 'N';
  let nearestOtherPole: 'N' | 'S' = 'S';

  const corePoles: { p: 'N' | 'S'; x: number; y: number; q: number }[] = [
    { p: 'N', x: coreSrc.northX, y: coreSrc.northY, q: 1 },
    { p: 'S', x: coreSrc.southX, y: coreSrc.southY, q: -1 },
  ];

  otherSources.forEach((other) => {
    const otherPoles: { p: 'N' | 'S'; x: number; y: number; q: number }[] = [
      { p: 'N', x: other.northX, y: other.northY, q: 1 },
      { p: 'S', x: other.southX, y: other.southY, q: -1 },
    ];
    corePoles.forEach((cp) => {
      otherPoles.forEach((op) => {
        const dx = cp.x - op.x;
        const dy = cp.y - op.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minGap) {
          minGap = dist;
          nearestOther = other;
          nearestCorePole = cp.p;
          nearestOtherPole = op.p;
        }
        const r2 = dist * dist + 24 * 24;
        const r = Math.sqrt(r2);
        const fMag = (18000 * coreSrc.strength * other.strength * (cp.q * op.q)) / r2;
        totalFx += fMag * (dx / r);
        totalFy += fMag * (dy / r);
      });
    });
  });

  if (!nearestOther || minGap > 260) return null;
  const target: MagneticDipoleSource = nearestOther;
  const toTargetX = target.cx - coreSrc.cx;
  const toTargetY = target.cy - coreSrc.cy;
  const centerDist = Math.hypot(toTargetX, toTargetY) || 1;
  const radialForce = (totalFx * toTargetX + totalFy * toTargetY) / centerDist;
  const attract = radialForce > 0;
  const fMag = Math.hypot(totalFx, totalFy) || 1;

  return {
    attract,
    gap: minGap,
    fx: totalFx / fMag,
    fy: totalFy / fMag,
    magnetTop: nearestOtherPole,
    coreTop: nearestCorePole,
  };
}

export function railMotorState(motor: LabItem, sim: SimulationOutput) {
  const r = sim.res[motor.id];
  if (!r || !r.I || Math.abs(r.I) < 0.02) return null;
  const toward = (r.I > 0) !== Boolean(motor.flip);
  return { toward, dir: toward ? -1 : 1, I: r.I };
}
