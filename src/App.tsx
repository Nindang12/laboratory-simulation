import React, { useState } from 'react';
import { LabMode, PhysicsDomainId } from './core/types/lab';
import { ElectromagnetismLabView } from './modules/electromagnetism/renderer/ElectromagnetismLabView';
import { OpticsSandboxView } from './modules/optics/renderer/OpticsSandboxView';
import { MechanicsSandboxView } from './modules/mechanics/renderer/MechanicsSandboxView';
import { Zap, Eye, Activity, BookOpen, Sparkles, Atom } from 'lucide-react';

export const App: React.FC = () => {
  const [domain, setDomain] = useState<PhysicsDomainId>('electromagnetism');
  const [mode, setMode] = useState<LabMode>('sandbox');

  const domains: {
    id: PhysicsDomainId;
    name: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'electromagnetism',
      name: 'Điện Từ Học',
      icon: <Zap className="w-3.5 h-3.5" />,
    },
    {
      id: 'optics',
      name: 'Quang Học',
      icon: <Eye className="w-3.5 h-3.5" />,
    },
    {
      id: 'mechanics',
      name: 'Cơ Học',
      icon: <Activity className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Compact Draw.io Style Application Title & Menu Bar */}
      <header className="h-12 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-white shadow-sm">
            <Atom className="w-4.5 h-4.5 stroke-[2.3]" />
          </div>
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-sm font-extrabold tracking-tight leading-none">
                Virtual Physics Lab <span className="text-emerald-500">Studio</span>
              </h1>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Không gian thí nghiệm vật lý vô hạn (Draw.io Workspace)
              </p>
            </div>
          </div>
        </div>

        {/* Center Domain Switcher */}
        <nav className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          {domains.map((d) => {
            const active = domain === d.id;
            return (
              <button
                key={d.id}
                onClick={() => {
                  setDomain(d.id);
                  if (d.id !== 'electromagnetism') setMode('sandbox');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {d.icon}
                <span>{d.name}</span>
              </button>
            );
          })}
        </nav>

        {/* Guided vs Sandbox Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
          {domain === 'electromagnetism' && (
            <button
              onClick={() => setMode('guided')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'guided'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Làm theo bài học</span>
            </button>
          )}
          <button
            onClick={() => setMode('sandbox')}
            className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              mode === 'sandbox' || domain !== 'electromagnetism'
                ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Phòng thí nghiệm tự do</span>
          </button>
        </div>
      </header>

      {/* Full-viewport Workspace Body */}
      <main className="flex-1 min-h-0 w-full overflow-hidden">
        {domain === 'electromagnetism' && <ElectromagnetismLabView mode={mode} />}
        {domain === 'optics' && (
          <div className="h-full overflow-y-auto p-3">
            <OpticsSandboxView />
          </div>
        )}
        {domain === 'mechanics' && (
          <div className="h-full overflow-y-auto p-3">
            <MechanicsSandboxView />
          </div>
        )}
      </main>
    </div>
  );
};
export default App;
