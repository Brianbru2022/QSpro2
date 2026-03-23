import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  ChevronDown,
  Edit2,
  FileDown,
  FileSpreadsheet,
  LayoutGrid,
  Layers3,
  Menu,
  PieChart,
  Plus,
  PlusCircle,
  Save,
  Settings,
} from 'lucide-react';
import { calculateProjectProgress } from '../../utils/calculations';

type TopBarProps = {
  isHome: boolean;
  appName?: string;
  onNewProject?: () => void;
  projects?: any[];
  currentProject?: any;
  activeBill?: any;
  activeBillId?: string | null;
  activeBillSections?: Array<{ id: string; name: string }>;
  activeBillPages?: Array<{ id: string; name: string }>;
  setActiveBillId?: (id: string) => void;
  onJumpToSection?: (id: string) => void;
  onJumpToPage?: (id: string) => void;
  onBackToProjects?: () => void;
  onSelectProject?: (id: string) => void;
  onExportPdf?: () => void;
  isExporting?: boolean;
  onOpenVersionHistory?: () => void;
  onOpenPrompt?: (type: string, context?: any) => void;
  onOpenSettings?: () => void;
  onOpenAnalytics?: () => void;
  onOpenCostPlan?: () => void;
  onOpenAssemblies?: () => void;
  onOpenBillSettings?: () => void;
  onOpenProjectSummary?: () => void;
  onOpenAskAi?: () => void;
  onOpenTenderView?: () => void;
  onDownloadProject?: () => void;
  onExportExcel?: () => void;
  onExportExcelCurrentBill?: () => void;
  viewMode?: 'standard' | 'trade';
  selectedTradeFilter?: string;
  saveStatus?: 'saved' | 'saving' | 'error';
  lastSavedAt?: number | null;
  persistenceBackend?: 'sqlite' | 'localStorage';
  isAiLoading?: boolean;
};

export const TopBar = ({
  isHome,
  appName = 'QS Pro',
  onNewProject,
  projects = [],
  currentProject,
  activeBill,
  activeBillId,
  activeBillSections = [],
  activeBillPages = [],
  setActiveBillId,
  onJumpToSection,
  onJumpToPage,
  onBackToProjects,
  onSelectProject,
  onExportPdf,
  isExporting,
  onOpenVersionHistory,
  onOpenPrompt,
  onOpenSettings,
  onOpenAnalytics,
  onOpenCostPlan,
  onOpenAssemblies,
  onOpenBillSettings,
  onOpenProjectSummary,
  onOpenAskAi,
  onOpenTenderView,
  onDownloadProject,
  onExportExcel,
  onExportExcelCurrentBill,
  viewMode: _viewMode,
  selectedTradeFilter: _selectedTradeFilter,
  saveStatus,
  lastSavedAt,
  persistenceBackend = 'sqlite',
  isAiLoading,
}: TopBarProps) => {
  const releaseLabel = 'v0.1.0 Pre-beta';
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);
  const projectDropdownButtonRef = useRef<HTMLButtonElement>(null);
  const projectMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProjectDropdownOpen(false);
      }
      if (projectMenuRef.current && !projectMenuRef.current.contains(event.target as Node)) {
        setProjectMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!projectDropdownOpen && !projectMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      if (projectDropdownOpen) {
        setProjectDropdownOpen(false);
        projectDropdownButtonRef.current?.focus();
      }

      if (projectMenuOpen) {
        setProjectMenuOpen(false);
        projectMenuButtonRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [projectDropdownOpen, projectMenuOpen]);

  const handleSelectProject = (id: string) => {
    onSelectProject?.(id);
    setProjectDropdownOpen(false);
  };

  const bills = currentProject?.bills ?? [];
  const canSwitchProjects = projects.length > 1;
  const showSectionJump = !isHome && activeBillSections.length > 1 && !!onJumpToSection;
  const hasPageJump = !isHome && !!onJumpToPage;
  const pageJumpEnabled = activeBillPages.length > 0;
  const completion = currentProject ? calculateProjectProgress(currentProject) : 0;
  const projectMeta = [currentProject?.client, currentProject?.location].filter(Boolean).join(' | ');
  const activeBillLabel = activeBill?.name || 'No bill selected';
  const isHouseTypeBill = activeBill?.billType === 'HOUSE_TYPE';
  const billTypeLabel = isHouseTypeBill
    ? `House type x${activeBill?.houseTypeQuantity || 1}`
    : 'Standard bill';
  const saveLabel = persistenceBackend === 'localStorage'
    ? lastSavedAt
      ? `Cached locally ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      : 'Degraded mode'
    : saveStatus === 'saving'
      ? 'Saving changes...'
      : saveStatus === 'error'
        ? 'Autosave needs attention'
        : lastSavedAt
          ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : 'Autosave on';
  const persistenceLabel = persistenceBackend === 'sqlite' ? 'SQLite' : 'Browser fallback';
  const savePillClass = saveStatus === 'saving'
    ? 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-surface-800 text-slate-700 dark:text-slate-200'
    : saveStatus === 'error' || persistenceBackend === 'localStorage'
      ? 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
      : 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300';

  return (
    <header
      className={`shrink-0 flex items-center justify-between gap-4 px-6 py-3 border-b border-slate-200/80 dark:border-slate-700/80 bg-[rgb(255_255_255_/_0.86)] dark:bg-[rgb(19_27_34_/_0.96)] backdrop-blur-xl shadow-app ${
        projectMenuOpen ? 'z-[100]' : 'z-10'
      }`}
    >
      <div className="flex min-w-0 items-center gap-4">
        {isHome ? (
          <div className="flex min-w-0 flex-col">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-slate-300">
              Estimating workspace
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {appName}
              </h1>
              <span className="hidden sm:inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-400">
                Bill of Quantities
              </span>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
              Workspace
            </div>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <div className="relative min-w-0" ref={dropdownRef}>
                <button
                  ref={projectDropdownButtonRef}
                  onClick={() => canSwitchProjects && setProjectDropdownOpen((open) => !open)}
                  className="flex max-w-[240px] items-center gap-1.5 truncate text-base font-semibold tracking-tight text-slate-900 hover:text-slate-700 focus:outline-none dark:text-slate-100 dark:hover:text-slate-200"
                  aria-haspopup={canSwitchProjects ? 'listbox' : undefined}
                  aria-expanded={canSwitchProjects ? projectDropdownOpen : undefined}
                  aria-controls={canSwitchProjects ? 'project-switcher-menu' : undefined}
                >
                  <span className="truncate">{currentProject?.name ?? 'Project'}</span>
                  {canSwitchProjects && <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />}
                </button>
                {projectDropdownOpen && canSwitchProjects && (
                  <div
                    id="project-switcher-menu"
                    role="listbox"
                    aria-label="Switch project"
                    className="absolute left-0 top-full z-50 mt-2 max-h-64 w-64 overflow-y-auto rounded-app border border-slate-200 bg-surface py-1 shadow-app-lg dark:border-slate-700 dark:bg-surface-800"
                  >
                    {projects.map((project: any) => (
                      <button
                        key={project.id}
                        onClick={() => handleSelectProject(project.id)}
                        aria-selected={project.id === currentProject?.id}
                        className={`w-full truncate rounded-app-sm px-3 py-2 text-left text-sm font-medium ${
                          project.id === currentProject?.id
                            ? 'bg-slate-100 text-slate-800 dark:bg-surface-700/80 dark:text-slate-100'
                            : 'text-slate-700 hover:bg-surface-muted dark:text-slate-300 dark:hover:bg-slate-700/70'
                        }`}
                      >
                        {project.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {bills.length > 0 && (
                <div className="hidden xl:flex items-center gap-2 rounded-full border border-slate-200 bg-white/75 px-2 py-1 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.9)]">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bill</span>
                  <div className="relative">
                    <select
                      value={activeBillId ?? ''}
                      onChange={(event) => {
                        if (!event.target.value) return;
                        setActiveBillId?.(event.target.value);
                      }}
                      className="appearance-none bg-transparent py-0.5 pl-2 pr-6 text-[11px] font-medium text-slate-700 focus:outline-none dark:text-slate-200"
                      aria-label="Select bill"
                    >
                      {bills.map((bill: any) => (
                        <option key={bill.id} value={bill.id}>
                          {bill.billType === 'HOUSE_TYPE' ? `${bill.name} x${bill.houseTypeQuantity || 1}` : bill.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPrompt?.('ADD_BILL')}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-100"
                    aria-label="Add new bill"
                    title="Add new bill"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  {activeBill && onOpenBillSettings && (
                    <button
                      type="button"
                      onClick={onOpenBillSettings}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] transition-colors ${
                        isHouseTypeBill
                          ? 'border-amber-300 bg-amber-50 text-amber-800 shadow-sm hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/40'
                          : 'border-slate-200/80 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/80 dark:hover:text-slate-100'
                      }`}
                      aria-label={`Open bill settings for ${activeBillLabel}`}
                      title="Bill type and settings"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      <span>{billTypeLabel}</span>
                    </button>
                  )}
                </div>
              )}
              {showSectionJump && (
                <div className="hidden xl:flex items-center gap-2 rounded-full border border-slate-200 bg-white/75 px-2 py-1 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.9)]">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Section</span>
                  <div className="relative">
                    <select
                      defaultValue=""
                      onChange={(event) => {
                        if (!event.target.value) return;
                        onJumpToSection?.(event.target.value);
                        event.target.value = '';
                      }}
                      className="appearance-none bg-transparent py-0.5 pl-2 pr-6 text-[11px] font-medium text-slate-700 focus:outline-none dark:text-slate-200"
                      aria-label="Jump to section"
                    >
                      <option value="">Jump to section</option>
                      {activeBillSections.map((section, index) => (
                        <option key={section.id} value={section.id}>
                          {index + 1}. {section.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>
              )}
              {hasPageJump && (
                <div className={`hidden xl:flex items-center gap-2 rounded-full border border-slate-200 bg-white/75 px-2 py-1 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.9)] ${pageJumpEnabled ? '' : 'opacity-50'}`}>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Page</span>
                  <div className="relative">
                    <select
                      defaultValue=""
                      disabled={!pageJumpEnabled}
                      onChange={(event) => {
                        if (!event.target.value) return;
                        onJumpToPage?.(event.target.value);
                        event.target.value = '';
                      }}
                      className="appearance-none bg-transparent py-0.5 pl-2 pr-6 text-[11px] font-medium text-slate-700 focus:outline-none disabled:cursor-not-allowed dark:text-slate-200"
                      aria-label="Jump to page"
                    >
                      <option value="">{pageJumpEnabled ? 'Jump to page' : 'No pages in section'}</option>
                      {activeBillPages.map((page, index) => (
                        <option key={page.id} value={page.id}>
                          {index + 1}. {page.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>
              )}
            </div>
            <div className="mt-2 truncate text-[12px] text-slate-500 dark:text-slate-400">
              {projectMeta || `${completion}% complete across ${bills.length} bill${bills.length === 1 ? '' : 's'}`}
            </div>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden xl:inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300">
          {releaseLabel}
        </div>
        {!isHome && isAiLoading && (
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-500 dark:bg-slate-300" />
            AI thinking...
          </div>
        )}
        {!isHome && (
          <div className={`hidden lg:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium ${savePillClass}`}>
            <Save className={`h-3.5 w-3.5 ${saveStatus === 'saving' ? 'animate-pulse' : ''}`} />
            <span>{saveLabel}</span>
            <span className="text-[10px] uppercase tracking-[0.14em] opacity-75">{persistenceLabel}</span>
            {persistenceBackend === 'localStorage' && (
              <span className="text-[10px] uppercase tracking-[0.14em] opacity-75">Backup recommended</span>
            )}
          </div>
        )}
        {isHome ? (
          onNewProject && (
            <button onClick={onNewProject} className="workspace-primary-btn px-3.5 py-2 text-xs">
              <PlusCircle className="h-4 w-4" /> New project
            </button>
          )
        ) : (
          <>
            {onOpenAskAi && (
              <button onClick={onOpenAskAi} className="workspace-primary-btn px-3.5 py-2 text-xs">
                <Bot className="h-4 w-4" />
                Ask AI
              </button>
            )}
            {onBackToProjects && (
              <button
                onClick={onBackToProjects}
                className="flex items-center gap-2 rounded-app-sm border border-slate-200/70 bg-white/75 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.9)] dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <LayoutGrid className="h-4 w-4" /> Projects
              </button>
            )}
            <div className="relative" ref={projectMenuRef}>
              <button
                ref={projectMenuButtonRef}
                onClick={() => setProjectMenuOpen((open) => !open)}
                className="rounded-app-sm border border-slate-200/70 bg-white/75 p-2 text-slate-500 hover:bg-surface-muted hover:text-slate-700 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.9)] dark:text-slate-400 dark:hover:bg-surface-800 dark:hover:text-slate-200"
                title="Project menu"
                aria-label="Project menu"
                aria-haspopup="menu"
                aria-expanded={projectMenuOpen}
                aria-controls="project-action-menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              {projectMenuOpen && (
                <div
                  id="project-action-menu"
                  role="menu"
                  aria-label="Project actions"
                  className="absolute right-0 top-full z-[110] mt-2 w-72 rounded-app border border-slate-200 bg-surface py-1 shadow-app-lg dark:border-slate-700 dark:bg-surface-800"
                >
                  {onOpenPrompt && (
                    <>
                      <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                        Build
                      </div>
                      <button
                        role="menuitem"
                        onClick={() => {
                          onOpenPrompt('ADD_BILL');
                          setProjectMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                      >
                        <span className="inline-flex items-center gap-3">
                          <Plus className="h-4 w-4" /> New bill
                        </span>
                      </button>
                      {currentProject && (
                        <button
                          role="menuitem"
                          onClick={() => {
                            onOpenPrompt('RENAME_PROJECT', { id: currentProject.id, name: currentProject.name });
                            setProjectMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                        >
                          <span className="inline-flex items-center gap-3">
                            <Edit2 className="h-4 w-4" /> Rename project
                          </span>
                        </button>
                      )}
                      {activeBill && (
                        <button
                          role="menuitem"
                          onClick={() => {
                            onOpenPrompt('RENAME_BILL', { id: activeBill.id, name: activeBill.name });
                            setProjectMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                        >
                          <span className="inline-flex items-center gap-3">
                            <Edit2 className="h-4 w-4" /> Rename current bill
                          </span>
                        </button>
                      )}
                      {activeBill && onOpenBillSettings && (
                        <button
                          role="menuitem"
                          onClick={() => {
                            onOpenBillSettings();
                            setProjectMenuOpen(false);
                          }}
                          className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                        >
                          <span className="inline-flex items-center gap-3">
                            <Settings className="h-4 w-4" /> Bill type and settings
                          </span>
                        </button>
                      )}
                    </>
                  )}

                  {currentProject && (
                    <div className="mt-1 border-t border-slate-200 px-3 py-2 dark:border-slate-700">
                      <div className="mb-1.5 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Completion</span>
                        <span>{completion}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted dark:bg-surface-800">
                        <div
                          className="h-full rounded-full bg-slate-800 transition-[width] dark:bg-slate-200"
                          style={{ width: `${completion}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                    Review
                  </div>
                  {onOpenVersionHistory && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenVersionHistory();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Save className="h-4 w-4" /> Restore points
                      </span>
                    </button>
                  )}
                  {onOpenSettings && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenSettings();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Settings className="h-4 w-4" /> Project settings
                      </span>
                    </button>
                  )}
                  {onOpenAnalytics && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenAnalytics();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <PieChart className="h-4 w-4" /> Analytics
                      </span>
                    </button>
                  )}
                  {onOpenCostPlan && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenCostPlan();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <FileSpreadsheet className="h-4 w-4" /> Cost plan
                      </span>
                    </button>
                  )}
                  {onOpenProjectSummary && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenProjectSummary();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <FileSpreadsheet className="h-4 w-4" /> Project summary
                      </span>
                    </button>
                  )}
                  {onOpenAssemblies && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenAssemblies();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <Layers3 className="h-4 w-4" /> Section assemblies
                      </span>
                    </button>
                  )}
                  {onOpenTenderView && (
                    <button
                      role="menuitem"
                      onClick={() => {
                        onOpenTenderView();
                        setProjectMenuOpen(false);
                      }}
                      className="w-full px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-surface-muted dark:text-slate-200 dark:hover:bg-slate-700/70"
                    >
                      <span className="inline-flex items-center gap-3">
                        <BarChart3 className="h-4 w-4" /> Tender analysis
                      </span>
                    </button>
                  )}

                  <div className="mt-1 border-t border-slate-200 pt-1 dark:border-slate-700">
                    <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                      Export
                    </div>
                    {onDownloadProject && (
                      <button
                        role="menuitem"
                        onClick={() => {
                          onDownloadProject();
                          setProjectMenuOpen(false);
                        }}
                        disabled={isExporting}
                        className="w-full px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="flex items-start gap-3">
                          <Save className="mt-0.5 h-4 w-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                              Workspace backup {isExporting ? '(exporting...)' : '(Ctrl+S)'}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              Save the full project as QS Pro JSON for backup or restore.
                            </div>
                          </div>
                        </div>
                      </button>
                    )}
                    {activeBill && onExportPdf && (
                      <button
                        role="menuitem"
                        onClick={() => {
                          onExportPdf();
                          setProjectMenuOpen(false);
                        }}
                        disabled={isExporting}
                        className="w-full px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="flex items-start gap-3">
                          <FileDown className="mt-0.5 h-4 w-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Bill PDF</div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              Export the active bill as a presentation-ready PDF.
                            </div>
                          </div>
                        </div>
                      </button>
                    )}
                    {onExportExcel && (
                      <button
                        role="menuitem"
                        onClick={() => {
                          onExportExcel();
                          setProjectMenuOpen(false);
                        }}
                        disabled={isExporting}
                        className="w-full px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="flex items-start gap-3">
                          <FileSpreadsheet className="mt-0.5 h-4 w-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Project workbook</div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              Export every bill in this project to one Excel workbook.
                            </div>
                          </div>
                        </div>
                      </button>
                    )}
                    {activeBill && onExportExcelCurrentBill && (
                      <button
                        role="menuitem"
                        onClick={() => {
                          onExportExcelCurrentBill();
                          setProjectMenuOpen(false);
                        }}
                        disabled={isExporting}
                        className="w-full px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="flex items-start gap-3">
                          <FileSpreadsheet className="mt-0.5 h-4 w-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Current bill workbook</div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              Export only the active bill to Excel when you need a focused working issue.
                            </div>
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
};

