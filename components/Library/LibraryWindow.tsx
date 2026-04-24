import React, { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowLeft, BookOpen, ChevronRight, Coins, Download, Folder, Library as LibraryIcon, Loader2, Plus, Sparkles, Upload, X, Banknote } from 'lucide-react';
import { ItemTypeDropdown } from '../UI/ItemTypeDropdown';
import { formatCurrency } from '../../utils/formatting';
import { useHelpContext } from '../../hooks/useHelpContext';
import { useAppContextOptional } from '../../contexts/AppContext';
import { HelpButton } from '../Help/HelpButton';

const LIBRARY_ROW_ESTIMATE = 52;
const LIBRARY_VIRTUALIZE_THRESHOLD = 50;

function getLibraryItemLabel(item: any, idx: number) {
  return item.description?.trim() || `library item ${idx + 1}`;
}

function normalizeLibraryLabel(value: string | undefined, fallback: string) {
  const next = (value || '').trim();
  if (!next) return fallback;
  return next.replace(/\b(Section|Folder|Library|Page|Bill)([A-Z0-9]+)/g, '$1 $2');
}

const workspaceMetaChipClass = 'rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300';
const workspaceEmptyStateClass = 'flex max-w-xl flex-col items-center justify-center rounded-app-xl border border-dashed border-slate-300 bg-white/70 px-8 py-14 text-center dark:border-slate-700 dark:bg-surface-900/70';

function getLibrarySectionCount(library: any) {
  return (library?.folders || []).reduce((count: number, folder: any) => count + (folder.sections?.length || 0), 0);
}

function getLibraryItemCount(library: any) {
  return (library?.folders || []).reduce((count: number, folder: any) => count + (folder.sections || []).reduce((sectionCount: number, section: any) => sectionCount + (section.items?.length || 0), 0), 0);
}

function getSectionPricedCount(section: any) {
  return (section?.items || []).filter((item: any) => ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type)).length;
}

function LibraryVirtualizedRows({ scrollRef, items, activeLib, activeFolder, activeSection, openEditor, onUseInProject, getRowStyles, getTextStyles }: any) {
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => LIBRARY_ROW_ESTIMATE,
    overscan: 5,
  });
  const totalSize = virtualizer.getTotalSize();
  const virtualItems = virtualizer.getVirtualItems();
  const paddingStart = virtualItems[0]?.start ?? 0;
  const paddingEnd = totalSize - (virtualItems[virtualItems.length - 1]?.end ?? 0);

  return (
    <>
      {paddingStart > 0 && <tr><td colSpan={5} style={{ height: `${paddingStart}px`, padding: 0, lineHeight: 0, border: 'none' }} aria-hidden /></tr>}
      {virtualItems.map((virtualRow: any) => {
        const item = items[virtualRow.index];
        const idx = virtualRow.index;
        return (
          <tr key={item.id ?? idx} className={getRowStyles(item.type)} style={{ height: `${virtualRow.size}px` }}>
            <td className="px-3 py-2 pt-2.5 text-center text-[10px] font-bold font-mono text-slate-400 align-top">{idx + 1}</td>
            <td className="px-3 py-2 align-top">
              <button
                type="button"
                onClick={() => openEditor(null, null, null, item.type, activeLib.id, activeFolder.id, activeSection.id, idx)}
                aria-label={`Open ${getLibraryItemLabel(item, idx)} in library editor`}
                className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
              >
                {item.type === 'PROVISIONAL_SUM' && <Coins className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
                {item.type === 'PC_SUM' && <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-purple-500" />}
                <div className={`whitespace-pre-wrap py-0.5 leading-snug ${getTextStyles(item.type)}`}>{item.description}</div>
              </button>
            </td>
            <td className="max-w-[4rem] truncate px-3 py-2 pt-2.5 text-center text-[10px] font-medium uppercase text-slate-500 align-top dark:text-slate-400" title={['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? item.unit : ''}>
              {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? item.unit : ''}
            </td>
            <td className="px-3 py-2 pt-2.5 text-right text-xs font-medium tabular-nums text-slate-500 align-top dark:text-slate-400">
              {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? formatCurrency(item.rate) : ''}
            </td>
            <td className="px-3 py-2 pt-1.5 text-center align-top">
              <button type="button" aria-label={`Use ${getLibraryItemLabel(item, idx)} in project`} onClick={() => onUseInProject(item, items)} className="workspace-compact-btn opacity-0 transition-all group-hover:opacity-100 focus-visible:opacity-100 px-2.5 py-1.5 text-[11px]">
                Use
              </button>
            </td>
          </tr>
        );
      })}
      {paddingEnd > 0 && <tr><td colSpan={5} style={{ height: `${paddingEnd}px`, padding: 0, lineHeight: 0, border: 'none' }} aria-hidden /></tr>}
    </>
  );
}

export const LibraryWindow = ({ libraries, setLibraries, openPrompt, openEditor, isAiLoading, onImport, onExport, onUseInProject, onClose }: any) => {
  const app = useAppContextOptional();
  useHelpContext('LIBRARY');
  const [selectedLibId, setSelectedLibId] = useState<string | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const libraryItemsScrollRef = useRef<HTMLDivElement>(null);

  const activeLib = libraries.find((l: any) => l.id === selectedLibId);
  const activeFolder = activeLib?.folders.find((f: any) => f.id === selectedFolderId);
  const activeSection = activeFolder?.sections.find((s: any) => s.id === selectedSectionId);

  const activeLibraryStats = useMemo(() => {
    if (!activeLib) return null;
    return { folders: activeLib.folders?.length || 0, sections: getLibrarySectionCount(activeLib), items: getLibraryItemCount(activeLib) };
  }, [activeLib]);

  const activeSectionPricedCount = activeSection ? getSectionPricedCount(activeSection) : 0;
  const displayLibraryName = activeLib ? normalizeLibraryLabel(activeLib.name, 'Library') : null;
  const displayFolderName = activeFolder ? normalizeLibraryLabel(activeFolder.name, 'Folder') : null;
  const displaySectionName = activeSection ? normalizeLibraryLabel(activeSection.name, 'Section') : null;

  const getRowStyles = (type: string) => {
    const base = 'group border-b border-slate-200/75 transition-colors dark:border-slate-700/80';
    switch (type) {
      case 'GENERAL_HEADING': return `${base} bg-slate-900 text-white hover:bg-slate-950 dark:bg-slate-950 dark:hover:bg-slate-900`;
      case 'MAJOR_HEADING': return `${base} bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700/90`;
      case 'SUB_SECTION': return `${base} bg-white hover:bg-slate-50 dark:bg-surface-900 dark:hover:bg-surface-800`;
      case 'COMMENT': return `${base} bg-white/85 hover:bg-slate-50 dark:bg-surface-900 dark:hover:bg-surface-800`;
      case 'PROVISIONAL_SUM': return `${base} bg-amber-50/70 hover:bg-amber-50 dark:bg-amber-950/18 dark:hover:bg-amber-950/28`;
      case 'PC_SUM': return `${base} bg-purple-50/70 hover:bg-purple-50 dark:bg-purple-950/18 dark:hover:bg-purple-950/28`;
      default: return `${base} bg-white hover:bg-slate-50 dark:bg-surface-900 dark:hover:bg-surface-800`;
    }
  };

  const getTextStyles = (type: string) => {
    switch (type) {
      case 'GENERAL_HEADING': return 'pl-2 text-lg font-semibold tracking-wide text-white';
      case 'MAJOR_HEADING': return 'pl-2 text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100';
      case 'SUB_SECTION': return 'pl-4 text-sm font-bold text-slate-900 underline decoration-slate-300 underline-offset-4 dark:text-slate-100 dark:decoration-slate-600';
      case 'COMMENT': return 'pl-8 text-sm font-medium italic text-slate-500 dark:text-slate-400';
      case 'PROVISIONAL_SUM': return 'pl-4 text-sm font-bold text-amber-900 dark:text-amber-200';
      case 'PC_SUM': return 'pl-4 text-sm font-bold text-purple-900 dark:text-purple-200';
      default: return 'pl-8 text-sm font-medium text-slate-700 dark:text-slate-300';
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[radial-gradient(circle_at_top_left,_rgba(71,100,118,0.1),_transparent_28%),linear-gradient(180deg,#f8fafc_0%,#eef2f5_100%)] animate-in slide-in-from-bottom-10 dark:bg-[linear-gradient(180deg,#0f161b_0%,#0d1318_100%)]">
      <div className="shrink-0 border-b border-slate-200/80 bg-[rgb(255_255_255_/_0.9)] px-6 py-5 shadow-app backdrop-blur-xl dark:border-slate-700/80 dark:bg-[rgb(19_27_34_/_0.96)]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button type="button" onClick={onClose} aria-label="Back from standard libraries" className="workspace-compact-btn"><ArrowLeft className="h-4 w-4" />Back</button>
            <div className="rounded-app border border-slate-200 bg-white/85 p-3 shadow-sm dark:border-slate-700 dark:bg-surface-800">
              <LibraryIcon className="h-6 w-6 text-slate-700 dark:text-slate-200" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Standards workspace</div>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Libraries and reusable items</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Curate standard descriptions, reusable clauses, and bill-ready line items.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <HelpButton compact onClick={() => app?.openHelp('LIBRARY')} />
            <button type="button" onClick={onImport} aria-label="Import standard library" className="workspace-compact-btn"><Upload className="h-4 w-4" />Import</button>
            <button type="button" onClick={onExport} aria-label="Export standard libraries" className="workspace-compact-btn"><Download className="h-4 w-4" />Export</button>
            <button type="button" onClick={onClose} aria-label="Close standard libraries" className="workspace-compact-btn"><X className="h-4 w-4" />Close</button>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden bg-[rgb(247_248_248_/_0.78)] dark:bg-[rgb(13_19_24_/_0.96)]">
        <div className="grid flex-1 grid-cols-[18rem_20rem_minmax(0,1fr)] gap-0 overflow-hidden px-5 py-5">
          <aside className="min-h-0 border-r border-slate-200/80 pr-4 dark:border-slate-700/80">
            <div className="flex h-full flex-col rounded-app-xl border border-slate-200/80 bg-white/92 shadow-card dark:border-slate-700 dark:bg-surface-900/98">
              <div className="border-b border-slate-200/80 px-4 py-4 dark:border-slate-700/80">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">Libraries</div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{libraries.length} librar{libraries.length === 1 ? 'y' : 'ies'}</div>
                  </div>
                  <button type="button" onClick={() => openPrompt('CREATE_LIBRARY')} className="workspace-primary-btn px-3 py-2 text-xs"><Plus className="h-3.5 w-3.5" />New</button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-3">
                <div className="space-y-2">
                  {libraries.map((library: any) => {
                    const isActive = selectedLibId === library.id;
                    const folderCount = library.folders?.length || 0;
                    const sectionCount = getLibrarySectionCount(library);
                    const itemCount = getLibraryItemCount(library);
                    return (
                      <button
                        key={library.id}
                        onClick={() => { setSelectedLibId(library.id); setSelectedFolderId(null); setSelectedSectionId(null); }}
                        className={`w-full rounded-app-lg border px-3 py-3 text-left transition-all ${isActive ? 'border-slate-300 bg-slate-100 shadow-sm dark:border-slate-600 dark:bg-surface-800' : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-surface-800/80'}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{normalizeLibraryLabel(library.name, 'Library')}</div>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className={workspaceMetaChipClass}>{folderCount} folder{folderCount === 1 ? '' : 's'}</span>
                              <span className={workspaceMetaChipClass}>{sectionCount} section{sectionCount === 1 ? '' : 's'}</span>
                              <span className={workspaceMetaChipClass}>{itemCount} item{itemCount === 1 ? '' : 's'}</span>
                            </div>
                          </div>
                          <ChevronRight className={`mt-0.5 h-4 w-4 shrink-0 ${isActive ? 'text-slate-600 dark:text-slate-300' : 'text-slate-300 dark:text-slate-600'}`} />
                        </div>
                      </button>
                    );
                  })}
                  {libraries.length === 0 && <div className="rounded-app-lg border border-dashed border-slate-300 bg-slate-50/80 px-4 py-5 text-sm text-slate-500 dark:border-slate-700 dark:bg-surface-800/60 dark:text-slate-400">Create your first standards library or import an existing set to start building reusable content.</div>}
                </div>
              </div>
            </div>
          </aside>

          <aside className="min-h-0 border-r border-slate-200/80 px-4 dark:border-slate-700/80">
            <div className="flex h-full flex-col rounded-app-xl border border-slate-200/80 bg-slate-50/80 shadow-card dark:border-slate-700 dark:bg-surface-950/96">
              {activeLib ? (
                <>
                  <div className="border-b border-slate-200/80 px-4 py-4 dark:border-slate-700/80">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">Library structure</div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{displayLibraryName}</div>
                    {activeLibraryStats && (
                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className={workspaceMetaChipClass}>{activeLibraryStats.folders} folders</span>
                        <span className={workspaceMetaChipClass}>{activeLibraryStats.sections} sections</span>
                        <span className={workspaceMetaChipClass}>{activeLibraryStats.items} items</span>
                      </div>
                    )}
                    <div className="mt-4 flex gap-2">
                      <button type="button" onClick={() => openPrompt('CREATE_FOLDER', { libId: activeLib.id })} className="workspace-secondary-btn w-full justify-center px-3 py-2 text-xs"><Plus className="h-3.5 w-3.5" />New folder</button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3 py-3">
                    <div className="space-y-4">
                      {activeLib.folders.map((folder: any) => {
                        const isFolderOpen = selectedFolderId === folder.id;
                        return (
                          <div key={folder.id} className={`rounded-app-lg border p-2 transition-colors ${isFolderOpen ? 'border-slate-300 bg-white shadow-sm dark:border-slate-600 dark:bg-surface-900/90' : 'border-slate-200/80 bg-slate-50/70 dark:border-slate-700/80 dark:bg-surface-800/60'}`}>
                            <button
                              type="button"
                              aria-expanded={isFolderOpen}
                              aria-controls={`library-folder-${folder.id}`}
                              onClick={() => setSelectedFolderId(isFolderOpen ? null : folder.id)}
                              className="flex w-full items-center justify-between gap-3 rounded-app px-2.5 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-white/80 dark:text-slate-200 dark:hover:bg-surface-900/70"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <Folder className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                                <span className="truncate">{normalizeLibraryLabel(folder.name, 'Folder')}</span>
                              </span>
                              <ChevronRight className={`h-4 w-4 shrink-0 text-slate-400 transition-transform dark:text-slate-500 ${isFolderOpen ? 'rotate-90' : ''}`} />
                            </button>
                            {isFolderOpen && (
                              <div id={`library-folder-${folder.id}`} className="mt-2 border-l border-slate-200 pl-3 dark:border-slate-700">
                                <div className="space-y-1.5">
                                  {folder.sections.map((section: any) => {
                                    const isSectionActive = selectedSectionId === section.id;
                                    return (
                                      <button
                                        key={section.id}
                                        onClick={() => setSelectedSectionId(section.id)}
                                        className={`w-full rounded-app px-3 py-2.5 text-left transition ${isSectionActive ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900' : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-surface-900'}`}
                                      >
                                        <div className="text-sm font-semibold">{normalizeLibraryLabel(section.name, 'Section')}</div>
                                        <div className={`mt-1 text-[11px] ${isSectionActive ? 'text-white/70 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'}`}>{(section.items?.length || 0)} item{(section.items?.length || 0) === 1 ? '' : 's'}</div>
                                      </button>
                                    );
                                  })}
                                  <button type="button" onClick={() => openPrompt('CREATE_LIB_SECTION', { libId: activeLib.id, folderId: folder.id })} className="flex w-full items-center gap-2 rounded-app px-3 py-2 text-left text-xs font-semibold text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-surface-900 dark:hover:text-slate-100">
                                    <Plus className="h-3 w-3" />
                                    Add section
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {activeLib.folders.length === 0 && <div className="rounded-app-lg border border-dashed border-slate-300 bg-slate-50/80 px-4 py-5 text-sm text-slate-500 dark:border-slate-700 dark:bg-surface-800/60 dark:text-slate-400">Add a folder to organise sections into a reusable standards structure.</div>}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center p-6">
                  <div className={workspaceEmptyStateClass}>
                    <BookOpen className="h-12 w-12 text-slate-300 dark:text-slate-600" />
                    <div className="mt-4 text-base font-semibold text-slate-700 dark:text-slate-200">Choose a library</div>
                    <p className="mt-2 max-w-xs text-sm leading-6 text-slate-500 dark:text-slate-400">Select a standards library to browse folders, sections, and reusable bill items.</p>
                  </div>
                </div>
              )}
            </div>
          </aside>

          <main className="min-h-0 overflow-hidden pl-5">
            <div className="flex h-full flex-col overflow-hidden rounded-app-xl border border-slate-200/80 bg-white/90 shadow-card dark:border-slate-700 dark:bg-surface-900/95">
              {activeSection ? (
                <>
                  <div className="border-b border-slate-200/80 px-6 py-5 dark:border-slate-700/80">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <span className="text-slate-700 dark:text-slate-200">{displayLibraryName}</span>
                          <ChevronRight className="h-3 w-3" />
                          <span>{displayFolderName}</span>
                        </div>
                        <h3 className="mt-2 text-[1.35rem] font-semibold tracking-tight text-slate-950 dark:text-slate-50">{displaySectionName}</h3>
                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className={workspaceMetaChipClass}>{activeSection.items.length} item{activeSection.items.length === 1 ? '' : 's'}</span>
                          <span className={workspaceMetaChipClass}>{activeSectionPricedCount} priced lines</span>
                          <span className={workspaceMetaChipClass}>Standards catalogue</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button type="button" onClick={() => openPrompt('AI_GENERATE_HIERARCHY', { libId: activeLib.id, folderId: activeFolder.id, sectionId: activeSection.id })} className="workspace-compact-btn">
                          {isAiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                          AI fill
                        </button>
                        <ItemTypeDropdown onSelect={(type: any) => openEditor(null, null, undefined, type, activeLib.id, activeFolder.id, activeSection.id)} />
                      </div>
                    </div>
                  </div>

                  <div ref={libraryItemsScrollRef} className="flex-1 overflow-y-auto overflow-x-auto px-6 py-5">
                    <div className="overflow-hidden rounded-app-lg border border-slate-200/80 shadow-sm dark:border-slate-700/80">
                      <table className="w-full table-fixed border-collapse text-left">
                        <thead className="sticky top-0 z-10 bg-slate-100/97 shadow-sm backdrop-blur dark:bg-slate-800/97">
                          <tr className="border-b-2 border-slate-300 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-700 dark:border-slate-600 dark:text-slate-200">
                            <th className="w-12 px-3 py-3 text-center">Ref</th>
                            <th className="px-3 py-3">Description</th>
                            <th className="w-20 px-3 py-3 text-center">Unit</th>
                            <th className="w-28 px-3 py-3 text-right">Est. rate</th>
                            <th className="w-28 px-3 py-3 text-center">Use</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeSection.items.length >= LIBRARY_VIRTUALIZE_THRESHOLD ? (
                            <LibraryVirtualizedRows
                              scrollRef={libraryItemsScrollRef}
                              items={activeSection.items}
                              activeLib={activeLib}
                              activeFolder={activeFolder}
                              activeSection={activeSection}
                              openEditor={openEditor}
                              onUseInProject={onUseInProject}
                              getRowStyles={getRowStyles}
                              getTextStyles={getTextStyles}
                            />
                          ) : (
                            activeSection.items.map((item: any, idx: number) => (
                              <tr key={item.id ?? idx} className={getRowStyles(item.type)}>
                                <td className="px-3 py-2 pt-2.5 text-center text-[10px] font-bold font-mono text-slate-400 align-top">{idx + 1}</td>
                                <td className="px-3 py-2 align-top">
                                  <button
                                    type="button"
                                    onClick={() => openEditor(null, null, null, item.type, activeLib.id, activeFolder.id, activeSection.id, idx)}
                                    aria-label={`Open ${getLibraryItemLabel(item, idx)} in library editor`}
                                    className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
                                  >
                                    {item.type === 'PROVISIONAL_SUM' && <Coins className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
                                    {item.type === 'PC_SUM' && <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-purple-500" />}
                                    <div className={`whitespace-pre-wrap py-0.5 leading-snug ${getTextStyles(item.type)}`}>{item.description}</div>
                                  </button>
                                </td>
                                <td className="max-w-[4rem] truncate px-3 py-2 pt-2.5 text-center text-[10px] font-medium uppercase text-slate-500 align-top dark:text-slate-400" title={['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? item.unit : ''}>
                                  {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? item.unit : ''}
                                </td>
                                <td className="px-3 py-2 pt-2.5 text-right text-xs font-medium tabular-nums text-slate-500 align-top dark:text-slate-400">
                                  {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? formatCurrency(item.rate) : ''}
                                </td>
                                <td className="px-3 py-2 pt-1.5 text-center align-top">
                                  <button type="button" aria-label={`Use ${getLibraryItemLabel(item, idx)} in project`} onClick={() => onUseInProject(item, activeSection.items)} className="workspace-compact-btn opacity-0 transition-all group-hover:opacity-100 focus-visible:opacity-100 px-2.5 py-1.5 text-[11px]">
                                    Use
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                          {activeSection.items.length === 0 && (
                            <tr>
                              <td colSpan={5} className="bg-slate-50/70 px-6 py-12 dark:bg-surface-900/60">
                                <div className="flex flex-col items-center justify-center text-center">
                                  <LibraryIcon className="h-10 w-10 text-slate-300 dark:text-slate-600" />
                                  <div className="mt-4 text-base font-semibold text-slate-700 dark:text-slate-200">{displaySectionName} is ready for standards content</div>
                                  <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">Build up a reusable catalogue for this section with standard clauses, measured items, and pricing guidance that can be inserted directly into live bills.</p>
                                  <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                    <span className={workspaceMetaChipClass}>Reusable standards</span>
                                    <span className={workspaceMetaChipClass}>Insert into project</span>
                                    <span className={workspaceMetaChipClass}>Library-driven pricing</span>
                                  </div>
                                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                                    <ItemTypeDropdown onSelect={(type: any) => openEditor(null, null, undefined, type, activeLib.id, activeFolder.id, activeSection.id)} />
                                    <button type="button" onClick={() => openPrompt('AI_GENERATE_HIERARCHY', { libId: activeLib.id, folderId: activeFolder.id, sectionId: activeSection.id })} className="workspace-secondary-btn px-3 py-2 text-xs">
                                      {isAiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                                      AI fill section
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex h-full items-center justify-center p-6">
                  <div className={workspaceEmptyStateClass}>
                    <LibraryIcon className="h-14 w-14 text-slate-300 dark:text-slate-600" />
                    <div className="mt-4 text-lg font-semibold tracking-tight text-slate-800 dark:text-slate-100">{activeLib ? 'Choose a section to open its standards catalogue' : 'Select a library to begin'}</div>
                    <p className="mt-3 max-w-lg text-sm leading-6 text-slate-500 dark:text-slate-400">
                      {activeLib
                        ? 'Use the left-hand structure to open a section, then review reusable descriptions, rates, and bill-ready items in the main workspace.'
                        : 'Libraries hold reusable folders, sections, and bill items that can be inserted directly into a project.'}
                    </p>
                    {activeLib && (
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                        <button type="button" onClick={() => openPrompt('CREATE_FOLDER', { libId: activeLib.id })} className="workspace-secondary-btn px-4 py-2 text-sm"><Plus className="h-4 w-4" />New folder</button>
                        {activeFolder && <button type="button" onClick={() => openPrompt('CREATE_LIB_SECTION', { libId: activeLib.id, folderId: activeFolder.id })} className="workspace-primary-btn px-4 py-2 text-sm"><Plus className="h-4 w-4" />Add section</button>}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};
