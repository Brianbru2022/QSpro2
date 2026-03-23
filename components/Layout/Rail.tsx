import React from 'react';
import { LayoutGrid, Library as LibraryIcon, Briefcase, Settings } from 'lucide-react';
type RailButtonProps = {
  icon: React.ReactNode;
  label: string;
  title: string;
  onClick: () => void;
  isPrimary?: boolean;
};

function RailButton({ icon, label, title, onClick, isPrimary = false }: RailButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex flex-col items-center gap-1.5 px-2 py-3 rounded-app text-[11px] font-medium transition-all ${
        isPrimary
          ? 'bg-white/90 dark:bg-surface-800/95 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-app'
          : 'text-slate-500 dark:text-slate-400 hover:bg-white/80 dark:hover:bg-surface-800 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
      }`}
      title={title}
      aria-label={title}
    >
      <span className="flex items-center justify-center">{icon}</span>
      <span className="leading-none">{label}</span>
    </button>
  );
}

export const Rail = ({
  onGoHome,
  onOpenLibrary,
  onOpenTrades,
  onOpenSettings,
  onOpenPreferences,
  currentProject,
}: {
  onGoHome: () => void;
  onOpenLibrary: () => void;
  onOpenTrades: () => void;
  onOpenSettings: () => void;
  onOpenPreferences: () => void;
  currentProject: any;
}) => {
  return (
    <aside className="w-28 shrink-0 flex flex-col py-4 px-3 bg-surface/78 dark:bg-surface-950/92 border-r border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xl z-20">
      <button
        onClick={onGoHome}
        className="rounded-[20px] border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-surface-900/90 shadow-app p-3 text-center hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        title="Home"
        aria-label="Home"
      >
        <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white/72 dark:bg-surface-800/82 px-2 py-2">
          <img src="/brand-mark.png" alt="QS Pro" className="w-8 h-8 object-contain" />
        </div>
        <div className="mt-3">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            QS Pro
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
            Workspace
          </div>
        </div>
      </button>

      <div className="mt-5">
        <div className="px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
          Navigate
        </div>
        <div className="mt-2 space-y-2">
          <RailButton
            icon={<LayoutGrid className="w-5 h-5" />}
            label="Projects"
            title="Projects"
            onClick={onGoHome}
            isPrimary={!currentProject}
          />
          <RailButton
            icon={<LibraryIcon className="w-5 h-5" />}
            label="Library"
            title="Library"
            onClick={onOpenLibrary}
          />
          <RailButton
            icon={<Briefcase className="w-5 h-5" />}
            label="Trades"
            title="Trades"
            onClick={onOpenTrades}
          />
          {currentProject && (
            <RailButton
              icon={<Settings className="w-5 h-5" />}
              label="Settings"
              title="Project settings"
              onClick={onOpenSettings}
              isPrimary
            />
          )}
        </div>
      </div>

      <div className="mt-auto pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
          Preferences
        </div>
        <div className="mt-2">
          <RailButton
            icon={<Settings className="w-5 h-5" />}
            label="Preferences"
            title="App preferences"
            onClick={onOpenPreferences}
          />
        </div>
      </div>
    </aside>
  );
};
