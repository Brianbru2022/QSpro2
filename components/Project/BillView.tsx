
import React, { useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Layers, Plus, Edit2, Library as LibraryIcon, Cpu, Trash2, Tag, CheckSquare, Square, Coins, Banknote, Award, ChevronDown, FileDown, MoreHorizontal, ArrowRight, CheckCircle2, Circle, BarChart3, Trophy, Users } from 'lucide-react';
import { formatCurrency, getTradeColor } from '../../utils/formatting';
import { TradeAssignDropdown } from '../UI/TradeAssignDropdown';
import { ItemTypeDropdown } from '../UI/ItemTypeDropdown';
import { safeAdd, safeMul } from '../../utils/calculations';
import type { BoQBill, BoQSection, BoQPage, BoQItem, TradePackage, Project, ItemType, BillWorkspaceLayout } from '../../types';

const ROW_ESTIMATE_HEIGHT = 52;
const VIRTUALIZE_ITEMS_THRESHOLD = 50;

function toggleSelectedBillItem(
  itemId: string,
  setSelectedItemIds: React.Dispatch<React.SetStateAction<Set<string>>>
) {
  setSelectedItemIds((previous) => {
    const next = new Set(previous);
    if (next.has(itemId)) next.delete(itemId);
    else next.add(itemId);
    return next;
  });
}

function getItemAccessibilityLabel(
  item: BoQItem,
  getDisplayRef: (item: BoQItem) => string
) {
  const reference = getDisplayRef(item);
  const description = item.description?.trim() || 'item';

  return reference ? `${reference} ${description}` : description;
}

interface VirtualizedSectionRowsProps {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  itemsToRender: BoQItem[];
  section: BoQSection;
  activeBill: BoQBill;
  trades: TradePackage[];
  selectedItemIds: Set<string>;
  setSelectedItemIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  activeItemId: string | null;
  isCostItem: (type: string) => boolean;
  getRowStyles: (type: string, isActive: boolean, costRowIndex?: number) => string;
  getTextStyles: (type: string) => string;
  onOpenEditor: (billId: string, sectionId: string, item?: BoQItem, type?: ItemType, pageId?: string | null) => void;
  onDeleteBillItem: (sectionId: string, itemId: string, pageId?: string | null) => void;
  getDisplayRef: (item: BoQItem) => string;
  pageId?: string | null;
}

function VirtualizedSectionRows(props: VirtualizedSectionRowsProps) {
  const {
    scrollRef,
    itemsToRender,
    section,
    activeBill,
    trades,
    selectedItemIds,
    setSelectedItemIds,
    activeItemId,
    isCostItem,
    getRowStyles,
    getTextStyles,
  onOpenEditor,
  onDeleteBillItem,
  getDisplayRef,
  pageId,
} = props;
  const virtualizer = useVirtualizer({
    count: itemsToRender.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_ESTIMATE_HEIGHT,
    overscan: 5,
  });
  const totalSize = virtualizer.getTotalSize();
  const virtualItems = virtualizer.getVirtualItems();
  const paddingStart = virtualItems[0]?.start ?? 0;
  const paddingEnd = totalSize - (virtualItems[virtualItems.length - 1]?.end ?? 0);

  return (
    <>
      {paddingStart > 0 && (
        <tr><td colSpan={9} style={{ height: `${paddingStart}px`, padding: 0, lineHeight: 0, border: 'none' }} aria-hidden /></tr>
      )}
      {virtualItems.map((virtualRow) => {
        const item = itemsToRender[virtualRow.index];
        const idx = virtualRow.index;
        const trade = trades.find(t => t.id === item.tradePackageId);
        const isActive = activeItemId === item.id;
        const winnerName = trade?.winnerId ? trade.contractors.find(c => c.id === trade.winnerId)?.name : null;
        const costRowIndex = itemsToRender.slice(0, idx + 1).filter(i => isCostItem(i.type)).length - 1;
        return (
          <tr
            key={item.id}
            className={getRowStyles(item.type, isActive, isCostItem(item.type) ? costRowIndex : undefined)}
            style={{ height: `${virtualRow.size}px` }}
          >
            <td className="px-3 py-2 align-top text-center">
              {isCostItem(item.type) && (
                <button
                  type="button"
                  onClick={() => toggleSelectedBillItem(item.id, setSelectedItemIds)}
                  aria-pressed={selectedItemIds.has(item.id)}
                  aria-label={`${selectedItemIds.has(item.id) ? 'Deselect' : 'Select'} ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                  className="flex justify-center rounded-app-sm p-1 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-primary-400"
                >
                  {selectedItemIds.has(item.id) ? <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-500" />}
                </button>
              )}
            </td>
            <td className="px-3 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono align-top pt-2.5">
              {getDisplayRef(item)}
            </td>
            <td className="px-3 py-2 align-top">
              <button
                type="button"
                onClick={() => onOpenEditor(activeBill.id, section.id, item, undefined, pageId)}
                aria-label={`Open ${getItemAccessibilityLabel(item, getDisplayRef)} in editor`}
                className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
              >
                {item.type === 'PROVISIONAL_SUM' && <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                {item.type === 'PC_SUM' && <Banknote className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />}
                <div className={`whitespace-pre-wrap leading-snug py-0.5 text-sm ${getTextStyles(item.type)}`}>{item.description}</div>
              </button>
            </td>
            <td className="px-3 py-2 text-right text-sm font-medium text-slate-600 dark:text-slate-400 align-top pt-2.5 font-mono tabular-nums">
              {isCostItem(item.type) ? item.quantity.toFixed(3) : ''}
            </td>
            <td className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 align-top text-center pt-2.5 uppercase truncate max-w-[3.5rem]" title={isCostItem(item.type) ? item.unit : ''}>{isCostItem(item.type) ? item.unit : ''}</td>
            <td className="px-3 py-2 text-right text-sm font-medium text-slate-500 dark:text-slate-400 align-top pt-2.5 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.rate) : ''}</td>
            <td className="px-3 py-2 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 align-top pt-2.5 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.total) : ''}</td>
            <td className="px-3 py-2 align-top pt-2">
              {trade && (
                <div className="flex flex-col gap-0.5 items-start">
                  <div className={`${getTradeColor(trade.id)} text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded border flex items-center gap-1 w-fit truncate max-w-full`}>
                    <Tag className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{trade.name}</span>
                  </div>
                  {winnerName && (
                    <div className="bg-emerald-50 text-emerald-700 text-[8px] font-medium uppercase px-1.5 py-0.5 rounded border border-emerald-100 flex items-center gap-1 w-fit truncate max-w-full">
                      <Award className="w-2.5 h-2.5" /> {winnerName}
                    </div>
                  )}
                </div>
              )}
            </td>
            <td className="px-3 py-2 text-center align-top pt-2">
              <button
                type="button"
                onClick={() => onDeleteBillItem(section.id, item.id, pageId)}
                aria-label={`Delete ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                className="rounded-app-sm p-1 text-slate-300 opacity-0 transition-opacity hover:text-red-500 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 group-hover:opacity-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </td>
          </tr>
        );
      })}
      {paddingEnd > 0 && (
        <tr><td colSpan={9} style={{ height: `${paddingEnd}px`, padding: 0, lineHeight: 0, border: 'none' }} aria-hidden /></tr>
      )}
    </>
  );
}

interface BillSectionCardProps {
  key?: string;
  section: BoQSection;
  sectionIndex: number;
  activeBill: BoQBill;
  viewMode: 'standard' | 'trade';
  selectedTradeFilter: string;
  trades: TradePackage[];
  selectedItemIds: Set<string>;
  setSelectedItemIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  activeItemId: string | null;
  onOpenEditor: (billId: string, sectionId: string, item?: BoQItem, type?: ItemType, pageId?: string | null) => void;
  onOpenPrompt: (type: string, context?: Record<string, unknown> | BoQBill) => void;
  onOpenLibrary: (open: boolean) => void;
  onSectionTradeAssign: (billId: string, sectionId: string, tradeId: string) => void;
  onDeleteBillItem: (sectionId: string, itemId: string, pageId?: string | null) => void;
  isCostItem: (type: string) => boolean;
  getRowStyles: (type: string, isActive: boolean, costRowIndex?: number) => string;
  getTextStyles: (type: string) => string;
  getDisplayRef: (item: BoQItem) => string;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onExportSection?: (section: BoQSection) => void;
  onSaveSectionAssembly?: () => void;
   /** Optional: delete this entire section (and its items). */
  onDeleteSection?: () => void;
  /** Optional: move this section one position up in the bill. */
  onMoveSectionUp?: () => void;
  /** Optional: move this section one position down in the bill. */
  onMoveSectionDown?: () => void;
  /** True when rendering bill-level items (no sections). Hides section actions and uses sectionId '' for editor/delete. */
  isBillLevel?: boolean;
  pageCardRefs?: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
}

function BillSectionCard(p: BillSectionCardProps) {
  const {
    section,
    sectionIndex,
    activeBill,
    viewMode,
    selectedTradeFilter,
    trades,
    selectedItemIds,
    setSelectedItemIds,
    activeItemId,
    onOpenEditor,
    onOpenPrompt,
    onOpenLibrary,
    onSectionTradeAssign,
    onDeleteBillItem,
    isCostItem,
    getRowStyles,
    getTextStyles,
    getDisplayRef,
    isCollapsed,
    onToggleCollapse,
    onExportSection,
    onSaveSectionAssembly,
    onDeleteSection,
    onMoveSectionUp,
    onMoveSectionDown,
    isBillLevel,
    pageCardRefs,
  } = p;
  const sectionScrollRef = useRef<HTMLDivElement>(null);
  const actionsButtonRef = useRef<HTMLButtonElement>(null);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const hasPages = Boolean(section.pages && section.pages.length > 0);
  const itemsSource = hasPages ? (section.pages || []).flatMap((page: BoQPage) => (page.items || [])) : (section.items || []);
  const itemsToRender = viewMode === 'standard'
    ? itemsSource
    : itemsSource.filter((i: BoQItem) => {
        if (!isCostItem(i.type)) return true;
        if (selectedTradeFilter === 'ALL_ITEMS') return true;
        if (selectedTradeFilter === 'UNASSIGNED') return !i.tradePackageId;
        return i.tradePackageId === selectedTradeFilter;
      });
  const pricedItems = itemsSource.filter((item: BoQItem) => isCostItem(item.type));
  const visiblePricedItems = itemsToRender.filter((item: BoQItem) => isCostItem(item.type));
  const sectionTotal = itemsToRender.reduce((acc: number, item: BoQItem) => safeAdd(acc, (isCostItem(item.type) ? item.total : 0)), 0);
  const sectionNumber = sectionIndex + 1;
  const sectionItemCount = pricedItems.length;
  const visibleSectionItemCount = visiblePricedItems.length;
  const assignedItemCount = pricedItems.filter((item: BoQItem) => Boolean(item.tradePackageId)).length;
  const unassignedItemCount = Math.max(sectionItemCount - assignedItemCount, 0);
  const sectionPageCount = section.pages?.length || 0;
  const canStartPages = !hasPages && !isBillLevel;
  const sectionStructureLabel = hasPages ? `Paged section - ${sectionPageCount} page${sectionPageCount === 1 ? '' : 's'}` : 'Direct section items';
  const sectionStructureDetail = hasPages
    ? 'Items in this section now live inside pages. Add new lines inside a page so the breakdown stays tidy.'
    : 'Items are currently added straight into this section. Start pages if you want page-by-page grouping and numbering.';
  const sectionStatusClasses = sectionItemCount === 0
    ? 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
    : unassignedItemCount > 0
      ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-300'
      : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300';
  const sectionStatusLabel = sectionItemCount === 0
    ? 'Awaiting first priced item'
    : unassignedItemCount > 0
      ? `${unassignedItemCount} item${unassignedItemCount === 1 ? '' : 's'} need trade allocation`
      : 'Trade structure complete';
  const sectionStatusDetail = sectionItemCount === 0
    ? 'Add the first measured line or use AI fill to start structuring this section.'
    : unassignedItemCount > 0
      ? 'Assign the remaining items to a trade package before tender comparison.'
      : hasPages
        ? 'Every priced item is allocated and the paged structure is ready for tender review.'
        : 'Every priced item is allocated and this section is ready for tender review.';
  const showFilteredSectionSummary = viewMode === 'trade' && visibleSectionItemCount !== sectionItemCount;

  useEffect(() => {
    if (!isActionsOpen) return;

    const firstAction = actionsMenuRef.current?.querySelector<HTMLButtonElement>('button');
    firstAction?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsActionsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      actionsButtonRef.current?.focus();
    };
  }, [isActionsOpen]);

  return (
    <div id={section.id} className="relative">
      {sectionIndex > 0 && (
        <div className="absolute -top-4 left-0 right-0 h-px bg-slate-200 dark:bg-slate-700" aria-hidden />
      )}
      <div className="bg-surface dark:bg-surface-900 rounded-app-lg border border-slate-200/80 dark:border-slate-700 overflow-hidden shadow-card">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-surface-muted dark:bg-surface-800">
          <div className="px-4 py-3 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100 tracking-tight truncate flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    className="p-1 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-700/70 text-slate-500 dark:text-slate-400"
                    aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isCollapsed ? '-rotate-90' : 'rotate-0'
                      }`}
                    />
                  </button>
                  <span className="flex items-center justify-center w-6 h-6 rounded bg-slate-900 text-white text-xs font-bold shrink-0 dark:bg-slate-100 dark:text-slate-900">
                    {sectionNumber}
                  </span>
                  <span className="truncate">{section.name}</span>
                </h3>
                <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {sectionStatusDetail}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isBillLevel && (
                  <TradeAssignDropdown
                    trades={trades}
                    onSelect={(tId: string) => onSectionTradeAssign(activeBill.id, section.id, tId)}
                    label="Trade"
                    selectionCount={unassignedItemCount > 0 ? unassignedItemCount : sectionItemCount}
                    helperText={
                      sectionItemCount === 0
                        ? 'This section needs priced items before a trade package can be assigned.'
                        : unassignedItemCount > 0
                          ? `Assign a trade package to complete the ${section.name} section. ${unassignedItemCount} priced item${unassignedItemCount === 1 ? '' : 's'} are still unassigned.`
                          : `Reassign the ${section.name} section if you want to move all priced items to a different trade package.`
                    }
                    onCreateTrade={() => onOpenPrompt('CREATE_TRADE')}
                  />
                )}
                {(isBillLevel || !hasPages) && (
                  <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, section.id, undefined, type)} />
                )}
                {!isBillLevel && (
                  <div className="relative">
                    <button
                      ref={actionsButtonRef}
                      type="button"
                      onClick={() => setIsActionsOpen((open) => !open)}
                      className="p-1.5 rounded-app-sm border border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-surface-200 dark:hover:bg-surface-800"
                      title="Section actions"
                      aria-label="Section actions"
                      aria-haspopup="menu"
                      aria-expanded={isActionsOpen}
                      aria-controls={`section-actions-${section.id}`}
                    >
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                    {isActionsOpen && (
                      <>
                        <div className="fixed inset-0 z-[90]" aria-hidden onClick={() => setIsActionsOpen(false)} />
                        <div
                          id={`section-actions-${section.id}`}
                          ref={actionsMenuRef}
                          role="menu"
                          aria-label={`${section.name} actions`}
                          className="absolute right-0 top-full mt-2 w-52 rounded-app border border-slate-200 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-app-lg z-[100] py-1"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsActionsOpen(false);
                              onOpenPrompt('AI_GENERATE_HIERARCHY', { billId: activeBill.id, sectionId: section.id });
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                          >
                            <Cpu className="w-3.5 h-3.5" /> AI fill section
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsActionsOpen(false);
                              onSaveSectionAssembly?.();
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                          >
                            <Layers className="w-3.5 h-3.5" /> Save as assembly
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsActionsOpen(false);
                              onOpenPrompt('RENAME_SECTION', { id: section.id, name: section.name });
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Rename section
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsActionsOpen(false);
                              onOpenLibrary(true);
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                          >
                            <LibraryIcon className="w-3.5 h-3.5" /> Open standards
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsActionsOpen(false);
                              onOpenPrompt('ADD_PAGE', { billId: activeBill.id, sectionId: section.id });
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add page
                          </button>
                          {onExportSection && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsActionsOpen(false);
                                onExportSection(section);
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                            >
                              <FileDown className="w-3.5 h-3.5" /> Export section
                            </button>
                          )}
                          {onMoveSectionUp && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsActionsOpen(false);
                                onMoveSectionUp();
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                            >
                              <ChevronDown className="w-3.5 h-3.5 rotate-180" /> Move up
                            </button>
                          )}
                          {onMoveSectionDown && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsActionsOpen(false);
                                onMoveSectionDown();
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                            >
                              <ChevronDown className="w-3.5 h-3.5" /> Move down
                            </button>
                          )}
                          {onDeleteSection && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsActionsOpen(false);
                                onDeleteSection();
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete section
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 uppercase tracking-[0.2em] text-slate-500 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-400">
                  {sectionStructureLabel}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                  {sectionItemCount} priced item{sectionItemCount === 1 ? '' : 's'}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-700 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200">
                  Total {formatCurrency(sectionTotal)}
                </span>
                {showFilteredSectionSummary && (
                  <span className="rounded-full border border-primary-200 bg-primary-50 px-2.5 py-1 text-primary-700 dark:border-primary-900/70 dark:bg-primary-950/30 dark:text-primary-300">
                    Showing {visibleSectionItemCount} of {sectionItemCount} priced items
                  </span>
                )}
                {!isBillLevel && sectionItemCount > 0 && (
                  <span className={`rounded-full border px-2.5 py-1 ${sectionStatusClasses}`}>
                    {sectionStatusLabel}
                  </span>
                )}
              </div>

              {!isBillLevel && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenPrompt('AI_GENERATE_HIERARCHY', { billId: activeBill.id, sectionId: section.id })}
                    className="inline-flex items-center justify-center gap-2 rounded-app-sm border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200 dark:hover:bg-surface-800"
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    AI fill
                  </button>
                  {hasPages ? (
                    <button
                      type="button"
                      onClick={() => onOpenPrompt('ADD_PAGE', { billId: activeBill.id, sectionId: section.id })}
                      className="workspace-primary-btn px-3 py-2 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add page
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenEditor(activeBill.id, section.id, undefined, 'PRICED')}
                        className="workspace-primary-btn px-3 py-2 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add priced item
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPrompt('ADD_PAGE', { billId: activeBill.id, sectionId: section.id })}
                        className="workspace-secondary-btn px-3 py-2 text-xs"
                        title={section.items.length > 0 ? 'Create Page 01 and move the current section items into it.' : 'Start page-based breakdown for this section.'}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Start pages
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
            {!isBillLevel && (
              <div className="rounded-app border border-slate-200/80 bg-white/70 px-3 py-2 text-xs leading-5 text-slate-500 dark:border-slate-700 dark:bg-surface-900/80 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Structure:</span> {sectionStructureDetail}
                {canStartPages && section.items.length > 0 && (
                  <span className="block mt-1 text-slate-400 dark:text-slate-500">
                    Starting pages will create Page 01 and move the current section items into it.
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        {!isCollapsed && (
          hasPages ? (
            <div className="space-y-6 px-4 pb-4">
              <div className="rounded-app border border-primary-100 bg-primary-50/70 px-4 py-3 text-xs leading-5 text-primary-800 dark:border-primary-900/60 dark:bg-primary-950/20 dark:text-primary-200">
                Page mode is active for this section. Add items inside a page so numbering, totals, and tender handoff stay grouped correctly.
              </div>
              {(section.pages || []).map((page: BoQPage, pageIdx: number) => {
                const pageItems = (page.items || []);
                const pageItemsToRender = viewMode === 'standard'
                  ? pageItems
                  : pageItems.filter((i: BoQItem) => {
                      if (!isCostItem(i.type)) return true;
                      if (selectedTradeFilter === 'ALL_ITEMS') return true;
                      if (selectedTradeFilter === 'UNASSIGNED') return !i.tradePackageId;
                      return i.tradePackageId === selectedTradeFilter;
                    });
                const pagePricedItems = pageItems.filter((item: BoQItem) => isCostItem(item.type));
                const visiblePagePricedItems = pageItemsToRender.filter((item: BoQItem) => isCostItem(item.type));
                const pageTotal = pageItemsToRender.reduce((acc: number, item: BoQItem) => safeAdd(acc, isCostItem(item.type) ? item.total : 0), 0);
                const pageAssignedCount = pagePricedItems.filter((item: BoQItem) => Boolean(item.tradePackageId)).length;
                const pageUnassignedCount = Math.max(pagePricedItems.length - pageAssignedCount, 0);
                const showFilteredPageSummary = viewMode === 'trade' && visiblePagePricedItems.length !== pagePricedItems.length;
                return (
                  <div
                    key={page.id}
                    id={page.id}
                    ref={(node) => {
                      if (pageCardRefs) pageCardRefs.current[page.id] = node;
                    }}
                    className="border border-slate-200 dark:border-slate-700 rounded-app-lg overflow-hidden bg-surface dark:bg-surface-900"
                  >
                    <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/80">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">
                            Page {pageIdx + 1} of {sectionPageCount}
                          </div>
                          <div className="mt-1 flex items-center gap-2 min-w-0">
                            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {page.name || `Page ${pageIdx + 1}`}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenPrompt('RENAME_PAGE', {
                                billId: activeBill.id,
                                sectionId: section.id,
                                pageId: page.id,
                                name: page.name || `Page ${pageIdx + 1}`,
                              })}
                              className="rounded-app-sm p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
                              aria-label={`Rename ${page.name || `Page ${pageIdx + 1}`}`}
                              title="Rename page"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {pagePricedItems.length === 0
                              ? 'Add measured items to start this page.'
                              : pageUnassignedCount > 0
                                ? `${pageUnassignedCount} item${pageUnassignedCount === 1 ? '' : 's'} still need a trade allocation on this page.`
                                : 'Trade allocation is complete for this page.'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                            {pagePricedItems.length} priced item{pagePricedItems.length === 1 ? '' : 's'}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-700 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200">
                            Total {formatCurrency(pageTotal)}
                          </span>
                          {showFilteredPageSummary && (
                            <span className="rounded-full border border-primary-200 bg-primary-50 px-2.5 py-1 text-primary-700 dark:border-primary-900/70 dark:bg-primary-950/30 dark:text-primary-300">
                              Showing {visiblePagePricedItems.length} of {pagePricedItems.length}
                            </span>
                          )}
                          <span className={`rounded-full border px-2.5 py-1 ${
                            pagePricedItems.length === 0
                              ? 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              : pageUnassignedCount > 0
                                ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-300'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300'
                          }`}>
                            {pagePricedItems.length === 0
                              ? 'Awaiting pricing'
                              : pageUnassignedCount > 0
                                ? `${pageUnassignedCount} unassigned`
                                : 'Ready for tender'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="overflow-x-auto overflow-y-auto max-h-[50vh]">
                      <table className="w-full text-left border-collapse table-fixed">
                        <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800/95 border-b-2 border-slate-200 dark:border-slate-600">
                          <tr className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            <th className="px-3 py-2 w-9 text-center">Sel</th>
                            <th className="px-3 py-2 w-14 font-mono">Ref</th>
                            <th className="px-3 py-2">Description</th>
                            <th className="px-3 py-2 w-20 text-right tabular-nums">Qty</th>
                            <th className="px-3 py-2 w-14 text-center">Unit</th>
                            <th className="px-3 py-2 w-24 text-right tabular-nums">Rate</th>
                            <th className="px-3 py-2 w-24 text-right tabular-nums">Value</th>
                            <th className="px-3 py-2 w-28">Trade</th>
                            <th className="px-3 py-2 w-10 text-center"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageItemsToRender.map((item: BoQItem, idx: number) => {
                            const trade = trades.find(t => t.id === item.tradePackageId);
                            const isActive = activeItemId === item.id;
                            const winnerName = trade?.winnerId ? trade.contractors.find(c => c.id === trade.winnerId)?.name : null;
                            const costRowIndex = pageItemsToRender.slice(0, idx + 1).filter((i: BoQItem) => isCostItem(i.type)).length - 1;
                            return (
                              <tr key={item.id} className={getRowStyles(item.type, isActive, isCostItem(item.type) ? costRowIndex : undefined)}>
                                <td className="px-3 py-2 align-top text-center">
                                  {isCostItem(item.type) && (
                                    <button
                                      type="button"
                                      onClick={() => toggleSelectedBillItem(item.id, setSelectedItemIds)}
                                      aria-pressed={selectedItemIds.has(item.id)}
                                      aria-label={`${selectedItemIds.has(item.id) ? 'Deselect' : 'Select'} ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                                      className="flex justify-center rounded-app-sm p-1 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-primary-400"
                                    >
                                      {selectedItemIds.has(item.id) ? <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-500" />}
                                    </button>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono align-top pt-2.5">{getDisplayRef(item)}</td>
                                <td className="px-3 py-2 align-top">
                                  <button
                                    type="button"
                                    onClick={() => onOpenEditor(activeBill.id, section.id, item, undefined, page.id)}
                                    aria-label={`Open ${getItemAccessibilityLabel(item, getDisplayRef)} in editor`}
                                    className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
                                  >
                                    {item.type === 'PROVISIONAL_SUM' && <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                                    {item.type === 'PC_SUM' && <Banknote className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />}
                                    <div className={`whitespace-pre-wrap leading-snug py-0.5 text-sm ${getTextStyles(item.type)}`}>{item.description}</div>
                                  </button>
                                </td>
                                <td className="px-3 py-2 text-right text-sm font-medium text-slate-600 dark:text-slate-400 align-top pt-2.5 font-mono tabular-nums">{isCostItem(item.type) ? item.quantity.toFixed(3) : ''}</td>
                                <td className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 align-top text-center pt-2.5 uppercase truncate max-w-[3.5rem]" title={isCostItem(item.type) ? item.unit : ''}>{isCostItem(item.type) ? item.unit : ''}</td>
                                <td className="px-3 py-2 text-right text-sm font-medium text-slate-500 dark:text-slate-400 align-top pt-2.5 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.rate) : ''}</td>
                                <td className="px-3 py-2 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 align-top pt-2.5 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.total) : ''}</td>
                                <td className="px-3 py-2 align-top pt-2">
                                  {trade && (
                                    <div className="flex flex-col gap-0.5 items-start">
                                      <div className={`${getTradeColor(trade.id)} text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded border flex items-center gap-1 w-fit truncate max-w-full`}><Tag className="w-2.5 h-2.5 shrink-0" /><span className="truncate">{trade.name}</span></div>
                                      {winnerName && <div className="bg-emerald-50 text-emerald-700 text-[8px] font-medium uppercase px-1.5 py-0.5 rounded border border-emerald-100 flex items-center gap-1 w-fit truncate max-w-full"><Award className="w-2.5 h-2.5" /> {winnerName}</div>}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-center align-top pt-2">
                                  <button
                                    type="button"
                                    onClick={() => onDeleteBillItem(section.id, item.id, page.id)}
                                    aria-label={`Delete ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                                    className="rounded-app-sm p-1 text-slate-300 opacity-0 transition-opacity hover:text-red-500 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 group-hover:opacity-100"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="bg-slate-50/80 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-600">
                          <tr>
                            <td colSpan={6} className="px-4 py-2 text-right text-xs font-medium text-slate-500 dark:text-slate-400">Page total</td>
                            <td className="px-4 py-2 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatCurrency(pageTotal)}</td>
                            <td colSpan={2}></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-700">
                      <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, section.id, undefined, type, page.id)} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
          <div ref={sectionScrollRef} className="overflow-x-auto overflow-y-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse table-fixed">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-slate-800/95 border-b-2 border-slate-200 dark:border-slate-600 shadow-sm">
                <tr className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <th className="px-3 py-2.5 w-9 text-center">Sel</th>
                  <th className="px-3 py-2.5 w-14 font-mono">Ref</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5 w-20 text-right tabular-nums">Qty</th>
                  <th className="px-3 py-2.5 w-14 text-center">Unit</th>
                  <th className="px-3 py-2.5 w-24 text-right tabular-nums">Rate</th>
                  <th className="px-3 py-2.5 w-24 text-right tabular-nums">Value</th>
                  <th className="px-3 py-2.5 w-28">Trade</th>
                  <th className="px-3 py-2.5 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody>
                {itemsToRender.length >= VIRTUALIZE_ITEMS_THRESHOLD ? (
                  <VirtualizedSectionRows
                    scrollRef={sectionScrollRef}
                    itemsToRender={itemsToRender}
                    section={section}
                    activeBill={activeBill}
                    trades={trades}
                    selectedItemIds={selectedItemIds}
                    setSelectedItemIds={setSelectedItemIds}
                    activeItemId={activeItemId}
                    isCostItem={isCostItem}
                    getRowStyles={getRowStyles}
                    getTextStyles={getTextStyles}
                    onOpenEditor={onOpenEditor}
                    onDeleteBillItem={onDeleteBillItem}
                    getDisplayRef={getDisplayRef}
                    pageId={undefined}
                  />
                ) : (
                  itemsToRender.map((item, idx) => {
                    const trade = trades.find(t => t.id === item.tradePackageId);
                    const isActive = activeItemId === item.id;
                    const winnerName = trade?.winnerId ? trade.contractors.find(c => c.id === trade.winnerId)?.name : null;
                    const costRowIndex = itemsToRender.slice(0, idx + 1).filter(i => isCostItem(i.type)).length - 1;
                    return (
                      <tr key={item.id} className={getRowStyles(item.type, isActive, isCostItem(item.type) ? costRowIndex : undefined)}>
                        <td className="px-3 py-2 align-top text-center">
                          {isCostItem(item.type) && (
                            <button
                              type="button"
                              onClick={() => toggleSelectedBillItem(item.id, setSelectedItemIds)}
                              aria-pressed={selectedItemIds.has(item.id)}
                              aria-label={`${selectedItemIds.has(item.id) ? 'Deselect' : 'Select'} ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                              className="flex justify-center rounded-app-sm p-1 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-primary-400"
                            >
                              {selectedItemIds.has(item.id) ? <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-500" />}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono align-top pt-2.5">
                          {getDisplayRef(item)}
                        </td>
                        <td className="px-3 py-2 align-top">
                          <button
                            type="button"
                            onClick={() => onOpenEditor(activeBill.id, section.id, item, undefined, undefined)}
                            aria-label={`Open ${getItemAccessibilityLabel(item, getDisplayRef)} in editor`}
                            className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0.5 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
                          >
                            {item.type === 'PROVISIONAL_SUM' && <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                            {item.type === 'PC_SUM' && <Banknote className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />}
                            <div className={`whitespace-pre-wrap leading-snug py-0.5 text-sm ${getTextStyles(item.type)}`}>{item.description}</div>
                          </button>
                        </td>
                        <td className="px-3 py-2 text-right text-sm font-medium text-slate-600 dark:text-slate-400 align-top pt-2.5 font-mono tabular-nums">{isCostItem(item.type) ? item.quantity.toFixed(3) : ''}</td>
                        <td className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 align-top text-center pt-2.5 uppercase truncate max-w-[3.5rem]" title={isCostItem(item.type) ? item.unit : ''}>{isCostItem(item.type) ? item.unit : ''}</td>
                        <td className="px-3 py-2 text-right text-sm font-medium text-slate-500 dark:text-slate-400 align-top pt-2.5 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.rate) : ''}</td>
                        <td className="px-3 py-2 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 align-top pt-2.5 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.total) : ''}</td>
                        <td className="px-3 py-2 align-top pt-2">
                          {trade && (
                            <div className="flex flex-col gap-0.5 items-start">
                              <div className={`${getTradeColor(trade.id)} text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded border flex items-center gap-1 w-fit truncate max-w-full`}><Tag className="w-2.5 h-2.5 shrink-0" /><span className="truncate">{trade.name}</span></div>
                              {winnerName && <div className="bg-emerald-50 text-emerald-700 text-[8px] font-medium uppercase px-1.5 py-0.5 rounded border border-emerald-100 flex items-center gap-1 w-fit truncate max-w-full"><Award className="w-2.5 h-2.5" /> {winnerName}</div>}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center align-top pt-2">
                          <button
                            type="button"
                            onClick={() => onDeleteBillItem(section.id, item.id, undefined)}
                            aria-label={`Delete ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                            className="rounded-app-sm p-1 text-slate-300 opacity-0 transition-opacity hover:text-red-500 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 group-hover:opacity-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-slate-50/80 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-600">
                <tr>
                  <td colSpan={6} className="px-4 py-2.5 text-right text-xs font-medium text-slate-500 dark:text-slate-400">Section total</td>
                  <td className="px-4 py-2.5 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatCurrency(sectionTotal)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
          )
        )}
      </div>
    </div>
  );
}

export interface BillViewProps {
  activeBill: BoQBill | null;
  activeProject?: Project | null;
  viewMode: 'standard' | 'trade';
  selectedTradeFilter: string;
  trades: TradePackage[];
  selectedItemIds: Set<string>;
  setSelectedItemIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  onOpenEditor: (billId: string, sectionId: string, item?: BoQItem, type?: ItemType, pageId?: string | null) => void;
  onOpenPrompt: (type: string, context?: { billId?: string; sectionId?: string; pageId?: string } | BoQBill) => void;
  onOpenLibrary: (open: boolean) => void;
  onDeleteBillItem: (sectionId: string, itemId: string, pageId?: string | null) => void;
  onBatchAssign: (tradeId: string) => void;
  onSectionTradeAssign: (billId: string, sectionId: string, tradeId: string) => void;
  onDeleteItem?: (sectionId: string, itemId: string) => void;
  activeItemId: string | null;
  onChangeViewMode: (mode: 'standard' | 'trade') => void;
  onChangeTradeFilter: (tradeId: string) => void;
  onOpenTenderView?: () => void;
  onExportSection?: (section: BoQSection) => void;
  onSaveSectionAssembly?: (sectionId: string) => void;
  onDeleteSection?: (billId: string, sectionId: string) => void;
  onMoveSection?: (billId: string, sectionId: string, direction: 'UP' | 'DOWN') => void;
  selectedSectionId?: string | null;
  jumpToSectionId?: string | null;
  jumpToPageId?: string | null;
  onJumpHandled?: () => void;
  onPageJumpHandled?: () => void;
  workspaceLayout?: BillWorkspaceLayout;
}

export const BillView = ({
  activeBill,
  activeProject,
  viewMode,
  selectedTradeFilter,
  trades,
  selectedItemIds,
  setSelectedItemIds,
  onOpenEditor,
  onOpenPrompt,
  onOpenLibrary,
  onDeleteBillItem,
  onBatchAssign,
  onSectionTradeAssign,
  onDeleteItem,
  activeItemId,
  onChangeViewMode,
  onChangeTradeFilter,
  onOpenTenderView,
  onExportSection,
  onSaveSectionAssembly,
  onDeleteSection,
  onMoveSection,
  selectedSectionId,
  jumpToSectionId,
  jumpToPageId,
  onJumpHandled,
  onPageJumpHandled,
  workspaceLayout = 'FOCUSED_SECTION',
}: BillViewProps) => {
  const sectionCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pageCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  if (!activeBill) {
    return (
      <div className="w-full max-w-5xl mx-auto px-6 sm:px-8 py-8 sm:py-10">
        <div className="overflow-hidden rounded-app-xl border border-slate-200/80 bg-white/92 shadow-card dark:border-slate-700 dark:bg-surface-900/95">
          <div className="border-b border-slate-200/80 bg-gradient-to-br from-surface-muted via-surface to-white px-8 py-10 dark:border-slate-700/80 dark:from-surface-800 dark:via-surface-900 dark:to-surface-900">
            <div className="max-w-3xl">
              <div className="workspace-chip">
                <Layers className="h-3.5 w-3.5" />
                First bill setup
              </div>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Start the project with a live bill</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                A project is open, but there is no active bill yet. Create the first bill now, then add items or sections, allocate trades, and move into tender review once the scope is priced.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => onOpenPrompt('ADD_BILL')}
                  className="workspace-primary-btn px-5 py-2.5"
                >
                  <Plus className="h-4 w-4" />
                  Create first bill
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPrompt('ADD_SECTION')}
                  className="workspace-secondary-btn px-5 py-2.5"
                  title="You can also create a section first if you already know the structure you want."
                >
                  <Layers className="h-4 w-4" />
                  Add first section
                </button>
              </div>
            </div>
          </div>
          <div className="grid gap-4 px-8 py-8 md:grid-cols-3">
            <div className="rounded-app border border-slate-200 dark:border-slate-700 bg-surface-muted/40 p-4 dark:bg-surface-800/40">
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Step 1</div>
              <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Create the bill shell</div>
              <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Bills are your working packages. Most projects start with one live bill, then grow into multiple packages later.</div>
            </div>
            <div className="rounded-app border border-slate-200 dark:border-slate-700 bg-surface-muted/40 p-4 dark:bg-surface-800/40">
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Step 2</div>
              <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Add sections or items</div>
              <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Work directly with items for quick starts, or introduce sections when you want cleaner structure and trade allocation.</div>
            </div>
            <div className="rounded-app border border-slate-200 dark:border-slate-700 bg-surface-muted/40 p-4 dark:bg-surface-800/40">
              <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Step 3</div>
              <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Tender once pricing is ready</div>
              <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">After pricing and trade allocation, invite contractors, compare live returns, and apply the winning rates back into the bill.</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Helper to check if item has cost
  const isCostItem = (type: string) => ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(type);

  const getRowStyles = (type: string, isActive: boolean, costRowIndex?: number) => {
    const sizeClass = density === 'compact' ? 'text-xs' : 'text-sm';
    const base = `transition-colors border-b border-slate-100 group ${sizeClass}`;
    if (isActive) return `${base} bg-primary-50/80 dark:bg-primary-900/20 border-l-2 border-l-primary-500`;
    
    switch (type) {
      case 'GENERAL_HEADING': return `${base} bg-slate-900 text-white`;
      case 'MAJOR_HEADING': return `${base} bg-slate-100/80 border-slate-200`;
      case 'SUB_SECTION': return `${base} bg-white hover:bg-slate-50/50`;
      case 'COMMENT': return `${base} bg-white hover:bg-slate-50/50`;
      case 'PROVISIONAL_SUM': return `${base} bg-amber-50/30 hover:bg-amber-50/50`;
      case 'PC_SUM': return `${base} bg-purple-50/30 hover:bg-purple-50/50`;
      default: {
        const stripe = costRowIndex !== undefined && costRowIndex % 2 === 1 ? 'bg-slate-50/50' : 'bg-white';
        return `${base} ${stripe} hover:bg-slate-50/70`;
      }
    }
  };

  const getTextStyles = (type: string) => {
    switch (type) {
      case 'GENERAL_HEADING': return 'font-semibold text-sm text-white pl-3';
      case 'MAJOR_HEADING': return 'font-semibold text-sm text-slate-900 pl-3';
      case 'SUB_SECTION': return 'font-semibold text-sm text-slate-900 pl-5';
      case 'COMMENT': return 'font-medium text-sm text-slate-500 italic pl-8';
      case 'PROVISIONAL_SUM': return 'font-semibold text-sm text-amber-900 pl-5';
      case 'PC_SUM': return 'font-semibold text-sm text-purple-900 pl-5';
      default: return 'font-medium text-sm text-slate-700 pl-8';
    }
  };

  const netTotal = (() => {
    let total = 0;
    if ((activeBill.sections || []).length === 0) {
      total = (activeBill.items || []).reduce((acc: number, item: BoQItem) => (isCostItem(item.type) ? safeAdd(acc, item.total) : acc), 0);
    }
    return (activeBill.sections || []).reduce((acc: number, section: BoQSection) => {
      const items = (section.pages && section.pages.length > 0)
        ? (section.pages || []).flatMap((p: BoQPage) => p.items || [])
        : (section.items || []);
      return safeAdd(acc, items.reduce((sAcc: number, item: BoQItem) => (isCostItem(item.type) ? safeAdd(sAcc, item.total) : sAcc), 0));
    }, total);
  })();
  
  const ohp = activeProject ? safeMul(netTotal, (activeProject.ohpPercentage || 0) / 100) : 0;
  const grossTotal = safeAdd(netTotal, ohp);

  const selectedItemsTotal = (() => {
    let total = 0;
    if ((activeBill.sections || []).length === 0) {
      total = (activeBill.items || []).reduce((s: number, item: BoQItem) => (isCostItem(item.type) && selectedItemIds.has(item.id) ? safeAdd(s, item.total) : s), 0);
    }
    return (activeBill.sections || []).reduce((sum: number, section: BoQSection) => {
      const items = (section.pages && section.pages.length > 0)
        ? (section.pages || []).flatMap((p: BoQPage) => p.items || [])
        : (section.items || []);
      return sum + items.reduce((s: number, item: BoQItem) => (isCostItem(item.type) && selectedItemIds.has(item.id) ? safeAdd(s, item.total) : s), 0);
    }, total);
  })();

  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());

  const focusSection = (sectionId: string, onComplete?: () => void) => {
    setCollapsedSections((prev) => {
      if (!prev.has(sectionId)) return prev;
      const next = new Set(prev);
      next.delete(sectionId);
      return next;
    });

    window.requestAnimationFrame(() => {
      sectionCardRefs.current[sectionId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
      onComplete?.();
    });
  };

  const focusPage = (pageId: string, onComplete?: () => void) => {
    window.requestAnimationFrame(() => {
      pageCardRefs.current[pageId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
      onComplete?.();
    });
  };

  useEffect(() => {
    if (!jumpToSectionId) return;
    focusSection(jumpToSectionId, onJumpHandled);
  }, [jumpToSectionId, onJumpHandled]);

  useEffect(() => {
    if (!jumpToPageId) return;
    focusPage(jumpToPageId, onPageJumpHandled);
  }, [jumpToPageId, onPageJumpHandled]);

  const getDisplayRef = (item: BoQItem): string => {
    if (!isCostItem(item.type) || !item.reference) return '';
    const parts = String(item.reference).split('-');
    return parts[parts.length - 1] || '';
  };

  const allBillItems = activeBill.sections.length === 0
    ? (activeBill.items || [])
    : activeBill.sections.flatMap((section: BoQSection) => (
        section.pages && section.pages.length > 0
          ? section.pages.flatMap((page: BoQPage) => page.items || [])
          : section.items || []
      ));
  const pricedItems = allBillItems.filter((item: BoQItem) => isCostItem(item.type));
  const assignedItemsCount = pricedItems.filter((item: BoQItem) => Boolean(item.tradePackageId)).length;
  const unassignedItemsCount = Math.max(pricedItems.length - assignedItemsCount, 0);
  const tradeIdsInBill = Array.from(new Set(pricedItems.map((item: BoQItem) => item.tradePackageId).filter(Boolean))) as string[];
  const invitedTradeCount = tradeIdsInBill.filter((tradeId) => (activeProject?.tenderContractors?.[tradeId] || []).length > 0).length;
  const returnedTradeCount = tradeIdsInBill.filter((tradeId) => {
    const invitedContractors = activeProject?.tenderContractors?.[tradeId] || [];
    if (invitedContractors.length === 0) return false;
    const itemIds = pricedItems.filter((item: BoQItem) => item.tradePackageId === tradeId).map((item: BoQItem) => item.id);
    return itemIds.some((itemId) =>
      invitedContractors.some((contractorId) => (activeProject?.tenderData?.[itemId]?.[contractorId] || 0) > 0),
    );
  }).length;
  const tradesAwaitingInviteCount = Math.max(tradeIdsInBill.length - invitedTradeCount, 0);
  const winnerCount = tradeIdsInBill.filter((tradeId) => trades.find((trade) => trade.id === tradeId)?.winnerId).length;
  const tradeTenderPipeline = tradeIdsInBill
    .map((tradeId) => {
      const trade = trades.find((entry) => entry.id === tradeId);
      if (!trade) return null;

      const invitedContractorIds = activeProject?.tenderContractors?.[tradeId] || [];
      const tradeItems = pricedItems.filter((item: BoQItem) => item.tradePackageId === tradeId);
      const tradeItemIds = tradeItems.map((item: BoQItem) => item.id);
      const contractorsWithReturns = invitedContractorIds.filter((contractorId) =>
        tradeItemIds.some((itemId) => (activeProject?.tenderData?.[itemId]?.[contractorId] || 0) > 0),
      );
      const winnerName = trade.winnerId ? trade.contractors.find((contractor) => contractor.id === trade.winnerId)?.name : null;

      let statusTone = 'slate';
      let statusLabel = 'Invite contractors';
      let statusDetail = 'No contractors are linked to this trade in tender analysis yet.';
      let actionLabel = 'Open tender analysis to invite';
      let statusIcon: typeof Users | typeof BarChart3 | typeof Trophy = Users;

      if (winnerName) {
        statusTone = 'emerald';
        statusLabel = 'Winner selected';
        statusDetail = `${winnerName} is currently marked as the winning commercial position for this trade.`;
        actionLabel = 'Review or apply in tender analysis';
        statusIcon = Trophy;
      } else if (contractorsWithReturns.length > 0) {
        statusTone = 'primary';
        statusLabel = 'Ready for review';
        statusDetail = `${contractorsWithReturns.length} contractor${contractorsWithReturns.length === 1 ? '' : 's'} have submitted live rates for review.`;
        actionLabel = 'Compare returns and choose a winner';
        statusIcon = BarChart3;
      } else if (invitedContractorIds.length > 0) {
        statusTone = 'amber';
        statusLabel = 'Awaiting returns';
        statusDetail = `${invitedContractorIds.length} contractor${invitedContractorIds.length === 1 ? '' : 's'} invited, but no live rates are recorded yet.`;
        actionLabel = 'Capture the first live return';
        statusIcon = BarChart3;
      }

      return {
        id: trade.id,
        name: trade.name,
        itemCount: tradeItems.length,
        invitedCount: invitedContractorIds.length,
        returnCount: contractorsWithReturns.length,
        winnerName,
        statusTone,
        statusLabel,
        statusDetail,
        actionLabel,
        statusIcon,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => {
      const order = { slate: 0, amber: 1, primary: 2, emerald: 3 } as const;
      return order[a.statusTone as keyof typeof order] - order[b.statusTone as keyof typeof order];
    });
  const visibleSections = activeBill.sections.length > 0
    ? (selectedSectionId
      ? activeBill.sections.filter((section) => section.id === selectedSectionId)
      : activeBill.sections)
    : [];
  const selectedSection = selectedSectionId
    ? activeBill.sections.find((section) => section.id === selectedSectionId) || null
    : activeBill.sections[0] || null;
  const tenderReadinessCards = [
    {
      id: 'invited',
      icon: Users,
      label: 'Trades invited',
      value: `${invitedTradeCount}/${tradeIdsInBill.length || 0}`,
      tone: invitedTradeCount === tradeIdsInBill.length && tradeIdsInBill.length > 0 ? 'emerald' : 'slate',
      detail: tradeIdsInBill.length > 0 ? `${tradesAwaitingInviteCount} still need contractor invites` : 'Invites begin after trade allocation',
    },
    {
      id: 'returns',
      icon: BarChart3,
      label: 'Trades with returns',
      value: `${returnedTradeCount}/${tradeIdsInBill.length || 0}`,
      tone: returnedTradeCount > 0 ? 'primary' : 'slate',
      detail: returnedTradeCount > 0 ? 'At least one invited contractor has submitted rates' : 'No live tender returns yet',
    },
    {
      id: 'winner',
      icon: Trophy,
      label: 'Winners selected',
      value: `${winnerCount}/${tradeIdsInBill.length || 0}`,
      tone: winnerCount > 0 ? 'emerald' : 'slate',
      detail: winnerCount > 0 ? 'Commercial position is starting to lock in' : 'Select winners once returns are reviewed',
    },
  ] as const;
  const workflowSteps = [
    {
      id: 'project',
      label: 'Project',
      detail: activeProject?.name ? `Working in ${activeProject.name}` : 'Project context',
      complete: Boolean(activeProject),
    },
    {
      id: 'bill',
      label: 'Bill',
      detail: activeBill.name,
      complete: true,
    },
    {
      id: 'structure',
      label: 'Section / page',
      detail: activeBill.sections.length > 0
        ? `${activeBill.sections.length} sections${activeBill.sections.some((section) => (section.pages?.length || 0) > 0) ? ', page mode active' : ''}`
        : pricedItems.length > 0
          ? `${pricedItems.length} direct items added`
          : 'No bill structure yet',
      complete: activeBill.sections.length > 0 || pricedItems.length > 0,
    },
    {
      id: 'trade',
      label: 'Trade',
      detail: pricedItems.length > 0 ? `${assignedItemsCount}/${pricedItems.length} items assigned` : 'Assign trades after pricing',
      complete: pricedItems.length > 0 && assignedItemsCount === pricedItems.length,
    },
    {
      id: 'tender',
      label: 'Tender',
      detail: tradeIdsInBill.length > 0 ? `${invitedTradeCount} trades invited, ${winnerCount} winners selected` : 'Tender review starts after trade allocation',
      complete: tradeIdsInBill.length > 0 && invitedTradeCount > 0,
    },
    {
      id: 'export',
      label: 'Export',
      detail: pricedItems.length > 0 ? 'Bill, workbook, and tender issue outputs ready' : 'Exports become useful once pricing exists',
      complete: pricedItems.length > 0,
    },
  ];
  const currentWorkflowStepId = pricedItems.length === 0
    ? 'bill'
    : activeBill.sections.length === 0
      ? 'structure'
      : unassignedItemsCount > 0
        ? 'trade'
        : tradeIdsInBill.length > 0 && invitedTradeCount === 0
          ? 'tender'
          : tradeIdsInBill.length > 0
            ? 'export'
            : 'structure';
  const workspaceModeLabel = workspaceLayout === 'FULL_BILL' ? 'Full bill workspace' : 'Focused section workspace';
  const workspaceModeDetail = workspaceLayout === 'FULL_BILL'
    ? `Showing all ${activeBill.sections.length} section${activeBill.sections.length === 1 ? '' : 's'} in one continuous bill view.`
    : selectedSection
      ? `Showing only ${selectedSection.name}, so you can work section-by-section without the rest of the bill competing for attention.`
      : 'Select a section from the sidebar to focus this workspace.';
  const contentModeLabel = viewMode === 'trade' ? 'Trade allocation view' : 'Standard schedule view';
  const contentModeDetail = viewMode === 'trade'
    ? selectedTradeFilter === 'UNASSIGNED'
      ? 'Filtering to unassigned scope so trade packaging is easier to finish.'
      : selectedTradeFilter === 'ALL_ITEMS'
        ? 'Showing all priced items with trade allocation context.'
        : 'Showing only the selected trade package across the current workspace.'
    : 'Showing the bill as a schedule for pricing, measurement, and editing.';
  const nextAction = (() => {
    if (pricedItems.length === 0) {
      return {
        title: 'Start by adding the first measured item',
        detail: 'Once the bill has at least one priced line, the rest of the workflow becomes much easier to follow.',
        primaryLabel: 'Add first item',
        primaryAction: () => onOpenEditor(activeBill.id, '', undefined, 'PRICED'),
        secondaryLabel: 'Open standards',
        secondaryAction: () => onOpenLibrary(true),
      };
    }

    if (activeBill.sections.length === 0) {
      return {
        title: 'Consider adding sections before the bill gets crowded',
        detail: 'Sections make trade allocation, exporting, and tender review easier once you have more than a few items.',
        primaryLabel: 'Add section',
        primaryAction: () => onOpenPrompt('ADD_SECTION'),
        secondaryLabel: 'Keep adding items',
        secondaryAction: () => onOpenEditor(activeBill.id, '', undefined, 'PRICED'),
      };
    }

    if (unassignedItemsCount > 0) {
      return {
        title: 'Assign trades to complete the commercial structure',
        detail: `${unassignedItemsCount} priced item${unassignedItemsCount === 1 ? '' : 's'} still need a trade package before tender comparison will be meaningful.`,
        primaryLabel: 'Switch to trade view',
        primaryAction: () => onChangeViewMode('trade'),
        secondaryLabel: 'Show unassigned only',
        secondaryAction: () => onChangeTradeFilter('UNASSIGNED'),
      };
    }

    if (tradeIdsInBill.length > 0 && invitedTradeCount === 0) {
      return {
        title: 'Invite contractors before tender analysis can do useful work',
        detail: `You have ${tradeIdsInBill.length} trade package${tradeIdsInBill.length === 1 ? '' : 's'} allocated, but none of them have invited contractors yet.`,
        primaryLabel: 'Open tender analysis',
        primaryAction: () => onOpenTenderView?.(),
        secondaryLabel: 'Review trade allocation',
        secondaryAction: () => {
          onChangeViewMode('trade');
          onChangeTradeFilter('ALL_ITEMS');
        },
      };
    }

    if (tradeIdsInBill.length > 0 && returnedTradeCount === 0) {
      return {
        title: 'Tender setup is in place - now collect the first live returns',
        detail: `${invitedTradeCount} trade package${invitedTradeCount === 1 ? '' : 's'} already have invited contractors, but no submitted rates are recorded yet.`,
        primaryLabel: 'Open tender analysis',
        primaryAction: () => onOpenTenderView?.(),
        secondaryLabel: 'Review all items',
        secondaryAction: () => {
          onChangeViewMode('standard');
          onChangeTradeFilter('ALL_ITEMS');
        },
      };
    }

    return {
      title: 'This bill is ready for tender comparison',
      detail: winnerCount > 0
        ? 'Tender returns are active and at least one winning commercial position has already been selected.'
        : 'Tender returns are now in play. Use tender analysis to compare contractors and lock a winning commercial position.',
      primaryLabel: 'Open tender analysis',
      primaryAction: () => onOpenTenderView?.(),
      secondaryLabel: 'Review all items',
      secondaryAction: () => {
        onChangeViewMode('standard');
        onChangeTradeFilter('ALL_ITEMS');
      },
    };
  })();

  return (
    <div className="w-full max-w-5xl mx-auto px-6 sm:px-8 py-8 sm:py-10 space-y-10 pb-56 animate-in fade-in duration-300">
      {/* Bill title bar */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-4 mb-2">
        <div className="flex-1 flex items-center gap-2 group">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            {activeBill.name}
          </h2>
        <button
          onClick={() => onOpenPrompt('RENAME_BILL', activeBill)}
          className="p-1.5 text-slate-400 hover:text-primary-500 dark:hover:text-primary-400 opacity-0 group-hover:opacity-100 transition-all rounded-app-sm"
          aria-label="Rename bill"
        >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          {activeBill.sections.length === 0 && (
            <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, '', undefined, type)} />
          )}
          <button
            onClick={() => onOpenPrompt('ADD_SECTION')}
            className={`flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-app-sm shadow-app ${activeBill.sections.length === 0 ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600' : 'workspace-primary-btn'}`}
          >
            <Plus className="w-4 h-4" /> {activeBill.sections.length === 0 ? 'Add section (optional)' : 'Add section'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-600 shadow-sm dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
            {workspaceModeLabel}
          </span>
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm dark:border-slate-700 dark:bg-surface-900 dark:text-slate-400">
            {contentModeLabel}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex rounded-full border border-slate-200 dark:border-slate-700 overflow-hidden bg-surface-muted/40 dark:bg-surface-900/40">
            <button
              type="button"
              onClick={() => onChangeViewMode('standard')}
              className={`px-3 py-1.5 text-xs font-medium ${
                viewMode === 'standard'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Standard schedule
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('trade')}
              className={`px-3 py-1.5 text-xs font-medium border-l border-slate-200 dark:border-slate-700 ${
                viewMode === 'trade'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Trade allocation
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Trade filter
            </span>
            <div className="relative">
              <select
                value={selectedTradeFilter}
                onChange={(e) => onChangeTradeFilter(e.target.value)}
                className="appearance-none pl-3 pr-7 py-1.5 text-xs rounded-app-sm border border-slate-200 dark:border-slate-700 bg-surface dark:bg-surface-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
              >
                <option value="UNASSIGNED">Unassigned only</option>
                <option value="ALL_ITEMS">All items</option>
                {trades.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Density</span>
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              className={`px-2 py-1 rounded-full border text-[11px] ${
                density === 'comfortable'
                  ? 'bg-surface dark:bg-surface-900 border-primary-500 text-primary-700 dark:text-primary-300'
                  : 'bg-transparent border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              Comf.
            </button>
            <button
              type="button"
              onClick={() => setDensity('compact')}
              className={`px-2 py-1 rounded-full border text-[11px] ${
                density === 'compact'
                  ? 'bg-surface dark:bg-surface-900 border-primary-500 text-primary-700 dark:text-primary-300'
                  : 'bg-transparent border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              Compact
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-app-lg border border-slate-200/80 bg-white/90 px-4 py-3 shadow-sm dark:border-slate-700 dark:bg-surface-900/92">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
              Current workspace
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-50">
              {workspaceModeLabel} · {contentModeLabel}
            </div>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500 dark:text-slate-400">
              {workspaceModeDetail} {contentModeDetail}
            </p>
          </div>
          {selectedSection && workspaceLayout === 'FOCUSED_SECTION' && activeBill.sections.length > 1 && (
            <div className="rounded-app border border-slate-200 bg-surface px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-300">
              Section {activeBill.sections.findIndex((section) => section.id === selectedSection.id) + 1} of {activeBill.sections.length}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-app-xl border border-slate-200/80 bg-white/92 shadow-card dark:border-slate-700 dark:bg-surface-900/95 overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[1.35fr_0.95fr]">
          <div className="px-6 py-6 sm:px-8 border-b border-slate-200/80 dark:border-slate-700/80 lg:border-b-0 lg:border-r">
            <div className="workspace-chip mb-4">
              <Layers className="h-3.5 w-3.5" />
              Workflow guide
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {workflowSteps.map((step, index) => {
                const isCurrent = step.id === currentWorkflowStepId;
                return (
                  <div
                    key={`${step.id}-spine`}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                      isCurrent
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : step.complete
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] uppercase tracking-[0.16em] opacity-70">{index + 1}</span>
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {workflowSteps.map((step, index) => (
                <div
                  key={step.id}
                  className={`rounded-app border p-4 ${
                    step.id === currentWorkflowStepId
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : step.complete
                        ? 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/70 dark:bg-emerald-900/20'
                        : 'border-slate-200 bg-surface dark:border-slate-700 dark:bg-surface-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`text-[11px] font-semibold uppercase tracking-[0.22em] ${
                      step.id === currentWorkflowStepId
                        ? 'text-white/70 dark:text-slate-600'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}>Step {index + 1}</span>
                    {step.id === currentWorkflowStepId ? (
                      <ArrowRight className="h-4 w-4 text-white dark:text-slate-700" />
                    ) : step.complete ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-300 dark:text-slate-500" />
                    )}
                  </div>
                  <div className={`mt-3 text-sm font-semibold ${
                    step.id === currentWorkflowStepId ? 'text-white dark:text-slate-900' : 'text-slate-900 dark:text-slate-100'
                  }`}>{step.label}</div>
                  <div className={`mt-2 text-xs leading-5 ${
                    step.id === currentWorkflowStepId ? 'text-white/80 dark:text-slate-700' : 'text-slate-500 dark:text-slate-400'
                  }`}>{step.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="px-6 py-6 sm:px-8 bg-surface-muted/50 dark:bg-surface-800/40">
            <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Next best step</div>
            <h3 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">{nextAction.title}</h3>
            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{nextAction.detail}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={nextAction.primaryAction}
                className="workspace-primary-btn px-4 py-2.5"
              >
                {nextAction.primaryLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={nextAction.secondaryAction}
                className="inline-flex items-center gap-2 rounded-app-sm border border-slate-200 bg-surface px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-surface-muted dark:border-slate-600 dark:bg-surface-800 dark:text-slate-200 dark:hover:bg-surface-900"
              >
                {nextAction.secondaryLabel}
              </button>
            </div>
          </div>
        </div>
      </div>

      {tradeIdsInBill.length > 0 && unassignedItemsCount === 0 && (
        <div className="rounded-app-xl border border-slate-200/80 bg-white/92 shadow-card dark:border-slate-700 dark:bg-surface-900/95 overflow-hidden">
          <div className="flex flex-col gap-5 px-6 py-6 sm:px-8 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="workspace-chip">
                <BarChart3 className="h-3.5 w-3.5" />
                Tender readiness
              </div>
              <h3 className="mt-4 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
                Commercial handoff is visible now
              </h3>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Every priced item is allocated. The remaining question is whether each trade package has invited contractors,
                live returns, and a selected winner.
              </p>
            </div>
            {onOpenTenderView && (
              <button
                type="button"
                onClick={onOpenTenderView}
                className="workspace-primary-btn px-4 py-2.5"
              >
                Open tender analysis
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid gap-3 border-t border-slate-200/80 px-6 py-6 sm:px-8 md:grid-cols-3 dark:border-slate-700/80">
            {tenderReadinessCards.map((card) => {
              const toneClasses = card.tone === 'emerald'
                ? 'border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/70 dark:bg-emerald-950/20'
                : card.tone === 'primary'
                  ? 'border-primary-200 bg-primary-50/80 dark:border-primary-900/70 dark:bg-primary-950/20'
                  : 'border-slate-200 bg-surface dark:border-slate-700 dark:bg-surface-800';
              const Icon = card.icon;

              return (
                <div key={card.id} className={`rounded-app border p-4 ${toneClasses}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                        {card.label}
                      </div>
                      <div className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
                        {card.value}
                      </div>
                    </div>
                    <Icon className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    {card.detail}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="border-t border-slate-200/80 px-6 py-6 sm:px-8 dark:border-slate-700/80">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                  Trade-by-trade handoff
                </div>
                <h4 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">
                  What each trade needs next
                </h4>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Use this as the bridge between allocation and tendering. Each trade below tells you whether it needs invites, live returns, or final commercial selection.
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 lg:grid-cols-2">
              {tradeTenderPipeline.map((tradeSummary) => {
                const toneClasses = tradeSummary.statusTone === 'emerald'
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/70 dark:bg-emerald-950/20'
                  : tradeSummary.statusTone === 'primary'
                    ? 'border-primary-200 bg-primary-50/70 dark:border-primary-900/70 dark:bg-primary-950/20'
                    : tradeSummary.statusTone === 'amber'
                      ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/70 dark:bg-amber-950/20'
                      : 'border-slate-200 bg-surface dark:border-slate-700 dark:bg-surface-800';
                const StatusIcon = tradeSummary.statusIcon;

                return (
                  <div key={tradeSummary.id} className={`rounded-app-lg border p-4 ${toneClasses}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">
                          {tradeSummary.statusLabel}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <h5 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                            {tradeSummary.name}
                          </h5>
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                            {tradeSummary.itemCount} item{tradeSummary.itemCount === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                      <StatusIcon className="mt-1 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {tradeSummary.statusDetail}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-medium">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                        {tradeSummary.invitedCount} invited
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                        {tradeSummary.returnCount} with returns
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                        {tradeSummary.winnerName ? `Winner: ${tradeSummary.winnerName}` : 'Winner not selected'}
                      </span>
                    </div>
                    {onOpenTenderView && (
                      <button
                        type="button"
                        onClick={onOpenTenderView}
                        className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-700 transition hover:text-slate-950 dark:text-slate-200 dark:hover:text-slate-50"
                      >
                        {tradeSummary.actionLabel}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeBill.sections.length === 0 ? (
        <div className="space-y-6">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add items directly to this bill, or add a section (optional) to group them.
          </p>
          {(activeBill.items || []).length === 0 ? (
            <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card overflow-hidden">
              <div className="px-6 py-8 sm:px-8 sm:py-10 border-b border-slate-200 dark:border-slate-700 bg-gradient-to-br from-surface-muted via-surface to-white dark:from-surface-800 dark:via-surface-900 dark:to-surface-900">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full bg-primary-50 dark:bg-primary-900/30 border border-primary-100 dark:border-primary-800 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">
                    <Layers className="w-3.5 h-3.5" />
                    Start this bill
                  </div>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                    Build the first draft in one of three ways
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    Most bills start with a few direct items, then grow into sections if the scope needs clearer structure.
                    Pick the quickest path below and refine from there.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, '', undefined, type)} />
                    <button
                      onClick={() => onOpenPrompt('ADD_SECTION')}
                      className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-5 py-2.5 rounded-app-sm text-sm font-medium border border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      Add section first
                    </button>
                  </div>
                </div>
              </div>
              <div className="grid gap-4 px-6 py-6 sm:px-8 md:grid-cols-3">
                <div className="rounded-app border border-slate-200 dark:border-slate-700 bg-surface-muted/40 dark:bg-surface-800/40 p-4">
                  <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                    <Plus className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    <span className="text-sm font-semibold">Add a first item</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    Best when you already know the first measured item and want to start pricing immediately.
                  </p>
                </div>
                <div className="rounded-app border border-slate-200 dark:border-slate-700 bg-surface-muted/40 dark:bg-surface-800/40 p-4">
                  <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                    <Layers className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    <span className="text-sm font-semibold">Group by section</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    Use sections when you want cleaner work packages, page breaks, or more control over trade assignment.
                  </p>
                </div>
                <div className="rounded-app border border-slate-200 dark:border-slate-700 bg-surface-muted/40 dark:bg-surface-800/40 p-4">
                  <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                    <LibraryIcon className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                    <span className="text-sm font-semibold">Reuse standards</span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    Open your standards library when you want to seed the bill from existing wording instead of typing from scratch.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenLibrary(true)}
                    className="mt-4 text-sm font-medium text-primary-700 dark:text-primary-300 hover:text-primary-800 dark:hover:text-primary-200"
                  >
                    Open standards library
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <BillSectionCard
              key="bill-items"
              section={{ id: '', name: 'Items', items: activeBill.items || [] }}
              sectionIndex={0}
              activeBill={activeBill}
              viewMode={viewMode}
              selectedTradeFilter={selectedTradeFilter}
              trades={trades}
              selectedItemIds={selectedItemIds}
              setSelectedItemIds={setSelectedItemIds}
              activeItemId={activeItemId}
              onOpenEditor={(billId, sectionId, item, type) => onOpenEditor(billId, sectionId, item, type, undefined)}
              onOpenPrompt={onOpenPrompt}
              onOpenLibrary={onOpenLibrary}
              onSectionTradeAssign={onSectionTradeAssign}
              onDeleteBillItem={(_, itemId) => onDeleteBillItem('', itemId)}
              isCostItem={isCostItem}
              getRowStyles={getRowStyles}
              getTextStyles={getTextStyles}
              getDisplayRef={getDisplayRef}
              isCollapsed={false}
              onToggleCollapse={() => {}}
              isBillLevel
              pageCardRefs={pageCardRefs}
            />
          )}
        </div>
      ) : (
        <div className="space-y-8 min-w-0">
            {selectedSection && workspaceLayout === 'FOCUSED_SECTION' && activeBill.sections.length > 1 && (
              <div className="rounded-app-lg border border-slate-200/80 bg-white/88 px-4 py-3 text-sm shadow-card dark:border-slate-700 dark:bg-surface-900/92">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                      Focused section view
                    </div>
                    <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Showing {selectedSection.name}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Section {(activeBill.sections.findIndex((section) => section.id === selectedSection.id) + 1)} of {activeBill.sections.length}
                  </div>
                </div>
              </div>
            )}
            {visibleSections.map((section) => {
              const sectionIndex = activeBill.sections.findIndex((entry) => entry.id === section.id);
              return (
              <div
                key={section.id}
                ref={(node) => {
                  sectionCardRefs.current[section.id] = node;
                }}
              >
                <BillSectionCard
                  section={section}
                  sectionIndex={sectionIndex}
                  activeBill={activeBill}
                  viewMode={viewMode}
                  selectedTradeFilter={selectedTradeFilter}
                  trades={trades}
                  selectedItemIds={selectedItemIds}
                  setSelectedItemIds={setSelectedItemIds}
                  activeItemId={activeItemId}
                  onOpenEditor={onOpenEditor}
                  onOpenPrompt={onOpenPrompt}
                  onOpenLibrary={onOpenLibrary}
                  onSectionTradeAssign={onSectionTradeAssign}
                  onDeleteBillItem={onDeleteBillItem}
                  isCostItem={isCostItem}
                  getRowStyles={getRowStyles}
                  getTextStyles={getTextStyles}
                  getDisplayRef={getDisplayRef}
                  isCollapsed={collapsedSections.has(section.id)}
                  onToggleCollapse={() =>
                    setCollapsedSections((prev) => {
                      const next = new Set(prev);
                      if (next.has(section.id)) {
                        next.delete(section.id);
                      } else {
                        next.add(section.id);
                      }
                      return next;
                    })
                  }
                  onExportSection={onExportSection}
                  onSaveSectionAssembly={
                    onSaveSectionAssembly ? () => onSaveSectionAssembly(section.id) : undefined
                  }
                  onDeleteSection={
                    onDeleteSection ? () => onDeleteSection(activeBill.id, section.id) : undefined
                  }
                  onMoveSectionUp={
                    onMoveSection && sectionIndex > 0
                      ? () => onMoveSection(activeBill.id, section.id, 'UP')
                      : undefined
                  }
                  onMoveSectionDown={
                    onMoveSection && sectionIndex < activeBill.sections.length - 1
                      ? () => onMoveSection(activeBill.id, section.id, 'DOWN')
                      : undefined
                  }
                  pageCardRefs={pageCardRefs}
                />
              </div>
            );})}
        </div>
      )}
      {/* Bill Footer with OH&P */}
      <div className="bg-surface dark:bg-surface-900 rounded-app-lg border border-slate-200/80 dark:border-slate-700 p-6 shadow-card">
        <div className="flex justify-end">
          <div className="w-72 space-y-2">
            <div className="flex justify-between items-center text-sm font-medium text-slate-600 dark:text-slate-400">
              <span>Net total</span>
              <span className="tabular-nums">{formatCurrency(netTotal)}</span>
            </div>
            <div className="flex justify-between items-center text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 p-2 rounded-lg">
              <span className="flex items-center gap-2">
                <Tag className="w-3 h-3" /> OH&P ({activeProject?.ohpPercentage || 0}%)
              </span>
              <span className="tabular-nums">{formatCurrency(ohp)}</span>
            </div>
            <div className="border-t border-slate-200 dark:border-slate-600 pt-2 flex justify-between items-center">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Gross total
              </span>
              <span className="text-lg font-semibold text-primary-600 dark:text-primary-400 tabular-nums">
                {formatCurrency(grossTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {selectedItemIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-surface dark:bg-surface-800 border border-slate-200 dark:border-slate-700 shadow-app-lg rounded-full pl-2 pr-4 py-2 flex items-center gap-4 z-50">
          <div className="flex items-center gap-2">
            <div className="bg-slate-900 text-white w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shadow-app dark:bg-slate-100 dark:text-slate-900">
              {selectedItemIds.size}
            </div>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {selectedItemIds.size} item{selectedItemIds.size !== 1 ? 's' : ''}
              {selectedItemsTotal > 0 && (
                <span className="text-slate-400 ml-1">- {formatCurrency(selectedItemsTotal)}</span>
              )}
            </span>
          </div>
          <div className="w-px h-6 bg-slate-200" />
          <TradeAssignDropdown
            onSelect={onBatchAssign}
            trades={trades}
            label="Assign trade"
            selectionCount={selectedItemIds.size}
            helperText={`Assign the ${selectedItemIds.size} selected item${selectedItemIds.size === 1 ? '' : 's'} to a trade package in one step.`}
            onCreateTrade={() => onOpenPrompt('CREATE_TRADE')}
          />
          <button
            onClick={() => setSelectedItemIds(new Set())}
            className="text-[11px] font-medium text-slate-400 hover:text-red-500"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};

