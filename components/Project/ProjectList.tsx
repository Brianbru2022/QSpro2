
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Calculator, Library as LibraryIcon, Briefcase, PlusCircle, FileUp, FolderOpen, Building2, ChevronRight, FileDown, Trash2, X, CheckCircle2, Table, LayoutGrid, Search, Keyboard, ChevronDown } from 'lucide-react';
import { formatCurrency } from '../../utils/formatting';
import { calculateProjectTotal, calculateProjectProgress, getSectionItems, safeAdd } from '../../utils/calculations';
import { parseCiteFile, parseCiteLine, ColumnMapping, type ParseCiteResult } from '../../utils/citeParser';
import type { Project } from '../../types';
import { ThemeToggle } from '../Layout/ThemeToggle';
import { useToast } from '../../contexts/ToastContext';
import { feedbackError, feedbackSuccess } from '../../utils/feedback';
import { withAutoSnapshot } from '../../utils/projectSnapshots';

const VIEW_KEY = 'qs-pro-project-list-view';

type ProjectImportSummary = {
  added: number;
  skipped: number;
};

/** Collect up to max items from project (all bills/sections) for preview. */
function getPreviewItems(project: Project, max: number): { ref: string; desc: string; unit: string; qty: number; rate: number; total: number; type: string }[] {
  const out: { ref: string; desc: string; unit: string; qty: number; rate: number; total: number; type: string }[] = [];
  for (const bill of project.bills) {
    for (const section of bill.sections) {
      for (const item of getSectionItems(section)) {
        if (out.length >= max) return out;
        out.push({
          ref: item.reference || '',
          desc: item.description || '',
          unit: item.unit || '',
          qty: item.quantity ?? 0,
          rate: item.rate ?? 0,
          total: item.total ?? 0,
          type: item.type || ''
        });
      }
    }
  }
  return out;
}

function getProjectStatus(progress: number, billCount: number): 'Draft' | 'In progress' | 'Complete' {
  if (billCount === 0) return 'Draft';
  if (progress >= 100) return 'Complete';
  return 'In progress';
}

function getImportAuditRows(project: Project) {
  return project.bills.map((bill) => {
    const sectionCount = bill.sections.length;
    const pageCount = bill.sections.reduce((count, section) => count + (section.pages?.length || 0), 0);
    const items = bill.sections.flatMap((section) => getSectionItems(section));
    const pricedItems = items.filter((item) => ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type));
    const headingCount = items.length - pricedItems.length;
    const total = pricedItems.reduce((sum, item) => safeAdd(sum, item.total || 0), 0);

    return {
      id: bill.id,
      name: bill.name,
      sectionCount,
      pageCount,
      pricedItemCount: pricedItems.length,
      headingCount,
      total,
    };
  });
}

export const ProjectList = ({ 
  projects, 
  onSelectProject, 
  onImportProject, 
  onDeleteProject, 
  onDownloadProject, 
  onNewProject,
  onOpenLibrary,
  onOpenTrades,
  onOpenShortcuts,
  embedInShell = false,
}: {
  projects: Project[];
  onSelectProject: (id: string) => void;
  onImportProject: (data: Project | Project[]) => ProjectImportSummary;
  onDeleteProject: (id: string) => void;
  onDownloadProject: (p: Project) => void;
  onNewProject: () => void;
  onOpenLibrary: () => void;
  onOpenTrades: () => void;
  onOpenShortcuts?: () => void;
  embedInShell?: boolean;
}) => {
  const { showToast } = useToast();
  const [importMode, setImportMode] = useState<'cite' | 'csv'>('cite');
  const [isCiteModalOpen, setIsCiteModalOpen] = useState(false);
  const [ebqFile, setEbqFile] = useState<File | null>(null);
  const [ebcFile, setEbcFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() => {
    try {
      const s = localStorage.getItem(VIEW_KEY);
      return s === 'cards' ? 'cards' : 'cards'; // default to cards (dashboard)
    } catch { return 'cards'; }
  });
  const [importMenuOpen, setImportMenuOpen] = useState(false);
  const importMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target as Node)) {
        setImportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClient, setFilterClient] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterDate, setFilterDate] = useState<string>('');

  const saveViewMode = (mode: 'table' | 'cards') => {
    setViewMode(mode);
    try { localStorage.setItem(VIEW_KEY, mode); } catch {}
  };

  const uniqueClients = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p: Project) => { if (p.client?.trim()) set.add(p.client.trim()); });
    return Array.from(set).sort();
  }, [projects]);

  const summaryStats = useMemo(() => {
    const totalValue = projects.reduce((sum, p) => safeAdd(sum, calculateProjectTotal(p)), 0);
    let inProgress = 0;
    let complete = 0;
    projects.forEach((p: Project) => {
      const progress = calculateProjectProgress(p);
      const billCount = p.bills?.length ?? 0;
      const status = getProjectStatus(progress, billCount);
      if (status === 'In progress') inProgress++;
      else if (status === 'Complete') complete++;
    });
    return {
      totalProjects: projects.length,
      totalValue,
      inProgress,
      complete,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    let list = [...projects];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((p: Project) =>
        p.name.toLowerCase().includes(q) ||
        (p.client || '').toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q)
      );
    }
    if (filterClient) list = list.filter((p: Project) => (p.client || '').trim() === filterClient);
    if (filterStatus) {
      list = list.filter((p: Project) => {
        const progress = calculateProjectProgress(p);
        const status = getProjectStatus(progress, p.bills?.length ?? 0);
        return status === filterStatus;
      });
    }
    if (filterDate === '7') {
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      list = list.filter((p: Project) => new Date(p.updatedAt || 0).getTime() >= cutoff);
    } else if (filterDate === '30') {
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      list = list.filter((p: Project) => new Date(p.updatedAt || 0).getTime() >= cutoff);
    }
    list.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
    return list;
  }, [projects, searchQuery, filterClient, filterStatus, filterDate]);
  const activeFilterCount = [searchQuery.trim(), filterClient, filterStatus, filterDate].filter(Boolean).length;

  // Mapping State
  const [isMappingMode, setIsMappingMode] = useState(false);
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [skipHeader, setSkipHeader] = useState(true);
  const [mapping, setMapping] = useState({
     reference: -1,
     description: -1,
     unit: -1,
     quantity: -1,
     rate: -1,
     type: -1
  });
  const [previewParseResult, setPreviewParseResult] = useState<ParseCiteResult | null>(null);
  const [importProjectName, setImportProjectName] = useState('');

  const resetImportState = () => {
     setIsCiteModalOpen(false);
     setImportMode('cite');
     setEbqFile(null);
     setEbcFile(null);
     setIsMappingMode(false);
     setPreviewRows([]);
     setPreviewParseResult(null);
     setImportProjectName('');
     setMapping({ reference: -1, description: -1, unit: -1, quantity: -1, rate: -1, type: -1 });
  };

  const getImportSummaryMessage = (label: string, summary: ProjectImportSummary) => {
    if (summary.added === 0 && summary.skipped > 0) {
      return `${label} skipped. ${summary.skipped} duplicate project${summary.skipped === 1 ? ' was' : 's were'} already in the workspace.`;
    }
    if (summary.skipped > 0) {
      return `${label} complete. ${summary.added} added, ${summary.skipped} skipped as duplicate${summary.skipped === 1 ? '' : 's'}.`;
    }
    return `${label} complete. ${summary.added} project${summary.added === 1 ? '' : 's'} added.`;
  };

  const prepareImportedProject = (project: Project) => withAutoSnapshot(
    project,
    `Imported project ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`,
    'Automatic baseline restore point created when this project was imported.'
  );

  const openImportModal = (mode: 'cite' | 'csv') => {
    setImportMode(mode);
    setImportMenuOpen(false);
    window.setTimeout(() => {
      setIsCiteModalOpen(true);
    }, 0);
  };

  const handleImportOptionClick = (event: React.MouseEvent, mode: 'cite' | 'csv') => {
    event.preventDefault();
    event.stopPropagation();
    openImportModal(mode);
  };

  const handleJsonImportClick = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setImportMenuOpen(false);
    window.setTimeout(() => {
      handleJsonImport();
    }, 0);
  };

  const isAllowedImportFile = async (file: File, mode: 'cite' | 'csv') => {
    const lowerName = file.name.toLowerCase();
    if (mode === 'csv') {
      if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt') || lowerName.endsWith('.tsv')) {
        return true;
      }
      const sample = (await file.slice(0, 2048).text()).trim().toLowerCase();
      return sample.startsWith('"bill","page","item","section","description"')
        || sample.startsWith('bill,page,item,section,description')
        || sample.includes('"bill","page","item"')
        || sample.includes('bill,page,item');
    }
    return lowerName.endsWith('.ebq') || lowerName.endsWith('.txt');
  };

  const getSuggestedImportProjectName = (file: File | null) => {
    if (!file) return '';
    return file.name.replace(/\.[^/.]+$/, '').trim();
  };

  const applyImportProjectName = (project: Project): Project => {
    const trimmed = importProjectName.trim();
    if (!trimmed) return project;
    return { ...project, name: trimmed };
  };

  const handlePreview = async () => {
      if (!ebqFile) return;
      if (!(await isAllowedImportFile(ebqFile, importMode))) {
          showToast({ type: 'error', message: importMode === 'csv' ? 'Select a CSV, TXT, or TSV schedule file for CSV import.' : 'Select an EBQ or TXT structure file for CITE import.' });
          return;
      }
      try {
          const text = await ebqFile.text();
          const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0).slice(0, 8);
          const parsed = lines.map(parseCiteLine);
          setPreviewRows(parsed);
          setIsMappingMode(true);
      } catch (e) {
          showToast({ type: 'error', message: feedbackError('Import preview', e, 'The file preview could not be read.') });
      }
  };

  const handleCiteSubmit = async (useMapping = false) => {
    if (!ebqFile && !ebcFile) {
        showToast({ type: 'error', message: importMode === 'csv' ? 'Select a CSV file before starting the import.' : 'Select at least one EBQ or EBC file before starting the import.' });
        return;
    }
    if (ebqFile && !(await isAllowedImportFile(ebqFile, importMode))) {
        showToast({ type: 'error', message: importMode === 'csv' ? 'CSV import only supports .csv, .txt, or .tsv schedule files.' : 'CITE import only supports .ebq or .txt structure files.' });
        return;
    }
    
    setIsImporting(true);
    try {
        const files: File[] = [];
        if (ebqFile) files.push(ebqFile);
        if (importMode === 'cite' && ebcFile) files.push(ebcFile);
        
        let mapConfig: ColumnMapping | undefined = undefined;
        if (useMapping && isMappingMode) {
            mapConfig = {
                hasHeader: skipHeader,
                map: mapping
            };
        }
        
        // Pass files to parser which handles encoding (Windows-1252) internally
        const result = await parseCiteFile(files, mapConfig);
        
        if (result) {
          const importedProject = prepareImportedProject(applyImportProjectName(result.project));
          if (useMapping && isMappingMode) {
            const summary = onImportProject(importedProject);
            resetImportState();
            showToast({ type: summary.added > 0 ? 'success' : 'info', message: getImportSummaryMessage('Mapped CITE import', summary) });
          } else if (result.strategy === 'cite' || result.strategy === 'structured' || result.strategy === 'heuristic') {
            setPreviewParseResult({ ...result, project: importedProject });
            setImportProjectName((current) => current.trim() || importedProject.name || getSuggestedImportProjectName(ebqFile));
          } else {
            const summary = onImportProject(importedProject);
            resetImportState();
            showToast({ type: summary.added > 0 ? 'success' : 'info', message: getImportSummaryMessage('Project import', summary) });
          }
        } else {
          showToast({ type: 'error', message: feedbackError('CITE import', undefined, 'No valid bill data was found. Try column mapping or check the source file.') });
        }
    } catch (err) {
        console.error("Import Error:", err);
        showToast({ type: 'error', message: feedbackError('CITE import', err, 'Please check the source files and try again.') });
    } finally {
        setIsImporting(false);
    }
  };

  const handleJsonImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e: any) => {
        const file = e.target.files[0];
        if (!file) return;
        setIsImporting(true);
        try {
          const text = await file.text();
          const data = JSON.parse(text) as Project | Project[];
          const prepared = Array.isArray(data)
            ? data.map((project) => prepareImportedProject(project))
            : prepareImportedProject(data);
          const summary = onImportProject(prepared);
          showToast({ type: summary.added > 0 ? 'success' : 'info', message: getImportSummaryMessage('JSON project import', summary) });
        } catch(err) {
            showToast({ type: 'error', message: feedbackError('JSON project import', err, 'The selected JSON file is invalid.') });
        } finally {
          setIsImporting(false);
        }
    };
    input.click();
  };

  const renderMappingSelect = (colIndex: number) => {
      const activeField = Object.entries(mapping).find(([key, val]) => val === colIndex)?.[0];
      
      return (
         <select 
            className={`w-full text-[10px] font-medium p-2 rounded-app-sm border-2 outline-none ${activeField ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 dark:border-primary-500 text-primary-700 dark:text-primary-200' : 'border-slate-200 dark:border-slate-600 bg-surface dark:bg-surface-800 text-slate-400 dark:text-slate-500'}`}
            value={activeField || ''}
            onChange={(e) => {
                const field = e.target.value;
                const newMap = { ...mapping };
                // Clear previous assignment of this field
                Object.keys(newMap).forEach(k => {
                   if ((newMap as any)[k] === colIndex) (newMap as any)[k] = -1;
                });
                
                if (field) {
                   // Clear previous assignment of this index to other fields (optional, but good for 1-to-1)
                   (newMap as any)[field] = colIndex;
                }
                setMapping(newMap);
            }}
         >
             <option value="">Ignore</option>
             <option value="reference">Reference</option>
             <option value="description">Description</option>
             <option value="unit">Unit</option>
             <option value="quantity">Quantity</option>
             <option value="rate">Rate</option>
             <option value="type">Row Type</option>
         </select>
      );
  };

  return (
    <div className={embedInShell ? 'flex-1 overflow-y-auto bg-surface-50 dark:bg-surface-950 font-sans' : 'min-h-screen bg-surface-50 dark:bg-surface-950 font-sans'}>
      {!embedInShell && (
      <nav className="h-12 bg-surface dark:bg-surface-900 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between px-4 sticky top-0 z-40 shadow-app">
        <div className="flex items-center gap-3">
          <div className="bg-slate-900 p-1.5 rounded-app-sm shadow-app dark:bg-slate-100">
            <Calculator className="w-5 h-5 text-white dark:text-slate-900" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-800 dark:text-slate-200 tracking-tight">QS Pro</h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Projects</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenLibrary}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
          >
            <LibraryIcon className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" /> Standards
          </button>
          <button
            onClick={onOpenTrades}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
          >
            <Briefcase className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" /> Trades
          </button>
          <ThemeToggle />
          {onOpenShortcuts && (
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onNewProject}
            className="workspace-primary-btn px-3 py-1.5 text-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" /> New project
          </button>
        </div>
      </nav>
      )}
      <div className="max-w-6xl mx-auto p-6 space-y-8">
        {/* Hero / welcome block */}
        <section className="rounded-[28px] border border-slate-200/80 dark:border-slate-700/80 bg-[rgb(255_255_255_/_0.82)] dark:bg-[rgb(19_27_34_/_0.94)] shadow-app-lg overflow-hidden">
          <div className="grid gap-8 px-6 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)] lg:items-stretch">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full border border-primary-100 dark:border-primary-900/60 bg-primary-50 dark:bg-primary-900/30 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-700 dark:text-primary-300">
                <Calculator className="w-3.5 h-3.5" />
                Estimating command center
              </span>
              <h1 className="mt-5 text-4xl md:text-5xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-tight">
                Build and manage live BoQ workspaces with less friction.
              </h1>
              <p className="mt-4 max-w-2xl text-base md:text-lg leading-8 text-slate-600 dark:text-slate-300">
                Create a fresh project, import existing schedules, and jump back into recent work with clear status,
                value, and progress signals.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={onNewProject}
                  data-help-id="home-new-project"
                  className="workspace-primary-btn px-5 py-3"
                >
                  <PlusCircle className="w-4 h-4" /> New project
                </button>
                <div className="relative" ref={importMenuRef} data-help-id="home-import">
                  <button
                    onClick={() => setImportMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-2 bg-white/80 dark:bg-[rgb(27_36_44_/_0.92)] text-slate-700 dark:text-slate-200 px-5 py-3 rounded-app-sm text-sm font-medium border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-colors"
                  >
                    <FileUp className="w-4 h-4" /> Import project <ChevronDown className="w-4 h-4" />
                  </button>
                  {importMenuOpen && (
                    <div className="absolute top-full left-0 mt-2 w-72 py-2 bg-surface dark:bg-surface-800 rounded-app border border-slate-200 dark:border-slate-700 shadow-app-lg z-50">
                      <button
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        onClick={(event) => handleImportOptionClick(event, 'cite')}
                        className="w-full text-left px-4 py-3 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">Import CITE / EBQ schedule</div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Bring in legacy CITE or EBQ schedules with optional definitions support.</div>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        onClick={(event) => handleImportOptionClick(event, 'csv')}
                        className="w-full text-left px-4 py-3 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">Import CSV schedule</div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Bring in structured CSV bill exports as a separate workflow.</div>
                      </button>
                      <button
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        onClick={handleJsonImportClick}
                        className="w-full text-left px-4 py-3 hover:bg-surface-muted dark:hover:bg-slate-700/70"
                      >
                        <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">Import QS Pro JSON backup</div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Restore an existing workspace export. Duplicate project ids are skipped.</div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Start from scratch, import a live schedule, or restore a previous QS Pro workspace without duplicating projects already open here.
              </p>
              <div className="mt-6 grid gap-3 md:grid-cols-3">
                <div className="rounded-app border border-slate-200/80 bg-white/75 p-4 dark:border-slate-700 dark:bg-[rgb(19_27_34_/_0.84)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Step 1</div>
                  <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Create or import a project</div>
                  <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Start fresh, bring in a CITE / EBQ schedule, import a CSV schedule, or restore a QS Pro JSON backup.
                  </div>
                </div>
                <div className="rounded-app border border-slate-200/80 bg-white/75 p-4 dark:border-slate-700 dark:bg-[rgb(19_27_34_/_0.84)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Step 2</div>
                  <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Build the first bill</div>
                  <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Add a bill, then choose whether to work with direct items, sections, or reusable standards.
                  </div>
                </div>
                <div className="rounded-app border border-slate-200/80 bg-white/75 p-4 dark:border-slate-700 dark:bg-[rgb(19_27_34_/_0.84)]">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Step 3</div>
                  <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Allocate trades and tender</div>
                  <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Once items are priced, assign trades, invite contractors, compare returns, and apply the winning rates back.
                  </div>
                </div>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface-muted/60 dark:bg-[rgb(27_36_44_/_0.84)] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                  Library and trade setup
                </p>
                <div className="mt-4 space-y-2">
                  <button
                    onClick={onOpenLibrary}
                    className="w-full flex items-center justify-between rounded-app-sm border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[rgb(19_27_34_/_0.88)] px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="flex items-center gap-2"><LibraryIcon className="w-4 h-4 text-primary-600 dark:text-primary-300" /> Standards library</span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>
                  <button
                    onClick={onOpenTrades}
                    className="w-full flex items-center justify-between rounded-app-sm border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-[rgb(19_27_34_/_0.88)] px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="flex items-center gap-2"><Briefcase className="w-4 h-4 text-primary-600 dark:text-primary-300" /> Trade packages</span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>
                </div>
              </div>
              <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-slate-900 text-slate-100 p-5 shadow-card">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  Workspace snapshot
                </p>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-2xl font-semibold">{summaryStats.totalProjects}</p>
                    <p className="mt-1 text-xs text-slate-400">Projects tracked</p>
                  </div>
                  <div>
                    <p className="text-2xl font-semibold">{summaryStats.inProgress}</p>
                    <p className="mt-1 text-xs text-slate-400">Live estimates</p>
                  </div>
                </div>
                <p className="mt-5 text-sm text-slate-300">
                  Total pipeline value: <span className="font-semibold text-white">{formatCurrency(summaryStats.totalValue)}</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Summary cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[rgb(255_255_255_/_0.86)] dark:bg-[rgb(27_36_44_/_0.9)] rounded-app-lg p-5 border border-slate-200/80 dark:border-slate-700 shadow-card">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-[0.16em]">Projects</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-slate-100">{summaryStats.totalProjects}</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">All active and archived estimates in this workspace.</p>
          </div>
          <div className="bg-[rgb(255_255_255_/_0.86)] dark:bg-[rgb(27_36_44_/_0.9)] rounded-app-lg p-5 border border-slate-200/80 dark:border-slate-700 shadow-card">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-[0.16em]">Total value</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{formatCurrency(summaryStats.totalValue)}</p>
          </div>
          <div className="bg-surface dark:bg-surface-800 rounded-app-lg p-5 border border-slate-200/80 dark:border-slate-700 shadow-card">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">In progress</p>
            <p className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400">{summaryStats.inProgress}</p>
          </div>
          <div className="bg-surface dark:bg-surface-800 rounded-app-lg p-5 border border-slate-200/80 dark:border-slate-700 shadow-card">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Complete</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">{summaryStats.complete}</p>
          </div>
        </section>

        {projects.length === 0 ? (
          /* Empty state: clear centered CTAs only, no table */
          <section className="flex flex-col items-center justify-center py-16 px-4">
            <div className="bg-surface dark:bg-surface-800 rounded-app-xl border-2 border-dashed border-slate-200 dark:border-slate-600 p-12 max-w-md w-full text-center shadow-card">
              <FolderOpen className="w-16 h-16 text-slate-300 dark:text-slate-600 mx-auto mb-6" />
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Create your first project</h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Start a new bill of quantities or import from CITE, EBQ, CSV, or JSON.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={onNewProject}
                  className="workspace-primary-btn w-full sm:w-auto px-5 py-2.5"
                >
                  <PlusCircle className="w-4 h-4" /> New project
                </button>
                <div className="relative" ref={importMenuRef}>
                  <button
                    onClick={() => setImportMenuOpen((o) => !o)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-surface dark:bg-surface-800 text-slate-700 dark:text-slate-200 px-5 py-2.5 rounded-app-sm text-sm font-medium border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600/80"
                  >
                    <FileUp className="w-4 h-4" /> Import <ChevronDown className="w-4 h-4" />
                  </button>
                  {importMenuOpen && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 w-44 py-1 bg-surface dark:bg-surface-800 rounded-app border border-slate-200 dark:border-slate-700 shadow-app-lg z-50">
                      <button type="button" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }} onClick={(event) => handleImportOptionClick(event, 'cite')} className="w-full text-left px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-slate-700/70">CITE / EBQ</button>
                      <button type="button" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }} onClick={(event) => handleImportOptionClick(event, 'csv')} className="w-full text-left px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-slate-700/70">CSV</button>
                      <button type="button" onMouseDown={(event) => { event.preventDefault(); event.stopPropagation(); }} onClick={handleJsonImportClick} className="w-full text-left px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-slate-700/70">JSON</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Compact toolbar above project list: search + filters + view toggle */}
            <div data-help-id="home-project-list" className="rounded-[24px] border border-slate-200/80 dark:border-slate-700/80 bg-surface/80 dark:bg-surface-900/70 shadow-card px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Recent projects</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {filteredProjects.length} visible project{filteredProjects.length === 1 ? '' : 's'}
                    {activeFilterCount > 0 ? ` across ${activeFilterCount} active filter${activeFilterCount === 1 ? '' : 's'}` : ', sorted by latest activity'}
                  </p>
                </div>
                <div className="flex rounded-full border border-slate-200 dark:border-slate-600 overflow-hidden shrink-0 bg-surface-muted/50 dark:bg-surface-800/70">
                  <button
                    onClick={() => saveViewMode('table')}
                    className={`px-3 py-2 text-sm ${viewMode === 'table' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}
                    title="Table view"
                  >
                    <Table className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => saveViewMode('cards')}
                    className={`px-3 py-2 text-sm border-l border-slate-200 dark:border-slate-600 ${viewMode === 'cards' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-700'}`}
                    title="Card view"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-[280px]">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
                <input
                  type="search"
                  placeholder="Search project, client, or location"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app-sm bg-surface dark:bg-surface-800 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>
              <select
                value={filterClient}
                onChange={(e) => setFilterClient(e.target.value)}
                className="text-sm border border-slate-200 dark:border-slate-600 rounded-app-sm px-2.5 py-1.5 bg-surface dark:bg-surface-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500/30 min-w-0 max-w-[140px]"
              >
                <option value="">All clients</option>
                {uniqueClients.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="text-sm border border-slate-200 dark:border-slate-600 rounded-app-sm px-2.5 py-1.5 bg-surface dark:bg-surface-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500/30 min-w-0"
              >
                <option value="">All statuses</option>
                <option value="Draft">Draft</option>
                <option value="In progress">In progress</option>
                <option value="Complete">Complete</option>
              </select>
              <select
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="text-sm border border-slate-200 dark:border-slate-600 rounded-app-sm px-2.5 py-1.5 bg-surface dark:bg-surface-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500/30 min-w-0"
              >
                <option value="">Any date</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
              </select>
                {activeFilterCount > 0 && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setFilterClient('');
                      setFilterStatus('');
                      setFilterDate('');
                    }}
                    className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>
            {viewMode === 'table' ? (
              <div className="bg-surface dark:bg-surface-800 rounded-app border border-slate-200 dark:border-slate-700 overflow-hidden shadow-card mt-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">Project</th>
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">Client</th>
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">Location</th>
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">Updated</th>
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300 text-right">Total value</th>
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300 text-center">No. bills</th>
                        <th className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">Status</th>
                        <th className="px-4 py-2.5 w-20" />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProjects.map((p: Project) => {
                        const progress = calculateProjectProgress(p);
                        const status = getProjectStatus(progress, p.bills?.length ?? 0);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => onSelectProject(p.id)}
                            className="border-b border-slate-100 dark:border-slate-700/70 last:border-0 hover:bg-slate-50/80 dark:hover:bg-slate-700/50 cursor-pointer group bg-white dark:bg-slate-800 transition-colors"
                          >
                            <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{p.name}</td>
                            <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{p.client || '-'}</td>
                            <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{p.location || '-'}</td>
                            <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                              {new Date(p.updatedAt || Date.now()).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-2.5 text-right font-medium text-slate-900 dark:text-slate-100">
                              {formatCurrency(calculateProjectTotal(p))}
                            </td>
                            <td className="px-4 py-2.5 text-center text-slate-600 dark:text-slate-400">{p.bills?.length ?? 0}</td>
                            <td className="px-4 py-2.5">
                              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                                status === 'Complete' ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300' :
                                status === 'In progress' ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                              }`}>
                                {status}
                              </span>
                            </td>
                            <td className="px-2 py-2.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => { e.stopPropagation(); onDownloadProject(p); }}
                                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
                                title="Download JSON"
                              >
                                <FileDown className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(e) => { e.stopPropagation(); onDeleteProject(p.id); }}
                                className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredProjects.length === 0 && (
                  <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm">No projects match your filters.</div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredProjects.map((p: Project) => {
                  const progress = calculateProjectProgress(p);
                  const status = getProjectStatus(progress, p.bills?.length ?? 0);
                  return (
                    <div
                      key={p.id}
                      onClick={() => onSelectProject(p.id)}
                      className="bg-surface dark:bg-surface-800 rounded-[24px] p-5 border border-slate-200 dark:border-slate-700 hover:border-primary-500/40 dark:hover:border-primary-500/40 hover:shadow-card-hover transition-all group cursor-pointer"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="bg-primary-50 dark:bg-primary-900/25 border border-primary-100 dark:border-primary-900/40 p-2.5 rounded-app-sm">
                          <Building2 className="w-5 h-5 text-primary-600 dark:text-primary-300" />
                        </div>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={(e) => { e.stopPropagation(); onDownloadProject(p); }} className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded" title="Download JSON"><FileDown className="w-4 h-4" /></button>
                          <button onClick={(e) => { e.stopPropagation(); onDeleteProject(p.id); }} className="p-1.5 text-slate-400 hover:text-red-500 dark:hover:text-red-400 rounded" title="Delete"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 truncate">{p.name}</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 truncate">{p.client || '-'}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                        {p.location ? `${p.location} | ` : ''}Updated {new Date(p.updatedAt || Date.now()).toLocaleDateString()}
                      </p>
                      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatCurrency(calculateProjectTotal(p))}</span>
                        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${status === 'Complete' ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300' : status === 'In progress' ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'}`}>{status}</span>
                      </div>
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                          <span>Progress</span>
                          <span>{progress}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className="h-full bg-slate-800 dark:bg-slate-200 rounded-full transition-[width]" style={{ width: `${progress}%` }} />
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-end text-xs text-slate-400 dark:text-slate-500">
                        <span>Open workspace</span>
                        <ChevronRight className="w-4 h-4 ml-0.5" />
                      </div>
                    </div>
                  );
                })}
                {filteredProjects.length === 0 && (
                  <div className="col-span-full py-12 text-center text-slate-500 dark:text-slate-400 text-sm border border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50/50 dark:bg-slate-800/50">No projects match your filters.</div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* CITE Import Modal */}
      {isCiteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 dark:bg-black/60 backdrop-blur-sm p-4 sm:p-6">
          <div className={`bg-surface dark:bg-surface-800 my-auto flex max-h-[calc(100vh-2rem)] w-full flex-col ${previewParseResult || isMappingMode ? 'max-w-4xl' : 'max-w-lg'} rounded-app-lg shadow-app-lg border border-slate-200 dark:border-slate-700 overflow-hidden sm:max-h-[calc(100vh-3rem)]`}>
            <div className="px-8 py-6 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{importMode === 'csv' ? 'Import CSV schedule' : 'Import CITE / EBQ'}</h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                  {previewParseResult ? 'Confirm import or map columns manually' : isMappingMode ? 'Map columns manually' : importMode === 'csv' ? 'Automatic CSV import or column mapping' : 'Automatic CITE / EBQ import or mapping'}
                </p>
              </div>
              <button onClick={resetImportState} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"><X className="w-5 h-5 text-slate-400 dark:text-slate-500" /></button>
            </div>
            {isImporting && (
                <div className="h-1 bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div className="h-full w-1/3 bg-slate-800 dark:bg-slate-200 progress-indeterminate" />
              </div>
            )}
            
            <div className="min-h-0 overflow-y-auto p-8 space-y-6">
               {previewParseResult ? (
                 /* Preview & confirm (CITE or heuristic import) */
                 <div className="space-y-4">
                   <div className="space-y-2">
                     <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Imported project name</label>
                     <input
                       type="text"
                       value={importProjectName}
                       onChange={(e) => {
                         const nextName = e.target.value;
                         setImportProjectName(nextName);
                         setPreviewParseResult((current) => current ? {
                           ...current,
                           project: {
                             ...current.project,
                             name: nextName.trim() || getSuggestedImportProjectName(ebqFile) || current.project.name,
                           },
                         } : current);
                       }}
                       placeholder={getSuggestedImportProjectName(ebqFile) || 'Enter project name'}
                       className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:focus:border-slate-400"
                     />
                   </div>
                  <div className="flex items-center gap-2">
                     <span className={`inline-flex px-2.5 py-1 rounded-app-sm text-xs font-medium ${
                       previewParseResult.strategy === 'cite'
                         ? 'bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300'
                         : previewParseResult.strategy === 'structured'
                           ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200'
                           : 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200'
                     }`}>
                       {previewParseResult.strategy === 'cite'
                         ? 'CITE format detected'
                         : previewParseResult.strategy === 'structured'
                           ? 'Structured legacy CSV detected'
                           : 'Automatic column detection'}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {previewParseResult.project.bills.reduce((n, b) => n + b.sections.reduce((m, s) => m + getSectionItems(s).length, 0), 0)} items - check below then confirm or map manually.
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="rounded-app border border-slate-200/80 bg-surface-muted/60 px-4 py-3 dark:border-slate-700 dark:bg-surface-800/70">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Bills imported</div>
                      <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">{previewParseResult.summary.billsImported}</div>
                    </div>
                    <div className="rounded-app border border-slate-200/80 bg-surface-muted/60 px-4 py-3 dark:border-slate-700 dark:bg-surface-800/70">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Sections inferred</div>
                      <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">{previewParseResult.summary.sectionsInferred}</div>
                    </div>
                    <div className="rounded-app border border-slate-200/80 bg-surface-muted/60 px-4 py-3 dark:border-slate-700 dark:bg-surface-800/70">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Rows skipped</div>
                      <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">{previewParseResult.summary.rowsSkipped}</div>
                    </div>
                    <div className="rounded-app border border-slate-200/80 bg-surface-muted/60 px-4 py-3 dark:border-slate-700 dark:bg-surface-800/70">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Headings promoted</div>
                      <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">{previewParseResult.summary.headingsPromoted}</div>
                    </div>
                  </div>
                  <div className="rounded-app border border-sky-200/80 bg-sky-50/80 px-4 py-3 text-xs leading-5 text-sky-800 dark:border-sky-900/70 dark:bg-sky-900/20 dark:text-sky-200">
                    Import QA summary: bills imported shows the number of live bills created, sections inferred highlights where structure was reconstructed, rows skipped catches blank or unusable records, and headings promoted shows non-priced heading rows kept for context.
                  </div>
                  <div className="rounded-app border border-slate-200/80 bg-white/90 p-4 shadow-sm dark:border-slate-700 dark:bg-surface-900/92">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
                          Import reconciliation
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Check the imported bill structure before you commit it
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {previewParseResult.project.bills.length} bill{previewParseResult.project.bills.length === 1 ? '' : 's'}
                      </div>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200/80 dark:border-slate-700/80">
                            <th className="pb-3 text-left font-semibold text-slate-500 dark:text-slate-400">Bill</th>
                            <th className="pb-3 text-center font-semibold text-slate-500 dark:text-slate-400">Sections</th>
                            <th className="pb-3 text-center font-semibold text-slate-500 dark:text-slate-400">Pages</th>
                            <th className="pb-3 text-center font-semibold text-slate-500 dark:text-slate-400">Priced items</th>
                            <th className="pb-3 text-center font-semibold text-slate-500 dark:text-slate-400">Headings</th>
                            <th className="pb-3 text-right font-semibold text-slate-500 dark:text-slate-400">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {getImportAuditRows(previewParseResult.project).map((row) => (
                            <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800">
                              <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">{row.name}</td>
                              <td className="py-3 text-center text-slate-600 dark:text-slate-300">{row.sectionCount}</td>
                              <td className="py-3 text-center text-slate-600 dark:text-slate-300">{row.pageCount}</td>
                              <td className="py-3 text-center text-slate-600 dark:text-slate-300">{row.pricedItemCount}</td>
                              <td className="py-3 text-center text-slate-600 dark:text-slate-300">{row.headingCount}</td>
                              <td className="py-3 text-right font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatCurrency(row.total)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-600 rounded-app max-h-[40vh] overflow-y-auto">
                     <table className="w-full text-left text-sm">
                       <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-600">
                         <tr>
                           <th className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300">Ref</th>
                           <th className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300">Description</th>
                           <th className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300 text-center">Unit</th>
                           <th className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300 text-right">Qty</th>
                           <th className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300 text-right">Rate</th>
                           <th className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300 text-right">Total</th>
                         </tr>
                       </thead>
                       <tbody>
                         {getPreviewItems(previewParseResult.project, 15).map((row, idx) => (
                           <tr key={idx} className="border-b border-slate-100 dark:border-slate-700/70">
                             <td className="px-3 py-2 font-mono text-xs text-slate-600 dark:text-slate-400">{row.ref}</td>
                             <td className="px-3 py-2 text-slate-700 dark:text-slate-300 max-w-[200px] truncate" title={row.desc}>{row.desc}</td>
                             <td className="px-3 py-2 text-center text-slate-600 dark:text-slate-400">{row.unit}</td>
                             <td className="px-3 py-2 text-right tabular-nums text-slate-600 dark:text-slate-400">{row.qty}</td>
                             <td className="px-3 py-2 text-right tabular-nums text-slate-600 dark:text-slate-400">{formatCurrency(row.rate)}</td>
                             <td className="px-3 py-2 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100">{formatCurrency(row.total)}</td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>
                   <div className="flex gap-3 pt-2">
                     <button
                         onClick={() => {
                           if (!previewParseResult) return;
                           const summary = onImportProject(previewParseResult.project);
                           const msg = previewParseResult.strategy === 'cite'
                             ? getImportSummaryMessage('CITE import', summary)
                             : previewParseResult.strategy === 'structured'
                               ? getImportSummaryMessage('CSV import', summary)
                               : getImportSummaryMessage('Automatic import', summary);
                           showToast({ type: summary.added > 0 ? 'success' : 'info', message: msg });
                           resetImportState();
                         }}
                       className="workspace-primary-btn px-6 py-3"
                     >
                       Use this import
                     </button>
                     <button
                       onClick={async () => {
                         setPreviewParseResult(null);
                         setIsMappingMode(true);
                         if (ebqFile) await handlePreview();
                       }}
                       className="bg-surface dark:bg-surface-800 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 px-6 py-3 rounded-app font-medium text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                     >
                       Map columns manually
                     </button>
                   </div>
                 </div>
               ) : !isMappingMode ? (
                 <>
                   {/* File Inputs */}
                   <div className="space-y-2">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {importMode === 'csv' ? '1. CSV schedule file (.CSV / .TXT / .TSV)' : '1. Structure file (.EBQ / .TXT)'}
                    </label>
                    <div className="relative">
                        <input 
                          type="file" 
                          accept={importMode === 'csv' ? '.csv,.txt,.tsv,text/csv,text/plain' : '.ebq,.txt,text/plain'}
                          onChange={(e) => {
                            const nextFile = e.target.files?.[0] || null;
                            setEbqFile(nextFile);
                            setImportProjectName((current) => current.trim() || getSuggestedImportProjectName(nextFile));
                          }}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        />
                        <div className={`w-full border-2 border-dashed rounded-xl p-4 flex items-center gap-3 transition-colors ${ebqFile ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 dark:border-emerald-600' : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}>
                           <div className={`p-2 rounded-lg ${ebqFile ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-white dark:bg-slate-700 border dark:border-slate-600'}`}>
                              {ebqFile ? <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> : <FileUp className="w-5 h-5 text-slate-400 dark:text-slate-500" />}
                           </div>
                           <div className="flex-1 truncate font-bold text-sm text-slate-700 dark:text-slate-200">
                              {ebqFile ? ebqFile.name : 'Click to select file'}
                           </div>
                        </div>
                     </div>
                   </div>

                   <div className="space-y-2">
                     <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                       {importMode === 'cite' ? '2. Imported project name' : '2. Imported project name'}
                     </label>
                     <input
                       type="text"
                       value={importProjectName}
                       onChange={(e) => setImportProjectName(e.target.value)}
                       placeholder={getSuggestedImportProjectName(ebqFile) || 'Enter project name'}
                       className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:focus:border-slate-400"
                     />
                   </div>

                   {importMode === 'cite' && (
                     <div className="space-y-2">
                       <label className="text-xs font-medium text-slate-700 dark:text-slate-300">3. Definitions file (.EBC) <span className="text-slate-400 dark:text-slate-500 font-normal">(optional)</span></label>
                       <div className="relative">
                          <input 
                            type="file" 
                            accept=".ebc,.txt,*/*"
                            onChange={(e) => setEbcFile(e.target.files?.[0] || null)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <div className={`w-full border-2 border-dashed rounded-xl p-4 flex items-center gap-3 transition-colors ${ebcFile ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/30 dark:border-emerald-600' : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}>
                             <div className={`p-2 rounded-lg ${ebcFile ? 'bg-emerald-100 dark:bg-emerald-900/50' : 'bg-white dark:bg-slate-700 border dark:border-slate-600'}`}>
                                {ebcFile ? <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /> : <FileUp className="w-5 h-5 text-slate-400 dark:text-slate-500" />}
                             </div>
                             <div className="flex-1 truncate font-bold text-sm text-slate-700 dark:text-slate-200">
                                {ebcFile ? ebcFile.name : 'Click to select file'}
                             </div>
                          </div>
                       </div>
                     </div>
                   )}
                 </>
               ) : (
                 <div className="space-y-4">
                     <div className="space-y-2">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Imported project name</label>
                        <input
                          type="text"
                          value={importProjectName}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setImportProjectName(nextName);
                            setPreviewParseResult((current) => current ? {
                              ...current,
                              project: {
                                ...current.project,
                                name: nextName.trim() || getSuggestedImportProjectName(ebqFile) || current.project.name,
                              },
                            } : current);
                          }}
                          placeholder={getSuggestedImportProjectName(ebqFile) || 'Enter project name'}
                          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:focus:border-slate-400"
                        />
                     </div>
                     <div className="flex items-center gap-4 bg-yellow-50 dark:bg-amber-900/30 p-4 rounded-xl border border-yellow-100 dark:border-amber-800">
                         <input type="checkbox" checked={skipHeader} onChange={(e) => setSkipHeader(e.target.checked)} className="w-5 h-5 rounded-app-sm text-primary-600 focus:ring-primary-500" />
                         <span className="text-sm font-bold text-yellow-800 dark:text-amber-200">Skip First Row (Headers)</span>
                     </div>
                     <div className="overflow-x-auto border border-slate-200 dark:border-slate-600 rounded-xl">
                        <table className="w-full text-left text-sm whitespace-nowrap">
                            <thead>
                                <tr className="bg-slate-100 dark:bg-slate-700 border-b border-slate-200 dark:border-slate-600">
                                    {previewRows.length > 0 && previewRows[0].map((_, i) => (
                                        <th key={i} className="p-2 min-w-[120px]">
                                            {renderMappingSelect(i)}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {previewRows.map((row, rIdx) => (
                                    <tr key={rIdx} className={`border-b border-slate-200 dark:border-slate-600 last:border-0 ${skipHeader && rIdx === 0 ? 'bg-slate-200/50 dark:bg-slate-700/50 opacity-50' : ''}`}>
                                        {row.map((cell, cIdx) => (
                                            <td key={cIdx} className="p-3 border-r border-slate-200 dark:border-slate-600 last:border-0 truncate max-w-[200px] text-slate-600 dark:text-slate-400 font-mono text-xs">{cell}</td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                     </div>
                 </div>
               )}
            </div>

            <div className="px-8 py-6 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex justify-between gap-3">
               {previewParseResult ? (
                   <div className="flex-1" />
               ) : !isMappingMode ? (
                   <>
                      <button onClick={resetImportState} className="px-6 py-3 font-medium text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">Cancel</button>
                      <div className="flex gap-3">
                        <button 
                             onClick={handlePreview} 
                             disabled={!ebqFile}
                             className="bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 px-6 py-3 rounded-xl font-medium text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                        >
                            <Table className="w-4 h-4" /> Preview & map
                        </button>
                        <button 
                            onClick={() => handleCiteSubmit(false)} 
                            disabled={isImporting || (!ebqFile && !ebcFile)}
                            className="workspace-primary-btn px-8 py-3 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isImporting ? 'Parsing...' : 'Import'}
                        </button>
                      </div>
                   </>
               ) : (
                   <>
                      <button onClick={() => setIsMappingMode(false)} className="px-6 py-3 font-medium text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200">Back</button>
                      <button 
                            onClick={() => handleCiteSubmit(true)} 
                            disabled={isImporting}
                            className="workspace-primary-btn px-8 py-3"
                        >
                            {isImporting ? 'Processing...' : 'Confirm mapping & import'}
                        </button>
                   </>
               )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
