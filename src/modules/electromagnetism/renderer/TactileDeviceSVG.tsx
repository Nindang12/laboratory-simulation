import React from 'react';
import {
  CustomLabParams,
  DeviceType,
  LabItem,
  SimDeviceResult,
  SimulationOutput,
} from '../../../core/types/lab';
import {
  barInteraction,
  coreInteraction,
  DEVICE_SPECS,
  fmtNum,
  getLabelOf,
  METER_SPEC,
  railMotorState,
} from '../engine/NodalSolver';

// 10 standard resistor color code colors
const COLOR_BANDS = [
  '#18181b', // 0: Black
  '#78350f', // 1: Brown
  '#dc2626', // 2: Red
  '#ea580c', // 3: Orange
  '#eab308', // 4: Yellow
  '#16a34a', // 5: Green
  '#2563eb', // 6: Blue
  '#9333ea', // 7: Violet
  '#71717a', // 8: Grey
  '#f4f4f5', // 9: White
];

function getResistorBands(ohms = 10): [string, string, string, string] {
  const val = Math.max(1, Math.round(ohms * 10)); // e.g. 10.0 -> 100 (1, 0, x0.1) or integer
  if (ohms < 10) {
    const d1 = Math.floor(ohms) % 10;
    const d2 = Math.round((ohms - Math.floor(ohms)) * 10) % 10;
    return [COLOR_BANDS[d1], '#d4af37', COLOR_BANDS[d2], '#d4af37'];
  }
  const str = String(Math.round(ohms));
  const b1 = COLOR_BANDS[Number(str[0]) || 1];
  const b2 = COLOR_BANDS[Number(str[1]) || 0];
  const mult = Math.max(0, str.length - 2);
  const b3 = COLOR_BANDS[Math.min(9, mult)];
  return [b1, b2, b3, '#d4af37']; // Gold 5% tolerance band
}

export const TactileSVGDefs: React.FC = () => (
  <defs>
    {/* Workbench dark tactile grid */}
    <pattern id="bench-grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e293b" strokeWidth="0.7" />
    </pattern>
    <pattern id="bench-grid-major" width="100" height="100" patternUnits="userSpaceOnUse">
      <rect width="100" height="100" fill="url(#bench-grid)" />
      <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#334155" strokeWidth="1.2" />
    </pattern>

    {/* Draw.io Classic Light Paper Grid (Minor 20px, Major 100px) */}
    <pattern id="drawio-minor" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e8f0" strokeWidth="0.75" />
    </pattern>
    <pattern id="drawio-grid" width="100" height="100" patternUnits="userSpaceOnUse">
      <rect width="100" height="100" fill="url(#drawio-minor)" />
      <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#cbd5e1" strokeWidth="1.25" />
    </pattern>

    {/* Soft 2.5D Device Base Drop Shadow */}
    <filter id="dev-shadow" x="-15%" y="-15%" width="135%" height="145%">
      <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#020617" floodOpacity="0.38" />
    </filter>

    {/* Bulb Filament Bloom Glow */}
    <filter id="bulb-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="9" result="blur1" />
      <feGaussianBlur stdDeviation="20" result="blur2" />
      <feMerge>
        <feMergeNode in="blur2" />
        <feMergeNode in="blur1" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>

    {/* Wire Drop Shadow */}
    <filter id="wire-shadow" x="-10%" y="-10%" width="120%" height="130%">
      <feDropShadow dx="0" dy="3" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.35" />
    </filter>

    {/* Tactile Base Board Gradient (Dark Emerald Slate Lab Board) */}
    <linearGradient id="board-base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#1e293b" />
      <stop offset="50%" stopColor="#0f172a" />
      <stop offset="100%" stopColor="#090d16" />
    </linearGradient>

    {/* Tactile Meter Casing Gradient */}
    <linearGradient id="meter-casing" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#334155" />
      <stop offset="15%" stopColor="#1e293b" />
      <stop offset="100%" stopColor="#0f172a" />
    </linearGradient>

    {/* Metallic Silver / Chrome */}
    <linearGradient id="metal-silver" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#f8fafc" />
      <stop offset="45%" stopColor="#cbd5e1" />
      <stop offset="80%" stopColor="#94a3b8" />
      <stop offset="100%" stopColor="#64748b" />
    </linearGradient>

    {/* Brass / Copper Metallic */}
    <linearGradient id="metal-copper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#fde68a" />
      <stop offset="35%" stopColor="#f59e0b" />
      <stop offset="80%" stopColor="#b45309" />
      <stop offset="100%" stopColor="#78350f" />
    </linearGradient>

    {/* Ceramic Resistor Body */}
    <linearGradient id="ceramic-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#fef3c7" />
      <stop offset="55%" stopColor="#fde68a" />
      <stop offset="100%" stopColor="#d97706" />
    </linearGradient>

    {/* Glass Bulb Sphere Reflection */}
    <radialGradient id="glass-sphere" cx="35%" cy="30%" r="65%">
      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
      <stop offset="35%" stopColor="#fef9c3" stopOpacity="0.45" />
      <stop offset="80%" stopColor="#94a3b8" stopOpacity="0.25" />
      <stop offset="100%" stopColor="#475569" stopOpacity="0.5" />
    </radialGradient>

    {/* Magnet North Red & South Blue 2.5D Gradients */}
    <linearGradient id="mag-north" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#f87171" />
      <stop offset="40%" stopColor="#dc2626" />
      <stop offset="100%" stopColor="#991b1b" />
    </linearGradient>
    <linearGradient id="mag-south" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#60a5fa" />
      <stop offset="40%" stopColor="#2563eb" />
      <stop offset="100%" stopColor="#1e3a8a" />
    </linearGradient>

    {/* Arrow Markers */}
    <marker id="arw-white" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
      <path d="M0,0 L7,3.5 L0,7Z" fill="#f8fafc" />
    </marker>
    <marker id="arw-gold" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
      <path d="M0,0 L6,3 L0,6Z" fill="#facc15" />
    </marker>
    <marker id="arw-red" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
      <path d="M0,0 L6,3 L0,6Z" fill="#ef4444" />
    </marker>
  </defs>
);

const BaseBoard: React.FC<{ w: number; h: number; rx?: number }> = ({ w, h, rx = 12 }) => (
  <g>
    <rect
      x="0"
      y="0"
      width={w}
      height={h}
      rx={rx}
      fill="url(#board-base)"
      stroke="#334155"
      strokeWidth="1.8"
      filter="url(#dev-shadow)"
    />
    {/* Top subtle bevel highlight */}
    <rect
      x="1.5"
      y="1.5"
      width={w - 3}
      height={h - 3}
      rx={rx - 1}
      fill="none"
      stroke="#ffffff"
      strokeOpacity="0.1"
      strokeWidth="1"
    />
    {/* Corner mounting screws */}
    <circle cx="8" cy="8" r="2.2" fill="#475569" />
    <circle cx={w - 8} cy="8" r="2.2" fill="#475569" />
    <circle cx="8" cy={h - 8} r="2.2" fill="#475569" />
    <circle cx={w - 8} cy={h - 8} r="2.2" fill="#475569" />
  </g>
);

interface DeviceRenderProps {
  item: LabItem;
  res?: SimDeviceResult;
  sim: SimulationOutput;
  allItems: LabItem[];
  params: CustomLabParams;
  opts: {
    hints: boolean;
    digital: boolean;
    real: boolean;
  };
}

export const TactileDeviceRenderer: React.FC<DeviceRenderProps> = ({
  item: it,
  res: r,
  sim,
  allItems,
  params,
  opts,
}) => {
  const label = getLabelOf(it);

  switch (it.type) {
    case 'pin': {
      const leftPos = Boolean(it.flip);
      return (
        <g>
          <BaseBoard w={150} h={54} rx={11} />
          {/* Cylindrical Battery Cell */}
          <rect
            x="22"
            y="10"
            width="106"
            height="34"
            rx="8"
            fill="url(#metal-silver)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          {/* Positive Copper Cap */}
          <rect
            x={leftPos ? 16 : 126}
            y="18"
            width="8"
            height="18"
            rx="3"
            fill="url(#metal-copper)"
            stroke="#78350f"
          />
          {/* High-contrast Power Jacket */}
          <rect
            x={leftPos ? 24 : 52}
            y="10.5"
            width="74"
            height="33"
            rx="4"
            fill="url(#mag-north)"
          />
          {/* Dark Technical Accent Band */}
          <rect x={leftPos ? 94 : 24} y="10.5" width="32" height="33" rx="4" fill="#18181b" />
          {/* Voltage Badge */}
          <rect x="53" y="16" width="44" height="22" rx="5" fill="#090d16" fillOpacity="0.65" stroke="#fca5a5" strokeOpacity="0.4" />
          <text
            x="75"
            y="31"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="12.5"
            fontWeight="700"
            className="font-mono-num"
          >
            {fmtNum(params.voltage, 1)} V
          </text>
          {/* Polarity Signs */}
          <text
            x={leftPos ? 33 : 117}
            y="32"
            textAnchor="middle"
            fontSize="16"
            fontWeight="800"
            fill="#ffffff"
          >
            +
          </text>
          <text
            x={leftPos ? 110 : 38}
            y="32"
            textAnchor="middle"
            fontSize="16"
            fontWeight="800"
            fill="#e2e8f0"
          >
            −
          </text>
          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
          </text>
        </g>
      );
    }

    case 'bulb': {
      const br = r && r.P ? Math.min(1, r.P / 0.55) : 0;
      const overloaded = r && r.P && r.P > 3.2;
      return (
        <g>
          <BaseBoard w={114} h={64} rx={11} />
          {/* Conductive traces to socket */}
          <line x1="12" y1="36" x2="42" y2="36" stroke="url(#metal-copper)" strokeWidth="3.5" />
          <line x1="72" y1="36" x2="102" y2="36" stroke="url(#metal-copper)" strokeWidth="3.5" />

          {/* Outer ambient glow when lit */}
          {br > 0.02 && (
            <>
              <circle
                cx="57"
                cy="27"
                r={18 + 22 * br}
                fill="#fde047"
                opacity={(br * 0.45).toFixed(2)}
                filter="url(#bulb-glow)"
              />
              <circle
                cx="57"
                cy="27"
                r={14 + 10 * br}
                fill="#fef08a"
                opacity={(br * 0.75).toFixed(2)}
              />
            </>
          )}

          {/* Brass Screw Base */}
          <rect
            x="41"
            y="41"
            width="32"
            height="13"
            rx="3"
            fill="url(#metal-copper)"
            stroke="#78350f"
            strokeWidth="1.2"
          />
          <line x1="43" y1="45" x2="71" y2="45" stroke="#78350f" strokeWidth="1" />
          <line x1="43" y1="49" x2="71" y2="49" stroke="#78350f" strokeWidth="1" />

          {/* Glass Envelope */}
          <circle
            cx="57"
            cy="26"
            r="17"
            fill="url(#glass-sphere)"
            stroke={br > 0.1 ? '#fde047' : '#94a3b8'}
            strokeWidth="1.5"
          />
          {/* Warm inner core */}
          {br > 0.02 && (
            <circle
              cx="57"
              cy="26"
              r="14.5"
              fill={overloaded ? '#fb923c' : '#facc15'}
              opacity={(br * 0.9).toFixed(2)}
            />
          )}

          {/* Tungsten Filament */}
          <path
            d="M49,41 L51,25 L54,31 L57,21 L60,31 L63,25 L65,41"
            fill="none"
            stroke={br > 0.08 ? '#ffffff' : '#475569'}
            strokeWidth={br > 0.2 ? 2.2 : 1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Specular Glass Highlight */}
          <path
            d="M46,18 A12,12 0 0,1 55,13"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />

          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
            {opts.real ? ` · ${it.R} Ω` : ''}
          </text>
        </g>
      );
    }

    case 'res': {
      const [b1, b2, b3, b4] = getResistorBands(it.R || 10);
      return (
        <g>
          <BaseBoard w={114} h={64} rx={11} />
          {/* Metal Leads */}
          <line x1="12" y1="36" x2="29" y2="36" stroke="url(#metal-silver)" strokeWidth="4" />
          <line x1="85" y1="36" x2="102" y2="36" stroke="url(#metal-silver)" strokeWidth="4" />
          {/* Bone-shaped Ceramic Resistor Body */}
          <rect
            x="27"
            y="21"
            width="60"
            height="30"
            rx="8"
            fill="url(#ceramic-body)"
            stroke="#92400e"
            strokeWidth="1.5"
          />
          {/* 4 International Color Code Bands */}
          <rect x="37" y="21.5" width="5.5" height="29" fill={b1} />
          <rect x="47" y="21.5" width="5.5" height="29" fill={b2} />
          <rect x="57" y="21.5" width="5.5" height="29" fill={b3} />
          <rect x="71" y="21.5" width="5.5" height="29" fill={b4} />
          {/* Specular Top Shine */}
          <rect x="30" y="23" width="54" height="4" rx="2" fill="#ffffff" opacity="0.45" />
          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
            {opts.real ? ` · ${it.R} Ω` : ''}
          </text>
        </g>
      );
    }

    case 'sw': {
      const closed = Boolean(it.closed);
      return (
        <g>
          <BaseBoard w={106} h={54} rx={11} />
          {/* Copper Contact Jaws */}
          <circle cx="14" cy="36" r="6" fill="url(#metal-copper)" stroke="#78350f" />
          <circle cx="92" cy="36" r="6" fill="url(#metal-copper)" stroke="#78350f" />
          {/* Knife Blade Lever */}
          <line
            x1="14"
            y1="36"
            x2={closed ? 92 : 76}
            y2={closed ? 36 : 9}
            stroke="url(#metal-silver)"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Insulated Red Handle Knob */}
          <circle
            cx={closed ? 82 : 70}
            cy={closed ? 36 : 13}
            r="7.5"
            fill="url(#mag-north)"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          {/* Status Indicator LED & Label */}
          <circle cx="38" cy="14" r="3.5" fill={closed ? '#22c55e' : '#64748b'} />
          <text
            x="60"
            y="17"
            textAnchor="middle"
            fill={closed ? '#4ade80' : '#94a3b8'}
            fontSize="9.5"
            fontWeight="700"
          >
            {closed ? 'ĐÓNG' : 'MỞ'}
          </text>
          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
          </text>
        </g>
      );
    }

    case 'amm':
    case 'vol': {
      const sp = METER_SPEC[it.type];
      const cx = 72;
      const cy = 96;
      const rg = r && r.rg !== undefined && r.rg >= 0 ? r.rg : it.range == null ? -1 : it.range;
      const nf = it.nf || 0;
      const th = ((-50 + 100 * nf) * Math.PI) / 180;
      const isAmm = it.type === 'amm';

      return (
        <g>
          {/* Instrument Outer Casing */}
          <rect
            x="0"
            y="0"
            width="144"
            height="154"
            rx="14"
            fill="url(#meter-casing)"
            stroke="#475569"
            strokeWidth="2"
            filter="url(#dev-shadow)"
          />
          {/* Color Coding Top Accent Strip (Red for Ammeter, Blue for Voltmeter) */}
          <rect
            x="14"
            y="4"
            width="116"
            height="3.5"
            rx="1.5"
            fill={isAmm ? '#ef4444' : '#38bdf8'}
          />

          {/* Analog Scale Dial Face */}
          <rect
            x="11"
            y="12"
            width="122"
            height="92"
            rx="8"
            fill="#fafaf5"
            stroke="#1e293b"
            strokeWidth="2"
          />
          {/* Subtle Arc Track */}
          <path
            d="M 27 58 A 58 58 0 0 1 117 58"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="6"
          />

          {/* Scale Ticks */}
          {sp.ranges.map((M, ri) => {
            const ro = ri ? 45 : 59;
            const rl = ri ? 34 : 49;
            const op = rg < 0 || rg === ri ? 1 : 0.25;
            const n = Math.round(M / sp.minor[ri]);
            const every = Math.round(sp.major[ri] / sp.minor[ri]);
            const ticks: React.ReactNode[] = [];

            for (let i = 0; i <= n; i++) {
              const ang = ((-50 + (100 * i) / n) * Math.PI) / 180;
              const mj = i % every === 0;
              const r1 = ro - (mj ? 7.5 : 3.8);
              ticks.push(
                <line
                  key={`t-${i}`}
                  x1={(cx + r1 * Math.sin(ang)).toFixed(1)}
                  y1={(cy - r1 * Math.cos(ang)).toFixed(1)}
                  x2={(cx + ro * Math.sin(ang)).toFixed(1)}
                  y2={(cy - ro * Math.cos(ang)).toFixed(1)}
                  stroke={ri === 1 ? '#0369a1' : '#0f172a'}
                  strokeWidth={mj ? 1.5 : 0.75}
                />
              );
              if (mj) {
                ticks.push(
                  <text
                    key={`l-${i}`}
                    x={(cx + rl * Math.sin(ang)).toFixed(1)}
                    y={(cy - rl * Math.cos(ang) + 2.5).toFixed(1)}
                    textAnchor="middle"
                    fill={ri === 1 ? '#0369a1' : '#0f172a'}
                    fontSize="7.5"
                    fontWeight="600"
                  >
                    {fmtNum(i * sp.minor[ri], ri === 0 && isAmm ? 1 : 0).replace(/,0$/, '')}
                  </text>
                );
              }
            }
            return (
              <g key={ri} opacity={op}>
                {ticks}
              </g>
            );
          })}

          {/* Unit Symbol on Dial */}
          <text
            x={cx}
            y="76"
            textAnchor="middle"
            fill="#0f172a"
            fontSize="18"
            fontWeight="800"
          >
            {sp.u}
          </text>

          {/* Needle Shadow & Needle */}
          <line
            x1={cx + 1.5}
            y1={cy + 1.5}
            x2={(cx + 1.5 + 56 * Math.sin(th)).toFixed(1)}
            y2={(cy + 1.5 - 56 * Math.cos(th)).toFixed(1)}
            stroke="#000000"
            strokeOpacity="0.22"
            strokeWidth="2.2"
          />
          <line
            x1={cx}
            y1={cy}
            x2={(cx + 56 * Math.sin(th)).toFixed(1)}
            y2={(cy - 56 * Math.cos(th)).toFixed(1)}
            stroke="#dc2626"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Pivot Cap */}
          <circle cx={cx} cy={cy} r="5.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />

          {/* Diagonal Glass Reflection Overlay */}
          <polygon
            points="13,14 68,14 35,102 13,102"
            fill="#ffffff"
            opacity="0.22"
            pointerEvents="none"
          />

          {/* Backlit Digital LCD Sub-display */}
          <rect
            x="24"
            y="108"
            width="96"
            height="20"
            rx="4"
            fill={r?.over ? '#450a0a' : '#064e3b'}
            stroke="#334155"
            strokeWidth="1.2"
          />
          <text
            x={cx}
            y="122"
            textAnchor="middle"
            fill={r?.over ? '#fca5a5' : '#6ee7b7'}
            fontSize="11.5"
            fontWeight="700"
            className="font-mono-num"
          >
            {opts.digital
              ? r && r.rg !== undefined && r.rg >= 0 && r.v !== undefined
                ? r.over
                  ? 'QUÁ TẢI!'
                  : `${fmtNum(r.v, sp.u === 'A' ? 3 : 2)} ${sp.u}`
                : `— ${sp.u}`
              : '· · ·'}
          </text>

          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
            {rg >= 0
              ? ` · thang ${fmtNum(sp.ranges[rg], sp.u === 'A' ? 1 : 0).replace(/,0$/, '')} ${sp.u}`
              : ''}
          </text>
        </g>
      );
    }

    case 'dayR': {
      const pos = it.pos ?? 20;
      const xs = 20 + pos * 2.3;
      const ticks: React.ReactNode[] = [];
      for (let i = 0; i <= 100; i += 2) {
        const mj = i % 10 === 0;
        ticks.push(
          <line
            key={`tk-${i}`}
            x1={20 + i * 2.3}
            y1={36}
            x2={20 + i * 2.3}
            y2={mj ? 46 : 41}
            stroke="#0f172a"
            strokeWidth={mj ? 1.1 : 0.6}
          />
        );
        if (mj) {
          ticks.push(
            <text
              key={`tl-${i}`}
              x={20 + i * 2.3}
              y={55}
              textAnchor="middle"
              fill="#0f172a"
              fontSize="7.5"
              fontWeight="600"
            >
              {i}
            </text>
          );
        }
      }
      return (
        <g>
          <BaseBoard w={270} h={86} rx={11} />
          {/* Precision Ruler Scale Plate */}
          <rect x="14" y="32" width="242" height="26" rx="3" fill="#f8fafc" stroke="#475569" />
          {ticks}
          {/* Active Segment Highlight (A to C) */}
          <line
            x1="20"
            y1="24"
            x2={xs}
            y2="24"
            stroke="#f59e0b"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Full Nichrome Resistance Wire */}
          <line
            x1={xs}
            y1="24"
            x2="250"
            y2="24"
            stroke="url(#metal-silver)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Wiper Contact Line */}
          <line x1={xs} y1="28" x2={xs} y2="68" stroke="#f43f5e" strokeWidth="2.5" />
          {/* Ergonomic Slider Handle */}
          <g className="cursor-ew-resize" data-slider={it.id}>
            <rect
              x={xs - 11}
              y="11"
              width="22"
              height="22"
              rx="5"
              fill="url(#mag-north)"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <path d={`M${xs - 5},20 h10 M${xs - 5},24 h10`} stroke="#ffffff" strokeWidth="1.5" />
          </g>
          <text
            x={Math.min(Math.max(xs, 45), 225)}
            y="-6"
            textAnchor="middle"
            fill="#f8fafc"
            fontWeight="700"
            fontSize="11.5"
          >
            {label} · AC = {pos} cm
            {opts.real ? ` (${fmtNum(pos * params.wireR, 2)} Ω)` : ''}
          </text>
        </g>
      );
    }

    case 'compass': {
      // Subtract item body rotation so the needle points to the true world magnetic field angle!
      const angDeg = ((it.ang ?? -Math.PI / 2) * 180) / Math.PI - (it.angle || 0);
      return (
        <g>
          <circle
            cx="32"
            cy="32"
            r="29"
            fill="url(#metal-silver)"
            stroke="#334155"
            strokeWidth="2"
            filter="url(#dev-shadow)"
          />
          <circle cx="32" cy="32" r="25" fill="#fafaf5" stroke="#475569" strokeWidth="1" />
          <text x="32" y="14" textAnchor="middle" fill="#dc2626" fontSize="8.5" fontWeight="800">
            B
          </text>
          <text x="32" y="55" textAnchor="middle" fill="#334155" fontSize="8" fontWeight="700">
            N
          </text>
          <text x="12" y="35" textAnchor="middle" fill="#334155" fontSize="8" fontWeight="700">
            T
          </text>
          <text x="52" y="35" textAnchor="middle" fill="#334155" fontSize="8" fontWeight="700">
            Đ
          </text>
          <g transform={`translate(32 32) rotate(${angDeg.toFixed(1)})`}>
            <path d="M21,0 L0,-5 L0,5Z" fill="#dc2626" />
            <path d="M-21,0 L0,-5 L0,5Z" fill="#2563eb" />
          </g>
          <circle cx="32" cy="32" r="3" fill="url(#metal-copper)" stroke="#1e293b" />
          <text x="6" y="-6" fill="#f8fafc" fontSize="11" fontWeight="600">
            {label}
          </text>
        </g>
      );
    }

    case 'coil': {
      const I = r?.I || 0;
      const n = it.turns || 8;
      const x0 = 36;
      const x1 = 174;
      const p = (x1 - x0) / n;
      const nr = I > 0;

      return (
        <g>
          <BaseBoard w={210} h={92} rx={12} />
          {/* Back windings */}
          {Array.from({ length: n }).map((_, i) => {
            const x = x0 + i * p;
            return (
              <line
                key={`bk-${i}`}
                x1={x + p * 0.55}
                y1="64"
                x2={x + p}
                y2="20"
                stroke="#78350f"
                strokeWidth="4"
                opacity="0.55"
              />
            );
          })}
          {/* Optional Soft Iron Core */}
          {it.core && (
            <rect
              x="24"
              y="29"
              width="162"
              height="24"
              rx="5"
              fill="url(#metal-silver)"
              stroke="#334155"
              strokeWidth="1.5"
            />
          )}
          {/* Lead wires */}
          <path
            d={`M10,64 L${x0},64 L${x0},20`}
            fill="none"
            stroke="url(#metal-copper)"
            strokeWidth="4"
          />
          <path d={`M${x1},64 L200,64`} fill="none" stroke="url(#metal-copper)" strokeWidth="4" />
          {/* Front 3D Copper Windings */}
          {Array.from({ length: n }).map((_, i) => {
            const x = x0 + i * p;
            return (
              <line
                key={`fr-${i}`}
                x1={x}
                y1="20"
                x2={x + p * 0.55}
                y2="64"
                stroke="url(#metal-copper)"
                strokeWidth="5"
                strokeLinecap="round"
              />
            );
          })}

          {opts.hints && Math.abs(I) > 0.02 && (
            <g>
              <rect
                x={x0 - 20}
                y="3"
                width="28"
                height="18"
                rx="9"
                fill={!nr ? '#dc2626' : '#2563eb'}
              />
              <text x={x0 - 6} y="16" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="700">
                {!nr ? 'N' : 'S'}
              </text>
              <rect
                x={x1 - 8}
                y="3"
                width="28"
                height="18"
                rx="9"
                fill={nr ? '#dc2626' : '#2563eb'}
              />
              <text x={x1 + 6} y="16" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="700">
                {nr ? 'N' : 'S'}
              </text>
              <path
                d={`M${I > 0 ? 70 : 140},81 H${I > 0 ? 140 : 70}`}
                stroke="#facc15"
                strokeWidth="3"
                markerEnd="url(#arw-gold)"
              />
              <text x="105" y="77" textAnchor="middle" fill="#facc15" fontSize="10" fontWeight="700">
                I ({fmtNum(Math.abs(I), 2)} A)
              </text>
            </g>
          )}
          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label} · {n} vòng{it.core ? ' · Lõi sắt từ' : ''}
          </text>
        </g>
      );
    }

    case 'bar': {
      const interaction = barInteraction(it, allItems, sim);
      const left = it.flip ? 'S' : 'N';
      const right = it.flip ? 'N' : 'S';
      const ang = it.angle || 0;
      const counterRot = ((ang % 360) + 360) % 360;
      const isUpsideDown = counterRot > 90 && counterRot < 270;
      return (
        <g filter="url(#dev-shadow)">
          <rect
            x="2"
            y="2"
            width="70"
            height="36"
            rx="4"
            fill={it.flip ? 'url(#mag-south)' : 'url(#mag-north)'}
          />
          <rect
            x="72"
            y="2"
            width="70"
            height="36"
            rx="4"
            fill={it.flip ? 'url(#mag-north)' : 'url(#mag-south)'}
          />
          <rect
            x="2"
            y="2"
            width="140"
            height="36"
            rx="5"
            fill="none"
            stroke="#f8fafc"
            strokeOpacity="0.4"
            strokeWidth="1.5"
          />
          <text
            x="37"
            y="26"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="18"
            fontWeight="800"
            transform={`rotate(${-ang} 37 20)`}
          >
            {left}
          </text>
          <text
            x="107"
            y="26"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="18"
            fontWeight="800"
            transform={`rotate(${-ang} 107 20)`}
          >
            {right}
          </text>
          {/* Metallic Roller Wheels */}
          <circle cx="38" cy="49" r="10" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
          <circle cx="106" cy="49" r="10" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
          <circle cx="38" cy="49" r="3.5" fill="#e2e8f0" />
          <circle cx="106" cy="49" r="3.5" fill="#e2e8f0" />
          <text
            x="72"
            y="74"
            textAnchor="middle"
            fill={
              interaction
                ? interaction.attract
                  ? '#10b981'
                  : '#ef4444'
                : '#94a3b8'
            }
            fontSize="11"
            fontWeight="800"
            transform={`rotate(${-ang} 72 70)`}
          >
            {interaction
              ? interaction.attract
                ? `HÚT (${interaction.facingPole} ↔ ${interaction.coilPole})`
                : `ĐẨY (${interaction.facingPole} ↔ ${interaction.coilPole})`
              : 'Kéo lại gần từ trường'}
          </text>
          <text
            x="4"
            y="-6"
            fill="#f8fafc"
            fontSize="11.5"
            fontWeight="600"
            transform={isUpsideDown ? 'rotate(180 72 -10)' : undefined}
          >
            {label}
          </text>
        </g>
      );
    }

    case 'uMag': {
      const top = it.flip ? 'S' : 'N';
      const bottom = it.flip ? 'N' : 'S';
      const ct = it.flip ? 'url(#mag-south)' : 'url(#mag-north)';
      const cb = it.flip ? 'url(#mag-north)' : 'url(#mag-south)';
      const ang = it.angle || 0;
      return (
        <g filter="url(#dev-shadow)">
          <rect x="10" y="20" width="50" height="180" rx="8" fill="#334155" stroke="#0f172a" strokeWidth="2" />
          <rect x="58" y="20" width="142" height="48" rx="4" fill={ct} stroke="#0f172a" strokeWidth="2" />
          <rect x="58" y="152" width="142" height="48" rx="4" fill={cb} stroke="#0f172a" strokeWidth="2" />
          <text
            x="178"
            y="52"
            textAnchor="middle"
            fill="#fff"
            fontSize="20"
            fontWeight="800"
            transform={`rotate(${-ang} 178 44)`}
          >
            {top}
          </text>
          <text
            x="178"
            y="184"
            textAnchor="middle"
            fill="#fff"
            fontSize="20"
            fontWeight="800"
            transform={`rotate(${-ang} 178 176)`}
          >
            {bottom}
          </text>
          <text x="34" y="115" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="700">
            GIÁ ĐỠ
          </text>
          <text x="4" y="-4" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label} · cực {top}–{bottom}
          </text>
        </g>
      );
    }

    case 'eCore': {
      const I = r?.I || 0;
      const pole = I > 0.02 ? 'S' : I < -0.02 ? 'N' : '—';
      const other = pole === 'S' ? 'N' : pole === 'N' ? 'S' : '—';
      const interaction = coreInteraction(it, allItems, sim);
      const color = (p: string) => (p === 'S' ? '#2563eb' : p === 'N' ? '#dc2626' : '#475569');
      const ang = it.angle || 0;
      const loops: React.ReactNode[] = [];
      for (let y = 43; y <= 101; y += 12) {
        loops.push(
          <path
            key={y}
            d={`M38 ${y} C10 ${y - 8} 10 ${y + 8} 38 ${y + 2} M92 ${y} C120 ${y - 8} 120 ${
              y + 8
            } 92 ${y + 2}`}
            fill="none"
            stroke="url(#metal-copper)"
            strokeWidth="4.5"
          />
        );
      }
      return (
        <g filter="url(#dev-shadow)">
          <rect
            x="52"
            y="28"
            width="26"
            height="98"
            rx="5"
            fill="url(#metal-silver)"
            stroke="#334155"
            strokeWidth="2"
          />
          {loops}
          <rect x="48" y="4" width="34" height="20" rx="9" fill={color(pole)} />
          <text
            x="65"
            y="18"
            textAnchor="middle"
            fill="#fff"
            fontSize="12"
            fontWeight="700"
            transform={`rotate(${-ang} 65 14)`}
          >
            {pole}
          </text>
          <rect x="48" y="128" width="34" height="20" rx="9" fill={color(other)} />
          <text
            x="65"
            y="142"
            textAnchor="middle"
            fill="#fff"
            fontSize="12"
            fontWeight="700"
            transform={`rotate(${-ang} 65 138)`}
          >
            {other}
          </text>
          {interaction && (
            <text
              x="65"
              y="83"
              textAnchor="middle"
              fill={interaction.attract ? '#4ade80' : '#f87171'}
              fontSize="10"
              fontWeight="800"
              transform={`rotate(${-ang} 65 80)`}
            >
              {interaction.attract ? 'HÚT' : 'ĐẨY'}
            </text>
          )}
          <text x="4" y="-4" fill="#f8fafc" fontSize="11" fontWeight="600">
            {label} · {it.turns || 8} vòng
          </text>
        </g>
      );
    }

    case 'kit': {
      const L = it.flip ? 'S' : 'N';
      const Rr = it.flip ? 'N' : 'S';
      const cl = it.flip ? 'url(#mag-south)' : 'url(#mag-north)';
      const cr = it.flip ? 'url(#mag-north)' : 'url(#mag-south)';
      const bx = it.flip ? -1 : 1;
      const I = r?.I || 0;
      const dy = it.dy || 0;
      const cy = 84 + dy;

      return (
        <g>
          <BaseBoard w={250} h={190} rx={12} />
          <rect x="12" y="12" width="46" height="122" rx="4" fill={cl} />
          <rect x="192" y="12" width="46" height="122" rx="4" fill={cr} />
          <rect x="58" y="12" width="67" height="30" fill={cl} />
          <rect x="125" y="12" width="67" height="30" fill={cr} />
          <text x="35" y="78" textAnchor="middle" fill="#fff" fontSize="22" fontWeight="800">
            {L}
          </text>
          <text x="215" y="78" textAnchor="middle" fill="#fff" fontSize="22" fontWeight="800">
            {Rr}
          </text>

          {[58, 78, 100, 120].map((y) => (
            <line
              key={y}
              x1={bx > 0 ? 66 : 184}
              y1={y}
              x2={bx > 0 ? 184 : 66}
              y2={y}
              stroke="#e2e8f0"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              opacity="0.7"
              markerEnd="url(#arw-white)"
            />
          ))}

          <circle cx="125" cy={cy} r="12" fill="url(#metal-copper)" stroke="#1e293b" strokeWidth="2" />
          {Math.abs(I) > 0.02 && (
            <>
              {I > 0 ? (
                <path
                  d={`M119,${cy - 6} L131,${cy + 6} M131,${cy - 6} L119,${cy + 6}`}
                  stroke="#0f172a"
                  strokeWidth="2.2"
                />
              ) : (
                <circle cx="125" cy={cy} r="3.5" fill="#0f172a" />
              )}
              {opts.hints && Math.abs(dy) > 3 && (
                <>
                  <line
                    x1="125"
                    y1={cy + (dy > 0 ? 14 : -14)}
                    x2="125"
                    y2={cy + (dy > 0 ? 1 : -1) * (14 + Math.min(28, Math.abs(dy) * 0.9))}
                    stroke="#facc15"
                    strokeWidth="4"
                    markerEnd="url(#arw-gold)"
                  />
                  <text
                    x="142"
                    y={cy + (dy > 0 ? 30 : -24)}
                    fill="#facc15"
                    fontSize="13"
                    fontWeight="800"
                  >
                    F
                  </text>
                </>
              )}
            </>
          )}
          <text x="125" y="156" textAnchor="middle" fill="#cbd5e1" fontSize="10.5" fontWeight="600">
            Dây dẫn ⟂ mặt phẳng: I {I > 0 ? '⊗ đi vào' : I < -0.02 ? '⊙ đi ra' : '= 0'}
          </text>
          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
          </text>
        </g>
      );
    }

    case 'railMotor': {
      const I = r?.I || 0;
      const state = railMotorState(it, sim);
      const x = it.pos || 310;
      const bMark = it.flip ? '⊗' : '⊙';
      const poleFar = it.flip ? 'S' : 'N';
      const poleNear = it.flip ? 'N' : 'S';
      const farColor = it.flip ? 'url(#mag-south)' : 'url(#mag-north)';
      const nearColor = it.flip ? 'url(#mag-north)' : 'url(#mag-south)';

      return (
        <g>
          <BaseBoard w={450} h={210} rx={14} />
          <text x="225" y="20" textAnchor="middle" fill="#e2e8f0" fontSize="11.5" fontWeight="700">
            Khung ray nhôm trong từ trường đều · B {bMark} vuông góc mặt ray
          </text>
          <rect
            x="92"
            y="44"
            width="328"
            height="144"
            rx="10"
            fill="#38bdf8"
            fillOpacity="0.08"
            stroke="#38bdf8"
            strokeOpacity="0.45"
            strokeDasharray="6 4"
          />
          <rect x="112" y="48" width="96" height="22" rx="5" fill={farColor} />
          <text x="160" y="63" textAnchor="middle" fill="#fff" fontSize="10.5" fontWeight="700">
            Cực {poleFar} (phía xa)
          </text>

          {/* Parallel Aluminum Rails */}
          <rect
            x="28"
            y="73"
            width="392"
            height="18"
            rx="4"
            fill="url(#metal-silver)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect
            x="28"
            y="139"
            width="392"
            height="18"
            rx="4"
            fill="url(#metal-silver)"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <text x="36" y="68" fill="#94a3b8" fontSize="9.5" fontWeight="600">
            Ray nhôm A
          </text>
          <text x="36" y="172" fill="#94a3b8" fontSize="9.5" fontWeight="600">
            Ray nhôm B
          </text>

          <rect x="112" y="160" width="96" height="22" rx="5" fill={nearColor} />
          <text x="160" y="175" textAnchor="middle" fill="#fff" fontSize="10.5" fontWeight="700">
            Cực {poleNear} (phía gần)
          </text>
          <text x="160" y="114" textAnchor="middle" fill="#38bdf8" fontSize="14" fontWeight="800">
            B {bMark}
          </text>

          {/* Sliding Copper Rod */}
          <rect
            x={x - 8}
            y="75"
            width="16"
            height="80"
            rx="6"
            fill="url(#metal-copper)"
            stroke="#78350f"
            strokeWidth="2"
          />
          <circle cx={x} cy="82" r="5" fill="#fde68a" stroke="#78350f" />
          <circle cx={x} cy="148" r="5" fill="#fde68a" stroke="#78350f" />
          <text x={x + 15} y="118" fill="#facc15" fontSize="11.5" fontWeight="800">
            {Math.abs(I) > 0.02 ? (I > 0 ? 'I ↓' : 'I ↑') : 'I = 0'}
          </text>

          {state ? (
            <>
              <line
                x1={state.toward ? x - 18 : x + 18}
                y1="115"
                x2={state.toward ? x - 58 : x + 58}
                y2="115"
                stroke="#ef4444"
                strokeWidth="4"
                markerEnd="url(#arw-red)"
              />
              <text x="275" y="198" textAnchor="middle" fill="#fca5a5" fontSize="10.5" fontWeight="700">
                Lực từ F {state.toward ? '← kéo thanh về phía nam châm' : '→ đẩy thanh ra xa nam châm'}
              </text>
            </>
          ) : (
            <text x="275" y="198" textAnchor="middle" fill="#94a3b8" fontSize="10.5">
              Đóng khóa K để quan sát lực từ Laplace đẩy thanh dẫn trượt trên ray
            </text>
          )}
          <text x="6" y="-6" fill="#f8fafc" fontSize="11.5" fontWeight="600">
            {label}
          </text>
        </g>
      );
    }

    default:
      return null;
  }
};

/**
 * Standard Draw.io / Physics Schematic Symbol Icon for the Left Stencil Toolbox
 */
export const PhysicsSymbolIcon: React.FC<{ type: DeviceType }> = ({ type }) => {
  switch (type) {
    case 'pin':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="21" x2="34" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="34" y1="9" x2="34" y2="33" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="44" y1="14" x2="44" y2="28" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="44" y1="21" x2="74" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <text x="26" y="13" fontSize="11" fontWeight="800" fill="#ef4444">+</text>
          <text x="50" y="13" fontSize="11" fontWeight="800" fill="currentColor">−</text>
        </svg>
      );

    case 'sw':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="26" x2="25" y2="26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="26" cy="26" r="3" fill="currentColor" />
          <line x1="26" y1="26" x2="52" y2="11" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="54" cy="26" r="3" fill="currentColor" />
          <line x1="55" y1="26" x2="74" y2="26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'bulb':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="21" x2="26" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="40" cy="21" r="13.5" fill="#fef08a" fillOpacity="0.25" stroke="#eab308" strokeWidth="2.2" />
          <path d="M31 12 L49 30 M49 12 L31 30" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="54" y1="21" x2="74" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'res':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="21" x2="20" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="20" y="13" width="40" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <rect x="27" y="14" width="3" height="14" fill="#dc2626" opacity="0.85" />
          <rect x="35" y="14" width="3" height="14" fill="#16a34a" opacity="0.85" />
          <rect x="43" y="14" width="3" height="14" fill="#2563eb" opacity="0.85" />
          <line x1="60" y1="21" x2="74" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'dayR':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="26" x2="20" y2="26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="20" y="18" width="40" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <line x1="60" y1="26" x2="74" y2="26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M40 5 L40 16 M36 12 L40 17 L44 12" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="40" y1="5" x2="58" y2="5" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'amm':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="21" x2="25" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="40" cy="21" r="14.5" fill="#ef4444" fillOpacity="0.1" stroke="#ef4444" strokeWidth="2.2" />
          <text x="40" y="26" textAnchor="middle" fontSize="14" fontWeight="800" fill="currentColor">A</text>
          <line x1="55" y1="21" x2="74" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'vol':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="6" y1="21" x2="25" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="40" cy="21" r="14.5" fill="#0ea5e9" fillOpacity="0.1" stroke="#0ea5e9" strokeWidth="2.2" />
          <text x="40" y="26" textAnchor="middle" fontSize="14" fontWeight="800" fill="currentColor">V</text>
          <line x1="55" y1="21" x2="74" y2="21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'coil':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <path
            d="M 6 27 L 16 27 C 16 11, 28 11, 28 27 C 28 11, 40 11, 40 27 C 40 11, 52 11, 52 27 C 52 11, 64 11, 64 27 L 74 27"
            fill="none"
            stroke="#d97706"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'eCore':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="16" y1="10" x2="64" y2="10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="16" y1="14" x2="64" y2="14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M 6 31 L 16 31 C 16 17, 28 17, 28 31 C 28 17, 40 17, 40 31 C 40 17, 52 17, 52 31 C 52 17, 64 17, 64 31 L 74 31"
            fill="none"
            stroke="#d97706"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'uMag':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9">
          <path
            d="M 22 8 V 24 A 18 14 0 0 0 58 24 V 8"
            fill="none"
            stroke="#64748b"
            strokeWidth="7"
            strokeLinecap="butt"
          />
          <line x1="22" y1="7" x2="22" y2="17" stroke="#ef4444" strokeWidth="7" />
          <line x1="58" y1="7" x2="58" y2="17" stroke="#3b82f6" strokeWidth="7" />
          <text x="11" y="15" fontSize="9" fontWeight="800" fill="#ef4444">N</text>
          <text x="64" y="15" fontSize="9" fontWeight="800" fill="#3b82f6">S</text>
        </svg>
      );

    case 'compass':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <circle cx="40" cy="21" r="15" fill="none" stroke="currentColor" strokeWidth="2" />
          <polygon points="40,8 44,21 36,21" fill="#ef4444" />
          <polygon points="40,34 44,21 36,21" fill="#3b82f6" />
          <circle cx="40" cy="21" r="2" fill="currentColor" />
        </svg>
      );

    case 'bar':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9">
          <rect x="14" y="10" width="26" height="16" rx="2" fill="#ef4444" />
          <rect x="40" y="10" width="26" height="16" rx="2" fill="#3b82f6" />
          <text x="27" y="22" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">N</text>
          <text x="53" y="22" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffffff">S</text>
          <circle cx="24" cy="31" r="4" fill="#475569" />
          <circle cx="56" cy="31" r="4" fill="#475569" />
        </svg>
      );

    case 'kit':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <rect x="14" y="8" width="9" height="26" rx="2" fill="#ef4444" />
          <rect x="57" y="8" width="9" height="26" rx="2" fill="#3b82f6" />
          <line x1="25" y1="21" x2="55" y2="21" stroke="currentColor" strokeDasharray="3 3" strokeWidth="1.4" />
          <circle cx="40" cy="21" r="6" fill="#f59e0b" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="40" cy="21" r="2" fill="currentColor" />
        </svg>
      );

    case 'railMotor':
      return (
        <svg viewBox="0 0 80 42" className="w-16 h-9 text-slate-800 dark:text-slate-100">
          <line x1="12" y1="12" x2="68" y2="12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="12" y1="30" x2="68" y2="30" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="42" y="8" width="6" height="26" rx="2" fill="#d97706" stroke="currentColor" strokeWidth="1.2" />
          <path d="M51 21 L64 21 M60 17 L65 21 L60 25" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="26" cy="21" r="5" fill="none" stroke="#0ea5e9" strokeWidth="1.5" />
          <circle cx="26" cy="21" r="1.5" fill="#0ea5e9" />
        </svg>
      );

    default:
      return null;
  }
};
