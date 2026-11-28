import React, { useEffect, useRef, useState } from 'react';
import {
  createInitialMechanicsState,
  MechanicsParams,
  MechanicsScenarioId,
  MechanicsState,
  stepMechanicsRK4,
} from '../engine/MechanicsEngine';
import { Play, Pause, RotateCcw, FastForward, Activity, Sliders } from 'lucide-react';

export const MechanicsSandboxView: React.FC = () => {
  const [scenario, setScenario] = useState<MechanicsScenarioId>('pendulum');
  const [running, setRunning] = useState(true);
  const [timeScale, setTimeScale] = useState(1);
  const [params, setParams] = useState<MechanicsParams>({
    lengthM: 1.5,
    initAngleDeg: 35,
    damping: 0.02,
    v0: 22,
    launchAngleDeg: 50,
    inclineAngleDeg: 28,
    frictionMu: 0.12,
    massKg: 1.5,
    gravity: 9.81,
  });

  const [simState, setSimState] = useState<MechanicsState>(() =>
    createInitialMechanicsState('pendulum', params)
  );
  const stateRef = useRef<MechanicsState>(simState);

  const resetSim = (nextScenario = scenario, nextParams = params) => {
    const init = createInitialMechanicsState(nextScenario, nextParams);
    stateRef.current = init;
    setSimState(init);
  };

  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.035, ((now - last) / 1000) * timeScale);
      last = now;
      stateRef.current = stepMechanicsRK4(scenario, stateRef.current, params, dt);
      setSimState(stateRef.current);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [running, scenario, params, timeScale]);

  const totalE = Math.max(0.001, simState.ke + simState.pe);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
      <div className="space-y-3">
        {/* Simulation Clock Bar */}
        <div className="rounded-2xl border border-slate-700/80 bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-200">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRunning(!running)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{running ? 'Tạm dừng' : 'Chạy mô phỏng'}</span>
            </button>
            <button
              onClick={() => resetSim()}
              className="px-3 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đặt lại (t = 0)</span>
            </button>
            <div className="flex items-center rounded-xl border border-slate-700 overflow-hidden ml-1">
              {[0.25, 0.5, 1, 1.5].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setTimeScale(spd)}
                  className={`px-2.5 py-1.5 font-mono-num font-bold cursor-pointer ${
                    timeScale === spd ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono-num">
            <div>
              <span className="text-slate-400">Thời gian t: </span>
              <span className="text-amber-400 font-bold">{simState.t.toFixed(2)} s</span>
            </div>
            <div>
              <span className="text-slate-400">Động năng Wđ: </span>
              <span className="text-emerald-400 font-bold">{simState.ke.toFixed(1)} J</span>
            </div>
            <div>
              <span className="text-slate-400">Thế năng Wt: </span>
              <span className="text-sky-400 font-bold">{simState.pe.toFixed(1)} J</span>
            </div>
          </div>
        </div>

        {/* 2.5D Mechanics Stage SVG */}
        <div className="rounded-2xl border border-slate-700/80 bg-[#0b111e] shadow-2xl overflow-hidden">
          <svg viewBox="0 0 1100 500" className="w-full h-auto block select-none">
            <defs>
              <pattern id="mech-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" strokeWidth="1" />
              </pattern>
              <radialGradient id="brass-bob" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="45%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#78350f" />
              </radialGradient>
            </defs>
            <rect width="1100" height="500" fill="url(#mech-grid)" />

            {/* Energy Bar Widget Overlay inside SVG */}
            <g transform="translate(30, 30)">
              <rect width="230" height="82" rx="10" fill="#0f172a" stroke="#334155" />
              <text x="14" y="22" fill="#e2e8f0" fontSize="11" fontWeight="700">
                Biểu đồ Bảo toàn Cơ năng (W = Wđ + Wt)
              </text>
              <text x="14" y="42" fill="#4ade80" fontSize="10" fontWeight="700">
                Wđ
              </text>
              <rect x="40" y="33" width={Math.min(170, (simState.ke / totalE) * 170)} height="10" rx="3" fill="#22c55e" />
              <text x="14" y="62" fill="#38bdf8" fontSize="10" fontWeight="700">
                Wt
              </text>
              <rect x="40" y="53" width={Math.min(170, (simState.pe / totalE) * 170)} height="10" rx="3" fill="#38bdf8" />
            </g>

            {scenario === 'pendulum' && (() => {
              const ox = 550;
              const oy = 70;
              const Lpx = params.lengthM * 170;
              const bx = ox + Lpx * Math.sin(simState.theta);
              const by = oy + Lpx * Math.cos(simState.theta);
              const period = 2 * Math.PI * Math.sqrt(params.lengthM / params.gravity);
              return (
                <g>
                  <rect x={ox - 90} y={oy - 14} width="180" height="14" rx="4" fill="#475569" />
                  <line
                    x1={ox}
                    y1={oy}
                    x2={ox}
                    y2={oy + Lpx + 40}
                    stroke="#334155"
                    strokeDasharray="6 4"
                    strokeWidth="1.5"
                  />
                  {/* Pendulum String */}
                  <line x1={ox} y1={oy} x2={bx} y2={by} stroke="#e2e8f0" strokeWidth="2.5" />
                  {/* Velocity Vector */}
                  {Math.abs(simState.omega) > 0.02 && (
                    <line
                      x1={bx}
                      y1={by}
                      x2={bx + Math.cos(simState.theta) * simState.omega * 45}
                      y2={by - Math.sin(simState.theta) * simState.omega * 45}
                      stroke="#22c55e"
                      strokeWidth="3.5"
                    />
                  )}
                  {/* Metallic Bob */}
                  <circle cx={bx} cy={by} r={14 + params.massKg * 3} fill="url(#brass-bob)" stroke="#fff" strokeWidth="1.5" />
                  <text x={ox} y="465" textAnchor="middle" fill="#cbd5e1" fontSize="13" fontWeight="700">
                    Chu kỳ lý thuyết T = 2π√(l/g) ≈ {period.toFixed(2)} s · Góc lệch α ={' '}
                    {((simState.theta * 180) / Math.PI).toFixed(1)}°
                  </text>
                </g>
              );
            })()}

            {scenario === 'projectile' && (() => {
              const ox = 90;
              const oy = 430;
              const scale = 11; // px per meter
              const cx = ox + simState.px * scale;
              const cy = oy - simState.py * scale;
              const rad = (params.launchAngleDeg * Math.PI) / 180;
              const rangeTheory = (params.v0 * params.v0 * Math.sin(2 * rad)) / params.gravity;
              const hMaxTheory = (params.v0 * params.v0 * Math.sin(rad) ** 2) / (2 * params.gravity);
              return (
                <g>
                  {/* Ground Floor */}
                  <line x1="40" y1={oy} x2="1060" y2={oy} stroke="#475569" strokeWidth="4" />
                  {/* Distance markers */}
                  {[10, 20, 30, 40, 50, 60, 70, 80].map((m) => (
                    <g key={m} transform={`translate(${ox + m * scale}, ${oy})`}>
                      <line y1="0" y2="8" stroke="#94a3b8" strokeWidth="1.5" />
                      <text y="22" textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="600">
                        {m}m
                      </text>
                    </g>
                  ))}
                  {/* Trajectory Trail */}
                  <polyline
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                    strokeDasharray="4 4"
                    points={simState.trail.map(([x, y]) => `${ox + x * scale},${oy - y * scale}`).join(' ')}
                  />
                  {/* Cannon Launcher */}
                  <g transform={`translate(${ox}, ${oy}) rotate(${-params.launchAngleDeg})`}>
                    <rect x="-10" y="-10" width="46" height="20" rx="5" fill="#64748b" stroke="#e2e8f0" />
                  </g>
                  {/* Projectile Sphere */}
                  <circle cx={cx} cy={cy} r="12" fill="url(#brass-bob)" stroke="#fff" strokeWidth="1.5" />
                  <text x="550" y="482" textAnchor="middle" fill="#cbd5e1" fontSize="12.5" fontWeight="700">
                    Tầm xa lý thuyết L = {rangeTheory.toFixed(1)} m · Độ cao cực đại H = {hMaxTheory.toFixed(1)} m ·
                    Tọa độ hiện tại: ({simState.px.toFixed(1)} m ; {simState.py.toFixed(1)} m)
                  </text>
                </g>
              );
            })()}

            {scenario === 'incline' && (() => {
              const incRad = (params.inclineAngleDeg * Math.PI) / 180;
              const rampLenPx = 560;
              const x0 = 220;
              const y0 = 420;
              const topX = x0 + rampLenPx * Math.cos(incRad);
              const topY = y0 - rampLenPx * Math.sin(incRad);
              const ratio = simState.s / 4.0;
              const bx = topX - ratio * rampLenPx * Math.cos(incRad);
              const by = topY + ratio * rampLenPx * Math.sin(incRad);
              return (
                <g>
                  {/* Incline Triangle */}
                  <polygon
                    points={`${x0},${y0} ${topX},${y0} ${topX},${topY}`}
                    fill="#1e293b"
                    stroke="#64748b"
                    strokeWidth="2.5"
                  />
                  {/* Sliding Block */}
                  <g
                    transform={`translate(${bx}, ${by}) rotate(${-params.inclineAngleDeg})`}
                  >
                    <rect
                      x="-28"
                      y="-44"
                      width="56"
                      height="42"
                      rx="6"
                      fill="url(#brass-bob)"
                      stroke="#ffffff"
                      strokeWidth="1.8"
                    />
                    <text x="0" y="-19" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="800">
                      {params.massKg} kg
                    </text>
                  </g>
                  <text x="550" y="470" textAnchor="middle" fill="#cbd5e1" fontSize="13" fontWeight="700">
                    Gia tốc trượt a = g(sin α − μ cos α) = {simState.aSlope.toFixed(2)} m/s² · Vận tốc v ={' '}
                    {simState.vSlope.toFixed(2)} m/s · Quãng đường s = {simState.s.toFixed(2)} m
                  </text>
                </g>
              );
            })()}
          </svg>
        </div>
      </div>

      {/* Right Sidebar: Scenario Picker & Physics Sliders */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <h2 className="text-sm font-bold flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-amber-500" />
            Chủ Đề Thí Nghiệm Cơ Học Tự Do
          </h2>
          <div className="space-y-2">
            {[
              {
                id: 'pendulum' as const,
                title: 'Con Lắc Đơn Dao Động Điều Hòa (RK4)',
                desc: 'Khảo sát chu kỳ T theo chiều dài dây l, góc lệch ban đầu và lực cản môi trường.',
              },
              {
                id: 'projectile' as const,
                title: 'Chuyển Động Ném Xiên Trong Trọng Trường',
                desc: 'Khảo sát quỹ đạo parabol, tầm bay xa L và độ cao cực đại H theo vận tốc v₀ và góc bắn.',
              },
              {
                id: 'incline' as const,
                title: 'Định Luật II Newton Trên Mặt Phẳng Nghiêng',
                desc: 'Khảo sát chuyển động trượt có ma sát μ trên dốc nghiêng góc α.',
              },
            ].map((sc) => (
              <button
                key={sc.id}
                onClick={() => {
                  setScenario(sc.id);
                  resetSim(sc.id, params);
                }}
                className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                  scenario === sc.id
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-amber-500/50'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{sc.title}</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{sc.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3 text-xs">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-500" />
            Thông Số Vật Lý
          </h2>

          {scenario === 'pendulum' && (
            <>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Chiều dài dây ($l$)</span>
                  <span className="font-mono-num font-bold text-amber-400">{params.lengthM} m</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.2"
                  step="0.1"
                  value={params.lengthM}
                  onChange={(e) => {
                    const next = { ...params, lengthM: Number(e.target.value) };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Biên độ góc ban đầu ($\alpha_0$)</span>
                  <span className="font-mono-num font-bold text-emerald-400">{params.initAngleDeg}°</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="70"
                  step="1"
                  value={params.initAngleDeg}
                  onChange={(e) => {
                    const next = { ...params, initAngleDeg: Number(e.target.value) };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className="w-full accent-emerald-500"
                />
              </div>
            </>
          )}

          {scenario === 'projectile' && (
            <>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Vận tốc ban đầu ($v_0$)</span>
                  <span className="font-mono-num font-bold text-amber-400">{params.v0} m/s</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="30"
                  step="1"
                  value={params.v0}
                  onChange={(e) => {
                    const next = { ...params, v0: Number(e.target.value) };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Góc ném ($\alpha$)</span>
                  <span className="font-mono-num font-bold text-emerald-400">{params.launchAngleDeg}°</span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="80"
                  step="1"
                  value={params.launchAngleDeg}
                  onChange={(e) => {
                    const next = { ...params, launchAngleDeg: Number(e.target.value) };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className="w-full accent-emerald-500"
                />
              </div>
            </>
          )}

          {scenario === 'incline' && (
            <>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Góc nghiêng mặt dốc ($\alpha$)</span>
                  <span className="font-mono-num font-bold text-amber-400">{params.inclineAngleDeg}°</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="50"
                  step="1"
                  value={params.inclineAngleDeg}
                  onChange={(e) => {
                    const next = { ...params, inclineAngleDeg: Number(e.target.value) };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-400">Hệ số ma sát trượt ($\mu$)</span>
                  <span className="font-mono-num font-bold text-rose-400">{params.frictionMu.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.02"
                  value={params.frictionMu}
                  onChange={(e) => {
                    const next = { ...params, frictionMu: Number(e.target.value) };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className="w-full accent-rose-500"
                />
              </div>
            </>
          )}

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">Gia tốc trọng trường ($g$)</span>
              <span className="font-mono-num font-bold text-sky-400">{params.gravity.toFixed(2)} m/s²</span>
            </div>
            <div className="flex gap-1.5">
              {[
                { l: 'Trái Đất (9,81)', g: 9.81 },
                { l: 'Mặt Trăng (1,62)', g: 1.62 },
                { l: 'Sao Hỏa (3,71)', g: 3.71 },
              ].map((pl) => (
                <button
                  key={pl.l}
                  onClick={() => {
                    const next = { ...params, gravity: pl.g };
                    setParams(next);
                    resetSim(scenario, next);
                  }}
                  className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    params.gravity === pl.g
                      ? 'border-sky-500 bg-sky-500/15 text-sky-400'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {pl.l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
