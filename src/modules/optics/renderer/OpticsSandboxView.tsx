import React, { useEffect, useRef, useState } from 'react';
import {
  OPTICS_SANDBOX_PRESETS,
  OpticsItem,
  OpticsToolType,
  traceOpticsScene,
} from '../engine/RayTracer2D';
import { RotateCcw, Sparkles, Plus, Trash2, Compass, Eye, Sliders, ZoomIn, ZoomOut } from 'lucide-react';

const OPTICS_BASE = { w: 1100, h: 520 };
const OPTICS_MIN_ZOOM = 0.15;
const OPTICS_MAX_ZOOM = 3.0;

const OPTICS_TOOL_PALETTE: { type: OpticsToolType; name: string; badge: string }[] = [
  { type: 'laser', name: 'Nguồn Laser Đơn Sắc', badge: 'Nguồn sáng' },
  { type: 'multiBeam', name: 'Chùm Tia Song Song', badge: 'Nguồn sáng' },
  { type: 'convexLens', name: 'Thấu Kính Hội Tụ', badge: 'Thấu kính' },
  { type: 'concaveLens', name: 'Thấu Kính Phân Kỳ', badge: 'Thấu kính' },
  { type: 'planeMirror', name: 'Gương Phẳng Phản Xạ', badge: 'Gương' },
  { type: 'glassBlock', name: 'Bản Thủy Tinh Song Song', badge: 'Khúc xạ' },
  { type: 'prism', name: 'Lăng Kính Tam Giác', badge: 'Khúc xạ' },
  { type: 'protractor', name: 'Thước Đo Góc 360°', badge: 'Đo lường' },
];

export const OpticsSandboxView: React.FC = () => {
  const [items, setItems] = useState<OpticsItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [marqueeBox, setMarqueeBox] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [dragState, setDragState] = useState<
    | {
        kind: 'item';
        startMouseX: number;
        startMouseY: number;
        initialPositions: { id: number; x: number; y: number }[];
      }
    | { kind: 'rotate'; id: number; cx: number; cy: number }
    | { kind: 'marquee'; startX: number; startY: number; baseIds: number[] }
    | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number }
    | null
  >(null);
  const [showNormals, setShowNormals] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [viewport, setViewport] = useState({ x: 0, y: 0 });

  const viewW = OPTICS_BASE.w / zoom;
  const viewH = OPTICS_BASE.h / zoom;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoomStateRef = useRef({ zoom, viewport });
  zoomStateRef.current = { zoom, viewport };

  const applyZoom = (nextRaw: number, anchorX?: number, anchorY?: number) => {
    const curZoom = zoomStateRef.current.zoom;
    const curVp = zoomStateRef.current.viewport;
    const next = Math.max(OPTICS_MIN_ZOOM, Math.min(OPTICS_MAX_ZOOM, Math.round(nextRaw * 100) / 100));
    if (next === curZoom) return;
    const oldW = OPTICS_BASE.w / curZoom;
    const oldH = OPTICS_BASE.h / curZoom;
    const nw = OPTICS_BASE.w / next;
    const nh = OPTICS_BASE.h / next;
    const cx = anchorX !== undefined ? anchorX : curVp.x + oldW / 2;
    const cy = anchorY !== undefined ? anchorY : curVp.y + oldH / 2;
    const rx = (cx - curVp.x) / oldW;
    const ry = (cy - curVp.y) / oldH;
    setZoom(next);
    setViewport({
      x: cx - rx * nw,
      y: cy - ry * nh,
    });
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const cursor = pt.matrixTransform(ctm.inverse());
      const curZoom = zoomStateRef.current.zoom;
      applyZoom(curZoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), cursor.x, cursor.y);
    };
    svg.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onNativeWheel);
  }, []);

  const rays = traceOpticsScene(items);
  const selectedItem =
    selectedIds.length === 1 ? items.find((i) => i.id === selectedIds[0]) || null : null;

  const deleteSelectedOptics = () => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    setItems((prev) => prev.filter((x) => !idSet.has(x.id)));
    setSelectedIds([]);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName || '';
      if (/INPUT|SELECT|TEXTAREA/.test(tag)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelectedOptics();
      } else if (e.key === 'Escape') {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIds]);

  const updateItem = (id: number, patch: Partial<OpticsItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addTool = (type: OpticsToolType) => {
    const nextId = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    const base: OpticsItem = {
      id: nextId,
      type,
      x: Math.round(viewport.x + viewW / 2 + ((nextId * 35) % 140) - 70),
      y: Math.round(viewport.y + viewH / 2 + ((nextId * 25) % 80) - 40),
      angle: 0,
      label:
        type === 'laser'
          ? `Laser #${nextId}`
          : type === 'multiBeam'
          ? `Chùm tia #${nextId}`
          : type === 'convexLens'
          ? `TK Hội tụ #${nextId}`
          : type === 'concaveLens'
          ? `TK Phân kỳ #${nextId}`
          : type === 'planeMirror'
          ? `Gương phẳng #${nextId}`
          : type === 'glassBlock'
          ? `Bản thủy tinh #${nextId}`
          : type === 'prism'
          ? `Lăng kính #${nextId}`
          : `Thước đo góc #${nextId}`,
      focalLength: 140,
      refractiveIndex: 1.52,
      width: 170,
      height: 160,
      color: type === 'laser' ? '#f43f5e' : '#38bdf8',
      raysCount: 5,
    };
    setItems((prev) => [...prev, base]);
    setSelectedIds([nextId]);
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    // Right mouse button (button === 2) or Middle button pans the viewport
    if (e.button === 2 || e.button === 1) {
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      setDragState({
        kind: 'pan',
        sx: e.clientX,
        sy: e.clientY,
        vx: viewport.x,
        vy: viewport.y,
      });
      return;
    }
    if (e.button !== 0) return;

    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const cursor = pt.matrixTransform(svg.getScreenCTM()!.inverse());

    const rotEl = (e.target as Element).closest('[data-optic-rotate]');
    if (rotEl) {
      const id = Number(rotEl.getAttribute('data-optic-rotate'));
      const it = items.find((x) => x.id === id);
      if (it) {
        setSelectedIds([id]);
        setDragState({ kind: 'rotate', id, cx: it.x, cy: it.y });
      }
      return;
    }

    const target = (e.target as Element).closest('[data-optic-id]');
    if (!target) {
      // Left-click drag on empty background starts marquee selection
      const baseIds = e.shiftKey ? selectedIds : [];
      if (!e.shiftKey) setSelectedIds([]);
      setMarqueeBox({ x1: cursor.x, y1: cursor.y, x2: cursor.x, y2: cursor.y });
      setDragState({
        kind: 'marquee',
        startX: cursor.x,
        startY: cursor.y,
        baseIds,
      });
      return;
    }
    const id = Number(target.getAttribute('data-optic-id'));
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

    const movingIds = nextSelectedIds.includes(id) ? nextSelectedIds : [id];
    const initialPositions = items
      .filter((x) => movingIds.includes(x.id))
      .map((x) => ({ id: x.id, x: x.x, y: x.y }));

    setDragState({
      kind: 'item',
      startMouseX: cursor.x,
      startMouseY: cursor.y,
      initialPositions,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const svg = e.currentTarget;
    if (dragState.kind === 'pan') {
      const rect = svg.getBoundingClientRect();
      const nx = dragState.vx - ((e.clientX - dragState.sx) * viewW) / rect.width;
      const ny = dragState.vy - ((e.clientY - dragState.sy) * viewH) / rect.height;
      setViewport({ x: nx, y: ny });
      return;
    }
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const cursor = pt.matrixTransform(svg.getScreenCTM()!.inverse());

    if (dragState.kind === 'rotate') {
      const rawDeg = (Math.atan2(cursor.y - dragState.cy, cursor.x - dragState.cx) * 180) / Math.PI + 90;
      let normDeg = ((rawDeg + 180) % 360 + 360) % 360 - 180;
      normDeg = e.shiftKey ? Math.round(normDeg / 15) * 15 : Math.round(normDeg);
      updateItem(dragState.id, { angle: normDeg });
      return;
    }

    if (dragState.kind === 'marquee') {
      const box = { x1: dragState.startX, y1: dragState.startY, x2: cursor.x, y2: cursor.y };
      setMarqueeBox(box);
      const minX = Math.min(box.x1, box.x2);
      const maxX = Math.max(box.x1, box.x2);
      const minY = Math.min(box.y1, box.y2);
      const maxY = Math.max(box.y1, box.y2);
      const hitIds = items
        .filter((it) => it.x >= minX - 60 && it.x <= maxX + 60 && it.y >= minY - 60 && it.y <= maxY + 60)
        .map((it) => it.id);
      setSelectedIds(Array.from(new Set([...dragState.baseIds, ...hitIds])));
      return;
    }

    const dx = Math.round(cursor.x - dragState.startMouseX);
    const dy = Math.round(cursor.y - dragState.startMouseY);
    const posMap = new Map(dragState.initialPositions.map((pos) => [pos.id, pos]));
    setItems((prev) =>
      prev.map((it) => {
        const initPos = posMap.get(it.id);
        if (!initPos) return it;
        return { ...it, x: initPos.x + dx, y: initPos.y + dy };
      })
    );
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragState?.kind === 'pan') {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    setDragState(null);
    setMarqueeBox(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
      <div className="space-y-3">
        {/* Optics Optical Bench SVG */}
        <div className="rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl overflow-hidden relative">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
              <span className="font-semibold text-white">Bàn Quang Học Ray-Tracing Thời Gian Thực</span>
              <span className="text-slate-400">· Kéo thả quang cụ và xoay góc để quan sát đường truyền tia sáng</span>
            </div>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showNormals}
                onChange={(e) => setShowNormals(e.target.checked)}
                className="accent-emerald-500"
              />
              <span>Hiện trục chính & tiêu điểm F, F'</span>
            </label>
          </div>

          {/* Floating Zoom Control Overlay */}
          <div className="absolute top-12 right-3 z-20 flex items-center gap-1.5 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-700/80 px-2.5 py-1.5 text-xs text-slate-200 shadow-lg">
            <button
              onClick={() => applyZoom(zoom / 1.18)}
              className="p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <input
              type="range"
              min="40"
              max="200"
              step="5"
              value={Math.round(zoom * 100)}
              onChange={(e) => applyZoom(Number(e.target.value) / 100)}
              className="w-24 accent-cyan-500 cursor-pointer"
            />
            <button
              onClick={() => applyZoom(zoom * 1.18)}
              className="p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setViewport({ x: 0, y: 0 });
              }}
              className="px-2 py-0.5 rounded-md bg-slate-800 font-mono-num font-bold text-[11px] text-cyan-400 cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
          </div>

          <svg
            ref={svgRef}
            viewBox={`${viewport.x} ${viewport.y} ${viewW} ${viewH}`}
            className="w-full h-auto block select-none touch-none bg-[#070b14] cursor-default"
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            <defs>
              <pattern id="optics-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="0.9" />
              </pattern>
              <filter id="laser-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="lens-glass" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.48" />
                <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.52" />
              </linearGradient>
            </defs>

            <rect
              x={viewport.x - viewW}
              y={viewport.y - viewH}
              width={viewW * 3}
              height={viewH * 3}
              fill="url(#optics-grid)"
            />

            {/* Principal Horizontal Optical Axis guide */}
            {showNormals && (
              <line
                x1={viewport.x - viewW}
                y1="260"
                x2={viewport.x + viewW * 2}
                y2="260"
                stroke="#334155"
                strokeDasharray="8 6"
                strokeWidth="1.5"
              />
            )}

            {/* Traced Laser Beams */}
            <g filter="url(#laser-glow)">
              {rays.map((seg, idx) => (
                <g key={idx}>
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={seg.color}
                    strokeWidth="4.5"
                    strokeOpacity={seg.intensity * 0.35}
                    strokeLinecap="round"
                  />
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={seg.color}
                    strokeWidth="2.2"
                    strokeOpacity={seg.intensity}
                    strokeLinecap="round"
                  />
                </g>
              ))}
            </g>

            {/* Optical Components */}
            {items.map((it) => {
              const isSelected = selectedIds.includes(it.id);
              const h = it.height || 160;
              const w = it.width || 160;
              const f = it.focalLength || 140;

              return (
                <g
                  key={it.id}
                  data-optic-id={it.id}
                  transform={`translate(${it.x} ${it.y}) rotate(${it.angle})`}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {isSelected && (
                    <g>
                      <circle
                        r={Math.max(w, h) * 0.58}
                        fill="none"
                        stroke="#0ea5e9"
                        strokeWidth="2.2"
                        strokeDasharray="6 4"
                      />
                      <line
                        x1="0"
                        y1={-Math.max(w, h) * 0.58}
                        x2="0"
                        y2={-Math.max(w, h) * 0.58 - 22}
                        stroke="#0ea5e9"
                        strokeWidth="2"
                      />
                      <g
                        data-optic-rotate={it.id}
                        transform={`translate(0 ${-Math.max(w, h) * 0.58 - 26})`}
                        className="cursor-alias"
                      >
                        <circle r="13" fill="transparent" />
                        <circle r="7.5" fill="#ffffff" stroke="#0284c7" strokeWidth="2.2" />
                        <circle r="2.5" fill="#0284c7" />
                      </g>
                    </g>
                  )}

                  {it.type === 'laser' && (
                    <g>
                      <rect
                        x="-38"
                        y="-16"
                        width="76"
                        height="32"
                        rx="7"
                        fill="#1e293b"
                        stroke="#94a3b8"
                        strokeWidth="2"
                      />
                      <rect x="28" y="-9" width="14" height="18" rx="3" fill={it.color || '#f43f5e'} />
                      <circle cx="-18" cy="0" r="5" fill={it.color || '#f43f5e'} />
                      <text x="0" y="4" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="700">
                        LASER
                      </text>
                    </g>
                  )}

                  {it.type === 'multiBeam' && (
                    <g>
                      <rect
                        x="-32"
                        y="-58"
                        width="68"
                        height="116"
                        rx="10"
                        fill="#1e293b"
                        stroke="#38bdf8"
                        strokeWidth="2"
                      />
                      <rect x="30" y="-48" width="8" height="96" rx="2" fill="#38bdf8" />
                      <text
                        x="-2"
                        y="4"
                        textAnchor="middle"
                        fill="#e0f2fe"
                        fontSize="10"
                        fontWeight="700"
                      >
                        CHÙM TIA
                      </text>
                    </g>
                  )}

                  {it.type === 'convexLens' && (
                    <g>
                      {showNormals && (
                        <>
                          <line x1={-f} y1="0" x2={f} y2="0" stroke="#38bdf8" strokeDasharray="4 3" />
                          <circle cx={-f} cy="0" r="4" fill="#38bdf8" />
                          <text x={-f} y="16" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="700">
                            F
                          </text>
                          <circle cx={f} cy="0" r="4" fill="#38bdf8" />
                          <text x={f} y="16" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="700">
                            F'
                          </text>
                        </>
                      )}
                      <path
                        d={`M 0 ${-h / 2} Q 26 0 0 ${h / 2} Q -26 0 0 ${-h / 2} Z`}
                        fill="url(#lens-glass)"
                        stroke="#38bdf8"
                        strokeWidth="2.2"
                      />
                      <line x1="0" y1={-h / 2} x2="0" y2={h / 2} stroke="#bae6fd" strokeDasharray="3 3" />
                    </g>
                  )}

                  {it.type === 'concaveLens' && (
                    <g>
                      {showNormals && (
                        <>
                          <circle cx={-f} cy="0" r="3.5" fill="#a855f7" />
                          <text x={-f} y="15" textAnchor="middle" fill="#c084fc" fontSize="10" fontWeight="700">
                            F'
                          </text>
                          <circle cx={f} cy="0" r="3.5" fill="#a855f7" />
                          <text x={f} y="15" textAnchor="middle" fill="#c084fc" fontSize="10" fontWeight="700">
                            F
                          </text>
                        </>
                      )}
                      <path
                        d={`M -16 ${-h / 2} L 16 ${-h / 2} Q 4 0 16 ${h / 2} L -16 ${h / 2} Q -4 0 -16 ${-h / 2} Z`}
                        fill="url(#lens-glass)"
                        stroke="#a855f7"
                        strokeWidth="2.2"
                      />
                    </g>
                  )}

                  {it.type === 'planeMirror' && (
                    <g>
                      <rect
                        x="-4"
                        y={-h / 2}
                        width="10"
                        height={h}
                        rx="3"
                        fill="#334155"
                      />
                      <line
                        x1="-4"
                        y1={-h / 2}
                        x2="-4"
                        y2={h / 2}
                        stroke="#f8fafc"
                        strokeWidth="3.5"
                      />
                      {Array.from({ length: 10 }).map((_, i) => {
                        const y = -h / 2 + i * (h / 10);
                        return (
                          <line
                            key={i}
                            x1="-2"
                            y1={y}
                            x2="8"
                            y2={y + 10}
                            stroke="#94a3b8"
                            strokeWidth="1.2"
                          />
                        );
                      })}
                    </g>
                  )}

                  {it.type === 'glassBlock' && (
                    <g>
                      <rect
                        x={-w / 2}
                        y={-h / 2}
                        width={w}
                        height={h}
                        rx="4"
                        fill="url(#lens-glass)"
                        stroke="#7dd3fc"
                        strokeWidth="2"
                      />
                      <text x="0" y="5" textAnchor="middle" fill="#e0f2fe" fontSize="11" fontWeight="700">
                        n = {it.refractiveIndex?.toFixed(2)}
                      </text>
                    </g>
                  )}

                  {it.type === 'prism' && (
                    <g>
                      <polygon
                        points="0,-75 65,37.5 -65,37.5"
                        fill="url(#lens-glass)"
                        stroke="#7dd3fc"
                        strokeWidth="2.2"
                      />
                      <text x="0" y="16" textAnchor="middle" fill="#e0f2fe" fontSize="11" fontWeight="700">
                        n = {it.refractiveIndex?.toFixed(2)}
                      </text>
                    </g>
                  )}

                  {it.type === 'protractor' && (
                    <g opacity="0.85">
                      <circle r="85" fill="none" stroke="#facc15" strokeWidth="1.8" />
                      <circle r="72" fill="none" stroke="#facc15" strokeWidth="0.8" strokeDasharray="2 4" />
                      {Array.from({ length: 12 }).map((_, i) => {
                        const a = (i * 30 * Math.PI) / 180;
                        return (
                          <g key={i}>
                            <line
                              x1={Math.cos(a) * 72}
                              y1={Math.sin(a) * 72}
                              x2={Math.cos(a) * 85}
                              y2={Math.sin(a) * 85}
                              stroke="#facc15"
                              strokeWidth="1.5"
                            />
                            <text
                              x={Math.cos(a) * 60}
                              y={Math.sin(a) * 60 + 3}
                              textAnchor="middle"
                              fill="#fde047"
                              fontSize="8.5"
                              fontWeight="700"
                            >
                              {i * 30}°
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  )}

                  <text
                    x="0"
                    y={-(it.type === 'prism' ? 85 : (h || 80) / 2 + 12)}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {it.label}
                  </text>
                </g>
              );
            })}

            {marqueeBox && (
              <rect
                x={Math.min(marqueeBox.x1, marqueeBox.x2)}
                y={Math.min(marqueeBox.y1, marqueeBox.y2)}
                width={Math.abs(marqueeBox.x2 - marqueeBox.x1)}
                height={Math.abs(marqueeBox.y2 - marqueeBox.y1)}
                fill="#0ea5e9"
                fillOpacity="0.16"
                stroke="#38bdf8"
                strokeWidth="1.8"
                strokeDasharray="5 3"
                pointerEvents="none"
              />
            )}
          </svg>
        </div>

        {/* Categorized Optics Component Dock */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-cyan-500" />
            Kho Quang Cụ Tự Do (Bấm để thêm vào bàn)
          </div>
          <div className="flex flex-wrap gap-2">
            {OPTICS_TOOL_PALETTE.map((t) => (
              <button
                key={t.type}
                onClick={() => addTool(t.type)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/80 hover:border-cyan-500 hover:bg-cyan-500/10 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <span className="text-cyan-500 font-bold">+</span>
                <span>{t.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Sidebar: Presets & Selected Optic Inspector */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-500" />
              Mẫu Thí Nghiệm Quang Học Tự Do
            </h2>
            <button
              onClick={() => {
                setItems([]);
                setSelectedIds([]);
              }}
              className="text-xs text-rose-500 hover:underline font-medium cursor-pointer"
            >
              Xóa bàn
            </button>
          </div>
          <div className="space-y-2.5">
            {OPTICS_SANDBOX_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => {
                  setItems(JSON.parse(JSON.stringify(preset.items)));
                  setSelectedIds(preset.items[0] ? [preset.items[0].id] : []);
                }}
                className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-500 dark:hover:border-cyan-500 bg-slate-50/70 dark:bg-slate-800/50 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-cyan-400">
                    {preset.title}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">
                    {preset.badge}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{preset.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Selected Component Inspector */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <h2 className="text-sm font-bold flex items-center gap-2 mb-3">
            <Sliders className="w-4 h-4 text-emerald-500" />
            Tùy Chỉnh Quang Cụ Đang Chọn
          </h2>
          {!selectedItem ? (
            selectedIds.length > 1 ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 font-bold">
                  Đang chọn {selectedIds.length} quang cụ
                </div>
                <p className="text-slate-400">
                  Kéo chuột trái vào bất kỳ quang cụ nào trong nhóm để di chuyển cả cụm, hoặc bấm nút xóa bên dưới.
                </p>
                <button
                  onClick={deleteSelectedOptics}
                  className="w-full py-2 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 font-bold cursor-pointer"
                >
                  Xóa {selectedIds.length} quang cụ đã chọn
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Chuột trái: Chọn, quét chọn nhiều quang cụ & kéo di chuyển nhóm · Chuột phải: Kéo di chuyển khung hình.
              </p>
            )
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Tên hiển thị</label>
                <input
                  type="text"
                  value={selectedItem.label}
                  onChange={(e) => updateItem(selectedItem.id, { label: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent font-semibold"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Góc xoay ($\theta$)</span>
                  <span className="font-mono-num font-bold text-cyan-400">{selectedItem.angle}°</span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  value={selectedItem.angle}
                  onChange={(e) => updateItem(selectedItem.id, { angle: Number(e.target.value) })}
                  className="w-full accent-cyan-500"
                />
              </div>

              {(selectedItem.type === 'convexLens' || selectedItem.type === 'concaveLens') && (
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Tiêu cự thấu kính ($|f|$)</span>
                    <span className="font-mono-num font-bold text-emerald-400">
                      {selectedItem.focalLength || 140} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min="70"
                    max="280"
                    step="5"
                    value={selectedItem.focalLength || 140}
                    onChange={(e) => updateItem(selectedItem.id, { focalLength: Number(e.target.value) })}
                    className="w-full accent-emerald-500"
                  />
                </div>
              )}

              {(selectedItem.type === 'glassBlock' || selectedItem.type === 'prism') && (
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-400">Chiết suất môi trường ($n$)</span>
                    <span className="font-mono-num font-bold text-amber-400">
                      {(selectedItem.refractiveIndex || 1.52).toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1.2"
                    max="2.2"
                    step="0.02"
                    value={selectedItem.refractiveIndex || 1.52}
                    onChange={(e) => updateItem(selectedItem.id, { refractiveIndex: Number(e.target.value) })}
                    className="w-full accent-amber-500"
                  />
                </div>
              )}

              {(selectedItem.type === 'laser' || selectedItem.type === 'multiBeam') && (
                <div>
                  <label className="block text-slate-400 mb-1">Màu bước sóng ánh sáng</label>
                  <div className="flex gap-2">
                    {[
                      { c: '#f43f5e', l: 'Đỏ (650nm)' },
                      { c: '#10b981', l: 'Lục (532nm)' },
                      { c: '#38bdf8', l: 'Lam (450nm)' },
                      { c: '#f59e0b', l: 'Vàng (589nm)' },
                    ].map((col) => (
                      <button
                        key={col.c}
                        onClick={() => updateItem(selectedItem.id, { color: col.c })}
                        className="flex-1 py-1.5 rounded-lg border border-slate-700 text-[11px] font-bold text-white cursor-pointer"
                        style={{ backgroundColor: col.c }}
                      >
                        {col.l.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={deleteSelectedOptics}
                className="w-full mt-2 py-2 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Xóa quang cụ này
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
