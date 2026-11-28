import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CustomLabParams,
  DataTableRow,
  DeviceType,
  LabItem,
  LabMode,
  LabWire,
  PlannedWire,
  StepBuilderContext,
} from '../../../core/types/lab';
import {
  barInteraction,
  DEVICE_SPECS,
  fieldAt,
  fmtNum,
  getLabelOf,
  getMagneticSources,
  getTermList,
  railMotorState,
  solveCircuit,
  traceMagneticFieldLines,
} from '../engine/NodalSolver';
import { buildSchematicSVG } from '../engine/SchematicLayout';
import {
  createElectromagnetismExperiments,
  ELECTROMAGNETISM_SANDBOX_PRESETS,
} from '../experiments/experiments';
import { PhysicsSymbolIcon, TactileDeviceRenderer, TactileSVGDefs } from './TactileDeviceSVG';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Trash2,
  RotateCcw,
  Hand,
  MousePointer,
  Download,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Search,
  ChevronDown,
  Grid,
  Layers,
  PanelLeftClose,
  PanelRightClose,
  PanelLeftOpen,
  PanelRightOpen,
  Magnet,
} from 'lucide-react';

const BASE_VIEW = { w: 1100, h: 560 };
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 3.0;

interface Props {
  mode: LabMode;
}

const TOOL_GROUPS: { cat: string; title: string; types: DeviceType[] }[] = [
  { cat: 'power', title: 'Nguồn & Điều khiển', types: ['pin', 'sw'] },
  { cat: 'load', title: 'Tải & Biến trở', types: ['bulb', 'res', 'dayR'] },
  { cat: 'meter', title: 'Đồng hồ đo', types: ['amm', 'vol'] },
  {
    cat: 'magnetic',
    title: 'Từ trường & Lực từ',
    types: ['coil', 'eCore', 'uMag', 'compass', 'bar', 'kit', 'railMotor'],
  },
];

export const ElectromagnetismLabView: React.FC<Props> = ({ mode }) => {
  const [items, setItems] = useState<LabItem[]>([]);
  const [wires, setWires] = useState<LabWire[]>([]);
  const [params, setParams] = useState<CustomLabParams>({
    voltage: 9,
    r1: 8,
    r2: 12,
    wireR: 0.25,
    wireLength: 100,
    forceLength: 0.2,
    turns: 8,
    field: 0.5,
  });

  const [opts, setOpts] = useState({
    hints: true,
    digital: true,
    real: false,
    electrons: true,
    noise: false,
    showGrid: true,
    snapGrid: true,
    canvasBg: 'paper' as 'paper' | 'dark',
    showSchematicDrawer: false,
    showMagneticField: false,
  });

  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [rightTab, setRightTab] = useState<'experiment' | 'inspector' | 'canvas'>('experiment');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const [expIdx, setExpIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [queue, setQueue] = useState<PlannedWire[]>([]);
  const [rows, setRows] = useState<DataTableRow[]>([]);
  const [S, setS] = useState<Record<string, number>>({});
  const [pts, setPts] = useState<[number, number][]>([]);
  const [msg, setMsg] = useState<{ c: 'ok' | 'err'; t: string } | null>(null);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedWireId, setSelectedWireId] = useState<number | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [pendingTerm, setPendingTerm] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<'select' | 'pan'>('select');
  const [viewport, setViewport] = useState({ x: 0, y: 180 });
  const [zoom, setZoom] = useState(1);
  const [tmpLine, setTmpLine] = useState<{ from: string; to: { x: number; y: number } } | null>(null);
  const [hoveredProbe, setHoveredProbe] = useState<{
    title: string;
    detail: string;
    x: number;
    y: number;
  } | null>(null);

  const viewW = BASE_VIEW.w / zoom;
  const viewH = BASE_VIEW.h / zoom;

  const uidRef = useRef(1);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const wiresRef = useRef(wires);
  wiresRef.current = wires;
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const zoomStateRef = useRef({ zoom, viewport });
  zoomStateRef.current = { zoom, viewport };

  const applyZoomAt = (nextZoomRaw: number, anchorSvgX?: number, anchorSvgY?: number) => {
    const curZoom = zoomStateRef.current.zoom;
    const curVp = zoomStateRef.current.viewport;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(nextZoomRaw * 100) / 100));
    if (nextZoom === curZoom) return;
    const oldW = BASE_VIEW.w / curZoom;
    const oldH = BASE_VIEW.h / curZoom;
    const newW = BASE_VIEW.w / nextZoom;
    const newH = BASE_VIEW.h / nextZoom;

    const cx = anchorSvgX !== undefined ? anchorSvgX : curVp.x + oldW / 2;
    const cy = anchorSvgY !== undefined ? anchorSvgY : curVp.y + oldH / 2;
    const rx = (cx - curVp.x) / oldW;
    const ry = (cy - curVp.y) / oldH;

    setZoom(nextZoom);
    setViewport({ x: cx - rx * newW, y: cy - ry * newH });
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const p = svg.createSVGPoint();
      p.x = e.clientX;
      p.y = e.clientY;
      const cursor = p.matrixTransform(ctm.inverse());
      const curZoom = zoomStateRef.current.zoom;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      applyZoomAt(curZoom * factor, cursor.x, cursor.y);
    };
    svg.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onNativeWheel);
  }, []);

  const fitAllDevices = () => {
    if (items.length === 0) {
      setZoom(1);
      setViewport({ x: 0, y: 180 });
      return;
    }
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    items.forEach((it) => {
      const sp = DEVICE_SPECS[it.type];
      minX = Math.min(minX, it.x - 60);
      minY = Math.min(minY, it.y - 70);
      maxX = Math.max(maxX, it.x + sp.w + 60);
      maxY = Math.max(maxY, it.y + sp.h + 80);
    });
    const contentW = Math.max(400, maxX - minX);
    const contentH = Math.max(260, maxY - minY);
    const targetZoom = Math.max(
      MIN_ZOOM,
      Math.min(1.3, Math.min(BASE_VIEW.w / contentW, BASE_VIEW.h / contentH) * 0.9)
    );
    const newW = BASE_VIEW.w / targetZoom;
    const newH = BASE_VIEW.h / targetZoom;
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    setZoom(Math.round(targetZoom * 100) / 100);
    setViewport({ x: centerX - newW / 2, y: centerY - newH / 2 });
  };

  const sim = useMemo(
    () => solveCircuit(items, wires, params, opts.noise),
    [items, wires, params, opts.noise]
  );
  const simRef = useRef(sim);
  simRef.current = sim;

  const updateItem = (id: number, patch: Partial<LabItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const reverseAllPinsAndAmmeters = () => {
    setItems((prev) => prev.map((it) => (it.type === 'pin' ? { ...it, flip: !it.flip } : it)));
    const ammeters = itemsRef.current.filter((i) => i.type === 'amm');
    const swapKey = (key: string) => {
      for (const m of ammeters) {
        const p = `${m.id}:p2`;
        const n = `${m.id}:n`;
        if (key === p) return n;
        if (key === n) return p;
      }
      return key;
    };
    setWires((prev) => prev.map((w) => ({ ...w, a: swapKey(w.a), b: swapKey(w.b) })));
    setQueue((prev) => prev.map((q) => ({ ...q, a: swapKey(q.a), b: swapKey(q.b) })));
  };

  const experiments = useMemo(
    () =>
      createElectromagnetismExperiments({
        getItems: () => itemsRef.current,
        getSimRes: (id) => simRef.current.res[id],
        getSimOutput: () => simRef.current,
        getParams: () => paramsRef.current,
        updateItem,
        reverseAllPinsAndAmmeters,
      }),
    []
  );

  const buildWithContext = (builder: (ctx: StepBuilderContext) => void, autoWireAll = false) => {
    const nextItems: LabItem[] = [];
    const nextQueue: PlannedWire[] = [];
    const nextWires: LabWire[] = [];

    const ctx: StepBuilderContext = {
      add: (type, x, y, props = {}) => {
        const count = nextItems.filter((i) => i.type === type).length + 1;
        const sp = DEVICE_SPECS[type];
        const it: LabItem = {
          id: uidRef.current++,
          type,
          x,
          y,
          ...JSON.parse(JSON.stringify(sp.init || {})),
          ...props,
        };
        if (!it.tag && sp.pre) it.tag = `${sp.pre}${count}`;
        nextItems.push(it);
        return it;
      },
      wire: (a, ka, b, kb, cap) => {
        const totalV =
          paramsRef.current.voltage * Math.max(1, nextItems.filter((it) => it.type === 'pin').length);
        const rangeFor = (it: LabItem) =>
          it.type === 'amm' ? (totalV > 3 ? 10 : 0.6) : it.type === 'vol' ? (totalV > 3 ? 30 : 3) : null;
        let termA = ka;
        let termB = kb;
        if (termA === 'p1' && (rangeFor(a) || 0) > 3) termA = 'p2';
        if (termB === 'p1' && (rangeFor(b) || 0) > 3) termB = 'p2';
        nextQueue.push({ a: `${a.id}:${termA}`, b: `${b.id}:${termB}`, cap });
      },
    };

    builder(ctx);

    if (autoWireAll) {
      nextQueue.forEach((q) => {
        nextWires.push({ id: uidRef.current++, a: q.a, b: q.b });
        [q.a, q.b].forEach((key) => {
          const [idStr, terminal] = key.split(':');
          const it = nextItems.find((x) => x.id === Number(idStr));
          if (it && (it.type === 'amm' || it.type === 'vol') && (terminal === 'p1' || terminal === 'p2')) {
            it.range = terminal === 'p2' ? 1 : 0;
          }
        });
      });
    }

    setItems(nextItems);
    setWires(nextWires);
    setQueue(autoWireAll ? [] : nextQueue);
    setSelectedIds([]);
    setSelectedWireId(null);
    setPendingTerm(null);
    setZoom(1);
    setViewport({ x: 0, y: 180 });
  };

  const loadGuidedStep = (eIdx: number, sIdx: number) => {
    setExpIdx(eIdx);
    setStepIdx(sIdx);
    setMsg(null);
    const st = experiments[eIdx].steps[sIdx];
    if (st && st.build) {
      buildWithContext(st.build, false);
    }
  };

  useEffect(() => {
    setRightTab('experiment');
    if (mode === 'guided') {
      setOpts((o) => ({ ...o, real: false }));
      setRows([]);
      setS({});
      setPts([]);
      loadGuidedStep(0, 0);
    } else {
      // Free sandbox starts completely empty so the user has a clean Draw.io workspace
      setOpts((o) => ({ ...o, real: true }));
      setItems([]);
      setWires([]);
      setQueue([]);
      setSelectedIds([]);
      setSelectedWireId(null);
      setPendingTerm(null);
      setZoom(1);
      setViewport({ x: 0, y: 180 });
    }
  }, [mode]);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      setItems((prev) => {
        let changed = false;
        const currentSim = simRef.current;
        const next = prev.map((it) => {
          const r = currentSim.res[it.id];
          if (it.type === 'amm' || it.type === 'vol') {
            const tg =
              r && r.rg !== undefined && r.rg >= 0 && r.v !== undefined && r.max
                ? Math.max(-0.08, Math.min(1.06, r.v / r.max))
                : 0;
            const nf = it.nf || 0;
            const d = tg - nf;
            if (Math.abs(d) > 4e-4) {
              changed = true;
              return { ...it, nf: nf + d * 0.18 };
            }
          }
          if (it.type === 'compass') {
            const B = fieldAt(it.x + 32, it.y + 32, prev, currentSim);
            const tg = Math.atan2(B.y, B.x);
            const ang = it.ang ?? -Math.PI / 2;
            let d = tg - ang;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            if (Math.abs(d) > 2e-3) {
              changed = true;
              return { ...it, ang: ang + d * 0.15 };
            }
          }
          if (it.type === 'kit') {
            const tg = r && r.I ? 38 * Math.tanh(1.1 * r.I * (it.flip ? -1 : 1)) : 0;
            const dy = it.dy || 0;
            const d = tg - dy;
            if (Math.abs(d) > 0.05) {
              changed = true;
              return { ...it, dy: dy + d * 0.15 };
            }
          }
          if (it.type === 'railMotor') {
            const state = railMotorState(it, currentSim);
            if (state) {
              const curPos = it.pos || 310;
              const nextPos = Math.max(120, Math.min(390, curPos + state.dir * 1.1));
              if (nextPos !== curPos) {
                changed = true;
                return { ...it, pos: nextPos };
              }
            }
          }
          if (it.type === 'bar' && dragRef.current?.kind !== 'move' && dragRef.current?.kind !== 'rotate') {
            const interaction = barInteraction(it, prev, currentSim);
            if (interaction) {
              const target = interaction.attract ? 16 : 210;
              const move = interaction.attract ? interaction.gap > target : interaction.gap < target;
              if (move && Math.abs(interaction.wheelSpeed) > 0.03) {
                changed = true;
                const rad = ((it.angle || 0) * Math.PI) / 180;
                return {
                  ...it,
                  x: it.x + interaction.wheelSpeed * Math.cos(rad),
                  y: it.y + interaction.wheelSpeed * Math.sin(rad),
                };
              }
            }
          }
          return it;
        });
        return changed ? next : prev;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const termAbs = (key: string) => {
    const [idStr, k] = key.split(':');
    const it = items.find((i) => i.id === Number(idStr));
    if (!it) return null;
    const t = getTermList(it).find((x) => x.k === k);
    if (!t) return null;
    const sp = DEVICE_SPECS[it.type];
    const cx = sp.w / 2;
    const cy = sp.h / 2;
    const rad = ((it.angle || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = t.x - cx;
    const dy = t.y - cy;
    const rx = it.x + cx + dx * cos - dy * sin;
    const ry = it.y + cy + dx * sin + dy * cos;
    return { x: rx, y: ry, t, it };
  };

  const addWire = (a: string, b: string) => {
    if (a === b || !termAbs(a) || !termAbs(b)) return;
    if (wires.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return;
    setWires((prev) => [...prev, { id: uidRef.current++, a, b }]);
    [a, b].forEach((key) => {
      const [idStr, terminal] = key.split(':');
      const it = items.find((x) => x.id === Number(idStr));
      if (it && (it.type === 'amm' || it.type === 'vol') && (terminal === 'p1' || terminal === 'p2')) {
        updateItem(it.id, { range: terminal === 'p2' ? 1 : 0 });
      }
    });
  };

  const qDone = (q: PlannedWire) =>
    wires.some((w) => (w.a === q.a && w.b === q.b) || (w.a === q.b && w.b === q.a));

  const nextPlannedWire = mode === 'guided' ? queue.find((q) => !qDone(q)) : undefined;
  const hintTerms = nextPlannedWire ? [nextPlannedWire.a, nextPlannedWire.b] : [];

  const wireNext = () => {
    if (nextPlannedWire) addWire(nextPlannedWire.a, nextPlannedWire.b);
  };
  const wireAll = () => {
    queue.forEach((q) => addWire(q.a, q.b));
  };

  const dragRef = useRef<
    | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number }
    | {
        kind: 'move';
        primaryId: number;
        startMouseX: number;
        startMouseY: number;
        initialPositions: { id: number; x: number; y: number }[];
        sx: number;
        sy: number;
        moved: boolean;
      }
    | { kind: 'marquee'; startX: number; startY: number; additive: boolean; baseIds: number[] }
    | { kind: 'rotate'; id: number; cx: number; cy: number }
    | { kind: 'slider'; id: number }
    | { kind: 'wire'; from: string; sx: number; sy: number; moved: boolean }
    | { kind: 'wire-bend'; wireId: number }
    | { kind: 'wire-reconnect'; wireId: number; end: 'a' | 'b'; fixedTerm: string }
    | null
  >(null);

  const getSvgPt = (clientX: number, clientY: number) => {
    const svg = svgRef.current!;
    const p = svg.createSVGPoint();
    p.x = clientX;
    p.y = clientY;
    return p.matrixTransform(svg.getScreenCTM()!.inverse());
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    // Right mouse button (button === 2), Middle mouse button (button === 1), or Pan tool pans the canvas
    if (e.button === 2 || e.button === 1 || (e.button === 0 && activeTool === 'pan')) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        kind: 'pan',
        sx: e.clientX,
        sy: e.clientY,
        vx: viewport.x,
        vy: viewport.y,
      };
      return;
    }
    if (e.button !== 0) return;

    const target = e.target as Element;
    const p = getSvgPt(e.clientX, e.clientY);

    const wEndEl = target.closest('[data-wire-end]');
    if (wEndEl) {
      const wireId = Number(wEndEl.getAttribute('data-wire-id'));
      const end = wEndEl.getAttribute('data-wire-end') as 'a' | 'b';
      const w = wires.find((x) => x.id === wireId);
      if (w) {
        const fixedTerm = end === 'a' ? w.b : w.a;
        dragRef.current = { kind: 'wire-reconnect', wireId, end, fixedTerm };
        setTmpLine({ from: fixedTerm, to: { x: p.x, y: p.y } });
      }
      return;
    }

    const wMidEl = target.closest('[data-wire-mid]');
    if (wMidEl) {
      const wireId = Number(wMidEl.getAttribute('data-wire-mid'));
      setSelectedWireId(wireId);
      setSelectedIds([]);
      dragRef.current = { kind: 'wire-bend', wireId };
      return;
    }

    const rotEl = target.closest('[data-rotate]');
    if (rotEl) {
      const id = Number(rotEl.getAttribute('data-rotate'));
      const it = items.find((x) => x.id === id);
      if (it) {
        const sp = DEVICE_SPECS[it.type];
        setSelectedIds([id]);
        setSelectedWireId(null);
        dragRef.current = {
          kind: 'rotate',
          id,
          cx: it.x + sp.w / 2,
          cy: it.y + sp.h / 2,
        };
      }
      return;
    }

    const tEl = target.closest('[data-t]');
    if (tEl) {
      const from = tEl.getAttribute('data-t')!;
      dragRef.current = { kind: 'wire', from, sx: e.clientX, sy: e.clientY, moved: false };
      setTmpLine(null);
      return;
    }

    const sEl = target.closest('[data-slider]');
    if (sEl) {
      const id = Number(sEl.getAttribute('data-slider'));
      setSelectedIds([id]);
      setSelectedWireId(null);
      dragRef.current = { kind: 'slider', id };
      return;
    }

    const iEl = target.closest('[data-id]');
    if (iEl) {
      const id = Number(iEl.getAttribute('data-id'));
      const it = items.find((x) => x.id === id);
      if (!it) return;

      let nextSelectedIds = selectedIds;
      if (e.shiftKey) {
        nextSelectedIds = selectedIds.includes(id)
          ? selectedIds.filter((x) => x !== id)
          : [...selectedIds, id];
      } else if (!selectedIds.includes(id)) {
        nextSelectedIds = [id];
      }
      setSelectedIds(nextSelectedIds);
      setSelectedWireId(null);

      const movingIds = nextSelectedIds.includes(id) ? nextSelectedIds : [id];
      const initialPositions = items
        .filter((x) => movingIds.includes(x.id))
        .map((x) => ({ id: x.id, x: x.x, y: x.y }));

      dragRef.current = {
        kind: 'move',
        primaryId: id,
        startMouseX: p.x,
        startMouseY: p.y,
        initialPositions,
        sx: e.clientX,
        sy: e.clientY,
        moved: false,
      };
      return;
    }

    const wEl = target.closest('[data-w]');
    if (wEl) {
      setSelectedWireId(Number(wEl.getAttribute('data-w')));
      setSelectedIds([]);
      return;
    }

    // Left-click drag on empty background starts Rubber-band Marquee Multi-Selection!
    setPendingTerm(null);
    setSelectedWireId(null);
    if (!e.shiftKey) {
      setSelectedIds([]);
    }
    setMarqueeBox({ x1: p.x, y1: p.y, x2: p.x, y2: p.y });
    dragRef.current = {
      kind: 'marquee',
      startX: p.x,
      startY: p.y,
      additive: e.shiftKey,
      baseIds: e.shiftKey ? selectedIds : [],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;

    if (d.kind === 'pan') {
      const rect = svgRef.current!.getBoundingClientRect();
      const nx = d.vx - ((e.clientX - d.sx) * viewW) / rect.width;
      const ny = d.vy - ((e.clientY - d.sy) * viewH) / rect.height;
      setViewport({ x: nx, y: ny });
      return;
    }

    const p = getSvgPt(e.clientX, e.clientY);

    if (d.kind === 'wire-bend') {
      const w = wires.find((x) => x.id === d.wireId);
      if (!w) return;
      const a = termAbs(w.a);
      const b = termAbs(w.b);
      if (!a || !b) return;
      const step = opts.snapGrid ? 10 : 1;
      const tx = Math.round(p.x / step) * step;
      const ty = Math.round(p.y / step) * step;
      const mx0 = (a.x + b.x) / 2;
      const my0 = (a.y + b.y) / 2;
      setWires((prev) =>
        prev.map((x) => (x.id === d.wireId ? { ...x, cx: tx - mx0, cy: ty - my0 } : x))
      );
      return;
    }

    if (d.kind === 'wire-reconnect') {
      setTmpLine({ from: d.fixedTerm, to: { x: p.x, y: p.y } });
      return;
    }

    if (d.kind === 'rotate') {
      const rawDeg = (Math.atan2(p.y - d.cy, p.x - d.cx) * 180) / Math.PI + 90;
      let normDeg = ((rawDeg + 180) % 360 + 360) % 360 - 180;
      if (opts.snapGrid && !e.shiftKey) {
        normDeg = Math.round(normDeg / 15) * 15;
      } else {
        normDeg = Math.round(normDeg);
      }
      updateItem(d.id, { angle: normDeg });
      return;
    }

    if (d.kind === 'marquee') {
      const box = { x1: d.startX, y1: d.startY, x2: p.x, y2: p.y };
      setMarqueeBox(box);
      const minX = Math.min(box.x1, box.x2);
      const maxX = Math.max(box.x1, box.x2);
      const minY = Math.min(box.y1, box.y2);
      const maxY = Math.max(box.y1, box.y2);

      const hitIds = items
        .filter((it) => {
          const sp = DEVICE_SPECS[it.type];
          return it.x + sp.w >= minX && it.x <= maxX && it.y + sp.h >= minY && it.y <= maxY;
        })
        .map((it) => it.id);

      const merged = Array.from(new Set([...d.baseIds, ...hitIds]));
      setSelectedIds(merged);
      return;
    }

    if ('sx' in d && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) {
      d.moved = true;
    }

    if (d.kind === 'move' && d.moved) {
      const step = opts.snapGrid ? 10 : 1;
      const dx = Math.round((p.x - d.startMouseX) / step) * step;
      const dy = Math.round((p.y - d.startMouseY) / step) * step;
      const posMap = new Map(d.initialPositions.map((pos) => [pos.id, pos]));
      setItems((prev) =>
        prev.map((it) => {
          const initPos = posMap.get(it.id);
          if (!initPos) return it;
          return { ...it, x: initPos.x + dx, y: initPos.y + dy };
        })
      );
    } else if (d.kind === 'slider') {
      const it = items.find((x) => x.id === d.id);
      if (!it) return;
      const sp = DEVICE_SPECS[it.type];
      const cx = it.x + sp.w / 2;
      const cy = it.y + sp.h / 2;
      const rad = (-(it.angle || 0) * Math.PI) / 180;
      const dx = p.x - cx;
      const dy = p.y - cy;
      const localX = dx * Math.cos(rad) - dy * Math.sin(rad) + sp.w / 2;
      const pos = Math.max(0, Math.min(100, Math.round((localX - 20) / 2.3)));
      updateItem(d.id, { pos });
    } else if (d.kind === 'wire' && d.moved) {
      setTmpLine({ from: d.from, to: { x: p.x, y: p.y } });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    if (d.kind === 'pan') {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    dragRef.current = null;
    setTmpLine(null);
    setMarqueeBox(null);

    if (d.kind === 'wire-reconnect') {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const t = el?.closest?.('[data-t]');
      const targetKey = t?.getAttribute('data-t');
      if (targetKey && targetKey !== d.fixedTerm) {
        const duplicate = wires.some(
          (w) =>
            w.id !== d.wireId &&
            ((w.a === d.fixedTerm && w.b === targetKey) ||
              (w.a === targetKey && w.b === d.fixedTerm))
        );
        if (!duplicate) {
          setWires((prev) =>
            prev.map((w) =>
              w.id === d.wireId ? { ...w, [d.end]: targetKey } : w
            )
          );
          const [idStr, terminal] = targetKey.split(':');
          const it = items.find((x) => x.id === Number(idStr));
          if (
            it &&
            (it.type === 'amm' || it.type === 'vol') &&
            (terminal === 'p1' || terminal === 'p2')
          ) {
            updateItem(it.id, { range: terminal === 'p2' ? 1 : 0 });
          }
        }
      }
      return;
    }

    if (d.kind === 'move' && !d.moved) {
      const it = items.find((x) => x.id === d.primaryId);
      if (it && it.type === 'sw') {
        updateItem(it.id, { closed: !it.closed });
      }
    } else if (d.kind === 'wire') {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const t = el?.closest?.('[data-t]');
      const targetKey = t?.getAttribute('data-t');
      if (d.moved) {
        if (targetKey && targetKey !== d.from) {
          addWire(d.from, targetKey);
          setPendingTerm(null);
        }
      } else {
        if (pendingTerm && pendingTerm !== d.from) {
          addWire(pendingTerm, d.from);
          setPendingTerm(null);
        } else {
          setPendingTerm(pendingTerm === d.from ? null : d.from);
        }
      }
    }
  };

  const deleteSelected = () => {
    if (selectedWireId !== null) {
      setWires((prev) => prev.filter((w) => w.id !== selectedWireId));
      setSelectedWireId(null);
      return;
    }
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const hasEndpointInSet = (termKey: string) => {
      const [idStr] = termKey.split(':');
      return idSet.has(Number(idStr));
    };
    setWires((prev) => prev.filter((w) => !hasEndpointInSet(w.a) && !hasEndpointInSet(w.b)));
    setItems((prev) => prev.filter((i) => !idSet.has(i.id)));
    setSelectedIds([]);
  };

  const rotateSelectedBy = (deltaDeg: number) => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    setItems((prev) =>
      prev.map((it) => {
        if (!idSet.has(it.id)) return it;
        const nextAngle = (((it.angle || 0) + deltaDeg + 180) % 360 + 360) % 360 - 180;
        return { ...it, angle: nextAngle };
      })
    );
  };

  // Global keyboard shortcuts: Delete / Backspace to delete, R to rotate, Ctrl+A to select all, Esc to clear
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName || '';
      if (/INPUT|SELECT|TEXTAREA/.test(tag)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        rotateSelectedBy(e.shiftKey ? -45 : 45);
      } else if (e.key === 'Escape') {
        setPendingTerm(null);
        setSelectedIds([]);
        setSelectedWireId(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(itemsRef.current.map((i) => i.id));
        setSelectedWireId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIds, selectedWireId]);

  const addNewDeviceAt = (type: DeviceType, customX?: number, customY?: number) => {
    const sp = DEVICE_SPECS[type];
    const count = items.filter((i) => i.type === type).length + 1;
    const n = items.length;
    const rawX =
      customX !== undefined ? customX - sp.w / 2 : viewport.x + (viewW - sp.w) / 2 + ((n % 4) - 1.5) * 48;
    const rawY =
      customY !== undefined ? customY - sp.h / 2 : viewport.y + (viewH - sp.h) / 2 + ((n % 3) - 1) * 48;
    const step = opts.snapGrid ? 10 : 1;
    const x = Math.round(rawX / step) * step;
    const y = Math.round(rawY / step) * step;
    const it: LabItem = {
      id: uidRef.current++,
      type,
      x,
      y,
      ...JSON.parse(JSON.stringify(sp.init || {})),
      tag: sp.pre ? `${sp.pre}${count}` : undefined,
    };
    setItems((prev) => [...prev, it]);
    setSelectedIds([it.id]);
    setSelectedWireId(null);
  };

  const handleCanvasDrop = (e: React.DragEvent<SVGSVGElement>) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/x-lab-device') as DeviceType;
    if (!type || !DEVICE_SPECS[type]) return;
    const pt = getSvgPt(e.clientX, e.clientY);
    addNewDeviceAt(type, pt.x, pt.y);
  };

  const wireGeom = (
    a: { x: number; y: number },
    b: { x: number; y: number },
    id: number,
    cx?: number,
    cy?: number
  ) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const sag = Math.min(115, 18 + dist * 0.2);
    const sd = (id % 2 ? 1 : -1) * Math.min(60, Math.abs(dy) * 0.2 + 10);
    const o = Math.abs(dx) < 80 ? sd : 0;

    if (cx !== undefined && cy !== undefined) {
      const mx = (a.x + b.x) / 2 + cx;
      const my = (a.y + b.y) / 2 + cy;
      const qx = 2 * mx - 0.5 * (a.x + b.x);
      const qy = 2 * my - 0.5 * (a.y + b.y);
      return {
        d: `M${a.x},${a.y} Q${qx},${qy} ${b.x},${b.y}`,
        midX: mx,
        midY: my,
      };
    }

    const c1x = a.x + o;
    const c1y = a.y + sag;
    const c2x = b.x + o;
    const c2y = b.y + sag;
    const midX = 0.125 * a.x + 0.375 * c1x + 0.375 * c2x + 0.125 * b.x;
    const midY = 0.125 * a.y + 0.375 * c1y + 0.375 * c2y + 0.125 * b.y;
    return {
      d: `M${a.x},${a.y} C${c1x},${c1y} ${c2x},${c2y} ${b.x},${b.y}`,
      midX,
      midY,
    };
  };

  const wireColor = (w: LabWire) => {
    const a = termAbs(w.a);
    const b = termAbs(w.b);
    return a?.t.col === 'red' || b?.t.col === 'red' ? '#ef4444' : '#334155';
  };

  const currentExp = experiments[expIdx];
  const currentStep = currentExp.steps[stepIdx];
  const verdict = currentExp.verdict(
    S,
    rows.map((r) => r.cells),
    pts
  );

  const handleRecordData = () => {
    if (!currentStep.rec) return;
    const r = currentStep.rec();
    if (r.err) {
      setMsg({ c: 'err', t: r.err });
      return;
    }
    if (r.S) setS((prev) => ({ ...prev, ...r.S }));
    if (r.cells) {
      const row: DataTableRow = { cells: r.cells, key: r.key };
      setRows((prev) => {
        if (r.key != null) {
          const idx = prev.findIndex((x) => x.key === r.key);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = row;
            return copy;
          }
        }
        return [...prev, row];
      });
    }
    if (r.pt) {
      setPts((prev) => {
        const filtered = prev.filter((p) => p[0] !== r.pt![0]);
        return [...filtered, r.pt!].sort((a, b) => a[0] - b[0]);
      });
    }
    setMsg({ c: 'ok', t: 'Đã ghi nhận một dòng số liệu vào bảng thực hành.' });
  };

  const exportCSV = () => {
    if (!rows.length) return;
    const lines = [
      currentExp.cols.join(','),
      ...rows.map((r) => r.cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BaoCao_${currentExp.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const schematic = useMemo(
    () => buildSchematicSVG(items, wires, queue, mode === 'guided', params),
    [items, wires, queue, mode, params]
  );

  const selectedItem =
    selectedIds.length === 1 ? items.find((i) => i.id === selectedIds[0]) || null : null;
  const hasSelection = selectedIds.length > 0 || selectedWireId !== null;

  return (
    <div className="h-full flex flex-col bg-slate-100 dark:bg-slate-950 select-none overflow-hidden">
      {/* DRAW.IO STYLE TOP SECONDARY ACTION TOOLBAR */}
      <div className="h-10 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
            title="Ẩn/Hiện thư viện linh kiện bên trái"
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {leftSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>

          <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-1" />

          {/* Zoom Controls like Draw.io */}
          <button
            onClick={() => applyZoomAt(zoom / 1.18)}
            title="Thu nhỏ (-)"
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => applyZoomAt(1)}
            title="Đặt lại tỉ lệ 100%"
            className="px-2 py-1 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 font-mono-num font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={() => applyZoomAt(zoom * 1.18)}
            title="Phóng to (+)"
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={fitAllDevices}
            title="Căn vừa toàn bộ thiết bị trên bàn"
            className="px-2 py-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center gap-1 font-medium cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden md:inline">Vừa khung</span>
          </button>

          <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-1" />

          {/* Selection vs Pan Tool */}
          <button
            onClick={() => setActiveTool('select')}
            className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
              activeTool === 'select'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span>Chọn & Nối dây</span>
          </button>
          <button
            onClick={() => setActiveTool('pan')}
            className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
              activeTool === 'pan'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                : 'hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>Lia bàn</span>
          </button>

          {hasSelection && (
            <>
              <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-1" />
              {selectedIds.length > 0 && (
                <>
                  <button
                    onClick={() => rotateSelectedBy(-45)}
                    title="Xoay trái 45° (Shift+R)"
                    className="px-2 py-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>↺ -45°</span>
                  </button>
                  <button
                    onClick={() => rotateSelectedBy(45)}
                    title="Xoay phải 45° (Phím R)"
                    className="px-2 py-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>↻ +45°</span>
                  </button>
                </>
              )}
              <button
                onClick={deleteSelected}
                className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  Xóa {selectedIds.length > 1 ? `(${selectedIds.length} thiết bị)` : ''}
                </span>
              </button>
            </>
          )}
        </div>

        {/* Center Status Message */}
        <div className="hidden lg:flex items-center gap-2">
          {pendingTerm && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 font-semibold">
              Đang nối dây: Bấm vào chốt cực thứ 2
            </span>
          )}
          {sim.warn.length > 0 ? (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {sim.warn[0].t}
            </span>
          ) : items.length > 0 ? (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Mạch điện sẵn sàng ({items.length} thiết bị · {wires.length} dây nối)
            </span>
          ) : null}
        </div>

        {/* Right Actions: Magnetic Field Mode Toggle, Schematic Toggle & Right Panel Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setOpts({ ...opts, showMagneticField: !opts.showMagneticField })}
            className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 border cursor-pointer ${
              opts.showMagneticField
                ? 'bg-sky-500 text-slate-950 border-sky-500 shadow-xs'
                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
            title="Bật/Tắt chế độ xem Đường sức từ & Phổ từ trường"
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Đường sức từ</span>
          </button>

          <button
            onClick={() => setOpts({ ...opts, showSchematicDrawer: !opts.showSchematicDrawer })}
            className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 border cursor-pointer ${
              opts.showSchematicDrawer
                ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                : 'border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Sơ đồ mạch</span>
          </button>

          <button
            onClick={() => setRightSidebarOpen(!rightSidebarOpen)}
            title="Ẩn/Hiện bảng thuộc tính bên phải"
            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            {rightSidebarOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* DRAW.IO 3-PANE WORKSPACE BODY */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* LEFT PANE: DRAW.IO COMPONENT STENCIL LIBRARY */}
        {leftSidebarOpen && (
          <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
            {/* Search Box */}
            <div className="p-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Nhập / để tìm thiết bị..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400 text-center">
                Kéo thả hoặc bấm vào thiết bị để thêm lên bàn
              </div>
            </div>

            {/* Accordion Categories */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {TOOL_GROUPS.map((group) => {
                const filtered = group.types.filter((t) =>
                  DEVICE_SPECS[t].name.toLowerCase().includes(searchQuery.toLowerCase())
                );
                if (filtered.length === 0) return null;
                const isCollapsed = Boolean(collapsedGroups[group.cat]);

                return (
                  <div key={group.cat} className="p-2.5">
                    <button
                      onClick={() =>
                        setCollapsedGroups({ ...collapsedGroups, [group.cat]: !isCollapsed })
                      }
                      className="w-full flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            isCollapsed ? '-rotate-90' : ''
                          }`}
                        />
                        {group.title}
                      </span>
                      <span className="text-[10px] text-slate-400 font-normal">{filtered.length}</span>
                    </button>

                    {!isCollapsed && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {filtered.map((t) => (
                          <div
                            key={t}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('application/x-lab-device', t);
                            }}
                            onClick={() => addNewDeviceAt(t)}
                            className="p-2 rounded-xl border border-slate-200/90 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 bg-white dark:bg-slate-800/40 hover:bg-emerald-500/5 transition flex flex-col items-center justify-center text-center gap-1 cursor-grab active:cursor-grabbing group shadow-2xs"
                          >
                            <div className="h-9 flex items-center justify-center group-hover:scale-105 transition">
                              <PhysicsSymbolIcon type={t} />
                            </div>
                            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-tight">
                              {DEVICE_SPECS[t].name}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Quick Sandbox Presets inside Left Accordion */}
              {mode === 'sandbox' && (
                <div className="p-2.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    Mẫu mạch dựng sẵn
                  </div>
                  <div className="space-y-1.5">
                    {ELECTROMAGNETISM_SANDBOX_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => buildWithContext(preset.build, true)}
                        className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-slate-50 dark:bg-slate-800/40 text-[11px] transition cursor-pointer"
                      >
                        <div className="font-bold text-slate-800 dark:text-slate-100">
                          {preset.title}
                        </div>
                        <div className="text-slate-400 text-[10px] mt-0.5 line-clamp-1">
                          {preset.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* CENTER PANE: INFINITE GRAPH-PAPER CANVAS */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden">
          {/* Floating Probe Tooltip */}
          {hoveredProbe && (
            <div
              className="pointer-events-none absolute z-20 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-emerald-500/50 text-xs text-white shadow-xl"
              style={{
                left: Math.min(hoveredProbe.x + 14, 720),
                top: Math.max(12, hoveredProbe.y - 46),
              }}
            >
              <div className="font-bold text-emerald-400">{hoveredProbe.title}</div>
              <div className="font-mono-num text-[11px] text-slate-200">{hoveredProbe.detail}</div>
            </div>
          )}

          <svg
            ref={svgRef}
            viewBox={`${viewport.x} ${viewport.y} ${viewW} ${viewH}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onContextMenu={(e) => e.preventDefault()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleCanvasDrop}
            className={`w-full h-full block select-none touch-none ${
              opts.canvasBg === 'paper'
                ? 'bg-[#f8fafc] canvas-light-paper'
                : 'bg-[#0b111e]'
            } ${activeTool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
          >
            <TactileSVGDefs />

            {/* Infinite Graph Paper Grid Background */}
            {opts.showGrid && (
              <rect
                x={viewport.x - viewW}
                y={viewport.y - viewH}
                width={viewW * 3}
                height={viewH * 3}
                fill={
                  opts.canvasBg === 'paper' ? 'url(#drawio-grid)' : 'url(#bench-grid-major)'
                }
              />
            )}

            {/* Magnetic Field Lines & Vector Compass Grid Visualization Layer */}
            {opts.showMagneticField && (() => {
              const magSources = getMagneticSources(items, sim);
              const fieldCurves = traceMagneticFieldLines(items, sim);
              const gridStep = 75;
              const startX = Math.floor((viewport.x - 80) / gridStep) * gridStep;
              const endX = viewport.x + viewW + 80;
              const startY = Math.floor((viewport.y - 80) / gridStep) * gridStep;
              const endY = viewport.y + viewH + 80;
              const needles: { x: number; y: number; deg: number; op: number }[] = [];

              for (let gx = startX; gx <= endX; gx += gridStep) {
                for (let gy = startY; gy <= endY; gy += gridStep) {
                  const B = fieldAt(gx, gy, items, sim);
                  const mag = Math.hypot(B.x, B.y);
                  const deg = (Math.atan2(B.y, B.x) * 180) / Math.PI;
                  const op = Math.min(0.85, Math.max(0.2, Math.log10(1 + mag * 4) * 0.55));
                  needles.push({ x: gx, y: gy, deg, op });
                }
              }

              return (
                <g pointerEvents="none">
                  {/* Micro Iron-Filing / Vector Compass Grid */}
                  {needles.map((nd, idx) => (
                    <g
                      key={`nd-${idx}`}
                      transform={`translate(${nd.x} ${nd.y}) rotate(${nd.deg.toFixed(1)})`}
                      opacity={nd.op.toFixed(2)}
                    >
                      <line x1="-11" y1="0" x2="11" y2="0" stroke="#0284c7" strokeWidth="1.5" />
                      <polygon points="12,0 6,-3 6,3" fill="#ef4444" />
                    </g>
                  ))}

                  {/* Continuous Streamlines from North to South poles */}
                  {fieldCurves.map((ln, idx) => (
                    <g key={`fl-${idx}`}>
                      <path
                        d={ln.d}
                        fill="none"
                        stroke="#0ea5e9"
                        strokeWidth="2.1"
                        strokeDasharray="6 4"
                        strokeOpacity="0.82"
                      />
                      <g
                        transform={`translate(${ln.arrowX.toFixed(1)} ${ln.arrowY.toFixed(
                          1
                        )}) rotate(${ln.arrowDeg.toFixed(1)})`}
                      >
                        <polygon points="7,0 -4,-4.2 -4,4.2" fill="#0284c7" />
                      </g>
                    </g>
                  ))}

                  {/* Active Pole Badges (N / S) in World Coordinates */}
                  {magSources.map((src, idx) => (
                    <g key={`pole-${idx}`} opacity="0.9">
                      <circle
                        cx={src.northX}
                        cy={src.northY}
                        r="14"
                        fill="#ef4444"
                        fillOpacity="0.22"
                        stroke="#ef4444"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx={src.southX}
                        cy={src.southY}
                        r="14"
                        fill="#3b82f6"
                        fillOpacity="0.22"
                        stroke="#3b82f6"
                        strokeWidth="1.5"
                      />
                    </g>
                  ))}
                </g>
              );
            })()}

            {/* Wires & Animated Electron Stream */}
            <g>
              {wires.map((w) => {
                const isReconnectingThis =
                  dragRef.current?.kind === 'wire-reconnect' && dragRef.current.wireId === w.id;
                const a = termAbs(w.a);
                const b = termAbs(w.b);
                if (!a || !b) return null;
                const { d, midX, midY } = wireGeom(a, b, w.id, w.cx, w.cy);
                const isSel = selectedWireId === w.id;
                const col = wireColor(w);
                const devCurrent =
                  sim.res[a.it.id]?.I || sim.res[b.it.id]?.I || sim.res[a.it.id]?.v || 0;
                const hasFlow =
                  opts.electrons &&
                  Math.abs(devCurrent) > 0.02 &&
                  sim.warn.every((x) => x.c !== 'warn');

                return (
                  <g key={w.id} data-w={w.id} opacity={isReconnectingThis ? 0.3 : 1}>
                    {isSel && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#0ea5e9"
                        strokeWidth="12"
                        strokeOpacity="0.45"
                        strokeLinecap="round"
                      />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke={col}
                      strokeWidth="6"
                      strokeLinecap="round"
                      filter="url(#wire-shadow)"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#ffffff"
                      strokeOpacity="0.24"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    {hasFlow && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="2.4"
                        strokeDasharray="4 14"
                        strokeLinecap="round"
                        className="electron-stream"
                      />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="18"
                      className="cursor-pointer"
                    />
                    {/* Midpoint Stretch / Bend Handle when Wire is Selected */}
                    {isSel && (
                      <g
                        data-wire-mid={w.id}
                        transform={`translate(${midX} ${midY})`}
                        className="cursor-move"
                      >
                        <circle r="15" fill="transparent" />
                        <circle
                          r="8.5"
                          fill="#facc15"
                          stroke="#0f172a"
                          strokeWidth="2"
                        />
                        <circle r="3" fill="#0f172a" />
                      </g>
                    )}
                  </g>
                );
              })}

              {tmpLine && (() => {
                const fromAbs = termAbs(tmpLine.from);
                if (!fromAbs) return null;
                return (
                  <path
                    d={wireGeom(fromAbs, tmpLine.to, 0).d}
                    fill="none"
                    stroke="#facc15"
                    strokeWidth="4.5"
                    strokeDasharray="8 6"
                  />
                );
              })()}
            </g>

            {/* Devices Layer */}
            <g>
              {items.map((it) => {
                const sp = DEVICE_SPECS[it.type];
                const r = sim.res[it.id];
                const isSel = selectedIds.includes(it.id);
                const ang = it.angle || 0;

                return (
                  <g
                    key={it.id}
                    data-id={it.id}
                    transform={`translate(${it.x} ${it.y}) rotate(${ang} ${sp.w / 2} ${sp.h / 2})`}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerEnter={(e) => {
                      if (!r) return;
                      const rect = svgRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      const detailParts: string[] = [];
                      if (r.I !== undefined) detailParts.push(`I = ${fmtNum(Math.abs(r.I), 3)} A`);
                      if (r.V_drop !== undefined) detailParts.push(`U = ${fmtNum(Math.abs(r.V_drop), 2)} V`);
                      if (r.P !== undefined) detailParts.push(`P = ${fmtNum(r.P, 2)} W`);
                      if (r.v !== undefined && r.unit) detailParts.push(`Số đo = ${fmtNum(r.v, 2)} ${r.unit}`);
                      if (detailParts.length) {
                        setHoveredProbe({
                          title: `${getLabelOf(it)} (${sp.name})`,
                          detail: detailParts.join(' · '),
                          x: e.clientX - rect.left,
                          y: e.clientY - rect.top,
                        });
                      }
                    }}
                    onPointerLeave={() => setHoveredProbe(null)}
                  >
                    <rect width={sp.w} height={sp.h} fill="transparent" />
                    <TactileDeviceRenderer
                      item={it}
                      res={r}
                      sim={sim}
                      allItems={items}
                      params={params}
                      opts={opts}
                    />
                    {isSel && (
                      <g>
                        <rect
                          x="-7"
                          y="-7"
                          width={sp.w + 14}
                          height={sp.h + 14}
                          rx="14"
                          fill="none"
                          stroke="#0ea5e9"
                          strokeWidth="2.6"
                          strokeDasharray="6 4"
                        />
                        {/* Draw.io Style Top Rotation Handle */}
                        <line
                          x1={sp.w / 2}
                          y1="-7"
                          x2={sp.w / 2}
                          y2="-28"
                          stroke="#0ea5e9"
                          strokeWidth="2"
                        />
                        <g
                          data-rotate={it.id}
                          transform={`translate(${sp.w / 2} -32)`}
                          className="cursor-alias"
                        >
                          <circle r="13" fill="transparent" />
                          <circle
                            r="7.5"
                            fill="#ffffff"
                            stroke="#0284c7"
                            strokeWidth="2.2"
                          />
                          <circle r="2.5" fill="#0284c7" />
                        </g>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Rubber-band Marquee Selection Box */}
            {marqueeBox && (
              <rect
                x={Math.min(marqueeBox.x1, marqueeBox.x2)}
                y={Math.min(marqueeBox.y1, marqueeBox.y2)}
                width={Math.abs(marqueeBox.x2 - marqueeBox.x1)}
                height={Math.abs(marqueeBox.y2 - marqueeBox.y1)}
                fill="#0ea5e9"
                fillOpacity="0.14"
                stroke="#0284c7"
                strokeWidth="1.8"
                strokeDasharray="5 3"
                pointerEvents="none"
              />
            )}

            {/* 2.5D Metallic Binding Post Terminals Layer */}
            <g>
              {items.map((it) =>
                getTermList(it).map((t) => {
                  const k = `${it.id}:${t.k}`;
                  const abs = termAbs(k);
                  if (!abs) return null;
                  const isRed = t.col === 'red';
                  return (
                    <g
                      key={k}
                      data-t={k}
                      transform={`translate(${abs.x} ${abs.y})`}
                      className="cursor-crosshair"
                    >
                      <circle r="16" fill="transparent" />
                      <circle
                        r="10.5"
                        fill="url(#metal-silver)"
                        stroke="#0f172a"
                        strokeWidth="1.5"
                      />
                      <circle
                        r="8.2"
                        fill={isRed ? '#dc2626' : '#1e293b'}
                        stroke="#ffffff"
                        strokeOpacity="0.6"
                        strokeWidth="1"
                      />
                      <circle r="3.2" fill="#090d16" stroke="#f59e0b" strokeWidth="1" />
                      {t.lab && (
                        <text
                          y="-13"
                          textAnchor="middle"
                          fill={isRed ? '#ef4444' : '#64748b'}
                          fontSize="9.5"
                          fontWeight="800"
                        >
                          {t.lab}
                        </text>
                      )}
                      {pendingTerm === k && (
                        <circle
                          r="15"
                          fill="none"
                          stroke="#facc15"
                          strokeWidth="3"
                          className="hint-pulse"
                        />
                      )}
                    </g>
                  );
                })
              )}
            </g>

            {/* Guided Step Blinking Hints */}
            <g>
              {hintTerms.map((k) => {
                const a = termAbs(k);
                return a ? (
                  <circle
                    key={k}
                    cx={a.x}
                    cy={a.y}
                    r="17"
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="3.5"
                    pointerEvents="none"
                    className="hint-pulse"
                  />
                ) : null;
              })}
            </g>

            {/* Selected Wire Endpoint Reconnect Handles (Rendered on top of terminals so user can grab and move either end!) */}
            {selectedWireId !== null &&
              (() => {
                const selWire = wires.find((w) => w.id === selectedWireId);
                if (!selWire) return null;
                const endA = termAbs(selWire.a);
                const endB = termAbs(selWire.b);
                return (
                  <g>
                    {endA && (
                      <g
                        data-wire-end="a"
                        data-wire-id={selWire.id}
                        transform={`translate(${endA.x} ${endA.y})`}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <circle r="17" fill="transparent" />
                        <circle
                          r="12"
                          fill="#0ea5e9"
                          fillOpacity="0.25"
                          stroke="#0284c7"
                          strokeWidth="2.5"
                          strokeDasharray="4 2"
                        />
                        <circle r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
                      </g>
                    )}
                    {endB && (
                      <g
                        data-wire-end="b"
                        data-wire-id={selWire.id}
                        transform={`translate(${endB.x} ${endB.y})`}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <circle r="17" fill="transparent" />
                        <circle
                          r="12"
                          fill="#0ea5e9"
                          fillOpacity="0.25"
                          stroke="#0284c7"
                          strokeWidth="2.5"
                          strokeDasharray="4 2"
                        />
                        <circle r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />
                      </g>
                    )}
                  </g>
                );
              })()}
          </svg>

          {/* Collapsible Bottom Schematic Drawer */}
          {opts.showSchematicDrawer && (
            <div className="h-44 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3 overflow-y-auto">
              <div className="flex items-center justify-between mb-1.5 text-xs">
                <span className="font-bold flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-emerald-500" />
                  Sơ đồ nguyên lý tự động
                </span>
                <span className="text-slate-400">{schematic.noteText}</span>
              </div>
              {schematic.svgHtml ? (
                <svg
                  viewBox={`0 0 ${schematic.width} ${schematic.height}`}
                  className="w-full h-28 text-slate-900 dark:text-slate-100 [&_path.diagram-line]:stroke-current [&_path.diagram-line]:stroke-2 [&_path.diagram-line]:fill-none [&_path.diagram-planned]:stroke-amber-500 [&_path.diagram-planned]:[stroke-dasharray:6_5] [&_.diagram-symbol]:fill-white dark:[&_.diagram-symbol]:fill-slate-900 [&_.diagram-symbol]:stroke-current [&_.diagram-symbol]:stroke-2 [&_.diagram-label]:fill-current [&_.diagram-label]:text-[13px] [&_.diagram-label]:font-bold [&_.diagram-small]:fill-slate-500 [&_.diagram-small]:text-[11px] [&_.diagram-meter]:fill-current [&_.diagram-meter]:text-[17px] [&_.diagram-meter]:font-extrabold [&_.diagram-node]:fill-emerald-500 [&_.diagram-open]:fill-amber-400"
                  dangerouslySetInnerHTML={{ __html: schematic.svgHtml }}
                />
              ) : (
                <div className="text-xs text-slate-400 text-center py-6">
                  Chưa có linh kiện điện trên bàn.
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT PANE: DRAW.IO TABBED INSPECTOR & EXPERIMENT PANEL */}
        {rightSidebarOpen && (
          <aside className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
            {/* Draw.io Style Top Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs font-bold">
              <button
                onClick={() => setRightTab('experiment')}
                className={`py-2.5 border-b-2 transition cursor-pointer ${
                  rightTab === 'experiment'
                    ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {mode === 'guided' ? 'Bài học' : 'Khám phá'}
              </button>
              <button
                onClick={() => setRightTab('inspector')}
                className={`py-2.5 border-b-2 transition cursor-pointer ${
                  rightTab === 'inspector'
                    ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Thiết bị
              </button>
              <button
                onClick={() => setRightTab('canvas')}
                className={`py-2.5 border-b-2 transition cursor-pointer ${
                  rightTab === 'canvas'
                    ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Bàn vẽ
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
              {rightTab === 'experiment' && (
                <>
                  {mode === 'guided' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Bài Thí Nghiệm
                        </label>
                        <select
                          value={expIdx}
                          onChange={(e) => {
                            const nextIdx = Number(e.target.value);
                            setRows([]);
                            setS({});
                            setPts([]);
                            loadGuidedStep(nextIdx, 0);
                          }}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                        >
                          {experiments.map((exp, idx) => (
                            <option key={exp.id} value={idx}>
                              Bài {idx + 1}. {exp.name}
                            </option>
                          ))}
                        </select>
                        <p className="text-slate-500 dark:text-slate-400 mt-1.5">{currentExp.goal}</p>
                      </div>

                      <ol className="space-y-1.5">
                        {currentExp.steps.map((s, i) => {
                          const active = i === stepIdx;
                          return (
                            <li
                              key={i}
                              onClick={() => loadGuidedStep(expIdx, i)}
                              className={`p-2 rounded-xl border transition cursor-pointer ${
                                active
                                  ? 'border-emerald-500 bg-emerald-500/10 text-slate-900 dark:text-white'
                                  : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-500'
                              }`}
                            >
                              <div className="font-bold">
                                Bước {i + 1}. {s.t}
                              </div>
                              {active && (
                                <div className="mt-1 text-slate-600 dark:text-slate-300">{s.d}</div>
                              )}
                            </li>
                          );
                        })}
                      </ol>

                      <div className="flex gap-1.5">
                        <button
                          disabled={stepIdx === 0}
                          onClick={() => loadGuidedStep(expIdx, stepIdx - 1)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          Trước
                        </button>
                        <button
                          disabled={stepIdx >= currentExp.steps.length - 1}
                          onClick={() => loadGuidedStep(expIdx, stepIdx + 1)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 disabled:opacity-40 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          Tiếp
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => loadGuidedStep(expIdx, stepIdx)}
                          className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold ml-auto cursor-pointer"
                        >
                          Dựng lại
                        </button>
                      </div>

                      {queue.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold">
                              Nối dây ({queue.filter(qDone).length}/{queue.length})
                            </span>
                            <div className="flex gap-1">
                              <button
                                disabled={!nextPlannedWire}
                                onClick={wireNext}
                                className="px-2 py-1 rounded bg-emerald-500 text-slate-950 disabled:opacity-40 font-bold cursor-pointer"
                              >
                                Nối tiếp
                              </button>
                              <button
                                disabled={!nextPlannedWire}
                                onClick={wireAll}
                                className="px-2 py-1 rounded border border-slate-400 disabled:opacity-40 font-semibold cursor-pointer"
                              >
                                Tất cả
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {(currentStep.rec || currentStep.acts) && (
                        <div className="flex flex-wrap gap-1.5">
                          {currentStep.rec && (
                            <button
                              onClick={handleRecordData}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                            >
                              + Ghi số liệu
                            </button>
                          )}
                          {(currentStep.acts || []).map((a, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                a.fn();
                                setMsg(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                            >
                              {a.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {msg && (
                        <div
                          className={`p-2 rounded-lg font-semibold ${
                            msg.c === 'ok'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          {msg.t}
                        </div>
                      )}

                      {(rows.length > 0 || currentStep.rec) && (
                        <div className="space-y-1.5">
                          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                            <table className="w-full text-[11px] text-left border-collapse font-mono-num">
                              <thead>
                                <tr className="bg-slate-100 dark:bg-slate-800">
                                  {currentExp.cols.map((c) => (
                                    <th key={c} className="p-1.5 font-bold border-b border-slate-200 dark:border-slate-700">
                                      {c}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {rows.map((r, ri) => (
                                  <tr key={ri} className="border-b border-slate-200/60 dark:border-slate-800">
                                    {r.cells.map((cell, ci) => (
                                      <td key={ci} className="p-1.5">
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {rows.length > 0 && (
                            <div className="flex justify-between">
                              <button
                                onClick={exportCSV}
                                className="text-[11px] font-semibold flex items-center gap-1 text-emerald-500 cursor-pointer"
                              >
                                <Download className="w-3 h-3" /> Xuất CSV
                              </button>
                              <button
                                onClick={() => {
                                  setRows([]);
                                  setS({});
                                  setPts([]);
                                }}
                                className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                              >
                                Xóa bảng
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {verdict && (
                        <div
                          className={`p-2.5 rounded-xl border ${
                            verdict.ok
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-200'
                              : 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-200'
                          }`}
                        >
                          <div className="font-bold mb-1">Kết luận thực nghiệm:</div>
                          <div dangerouslySetInnerHTML={{ __html: verdict.html }} />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          Mẫu Mạch Tự Do
                        </span>
                        <button
                          onClick={() => {
                            setItems([]);
                            setWires([]);
                            setSelectedIds([]);
                            setSelectedWireId(null);
                          }}
                          className="text-rose-500 hover:underline font-semibold cursor-pointer"
                        >
                          Xóa sạch bàn
                        </button>
                      </div>
                      {ELECTROMAGNETISM_SANDBOX_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          onClick={() => buildWithContext(preset.build, true)}
                          className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-800/50 transition cursor-pointer"
                        >
                          <div className="font-bold text-slate-900 dark:text-white">{preset.title}</div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {preset.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {rightTab === 'inspector' && (
                <div className="space-y-3">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                    <div className="flex justify-between mb-1">
                      <span className="font-semibold text-slate-500">Điện áp mỗi viên Pin</span>
                      <span className="font-mono-num font-bold text-emerald-500">{params.voltage} V</span>
                    </div>
                    <input
                      type="range"
                      min="1.5"
                      max="15"
                      step="0.5"
                      value={params.voltage}
                      onChange={(e) => setParams({ ...params, voltage: Number(e.target.value) })}
                      className="w-full accent-emerald-500"
                    />
                  </div>

                  {selectedItem ? (
                    <div className="space-y-3">
                      <div className="font-bold text-emerald-500">
                        {getLabelOf(selectedItem)} ({DEVICE_SPECS[selectedItem.type].name})
                      </div>

                      {/* Rotation Angle Controls */}
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-500 font-semibold">Góc xoay thiết bị</span>
                          <span className="font-mono-num font-bold text-sky-500">
                            {selectedItem.angle || 0}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          step="5"
                          value={selectedItem.angle || 0}
                          onChange={(e) =>
                            updateItem(selectedItem.id, { angle: Number(e.target.value) })
                          }
                          className="w-full accent-sky-500"
                        />
                        <div className="grid grid-cols-4 gap-1">
                          {[
                            { l: '↺ -90°', fn: () => updateItem(selectedItem.id, { angle: (((selectedItem.angle || 0) - 90 + 180) % 360 + 360) % 360 - 180 }) },
                            { l: '0°', fn: () => updateItem(selectedItem.id, { angle: 0 }) },
                            { l: '↻ +90°', fn: () => updateItem(selectedItem.id, { angle: (((selectedItem.angle || 0) + 90 + 180) % 360 + 360) % 360 - 180 }) },
                            { l: '180°', fn: () => updateItem(selectedItem.id, { angle: 180 }) },
                          ].map((b) => (
                            <button
                              key={b.l}
                              onClick={b.fn}
                              className="py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500 font-bold text-[11px] cursor-pointer"
                            >
                              {b.l}
                            </button>
                          ))}
                        </div>
                      </div>

                      {(selectedItem.type === 'bulb' || selectedItem.type === 'res') && (
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-400">Điện trở ($R$)</span>
                            <span className="font-mono-num font-bold">{selectedItem.R || 10} Ω</span>
                          </div>
                          <input
                            type="range"
                            min="2"
                            max="50"
                            step="1"
                            value={selectedItem.R || 10}
                            onChange={(e) => updateItem(selectedItem.id, { R: Number(e.target.value) })}
                            className="w-full accent-emerald-500"
                          />
                        </div>
                      )}

                      {selectedItem.type === 'sw' && (
                        <button
                          onClick={() => updateItem(selectedItem.id, { closed: !selectedItem.closed })}
                          className="w-full py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                        >
                          {selectedItem.closed ? 'Mở công tắc K' : 'Đóng công tắc K'}
                        </button>
                      )}

                      {(selectedItem.type === 'pin' ||
                        selectedItem.type === 'bar' ||
                        selectedItem.type === 'uMag' ||
                        selectedItem.type === 'kit' ||
                        selectedItem.type === 'railMotor') && (
                        <button
                          onClick={() => updateItem(selectedItem.id, { flip: !selectedItem.flip })}
                          className="w-full py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer"
                        >
                          ⇄ Đảo cực (+/- hoặc N/S)
                        </button>
                      )}

                      {selectedItem.type === 'dayR' && (
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-slate-400">Con chạy C (AC)</span>
                            <span className="font-mono-num font-bold">{selectedItem.pos ?? 20} cm</span>
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={selectedItem.pos ?? 20}
                            onChange={(e) => updateItem(selectedItem.id, { pos: Number(e.target.value) })}
                            className="w-full accent-emerald-500"
                          />
                        </div>
                      )}

                      <button
                        onClick={deleteSelected}
                        className="w-full py-2 rounded-xl bg-rose-500/15 text-rose-500 font-bold cursor-pointer"
                      >
                        Xóa thiết bị này
                      </button>
                    </div>
                  ) : selectedIds.length > 1 ? (
                    <div className="space-y-3">
                      <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-600 dark:text-sky-300 font-bold">
                        Đang chọn cùng lúc {selectedIds.length} thiết bị
                      </div>
                      <p className="text-slate-500 dark:text-slate-400">
                        Bạn có thể nhấn giữ chuột trái vào bất kỳ thiết bị nào trong nhóm để kéo di chuyển cả cụm, hoặc nhấn phím <b>Delete / Backspace</b> để xóa hàng loạt.
                      </p>
                      <button
                        onClick={deleteSelected}
                        className="w-full py-2 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 font-bold cursor-pointer"
                      >
                        Xóa {selectedIds.length} thiết bị đã chọn
                      </button>
                    </div>
                  ) : selectedWireId !== null ? (
                    (() => {
                      const selWire = wires.find((w) => w.id === selectedWireId);
                      return (
                        <div className="space-y-3">
                          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 font-bold">
                            Đang chọn: Dây dẫn điện
                          </div>
                          <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc pl-4">
                            <li>
                              <b>Kéo dài / uốn cong dây:</b> Nhấn giữ chuột trái vào <b>núm tròn màu vàng ở giữa sợi dây</b> và kéo ra vị trí bất kỳ để mở rộng hoặc tránh đè lên thiết bị khác.
                            </li>
                            <li>
                              <b>Đổi vị trí kết nối:</b> Nhấn giữ chuột trái vào <b>vòng tròn xanh dương ở 2 đầu dây</b> và kéo thả sang chốt cắm của thiết bị khác.
                            </li>
                          </ul>
                          {selWire && (selWire.cx !== undefined || selWire.cy !== undefined) && (
                            <button
                              onClick={() =>
                                setWires((prev) =>
                                  prev.map((w) =>
                                    w.id === selWire.id ? { ...w, cx: undefined, cy: undefined } : w
                                  )
                                )
                              }
                              className="w-full py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
                            >
                              Đặt lại độ cong mặc định
                            </button>
                          )}
                          <button
                            onClick={deleteSelected}
                            className="w-full py-2 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 font-bold cursor-pointer"
                          >
                            Xóa sợi dây này
                          </button>
                        </div>
                      );
                    })()
                  ) : (
                    <p className="text-slate-400">
                      Bấm chọn một thiết bị hoặc sợi dây dẫn (hoặc kéo chuột trái quét vùng chọn nhiều thiết bị) trên mặt giấy lưới để tinh chỉnh hoặc xóa.
                    </p>
                  )}
                </div>
              )}

              {rightTab === 'canvas' && (
                <div className="space-y-3">
                  <div className="font-bold text-slate-700 dark:text-slate-200">Xem & Lưới (Draw.io Grid)</div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Hiển thị lưới ô vuông (10 pt)</span>
                    <input
                      type="checkbox"
                      checked={opts.showGrid}
                      onChange={(e) => setOpts({ ...opts, showGrid: e.target.checked })}
                      className="accent-emerald-500"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Bắt dính lưới khi kéo (Snap)</span>
                    <input
                      type="checkbox"
                      checked={opts.snapGrid}
                      onChange={(e) => setOpts({ ...opts, snapGrid: e.target.checked })}
                      className="accent-emerald-500"
                    />
                  </label>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="font-bold mb-1.5">Màu nền mặt bàn</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setOpts({ ...opts, canvasBg: 'paper' })}
                        className={`py-1.5 rounded-lg border font-semibold cursor-pointer ${
                          opts.canvasBg === 'paper'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        Giấy trắng Draw.io
                      </button>
                      <button
                        onClick={() => setOpts({ ...opts, canvasBg: 'dark' })}
                        className={`py-1.5 rounded-lg border font-semibold cursor-pointer ${
                          opts.canvasBg === 'dark'
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        Bàn kỹ thuật tối
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="font-bold">Tùy chọn mô phỏng</div>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="font-semibold text-sky-600 dark:text-sky-400">
                        Xem đường sức từ & Từ trường
                      </span>
                      <input
                        type="checkbox"
                        checked={opts.showMagneticField}
                        onChange={(e) =>
                          setOpts({ ...opts, showMagneticField: e.target.checked })
                        }
                        className="accent-sky-500"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Hạt Electron chạy trên dây</span>
                      <input
                        type="checkbox"
                        checked={opts.electrons}
                        onChange={(e) => setOpts({ ...opts, electrons: e.target.checked })}
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Hiện cực từ N/S & Vectơ lực</span>
                      <input
                        type="checkbox"
                        checked={opts.hints}
                        onChange={(e) => setOpts({ ...opts, hints: e.target.checked })}
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Số điện tử LCD trên đồng hồ</span>
                      <input
                        type="checkbox"
                        checked={opts.digital}
                        onChange={(e) => setOpts({ ...opts, digital: e.target.checked })}
                        className="accent-emerald-500"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Hiện giá trị điện trở Ω thật</span>
                      <input
                        type="checkbox"
                        checked={opts.real}
                        onChange={(e) => setOpts({ ...opts, real: e.target.checked })}
                        className="accent-emerald-500"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* DRAW.IO BOTTOM PAGE & COORDINATE STATUS BAR */}
      <footer className="h-7 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-3">
          <span className="font-bold text-emerald-600 dark:text-emerald-400">
            Trang-1 · {mode === 'guided' ? `Bài ${expIdx + 1}: ${currentExp.name}` : 'Phòng thí nghiệm tự do'}
          </span>
          <span>·</span>
          <span>
            Chuột trái: Chọn, quét chọn nhiều thiết bị & kéo di chuyển nhóm · Chuột phải: Kéo di chuyển khung hình · Con lăn: Thu/Phóng 15%–300%
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono-num">
          <span>
            Tâm nhìn: ({Math.round(viewport.x)}, {Math.round(viewport.y)})
          </span>
          <span>·</span>
          <span>Tỉ lệ: {Math.round(zoom * 100)}%</span>
        </div>
      </footer>
    </div>
  );
};
