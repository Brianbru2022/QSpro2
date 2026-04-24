import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  ChevronDown,
  Edit2,
  Copy,
  Crosshair,
  FileDown,
  FileSpreadsheet,
  GripVertical,
  HelpCircle,
  LayoutGrid,
  Layers3,
  Menu,
  Maximize2,
  Minimize2,
  Minus,
  PieChart,
  Plus,
  PlusCircle,
  Save,
  Settings,
  Tag,
  Check,
} from 'lucide-react';
import { calculateProjectProgress } from '../../utils/calculations';

type TradeAssignTarget = {
  id: string;
  label: string;
  kind: 'BILL' | 'SECTION' | 'PAGE';
  sectionId?: string;
  pageId?: string;
};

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
  selectedSectionId?: string | null;
  activeBillTradeTargets?: TradeAssignTarget[];
  availableTrades?: Array<{ id: string; name: string }>;
  setActiveBillId?: (id: string) => void;
  onReorderBills?: (draggedBillId: string, targetBillId: string) => void;
  onJumpToSection?: (id: string) => void;
  onJumpToPage?: (id: string) => void;
  onBackToProjects?: () => void;
  onSelectProject?: (id: string) => void;
  onExportPdf?: () => void;
  isExporting?: boolean;
  onOpenVersionHistory?: () => void;
  onOpenHelp?: () => void;
  onOpenPrompt?: (type: string, context?: any) => void;
  onOpenSettings?: () => void;
  onOpenAnalytics?: () => void;
  onOpenCostPlan?: () => void;
  onOpenAssemblies?: () => void;
  onOpenBillSettings?: () => void;
  onCopyBill?: () => void;
  onOpenProjectSummary?: () => void;
  onOpenAskAi?: () => void;
  onOpenTenderView?: () => void;
  onApplyTradeScope?: (target: TradeAssignTarget, tradeId: string) => void;
  onDownloadProject?: () => void;
  onExportExcel?: () => void;
  onExportExcelCurrentBill?: () => void;
  viewMode?: 'standard' | 'trade';
  selectedTradeFilter?: string;
  saveStatus?: 'saved' | 'saving' | 'error';
  lastSavedAt?: number | null;
  persistenceBackend?: 'sqlite' | 'localStorage';
  isAiLoading?: boolean;
  workspaceZoom?: number;
  onZoomOutWorkspace?: () => void;
  onZoomResetWorkspace?: () => void;
  onZoomInWorkspace?: () => void;
  isWorkspaceFocused?: boolean;
  onToggleWorkspaceFocus?: () => void;
  workspaceLocationLabel?: string;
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
  selectedSectionId,
  activeBillTradeTargets = [],
  availableTrades = [],
  setActiveBillId,
  onReorderBills,
  onJumpToSection,
  onJumpToPage,
  onBackToProjects,
  onSelectProject,
  onExportPdf,
  isExporting,
  onOpenVersionHistory,
  onOpenHelp,
  onOpenPrompt,
  onOpenSettings,
  onOpenAnalytics,
  onOpenCostPlan,
  onOpenAssemblies,
  onOpenBillSettings,
  onCopyBill,
  onOpenProjectSummary,
  onOpenAskAi,
  onOpenTenderView,
  onApplyTradeScope,
  onDownloadProject,
  onExportExcel,
  onExportExcelCurrentBill,
  viewMode: _viewMode,
  selectedTradeFilter: _selectedTradeFilter,
  saveStatus,
  lastSavedAt,
  persistenceBackend = 'sqlite',
  isAiLoading,
  workspaceZoom,
  onZoomOutWorkspace,
  onZoomResetWorkspace,
  onZoomInWorkspace,
  isWorkspaceFocused,
  onToggleWorkspaceFocus,
  workspaceLocationLabel,
}: TopBarProps) => {
  const releaseLabel = 'v0.1.6 Pre-Beta';
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [billMenuOpen, setBillMenuOpen] = useState(false);
  const [tradeAssignOpen, setTradeAssignOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [tradeAssignScope, setTradeAssignScope] = useState<'BILL' | 'SECTION' | 'PAGE'>('BILL');
  const [tradeAssignTradeId, setTradeAssignTradeId] = useState<string>('');
  const [tradeAssignBillId, setTradeAssignBillId] = useState<string>('');
  const [tradeAssignSectionBillId, setTradeAssignSectionBillId] = useState<string>('');
  const [tradeAssignSectionId, setTradeAssignSectionId] = useState<string>('');
  const [tradeAssignPageBillId, setTradeAssignPageBillId] = useState<string>('');
  const [tradeAssignPageSectionId, setTradeAssignPageSectionId] = useState<string>('');
  const [tradeAssignPageId, setTradeAssignPageId] = useState<string>('');
  const [draggedBillId, setDraggedBillId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const projectMenuRef = useRef<HTMLDivElement>(null);
  const billMenuRef = useRef<HTMLDivElement>(null);
  const tradeAssignRef = useRef<HTMLDivElement>(null);
  const quickJumpRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const projectDropdownButtonRef = useRef<HTMLButtonElement>(null);
  const projectMenuButtonRef = useRef<HTMLButtonElement>(null);
  const billMenuButtonRef = useRef<HTMLButtonElement>(null);
  const tradeAssignButtonRef = useRef<HTMLButtonElement>(null);
  const quickJumpButtonRef = useRef<HTMLButtonElement>(null);
  const zoomMenuButtonRef = useRef<HTMLButtonElement>(null);
  const addMenuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProjectDropdownOpen(false);
      }
      if (projectMenuRef.current && !projectMenuRef.current.contains(event.target as Node)) {
        setProjectMenuOpen(false);
      }
      if (billMenuRef.current && !billMenuRef.current.contains(event.target as Node)) {
        setBillMenuOpen(false);
      }
      if (tradeAssignRef.current && !tradeAssignRef.current.contains(event.target as Node)) {
        setTradeAssignOpen(false);
      }
      if (quickJumpRef.current && !quickJumpRef.current.contains(event.target as Node)) {
        setQuickJumpOpen(false);
      }
      if (zoomMenuRef.current && !zoomMenuRef.current.contains(event.target as Node)) {
        setZoomMenuOpen(false);
      }
      if (addMenuRef.current && !addMenuRef.current.contains(event.target as Node)) {
        setAddMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!projectDropdownOpen && !projectMenuOpen && !billMenuOpen && !tradeAssignOpen && !quickJumpOpen && !zoomMenuOpen && !addMenuOpen) return;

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

      if (billMenuOpen) {
        setBillMenuOpen(false);
        billMenuButtonRef.current?.focus();
      }

      if (tradeAssignOpen) {
        setTradeAssignOpen(false);
        tradeAssignButtonRef.current?.focus();
      }

      if (quickJumpOpen) {
        setQuickJumpOpen(false);
        quickJumpButtonRef.current?.focus();
      }

      if (zoomMenuOpen) {
        setZoomMenuOpen(false);
        zoomMenuButtonRef.current?.focus();
      }

      if (addMenuOpen) {
        setAddMenuOpen(false);
        addMenuButtonRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addMenuOpen, billMenuOpen, projectDropdownOpen, projectMenuOpen, quickJumpOpen, tradeAssignOpen, zoomMenuOpen]);

  const handleSelectProject = (id: string) => {
    onSelectProject?.(id);
    setProjectDropdownOpen(false);
  };

  const isNumberedBillName = (name?: string | null) => /^(.*\D)\s*(\d+)$/.test((name || '').trim());

  const handleBillDrop = (targetBillId: string, explicitDraggedBillId?: string) => {
    const sourceBillId = explicitDraggedBillId || draggedBillId;
    if (!sourceBillId || sourceBillId === targetBillId) return;
    onReorderBills?.(sourceBillId, targetBillId);
    setDraggedBillId(null);
  };

  const bills = currentProject?.bills ?? [];
  const canSwitchProjects = projects.length > 1;
  const hasSectionJump = !isHome && !!activeBill;
  const sectionJumpEnabled = activeBillSections.length > 0;
  const hasPageJump = !isHome && !!onJumpToPage;
  const pageJumpEnabled = activeBillPages.length > 0;
  const completion = currentProject ? calculateProjectProgress(currentProject) : 0;
  const projectMeta = [currentProject?.client, currentProject?.location].filter(Boolean).join(' | ');
  const activeBillLabel = activeBill?.name || 'No bill selected';
  const isHouseTypeBill = activeBill?.billType === 'HOUSE_TYPE';
  const billTypeLabel = isHouseTypeBill
    ? `House type: ${activeBill?.houseTypeName || activeBill?.name || 'Bill'} x${activeBill?.houseTypeQuantity || 1}`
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
  useEffect(() => {
    if (!activeBill) return;
    const firstBillId = activeBill.id;
    setTradeAssignBillId((current) => current || firstBillId);
    setTradeAssignSectionBillId((current) => current || firstBillId);
    setTradeAssignPageBillId((current) => current || firstBillId);
  }, [activeBill]);

  const tradeAssignBills = bills;
  const selectedBillForBillScope = tradeAssignBills.find((bill: any) => bill.id === tradeAssignBillId) || tradeAssignBills[0];
  const selectedBillForSectionScope = tradeAssignBills.find((bill: any) => bill.id === tradeAssignSectionBillId) || tradeAssignBills[0];
  const selectedBillForPageScope = tradeAssignBills.find((bill: any) => bill.id === tradeAssignPageBillId) || tradeAssignBills[0];
  const sectionScopeSections = selectedBillForSectionScope?.sections || [];
  const pageScopeSections = selectedBillForPageScope?.sections || [];
  const selectedSectionForSectionScope = sectionScopeSections.find((section: any) => section.id === tradeAssignSectionId) || sectionScopeSections[0];
  const selectedSectionForPageScope = pageScopeSections.find((section: any) => section.id === tradeAssignPageSectionId) || pageScopeSections[0];
  const pageScopePages = selectedSectionForPageScope?.pages || [];
  const selectedPageForPageScope = pageScopePages.find((page: any) => page.id === tradeAssignPageId) || pageScopePages[0];

  useEffect(() => {
    if (!selectedBillForSectionScope) return;
    setTradeAssignSectionId((current) =>
      sectionScopeSections.some((section: any) => section.id === current) ? current : (sectionScopeSections[0]?.id || '')
    );
  }, [sectionScopeSections, selectedBillForSectionScope]);

  useEffect(() => {
    if (!selectedBillForPageScope) return;
    setTradeAssignPageSectionId((current) =>
      pageScopeSections.some((section: any) => section.id === current) ? current : (pageScopeSections[0]?.id || '')
    );
  }, [pageScopeSections, selectedBillForPageScope]);

  useEffect(() => {
    setTradeAssignPageId((current) =>
      pageScopePages.some((page: any) => page.id === current) ? current : (pageScopePages[0]?.id || '')
    );
  }, [pageScopePages]);

  useEffect(() => {
    if (!tradeAssignOpen) return;
    if (!tradeAssignTradeId && availableTrades.length > 0) {
      setTradeAssignTradeId(availableTrades[0].id);
    }
  }, [availableTrades, tradeAssignOpen, tradeAssignTradeId]);

  const handleApplyTradeAssign = () => {
    if (!tradeAssignTradeId || !onApplyTradeScope) return;
    if (tradeAssignScope === 'BILL' && selectedBillForBillScope) {
      onApplyTradeScope({ id: selectedBillForBillScope.id, label: selectedBillForBillScope.name, kind: 'BILL' }, tradeAssignTradeId);
      setTradeAssignOpen(false);
      return;
    }
    if (tradeAssignScope === 'SECTION' && selectedBillForSectionScope && selectedSectionForSectionScope) {
      onApplyTradeScope({
        id: selectedSectionForSectionScope.id,
        label: selectedSectionForSectionScope.name,
        kind: 'SECTION',
        sectionId: selectedSectionForSectionScope.id,
      }, tradeAssignTradeId);
      setTradeAssignOpen(false);
      return;
    }
    if (tradeAssignScope === 'PAGE' && selectedBillForPageScope && selectedSectionForPageScope && selectedPageForPageScope) {
      onApplyTradeScope({
        id: selectedPageForPageScope.id,
        label: selectedPageForPageScope.name || 'Page',
        kind: 'PAGE',
        sectionId: selectedSectionForPageScope.id,
        pageId: selectedPageForPageScope.id,
      }, tradeAssignTradeId);
      setTradeAssignOpen(false);
      return;
    }
    setTradeAssignOpen(false);
  };

  return (
    <header
      className={`shrink-0 flex flex-wrap items-start justify-between gap-3 px-4 py-3 sm:px-6 border-b border-slate-200/80 dark:border-slate-700/80 bg-[rgb(255_255_255_/_0.86)] dark:bg-[rgb(19_27_34_/_0.96)] backdrop-blur-xl shadow-app ${
        projectMenuOpen || tradeAssignOpen ? 'z-[120]' : 'z-10'
      }`}
      data-help-id={isHome ? 'help-home-toolbar' : 'help-bill-toolbar'}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-3 lg:items-center lg:gap-4">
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
                <div className="hidden lg:flex items-center gap-2 rounded-full border border-slate-200 bg-white/75 px-2 py-1 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.9)]">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bill</span>
                  <div className="relative" ref={billMenuRef}>
                    <button
                      ref={billMenuButtonRef}
                      type="button"
                      onClick={() => setBillMenuOpen((open) => !open)}
                      className="inline-flex max-w-[220px] items-center gap-2 bg-transparent py-0.5 pl-2 pr-1 text-[11px] font-medium text-slate-700 focus:outline-none dark:text-slate-200"
                      aria-haspopup="menu"
                      aria-expanded={billMenuOpen}
                      aria-label="Select or reorder bill"
                    >
                      <span className="truncate">
                        {activeBill
                          ? activeBill.billType === 'HOUSE_TYPE'
                            ? `${activeBill.houseTypeName || activeBill.name} x${activeBill.houseTypeQuantity || 1}`
                            : activeBill.name
                          : 'No bill selected'}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                    {billMenuOpen && (
                      <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-app border border-slate-200 bg-surface p-2 shadow-app-lg dark:border-slate-700 dark:bg-surface-800">
                        <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                          Drag numbered bills to reorder
                        </div>
                        <div className="space-y-1">
                          {bills.map((bill: any, index: number) => {
                            const isActiveBill = bill.id === activeBillId;
                            const canDragBill = isNumberedBillName(bill.name);
                            return (
                              <div
                                key={bill.id}
                                onDragEnd={() => setDraggedBillId(null)}
                                onDragOver={(event) => event.preventDefault()}
                                onDrop={(event) => {
                                  event.preventDefault();
                                  handleBillDrop(bill.id, event.dataTransfer.getData('text/plain'));
                                }}
                                className={`rounded-app-sm border transition-colors ${
                                  draggedBillId === bill.id
                                    ? 'border-primary-300 bg-primary-50 dark:border-primary-700 dark:bg-primary-900/30'
                                    : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-surface-muted dark:hover:border-slate-700 dark:hover:bg-slate-700/60'
                                }`}
                              >
                                <div
                                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ${
                                    isActiveBill ? 'text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="truncate font-medium">
                                      {bill.billType === 'HOUSE_TYPE'
                                        ? `${bill.houseTypeName || bill.name} x${bill.houseTypeQuantity || 1}`
                                        : bill.name}
                                    </div>
                                    <div className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                                      {`Position ${index + 1}`}
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveBillId?.(bill.id);
                                        setBillMenuOpen(false);
                                      }}
                                      className="rounded-app-sm border border-slate-200/80 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                                    >
                                      Select
                                    </button>
                                    <div
                                      draggable={canDragBill}
                                      onDragStart={(event) => {
                                        if (!canDragBill) {
                                          event.preventDefault();
                                          return;
                                        }
                                        setDraggedBillId(bill.id);
                                        event.dataTransfer.effectAllowed = 'move';
                                        event.dataTransfer.setData('text/plain', bill.id);
                                      }}
                                      className={`inline-flex items-center gap-1 rounded-app-sm border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                                        canDragBill
                                          ? 'cursor-grab border-slate-200/80 text-slate-400 hover:bg-slate-100 hover:text-slate-700 active:cursor-grabbing dark:border-slate-700 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200'
                                          : 'cursor-not-allowed border-slate-200/60 text-slate-300 dark:border-slate-700/60 dark:text-slate-600'
                                      }`}
                                      title={canDragBill ? 'Click and drag to reorder this numbered bill' : 'Only bill names ending in a number can be drag-reordered'}
                                      aria-label={canDragBill ? `Drag to reorder ${bill.name}` : `${bill.name} is not draggable`}
                                    >
                                      <GripVertical className="h-3 w-3" />
                                      {canDragBill ? 'Drag' : 'Fixed'}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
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
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                        isHouseTypeBill
                          ? 'border-amber-300 bg-amber-50 text-amber-800 shadow-sm hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/40'
                          : 'border-slate-200/80 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/80 dark:hover:text-slate-100'
                      }`}
                      aria-label={`Open bill settings for ${activeBillLabel}`}
                      title={billTypeLabel}
                    >
                      <Settings className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {activeBill && onCopyBill && (
                    <button
                      type="button"
                      onClick={onCopyBill}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/80 dark:hover:text-slate-100"
                      aria-label={`Copy ${activeBillLabel}`}
                      title="Copy bill"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-500 dark:text-slate-400">
              <span className="truncate">
                {workspaceLocationLabel || projectMeta || `${completion}% complete across ${bills.length} bill${bills.length === 1 ? '' : 's'}`}
              </span>
              {workspaceLocationLabel && (
                <span className="text-slate-400 dark:text-slate-500">
                  {`${completion}% complete across ${bills.length} bill${bills.length === 1 ? '' : 's'}`}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 lg:flex-none">
        {onOpenVersionHistory ? (
          <button
            type="button"
            onClick={onOpenVersionHistory}
            className="hidden xl:inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            title="Open version history"
            aria-label="Open version history"
          >
            {releaseLabel}
          </button>
        ) : (
          <div className="hidden xl:inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300">
            {releaseLabel}
          </div>
        )}
        {onOpenHelp && (
          <button
            type="button"
            onClick={onOpenHelp}
            className="workspace-secondary-btn px-3 py-2 text-xs"
            data-help-id="help-topbar-help"
            title="Open screen guide"
            aria-label="Open screen guide"
          >
            <HelpCircle className="h-4 w-4" />
            Help
          </button>
        )}
        {!isHome && isAiLoading && (
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-500 dark:bg-slate-300" />
            AI thinking...
          </div>
        )}
        {!isHome && activeBill && (hasSectionJump || hasPageJump) && (
          <div className="relative" ref={quickJumpRef}>
            <button
              ref={quickJumpButtonRef}
              type="button"
              onClick={() => setQuickJumpOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-haspopup="dialog"
              aria-expanded={quickJumpOpen}
              title="Quick jump"
              data-help-id="help-bill-quick-jump"
            >
              <Crosshair className="h-4 w-4" />
            </button>
            {quickJumpOpen && (
              <div className="absolute right-0 top-full z-[130] mt-2 w-72 rounded-app-lg border border-slate-200 bg-surface p-4 shadow-app-lg dark:border-slate-700 dark:bg-surface-800">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Quick jump</div>
                <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Move around the active bill</div>
                <div className="mt-4 grid gap-3">
                  {hasSectionJump && (
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Section
                      <select
                        defaultValue=""
                        disabled={!sectionJumpEnabled}
                        onChange={(event) => {
                          if (!event.target.value) return;
                          onJumpToSection?.(event.target.value);
                          event.target.value = '';
                          setQuickJumpOpen(false);
                        }}
                        className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                      >
                        <option value="">{sectionJumpEnabled ? 'Jump to section' : 'No sections in bill'}</option>
                        {activeBillSections.map((section, index) => (
                          <option key={section.id} value={section.id}>
                            {`Section ${index + 1}: ${section.name}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {hasPageJump && (
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Page
                      <select
                        defaultValue=""
                        disabled={!pageJumpEnabled}
                        onChange={(event) => {
                          if (!event.target.value) return;
                          onJumpToPage?.(event.target.value);
                          event.target.value = '';
                          setQuickJumpOpen(false);
                        }}
                        className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                      >
                        <option value="">{pageJumpEnabled ? 'Jump to page' : 'No pages in section'}</option>
                        {activeBillPages.map((page, index) => (
                          <option key={page.id} value={page.id}>
                            {`Page ${index + 1}: ${page.name}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        {!isHome && activeBill && onOpenPrompt && (
          <div className="relative" ref={addMenuRef}>
            <button
              ref={addMenuButtonRef}
              type="button"
              onClick={() => setAddMenuOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              title="Add bill, section, or page"
              data-help-id="help-bill-add"
            >
              <Plus className="h-4 w-4" />
            </button>
            {addMenuOpen && (
              <div className="absolute right-0 top-full z-[130] mt-2 w-56 rounded-app-lg border border-slate-200 bg-surface p-2 shadow-app-lg dark:border-slate-700 dark:bg-surface-800">
                <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Add to workspace</div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenPrompt('ADD_BILL');
                    setAddMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-app-sm px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus className="h-4 w-4" />
                  Add bill
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenPrompt('ADD_SECTION');
                    setAddMenuOpen(false);
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-app-sm px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Layers3 className="h-4 w-4" />
                  Add section
                </button>
                <button
                  type="button"
                  disabled={!selectedSectionId}
                  onClick={() => {
                    if (!selectedSectionId) return;
                    onOpenPrompt('ADD_PAGE', { sectionId: selectedSectionId });
                    setAddMenuOpen(false);
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-app-sm px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Layers3 className="h-4 w-4" />
                  Add page
                </button>
              </div>
            )}
          </div>
        )}
        {!isHome && activeBill && onZoomOutWorkspace && onZoomResetWorkspace && onZoomInWorkspace && onToggleWorkspaceFocus && (
          <div className="relative" ref={zoomMenuRef}>
            <button
              ref={zoomMenuButtonRef}
              type="button"
              onClick={() => setZoomMenuOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-haspopup="dialog"
              aria-expanded={zoomMenuOpen}
              title="Workspace view controls"
              data-help-id="help-bill-zoom"
            >
              {isWorkspaceFocused ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            {zoomMenuOpen && (
              <div className="absolute right-0 top-full z-[130] mt-2 w-64 rounded-app-lg border border-slate-200 bg-surface p-4 shadow-app-lg dark:border-slate-700 dark:bg-surface-800">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Workspace view</div>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-full border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-surface-900">
                  <button type="button" onClick={onZoomOutWorkspace} className="inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-slate-100 dark:hover:bg-slate-800" title="Zoom out">
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={onZoomResetWorkspace} className="min-w-[3.5rem] rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-center text-xs font-semibold tabular-nums transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-700">
                    {workspaceZoom ?? 100}%
                  </button>
                  <button type="button" onClick={onZoomInWorkspace} className="inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-slate-100 dark:hover:bg-slate-800" title="Zoom in">
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onToggleWorkspaceFocus();
                    setZoomMenuOpen(false);
                  }}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-app border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {isWorkspaceFocused ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                  {isWorkspaceFocused ? 'Exit focus mode' : 'Enter focus mode'}
                </button>
              </div>
            )}
          </div>
        )}
        {!isHome && activeBill && onApplyTradeScope && tradeAssignBills.length > 0 && availableTrades.length > 0 && (
          <div className="relative" ref={tradeAssignRef}>
            <button
              ref={tradeAssignButtonRef}
              type="button"
              onClick={() => setTradeAssignOpen((open) => !open)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[rgb(27_36_44_/_0.92)] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-haspopup="dialog"
              aria-expanded={tradeAssignOpen}
              title="Assign a trade package to a whole bill, section, or page"
              data-help-id="help-bill-trade-assign"
            >
              <Tag className="h-4 w-4" />
            </button>
            {tradeAssignOpen && (
              <div className="absolute right-0 top-full z-[130] mt-2 w-[22rem] rounded-app-lg border border-slate-200 bg-surface p-4 shadow-app-lg dark:border-slate-700 dark:bg-surface-800">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
                  Bulk trade assignment
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Apply one trade package to a whole bill area
                </div>
                <div className="mt-4 inline-flex rounded-full border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-surface-900">
                  {(['BILL', 'SECTION', 'PAGE'] as const).map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => setTradeAssignScope(scope)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                        tradeAssignScope === scope
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {scope === 'BILL' ? 'Bill' : scope === 'SECTION' ? 'Section' : 'Page'}
                    </button>
                  ))}
                </div>
                <div className="mt-4 grid gap-3">
                  {tradeAssignScope === 'BILL' && (
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Bill
                      <select
                        value={selectedBillForBillScope?.id || ''}
                        onChange={(event) => setTradeAssignBillId(event.target.value)}
                        className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                      >
                        {tradeAssignBills.map((bill: any) => (
                          <option key={bill.id} value={bill.id}>
                            {bill.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {tradeAssignScope === 'SECTION' && (
                    <>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Bill
                        <select
                          value={selectedBillForSectionScope?.id || ''}
                          onChange={(event) => setTradeAssignSectionBillId(event.target.value)}
                          className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                        >
                          {tradeAssignBills.map((bill: any) => (
                            <option key={bill.id} value={bill.id}>
                              {bill.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Section
                        <select
                          value={selectedSectionForSectionScope?.id || ''}
                          onChange={(event) => setTradeAssignSectionId(event.target.value)}
                          className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                        >
                          {sectionScopeSections.map((section: any, index: number) => (
                            <option key={section.id} value={section.id}>
                              {`Section ${index + 1}: ${section.name}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  {tradeAssignScope === 'PAGE' && (
                    <>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Bill
                        <select
                          value={selectedBillForPageScope?.id || ''}
                          onChange={(event) => setTradeAssignPageBillId(event.target.value)}
                          className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                        >
                          {tradeAssignBills.map((bill: any) => (
                            <option key={bill.id} value={bill.id}>
                              {bill.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Section
                        <select
                          value={selectedSectionForPageScope?.id || ''}
                          onChange={(event) => setTradeAssignPageSectionId(event.target.value)}
                          className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                        >
                          {pageScopeSections.map((section: any, index: number) => (
                            <option key={section.id} value={section.id}>
                              {`Section ${index + 1}: ${section.name}`}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        Page
                        <select
                          value={selectedPageForPageScope?.id || ''}
                          onChange={(event) => setTradeAssignPageId(event.target.value)}
                          className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                        >
                          {pageScopePages.map((page: any, index: number) => (
                            <option key={page.id} value={page.id}>
                              {`Page ${index + 1}: ${page.name || `Page ${index + 1}`}`}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Trade package
                    <select
                      value={tradeAssignTradeId}
                      onChange={(event) => setTradeAssignTradeId(event.target.value)}
                      className="mt-1 w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-400 dark:border-slate-600 dark:bg-surface-900 dark:text-slate-100"
                    >
                      {availableTrades.map((trade) => (
                        <option key={trade.id} value={trade.id}>
                          {trade.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                    {tradeAssignScope === 'BILL'
                      ? 'Applies to every priced item in the selected bill.'
                      : tradeAssignScope === 'SECTION'
                        ? 'Applies to every priced item in the selected section.'
                        : 'Applies to every priced item on the selected page.'}
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyTradeAssign}
                    disabled={
                      !tradeAssignTradeId ||
                      (tradeAssignScope === 'BILL' && !selectedBillForBillScope) ||
                      (tradeAssignScope === 'SECTION' && (!selectedBillForSectionScope || !selectedSectionForSectionScope)) ||
                      (tradeAssignScope === 'PAGE' && (!selectedBillForPageScope || !selectedSectionForPageScope || !selectedPageForPageScope))
                    }
                    className="workspace-primary-btn px-3 py-2 text-xs disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Apply
                  </button>
                </div>
              </div>
            )}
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
                  className="absolute right-0 top-full z-[110] mt-2 max-h-[calc(100vh-8rem)] w-72 overflow-y-auto rounded-app border border-slate-200 bg-surface py-1 shadow-app-lg dark:border-slate-700 dark:bg-surface-800"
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

