
import React, { useState, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowLeft, Library as LibraryIcon, X, Upload, Download, Folder, ChevronRight, Plus, Loader2, Sparkles, Coins, Banknote } from 'lucide-react';
import { ItemTypeDropdown } from '../UI/ItemTypeDropdown';
import { formatCurrency } from '../../utils/formatting';

const LIBRARY_ROW_ESTIMATE = 52;
const LIBRARY_VIRTUALIZE_THRESHOLD = 50;

function getLibraryItemLabel(item: any, idx: number) {
  return item.description?.trim() || `library item ${idx + 1}`;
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
      {paddingStart > 0 && (
        <tr><td colSpan={5} style={{ height: `${paddingStart}px`, padding: 0, lineHeight: 0, border: 'none' }} aria-hidden /></tr>
      )}
      {virtualItems.map((virtualRow: any) => {
        const item = items[virtualRow.index];
        const idx = virtualRow.index;
        return (
          <tr key={item.id ?? idx} className={getRowStyles(item.type)} style={{ height: `${virtualRow.size}px` }}>
            <td className="px-3 py-2 text-[10px] font-bold text-slate-400 font-mono align-top pt-2.5 text-center">{idx + 1}</td>
            <td className="px-3 py-2 align-top">
              <button
                type="button"
                onClick={() => openEditor(null, null, null, item.type, activeLib.id, activeFolder.id, activeSection.id, idx)}
                aria-label={`Open ${getLibraryItemLabel(item, idx)} in library editor`}
                className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
              >
                {item.type === 'PROVISIONAL_SUM' && <Coins className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
                {item.type === 'PC_SUM' && <Banknote className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />}
                <div className={`whitespace-pre-wrap leading-snug py-0.5 ${getTextStyles(item.type)}`}>{item.description}</div>
              </button>
            </td>
            <td className="px-3 py-2 text-[10px] font-medium text-slate-500 align-top text-center pt-2.5">
              {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? item.unit : ''}
            </td>
            <td className="px-3 py-2 text-right text-xs font-medium text-slate-500 align-top pt-2.5 tabular-nums">
              {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? formatCurrency(item.rate) : ''}
            </td>
            <td className="px-3 py-2 text-center align-top pt-1.5">
              <button type="button" aria-label={`Use ${getLibraryItemLabel(item, idx)} in project`} onClick={() => onUseInProject(item, items)} className="workspace-secondary-btn opacity-0 group-hover:opacity-100 focus-visible:opacity-100 px-3 py-1.5 text-xs transition-all">Use in project</button>
            </td>
          </tr>
        );
      })}
      {paddingEnd > 0 && (
        <tr><td colSpan={5} style={{ height: `${paddingEnd}px`, padding: 0, lineHeight: 0, border: 'none' }} aria-hidden /></tr>
      )}
    </>
  );
}

export const LibraryWindow = ({ libraries, setLibraries, openPrompt, openEditor, isAiLoading, onImport, onExport, onUseInProject, onClose }: any) => {
  const [selectedLibId, setSelectedLibId] = useState<string | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const libraryItemsScrollRef = useRef<HTMLDivElement>(null);

  const activeLib = libraries.find((l: any) => l.id === selectedLibId);
  const activeFolder = activeLib?.folders.find((f: any) => f.id === selectedFolderId);
  const activeSection = activeFolder?.sections.find((s: any) => s.id === selectedSectionId);

  const getRowStyles = (type: string) => {
    const base = "transition-colors border-b border-slate-100 dark:border-slate-700/80 group";
    switch (type) {
      case 'GENERAL_HEADING': return `${base} bg-surface-800 dark:bg-surface-900 text-white hover:bg-surface-900 dark:hover:bg-surface-800`;
      case 'MAJOR_HEADING': return `${base} bg-surface-muted dark:bg-surface-800 border-b-2 border-slate-200 dark:border-slate-600 hover:bg-surface-200 dark:hover:bg-surface-900`;
      case 'SUB_SECTION': return `${base} bg-surface dark:bg-surface-900 hover:bg-surface-muted dark:hover:bg-surface-800`;
      case 'COMMENT': return `${base} bg-surface dark:bg-surface-900 hover:bg-surface-muted dark:hover:bg-surface-800`;
      case 'PROVISIONAL_SUM': return `${base} bg-amber-50/50 dark:bg-amber-900/20 hover:bg-amber-50 dark:hover:bg-amber-900/30`;
      case 'PC_SUM': return `${base} bg-purple-50/50 dark:bg-purple-900/20 hover:bg-purple-50 dark:hover:bg-purple-900/30`;
      default: return `${base} bg-surface dark:bg-surface-900 hover:bg-surface-muted dark:hover:bg-surface-800`;
    }
  };

  const getTextStyles = (type: string) => {
    switch (type) {
      case 'GENERAL_HEADING': return 'font-semibold text-lg tracking-wide text-white pl-2';
      case 'MAJOR_HEADING': return 'font-semibold text-base text-slate-800 dark:text-slate-100 tracking-tight pl-2';
      case 'SUB_SECTION': return 'font-bold text-sm text-slate-900 dark:text-slate-100 underline decoration-slate-300 dark:decoration-slate-600 underline-offset-4 pl-4';
      case 'COMMENT': return 'font-medium text-sm text-slate-500 dark:text-slate-400 italic pl-8';
      case 'PROVISIONAL_SUM': return 'font-bold text-sm text-amber-900 dark:text-amber-200 pl-4';
      case 'PC_SUM': return 'font-bold text-sm text-purple-900 dark:text-purple-200 pl-4';
      default: return 'font-medium text-sm text-slate-600 dark:text-slate-300 pl-8';
    }
  };

  return (
      <div className="fixed inset-0 z-[100] flex flex-col bg-[radial-gradient(circle_at_top_left,_rgba(71,100,118,0.1),_transparent_28%),linear-gradient(180deg,#f8fafc_0%,#eef2f5_100%)] dark:bg-[linear-gradient(180deg,#0f161b_0%,#0d1318_100%)] animate-in slide-in-from-bottom-10">
      <div className="shrink-0 border-b border-slate-200/80 bg-[rgb(255_255_255_/_0.9)] px-6 py-5 shadow-app backdrop-blur-xl dark:border-slate-700/80 dark:bg-[rgb(19_27_34_/_0.96)]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
          <button type="button" onClick={onClose} aria-label="Back from standard libraries" className="workspace-compact-btn">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="rounded-app bg-slate-100 p-3 dark:bg-surface-800"><LibraryIcon className="w-6 h-6 text-slate-700 dark:text-slate-200" /></div>
          <div><h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Standard libraries</h2><p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">SMM7, NRM2, or custom</p></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close standard libraries" className="workspace-compact-btn"><X className="w-4 h-4" />Close</button>
        </div>
      </div>
      <div className="flex-1 flex overflow-hidden bg-[rgb(247_248_248_/_0.78)] dark:bg-[rgb(13_19_24_/_0.96)]">
        {/* Libraries List */}
        <div className="m-6 mr-0 flex w-60 shrink-0 flex-col">
          <div className="workspace-sidebar flex flex-1 flex-col overflow-hidden">
          <div className="workspace-toolbar m-4 flex gap-2">
            <button type="button" onClick={() => openPrompt('CREATE_LIBRARY')} className="workspace-primary-btn flex-1 px-3 py-2 text-xs">New library</button>
            <button type="button" onClick={onImport} aria-label="Import standard library" className="workspace-icon-btn"><Upload className="w-4 h-4 text-slate-500 dark:text-slate-400" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {libraries.map((l: any) => (
              <button key={l.id} onClick={() => { setSelectedLibId(l.id); setSelectedFolderId(null); setSelectedSectionId(null); }} className={`group flex w-full items-center justify-between rounded-app-sm border px-3 py-2.5 text-left text-xs font-semibold transition-all ${selectedLibId === l.id ? 'border-slate-200 bg-white text-slate-900 shadow-sm dark:border-slate-700 dark:bg-surface-800 dark:text-slate-100' : 'border-transparent text-slate-600 hover:bg-surface-muted dark:text-slate-400 dark:hover:bg-surface-800'}`}>
                <span className="truncate">{l.name}</span>
                <ChevronRight className={`w-4 h-4 ${selectedLibId === l.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-50'}`} />
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Folders & Sections */}
        {activeLib && (
          <div className="m-6 mr-0 flex w-64 shrink-0 flex-col">
            <div className="workspace-sidebar flex flex-1 flex-col overflow-hidden bg-surface-muted/50 dark:bg-surface-900">
            <div className="p-4">
               <button type="button" onClick={() => openPrompt('CREATE_FOLDER', { libId: activeLib.id })} className="workspace-compact-btn w-full justify-center">New folder</button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-4">
              {activeLib.folders.map((f: any) => (
                <div key={f.id} className="space-y-1">
                  <button type="button" aria-expanded={selectedFolderId === f.id} aria-controls={`library-folder-${f.id}`} onClick={() => setSelectedFolderId(selectedFolderId === f.id ? null : f.id)} className="flex w-full items-center gap-2 rounded-app-sm px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-surface-muted hover:text-slate-900 dark:text-slate-400 dark:hover:bg-surface-800 dark:hover:text-slate-100">
                    <Folder className="w-3 h-3" /> {f.name}
                  </button>
                  {selectedFolderId === f.id && (
                    <div id={`library-folder-${f.id}`} className="pl-4 space-y-1 border-l-2 border-slate-200 dark:border-slate-600 ml-5">
                      {f.sections.map((s: any) => (
                        <button key={s.id} onClick={() => setSelectedSectionId(s.id)} className={`w-full rounded-app-sm border px-3 py-2.5 text-left text-xs font-semibold transition-all ${selectedSectionId === s.id ? 'border-slate-200 bg-surface text-slate-900 shadow-app dark:border-slate-600 dark:bg-surface-800 dark:text-slate-100' : 'border-transparent text-slate-500 hover:bg-surface-muted dark:text-slate-400 dark:hover:bg-surface-800'}`}>
                          {s.name}
                        </button>
                      ))}
                      <button type="button" onClick={() => openPrompt('CREATE_LIB_SECTION', { libId: activeLib.id, folderId: f.id })} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100">
                        <Plus className="w-3 h-3" /> Add section
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex flex-1 flex-col overflow-hidden p-6 pl-6">
          {activeSection ? (
            <>
              {/* Header Fixed */}
              <div className="workspace-shell shrink-0 px-6 py-5 z-10">
                <div className="flex items-start justify-between gap-4">
                <div>
                   <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                      <span className="text-slate-700 dark:text-slate-200">{activeLib?.name}</span> <ChevronRight className="w-3 h-3" /> {activeFolder?.name}
                   </div>
                   <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{activeSection.name}</h3>
                </div>
                <div className="flex gap-2 relative">
                   <button type="button" onClick={() => openPrompt('AI_GENERATE_HIERARCHY', { libId: activeLib.id, folderId: activeFolder.id, sectionId: activeSection.id })} className="workspace-compact-btn">
                      {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} AI fill
                   </button>
                   {/* Explicitly passing undefined for undefined parameters to align with function signature */}
                   <ItemTypeDropdown onSelect={(type: any) => openEditor(null, null, undefined, type, activeLib.id, activeFolder.id, activeSection.id)} />
                </div>
                </div>
              </div>
              
              {/* Scrollable Content */}
              <div ref={libraryItemsScrollRef} className="flex-1 overflow-y-auto overflow-x-auto py-6">
                <div className="workspace-shell mx-auto max-w-5xl overflow-hidden">
                   <table className="w-full text-left border-collapse table-fixed">
                    <thead>
                      <tr className="bg-surface-muted dark:bg-surface-800 border-b border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 dark:text-slate-400">
                        <th className="px-3 py-3 w-12 text-center">Ref</th>
                        <th className="px-3 py-3">Description</th>
                        <th className="px-3 py-3 w-16 text-center">Unit</th>
                        <th className="px-3 py-3 w-24 text-right">Est. rate</th>
                        <th className="px-3 py-3 w-24 text-center">Action</th>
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
                           <td className="px-3 py-2 text-[10px] font-bold text-slate-400 font-mono align-top pt-2.5 text-center">{idx + 1}</td>
                           <td className="px-3 py-2 align-top">
                              <button
                                type="button"
                                onClick={() => openEditor(null, null, null, item.type, activeLib.id, activeFolder.id, activeSection.id, idx)}
                                aria-label={`Open ${getLibraryItemLabel(item, idx)} in library editor`}
                                className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
                              >
                                {item.type === 'PROVISIONAL_SUM' && <Coins className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />}
                                {item.type === 'PC_SUM' && <Banknote className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />}
                                <div className={`whitespace-pre-wrap leading-snug py-0.5 ${getTextStyles(item.type)}`}>{item.description}</div>
                              </button>
                           </td>
                           <td className="px-3 py-2 text-[10px] font-medium text-slate-500 align-top text-center pt-2.5">
                              {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? item.unit : ''}
                           </td>
                           <td className="px-3 py-2 text-right text-xs font-medium text-slate-500 align-top pt-2.5 tabular-nums">
                              {['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? formatCurrency(item.rate) : ''}
                           </td>
                           <td className="px-3 py-2 text-center align-top pt-1.5">
                              <button type="button" aria-label={`Use ${getLibraryItemLabel(item, idx)} in project`} onClick={() => onUseInProject(item, activeSection.items)} className="workspace-compact-btn opacity-0 group-hover:opacity-100 focus-visible:opacity-100 px-2.5 py-1.5 text-[11px] transition-all">Use</button>
                           </td>
                         </tr>
                      ))
                      )}
                      {activeSection.items.length === 0 && (
                        <tr>
                           <td colSpan={5} className="py-20 text-center text-slate-400 dark:text-slate-500 font-medium italic">This section is empty.</td>
                        </tr>
                      )}
                    </tbody>
                   </table>
                </div>
              </div>
            </>
          ) : (
            <div className="workspace-empty flex h-full flex-col items-center justify-center text-slate-400 dark:text-slate-500">
              <LibraryIcon className="w-16 h-16 mb-4" />
              <div className="font-semibold text-lg text-slate-500 dark:text-slate-400">Select a section to view items</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
