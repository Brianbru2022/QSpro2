
import React, { useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Layers, Plus, Edit2, Library as LibraryIcon, Cpu, Trash2, Tag, CheckSquare, Square, Coins, Banknote, Award, ChevronDown, ChevronUp, FileDown, MoreHorizontal, ArrowRight, CheckCircle2, Circle, BarChart3, Trophy, Users, Copy, GripVertical } from 'lucide-react';
import { formatCurrency, getTradeColor, normalizeUnit } from '../../utils/formatting';
import { TradeAssignDropdown } from '../UI/TradeAssignDropdown';
import { ItemTypeDropdown } from '../UI/ItemTypeDropdown';
import { safeAdd, safeMul } from '../../utils/calculations';
import { looksLikeRichText, sanitizeRichTextHtml, stripRichText } from '../../utils/richText';
import type { BoQBill, BoQSection, BoQPage, BoQItem, TradePackage, Project, ItemType, BillWorkspaceLayout, BillLineStyleConfig, BillLineStyleKey } from '../../types';

const ROW_ESTIMATE_HEIGHT = 44;
const VIRTUALIZE_ITEMS_THRESHOLD = 50;

function preventRowDragOver(event: React.DragEvent<HTMLElement>) {
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
}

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
  const description = stripRichText(item.description)?.trim() || 'item';

  return reference ? `${reference} ${description}` : description;
}

function renderBillDescription(description: string | undefined, className: string, style?: React.CSSProperties) {
  const value = description || '';
  if (!looksLikeRichText(value)) {
    return <div className={`${className} whitespace-pre-wrap break-words`} style={style}>{value}</div>;
  }

  return (
    <div
      className={`${className} rich-text-content`}
      style={style}
      dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(value) }}
    />
  );
}

function formatEditableQuantity(value: number) {
  return Number.isFinite(value) ? value.toFixed(3) : '0.000';
}

function InlineQuantityEditor({
  item,
  disabled,
  onSave,
}: {
  item: BoQItem;
  disabled?: boolean;
  onSave: (itemId: string, quantity: number) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(formatEditableQuantity(item.quantity));

  useEffect(() => {
    if (!isEditing) {
      setDraft(formatEditableQuantity(item.quantity));
    }
  }, [isEditing, item.quantity]);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setDraft(formatEditableQuantity(item.quantity));
      setIsEditing(false);
      return;
    }
    onSave(item.id, parsed);
    setDraft(formatEditableQuantity(parsed));
    setIsEditing(false);
  };

  if (disabled) {
    return (
      <span className="inline-flex w-full justify-end pr-1 leading-6">
        {formatEditableQuantity(item.quantity)}
      </span>
    );
  }

  if (isEditing) {
    return (
      <div className="flex w-full justify-end">
        <input
          autoFocus
          type="number"
          step="0.001"
          min="0"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              setDraft(formatEditableQuantity(item.quantity));
              setIsEditing(false);
            }
          }}
          className="h-7 w-20 rounded-app-sm border border-primary-300 bg-white px-2 py-0 text-right text-sm font-medium leading-6 text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 dark:border-primary-700 dark:bg-surface-900 dark:text-slate-100"
        />
      </div>
    );
  }

  return (
    <div className="flex w-full justify-end">
      <button
        type="button"
        onClick={() => setIsEditing(true)}
        className="inline-flex h-6 min-w-[5rem] justify-end rounded-app-sm px-1 py-0 text-right leading-6 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800 dark:hover:text-slate-100"
        aria-label={`Edit quantity for ${stripRichText(item.description)?.trim() || 'item'}`}
      >
        {formatEditableQuantity(item.quantity)}
      </button>
    </div>
  );
}

function BillRowActionsMenu({
  item,
  itemTypeLabel,
  trades,
  trade,
  canAssignTrade,
  canMoveUp,
  canMoveDown,
  onEdit,
  onAssignTrade,
  onMoveUp,
  onMoveDown,
  onDelete,
}: {
  item: BoQItem;
  itemTypeLabel: string;
  trades: TradePackage[];
  trade?: TradePackage | null;
  canAssignTrade: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: () => void;
  onAssignTrade: (tradeId: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const menuItemClass =
    'flex w-full items-center gap-2 rounded-app-sm px-3 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-surface-800 dark:hover:text-slate-100';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="inline-flex h-7 w-7 items-center justify-center rounded-app-sm text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-slate-200"
        aria-label={`Open actions for ${stripRichText(item.description)?.trim() || itemTypeLabel}`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {isOpen && (
        <div className="absolute right-0 top-8 z-20 min-w-[13rem] rounded-app border border-slate-200 bg-white p-2 shadow-app-lg dark:border-slate-700 dark:bg-surface-900">
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onEdit();
            }}
            className={menuItemClass}
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </button>
          {canAssignTrade && (
            <div className="px-1 py-1">
              <TradeAssignDropdown
                trades={trades}
                onSelect={(tradeId) => {
                  setIsOpen(false);
                  onAssignTrade(tradeId);
                }}
                label={trade ? `Assign trade: ${trade.name}` : 'Assign trade'}
                helperText={getTradeAssignmentHelperText(item, trade)}
                triggerClassName="flex w-full items-center gap-2 rounded-app-sm border border-slate-200 bg-white px-2 py-2 text-left text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300 dark:hover:bg-surface-800 dark:hover:text-slate-100"
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onMoveUp();
            }}
            disabled={!canMoveUp}
            className={`${menuItemClass} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <ChevronUp className="h-3.5 w-3.5" />
            Move up
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onMoveDown();
            }}
            disabled={!canMoveDown}
            className={`${menuItemClass} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <ChevronDown className="h-3.5 w-3.5" />
            Move down
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onDelete();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-app-sm px-3 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function normalizeWorkspaceName(value: string | undefined, fallback: string) {
  const next = (value || '').trim();
  if (!next) return fallback;
  return next.replace(/\b(Section|Page|Bill)(\d+)/gi, '$1 $2');
}

function getBillItemTypeLabel(type: string) {
  switch (type) {
    case 'GENERAL_HEADING':
      return 'General heading';
    case 'MAJOR_HEADING':
      return 'Major heading';
    case 'SUB_SECTION':
      return 'Sub heading';
    case 'COMMENT':
      return 'Comment';
    case 'PROVISIONAL_SUM':
      return 'Provisional sum';
    case 'PC_SUM':
      return 'Prime cost sum';
    default:
      return 'Priced item';
  }
}

function getTradeAssignmentLabel(item: BoQItem, trade?: TradePackage | null) {
  if (!['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type)) return 'No trade';
  return trade?.name || 'Unassigned';
}

function getTradeAssignmentHelperText(item: BoQItem, trade?: TradePackage | null) {
  if (!['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type)) {
    return 'Only priced lines are allocated to trade packages.';
  }
  return trade
    ? `Reassign "${item.description || 'this item'}" if it should move out of ${trade.name}.`
    : `Assign a trade package to "${item.description || 'this item'}" so tendering and exports follow the right commercial package.`;
}

const DEFAULT_BILL_LINE_STYLES: Record<BillLineStyleKey, BillLineStyleConfig> = {
  GENERAL_HEADING: {
    fontFamily: 'sans',
    fontSize: 'sm',
    fontColor: '#ffffff',
    backgroundColor: '#0f172a',
    bold: true,
    underline: false,
    italic: false,
    uppercase: false,
  },
  MAJOR_HEADING: {
    fontFamily: 'sans',
    fontSize: 'sm',
    fontColor: '#0f172a',
    backgroundColor: '#f1f5f9',
    bold: true,
    underline: false,
    italic: false,
    uppercase: false,
  },
  SUB_SECTION: {
    fontFamily: 'sans',
    fontSize: 'sm',
    fontColor: '#0f172a',
    backgroundColor: 'transparent',
    bold: true,
    underline: false,
    italic: false,
    uppercase: false,
  },
  COMMENT: {
    fontFamily: 'sans',
    fontSize: 'sm',
    fontColor: '#64748b',
    backgroundColor: 'transparent',
    bold: false,
    underline: false,
    italic: true,
    uppercase: false,
  },
  PROVISIONAL_SUM: {
    fontFamily: 'sans',
    fontSize: 'sm',
    fontColor: '#92400e',
    backgroundColor: '#fffbeb',
    bold: true,
    underline: false,
    italic: false,
    uppercase: false,
  },
  PC_SUM: {
    fontFamily: 'sans',
    fontSize: 'sm',
    fontColor: '#6b21a8',
    backgroundColor: '#faf5ff',
    bold: true,
    underline: false,
    italic: false,
    uppercase: false,
  },
};

function getBillLineStyleConfig(project: Project | null | undefined, type: string): BillLineStyleConfig | null {
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_BILL_LINE_STYLES, type)) return null;
  const key = type as BillLineStyleKey;
  return {
    ...DEFAULT_BILL_LINE_STYLES[key],
    ...(project?.billLineStyles?.[key] || {}),
  };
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
  getRowStyles: (type: string, isActive: boolean, isSelected?: boolean, isUnassigned?: boolean, costRowIndex?: number) => string;
  getTextStyles: (type: string) => string;
  getRowInlineStyle: (type: string, isActive: boolean, isSelected?: boolean) => React.CSSProperties | undefined;
  getDescriptionInlineStyle: (type: string) => React.CSSProperties | undefined;
  onOpenEditor: (billId: string, sectionId: string, item?: BoQItem, type?: ItemType, pageId?: string | null) => void;
  onSingleItemTradeAssign: (itemId: string, tradeId: string) => void;
  onDeleteBillItem: (sectionId: string, itemId: string, pageId?: string | null) => void;
  onShiftBillItem: (itemId: string, direction: 'UP' | 'DOWN', sectionId: string, pageId?: string | null) => void;
  onInlineQuantityUpdate: (itemId: string, quantity: number, sectionId: string, pageId?: string | null) => void;
  onItemDragStart: (event: React.DragEvent<HTMLElement>, itemId: string, sectionId: string, pageId?: string | null) => void;
  onPointerDragStart: (event: React.MouseEvent<HTMLElement>, itemId: string, sectionId: string, pageId?: string | null) => void;
  onPointerDragHover: (event: React.MouseEvent<HTMLTableRowElement>, targetItemId: string, sectionId: string, pageId?: string | null) => void;
  onItemDragOver: (event: React.DragEvent<HTMLElement>) => void;
  onItemDragEnd: () => void;
  onItemDrop: (event: React.DragEvent<HTMLTableRowElement>, targetItemId: string, sectionId: string, pageId?: string | null) => void;
  getDisplayRef: (item: BoQItem) => string;
  pageId?: string | null;
  pointerDraggedItemState: { itemId: string; sectionId: string; pageId?: string | null } | null;
  pointerDropIndicatorState: { targetItemId: string; sectionId: string; pageId?: string | null; placement: 'before' | 'after' } | null;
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
    getRowInlineStyle,
    getDescriptionInlineStyle,
    onOpenEditor,
    onSingleItemTradeAssign,
    onDeleteBillItem,
    onShiftBillItem,
    onInlineQuantityUpdate,
    onItemDragStart,
    onPointerDragStart,
    onPointerDragHover,
    onItemDragOver,
    onItemDragEnd,
    onItemDrop,
    getDisplayRef,
    pageId,
    pointerDraggedItemState,
    pointerDropIndicatorState,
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
        const isSelected = selectedItemIds.has(item.id);
        const canAssignTrade = isCostItem(item.type);
        const winnerName = trade?.winnerId ? trade.contractors.find(c => c.id === trade.winnerId)?.name : null;
        const costRowIndex = itemsToRender.slice(0, idx + 1).filter(i => isCostItem(i.type)).length - 1;
        return (
          <tr
            key={item.id}
            data-bill-row-id={item.id}
            data-bill-section-id={section.id}
            data-bill-page-id={pageId || undefined}
            className={`${getRowStyles(item.type, isActive, isSelected, canAssignTrade && !trade, isCostItem(item.type) ? costRowIndex : undefined)} ${pointerDraggedItemState?.itemId === item.id && pointerDraggedItemState.sectionId === section.id && (pointerDraggedItemState.pageId || null) === (pageId || null) ? 'opacity-55 bg-primary-50/70 dark:bg-primary-900/20' : ''} ${pointerDropIndicatorState?.targetItemId === item.id && pointerDropIndicatorState.sectionId === section.id && (pointerDropIndicatorState.pageId || null) === (pageId || null) ? (pointerDropIndicatorState.placement === 'before' ? 'border-t-2 border-t-primary-500' : 'border-b-2 border-b-primary-500') : ''}`}
            style={{ height: `${virtualRow.size}px`, ...(getRowInlineStyle(item.type, isActive, isSelected) || {}) }}
            onDragOver={onItemDragOver}
            onDrop={(event) => onItemDrop(event, item.id, section.id, pageId)}
            onMouseMove={(event) => onPointerDragHover(event, item.id, section.id, pageId)}
          >
            <td className="px-3 py-1.5 align-top text-center">
              <div className={`flex flex-col items-center ${isCostItem(item.type) ? 'gap-0.5' : 'gap-0'}`}>
                <div
                  draggable
                  onMouseDown={(event) => onPointerDragStart(event, item.id, section.id, pageId)}
                  onDragStart={(event) => onItemDragStart(event, item.id, section.id, pageId)}
                  onDragEnd={onItemDragEnd}
                  className="flex cursor-grab justify-center rounded-app-sm p-0.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-slate-300"
                  title="Drag to reorder item"
                >
                  <GripVertical className="h-3.5 w-3.5" />
                </div>
                {isCostItem(item.type) && (
                  <button
                    type="button"
                    onClick={() => toggleSelectedBillItem(item.id, setSelectedItemIds)}
                    aria-pressed={isSelected}
                    aria-label={`${isSelected ? 'Deselect' : 'Select'} ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                    className="flex justify-center rounded-app-sm p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-primary-400"
                  >
                    {isSelected ? <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-500" />}
                  </button>
                )}
              </div>
            </td>
            <td className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono align-top pt-2">
              {getDisplayRef(item)}
            </td>
            <td className="relative px-3 py-1.5 align-top">
              <button
                type="button"
                onClick={() => onOpenEditor(activeBill.id, section.id, item, undefined, pageId)}
                aria-label={`Open ${getItemAccessibilityLabel(item, getDisplayRef)} in editor`}
                className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
              >
                {item.type === 'PROVISIONAL_SUM' && <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                {item.type === 'PC_SUM' && <Banknote className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />}
                <div className="min-w-0 flex-1">
                  {renderBillDescription(item.description, `leading-[1.25] py-0 ${getTextStyles(item.type)}`, getDescriptionInlineStyle(item.type))}
                </div>
              </button>
              <div className="absolute right-2 top-1.5 flex items-center justify-end text-[11px] opacity-100">
                <BillRowActionsMenu
                  item={item}
                  itemTypeLabel={getBillItemTypeLabel(item.type)}
                  trades={trades}
                  trade={trade}
                  canAssignTrade={canAssignTrade}
                  canMoveUp={idx > 0}
                  canMoveDown={idx < itemsToRender.length - 1}
                  onEdit={() => onOpenEditor(activeBill.id, section.id, item, undefined, pageId)}
                  onAssignTrade={(tradeId) => onSingleItemTradeAssign(item.id, tradeId)}
                  onMoveUp={() => onShiftBillItem(item.id, 'UP', section.id, pageId)}
                  onMoveDown={() => onShiftBillItem(item.id, 'DOWN', section.id, pageId)}
                  onDelete={() => onDeleteBillItem(section.id, item.id, pageId)}
                />
              </div>
            </td>
            <td className="px-3 py-1.5 text-right text-sm font-medium text-slate-600 dark:text-slate-400 align-top pt-2 font-mono tabular-nums">
              {isCostItem(item.type) ? (
                <InlineQuantityEditor
                  item={item}
                  onSave={(itemId, quantity) => onInlineQuantityUpdate(itemId, quantity, section.id, pageId)}
                />
              ) : ''}
            </td>
            <td className="px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 align-top text-center pt-2 truncate max-w-[3.5rem]" title={isCostItem(item.type) ? normalizeUnit(item.unit) : ''}>{isCostItem(item.type) ? normalizeUnit(item.unit) : ''}</td>
            <td className="px-3 py-1.5 text-right text-sm font-medium text-slate-500 dark:text-slate-400 align-top pt-2 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.rate) : ''}</td>
            <td className="px-3 py-1.5 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 align-top pt-2 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.total) : ''}</td>
            <td className="px-3 py-1.5 align-top pt-1.5">
              {canAssignTrade ? (
                <div className="flex flex-col gap-1 items-start">
                  <TradeAssignDropdown
                    trades={trades}
                    onSelect={(tradeId) => onSingleItemTradeAssign(item.id, tradeId)}
                    label={getTradeAssignmentLabel(item, trade)}
                    helperText={getTradeAssignmentHelperText(item, trade)}
                    triggerClassName={trade
                      ? `${getTradeColor(trade.id)} inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase`
                      : 'inline-flex items-center gap-1 rounded border border-dashed border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-700 dark:border-amber-700 dark:bg-amber-950/20 dark:text-amber-300'}
                  />
                  {winnerName && (
                    <div className="bg-emerald-50 text-emerald-700 text-[8px] font-medium uppercase px-1.5 py-0.5 rounded border border-emerald-100 flex items-center gap-1 w-fit truncate max-w-full">
                      <Award className="w-2.5 h-2.5" /> {winnerName}
                    </div>
                  )}
                </div>
              ) : null}
            </td>
            <td className="px-3 py-1.5 text-center align-top pt-1.5">
              {canAssignTrade && (
                <div className={`h-full flex items-start justify-end transition-opacity ${isSelected || isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${trade ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300' : 'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300'}`}>
                    {trade ? 'Assigned' : 'Unassigned'}
                  </span>
                </div>
              )}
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
  onSingleItemTradeAssign: (itemId: string, tradeId: string) => void;
  onSectionTradeAssign: (billId: string, sectionId: string, tradeId: string) => void;
  onPageTradeAssign?: (billId: string, sectionId: string, pageId: string, tradeId: string) => void;
  onDeleteBillItem: (sectionId: string, itemId: string, pageId?: string | null) => void;
  onMoveBillItem: (draggedItemId: string, targetItemId: string, placement: 'before' | 'after', sectionId: string, pageId?: string | null) => void;
  onShiftBillItem: (itemId: string, direction: 'UP' | 'DOWN', sectionId: string, pageId?: string | null) => void;
  onInlineQuantityUpdate: (itemId: string, quantity: number, sectionId: string, pageId?: string | null) => void;
  onItemDragStart: (event: React.DragEvent<HTMLElement>, itemId: string, sectionId: string, pageId?: string | null) => void;
  onPointerDragStart: (event: React.MouseEvent<HTMLElement>, itemId: string, sectionId: string, pageId?: string | null) => void;
  onPointerDragHover: (event: React.MouseEvent<HTMLTableRowElement>, targetItemId: string, sectionId: string, pageId?: string | null) => void;
  onItemDragEnd: () => void;
  onItemDrop: (event: React.DragEvent<HTMLTableRowElement>, targetItemId: string, sectionId: string, pageId?: string | null) => void;
  pointerDraggedItemState: { itemId: string; sectionId: string; pageId?: string | null } | null;
  pointerDropIndicatorState: { targetItemId: string; sectionId: string; pageId?: string | null; placement: 'before' | 'after' } | null;
  isCostItem: (type: string) => boolean;
  getRowStyles: (type: string, isActive: boolean, isSelected?: boolean, isUnassigned?: boolean, costRowIndex?: number) => string;
  getTextStyles: (type: string) => string;
  getRowInlineStyle: (type: string, isActive: boolean, isSelected?: boolean) => React.CSSProperties | undefined;
  getDescriptionInlineStyle: (type: string) => React.CSSProperties | undefined;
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
  /** Optional: copy this section to another destination. */
  onCopySection?: () => void;
  /** Optional: copy a page to another destination. */
  onCopyPage?: (billId: string, sectionId: string, pageId: string) => void;
  /** True when rendering bill-level items (no sections). Hides section actions and uses sectionId '' for editor/delete. */
  isBillLevel?: boolean;
  pageCardRefs?: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  isCleanWorkspace?: boolean;
  isWorkspaceMaximized?: boolean;
  workspaceZoom?: number;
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
    onSingleItemTradeAssign,
    onSectionTradeAssign,
    onPageTradeAssign,
    onDeleteBillItem,
    onMoveBillItem,
    onShiftBillItem,
    onInlineQuantityUpdate,
    onItemDragStart,
    onPointerDragStart,
    onPointerDragHover,
    onItemDragEnd,
    onItemDrop,
    pointerDraggedItemState,
    pointerDropIndicatorState,
    isCostItem,
    getRowStyles,
    getTextStyles,
    getRowInlineStyle,
    getDescriptionInlineStyle,
    getDisplayRef,
    isCollapsed,
    onToggleCollapse,
    onExportSection,
    onSaveSectionAssembly,
    onDeleteSection,
    onMoveSectionUp,
    onMoveSectionDown,
    onCopySection,
    onCopyPage,
    isBillLevel,
    pageCardRefs,
    isCleanWorkspace = false,
    isWorkspaceMaximized = false,
    workspaceZoom = 100,
  } = p;
  const sectionScrollRef = useRef<HTMLDivElement>(null);
  const actionsButtonRef = useRef<HTMLButtonElement>(null);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const hasPages = Boolean(section.pages && section.pages.length > 0);
  const itemsSource = hasPages ? (section.pages || []).flatMap((page: BoQPage) => (page.items || [])) : (section.items || []);
  const itemsToRender = itemsSource;
  const pricedItems = itemsSource.filter((item: BoQItem) => isCostItem(item.type));
  const visiblePricedItems = itemsToRender.filter((item: BoQItem) => isCostItem(item.type));
  const sectionTotal = itemsToRender.reduce((acc: number, item: BoQItem) => safeAdd(acc, (isCostItem(item.type) ? item.total : 0)), 0);
  const sectionNumber = sectionIndex + 1;
  const displaySectionName = normalizeWorkspaceName(section.name, `Section ${sectionNumber}`);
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
  const showFilteredSectionSummary = false;
  const sectionSurfaceClass = isCleanWorkspace
    ? 'border-b border-slate-300/90 pb-6 dark:border-slate-700/90'
    : 'bg-surface dark:bg-surface-900 rounded-app-lg border border-slate-200/80 dark:border-slate-700 overflow-hidden shadow-card';
  const sectionHeaderClass = isCleanWorkspace
    ? 'border-b border-slate-300/90 pb-3 dark:border-slate-700/90'
    : 'border-b border-slate-200 dark:border-slate-700 bg-surface-muted dark:bg-surface-800';
  const sectionHeaderInnerClass = isCleanWorkspace ? 'px-0 py-0 flex flex-col gap-3' : 'px-4 py-3 flex flex-col gap-3';
  const pageSurfaceClass = isCleanWorkspace
    ? 'border-t border-slate-200/90 pt-4 dark:border-slate-700/80'
    : 'border border-slate-200 dark:border-slate-700 rounded-app-lg overflow-hidden bg-surface dark:bg-surface-900';
  const tableWorkspaceScale = Math.max(workspaceZoom / 100, 0.5);
  const tableScaleStyle: React.CSSProperties = tableWorkspaceScale !== 1
    ? {
        zoom: tableWorkspaceScale,
      }
    : {};
  const pageHeaderClass = isCleanWorkspace
    ? 'border-b border-slate-200/90 px-0 pb-2 dark:border-slate-700/80'
    : 'border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/80';
  const tableHeadClass = isCleanWorkspace
    ? 'sticky top-0 z-20 bg-slate-200/95 dark:bg-slate-800/98 border-b-2 border-slate-300 dark:border-slate-600 shadow-sm backdrop-blur'
    : 'sticky top-0 z-20 bg-slate-100 dark:bg-slate-800/95 border-b-2 border-slate-200 dark:border-slate-600 shadow-sm';
  const pageTableHeadClass = isCleanWorkspace
    ? 'sticky top-0 z-10 bg-slate-200/95 dark:bg-slate-800/98 border-b-2 border-slate-300 dark:border-slate-600 backdrop-blur'
    : 'sticky top-0 z-10 bg-slate-100 dark:bg-slate-800/95 border-b-2 border-slate-200 dark:border-slate-600';
  const tableHeadRowClass = isCleanWorkspace
    ? 'text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-700 dark:text-slate-200'
    : 'text-xs font-semibold text-slate-600 dark:text-slate-300';
  const tableFootClass = isCleanWorkspace
    ? 'bg-slate-100/90 dark:bg-slate-800/75 border-t border-slate-300 dark:border-slate-600'
    : 'bg-slate-50/80 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-600';
  const emptyTableRowClass = isCleanWorkspace
    ? 'px-3 py-3 text-left text-sm font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-surface-900/60 border-b border-slate-200/70 dark:border-slate-700/70'
    : 'px-4 py-8 text-center text-sm text-slate-400 dark:text-slate-500';
  const workspaceMetaChipClass = 'rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300';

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
      <div className={sectionSurfaceClass}>
        <div className={sectionHeaderClass}>
          <div className={sectionHeaderInnerClass}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {isCleanWorkspace && (
                  <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500 dark:text-slate-400">
                    Section {sectionNumber}
                  </div>
                )}
                <h3 className={`truncate flex items-center ${isCleanWorkspace ? 'gap-2 text-[15px] font-semibold text-slate-950 dark:text-slate-50' : 'gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100'} tracking-tight`}>
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    className={`rounded-full text-slate-500 dark:text-slate-400 ${isCleanWorkspace ? 'p-1 hover:bg-slate-100 dark:hover:bg-slate-800' : 'p-1 hover:bg-slate-200/70 dark:hover:bg-slate-700/70'}`}
                    aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isCollapsed ? '-rotate-90' : 'rotate-0'
                      }`}
                    />
                  </button>
                  <span className={`flex items-center justify-center shrink-0 font-bold ${isCleanWorkspace ? 'h-6 min-w-6 rounded-app-sm border border-slate-300 bg-slate-100 px-1.5 text-[10px] text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200' : 'w-6 h-6 rounded bg-slate-900 text-white text-xs dark:bg-slate-100 dark:text-slate-900'}`}>
                    {sectionNumber}
                  </span>
                  <span className="truncate">{displaySectionName}</span>
                </h3>
              {!isCleanWorkspace && (
                  <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    {sectionStatusDetail}
                  </p>
                )}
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
                          {onCopySection && (
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setIsActionsOpen(false);
                                onCopySection();
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-surface-muted dark:hover:bg-surface-800 flex items-center gap-2"
                            >
                              <Copy className="w-3.5 h-3.5" /> Copy section
                            </button>
                          )}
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

            <div className={`flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between ${isCleanWorkspace ? 'pb-0.5' : ''}`}>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
                {!isCleanWorkspace && (
                  <span className={`${workspaceMetaChipClass} uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400`}>
                    {sectionStructureLabel}
                  </span>
                )}
                <span className={isCleanWorkspace ? 'rounded-full border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300' : workspaceMetaChipClass}>
                  {sectionItemCount} priced item{sectionItemCount === 1 ? '' : 's'}
                </span>
                <span className={`rounded-full border px-2.5 py-1 ${isCleanWorkspace ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900' : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200'}`}>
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
                    className={`inline-flex items-center justify-center gap-2 rounded-app-sm border px-3 py-2 text-xs font-medium transition-colors ${isCleanWorkspace ? 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800' : 'border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200 dark:hover:bg-surface-800'}`}
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    AI fill
                  </button>
                  {hasPages ? null : (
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
            {!isBillLevel && !isCleanWorkspace && !isWorkspaceMaximized && (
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
            <div className={`${isCleanWorkspace ? 'space-y-4 pt-2.5' : 'space-y-6 px-4 pb-4'}`}>
              {!isCleanWorkspace && !isWorkspaceMaximized && (
              <div className="rounded-app border border-primary-100 bg-primary-50/70 px-4 py-3 text-xs leading-5 text-primary-800 dark:border-primary-900/60 dark:bg-primary-950/20 dark:text-primary-200">
                Page mode is active for this section. Add items inside a page so numbering, totals, and tender handoff stay grouped correctly.
              </div>
              )}
              {(section.pages || []).map((page: BoQPage, pageIdx: number) => {
                const pageItems = (page.items || []);
  const pageItemsToRender = pageItems;
                const pagePricedItems = pageItems.filter((item: BoQItem) => isCostItem(item.type));
                const visiblePagePricedItems = pageItemsToRender.filter((item: BoQItem) => isCostItem(item.type));
                const pageTotal = pageItemsToRender.reduce((acc: number, item: BoQItem) => safeAdd(acc, isCostItem(item.type) ? item.total : 0), 0);
                const displayPageName = normalizeWorkspaceName(page.name || '', `Page ${pageIdx + 1}`);
                const pageAssignedCount = pagePricedItems.filter((item: BoQItem) => Boolean(item.tradePackageId)).length;
                const pageUnassignedCount = Math.max(pagePricedItems.length - pageAssignedCount, 0);
                const uniquePageTradeIds = Array.from(new Set(pagePricedItems.map((item: BoQItem) => item.tradePackageId).filter(Boolean))) as string[];
                const pageSingleTrade = uniquePageTradeIds.length === 1 ? trades.find((trade) => trade.id === uniquePageTradeIds[0]) : null;
  const showFilteredPageSummary = false;
                return (
                  <div
                    key={page.id}
                    id={page.id}
                    ref={(node) => {
                      if (pageCardRefs) pageCardRefs.current[page.id] = node;
                    }}
                    className={pageSurfaceClass}
                  >
                    <div className={pageHeaderClass}>
                      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">
                            Page {pageIdx + 1}
                          </div>
                          <div className="mt-1 flex items-center gap-2 min-w-0">
                            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {displayPageName}
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenPrompt('RENAME_PAGE', {
                                billId: activeBill.id,
                                sectionId: section.id,
                                pageId: page.id,
                                name: displayPageName,
                              })}
                              className="rounded-app-sm p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
                              aria-label={`Rename ${displayPageName}`}
                              title="Rename page"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            {onCopyPage && (
                              <button
                                type="button"
                                onClick={() => onCopyPage(activeBill.id, section.id, page.id)}
                                className="rounded-app-sm p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
                                aria-label={`Copy ${displayPageName}`}
                                title="Copy page"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          {!isCleanWorkspace && (
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {pagePricedItems.length === 0
                                ? 'Add measured items to start this page.'
                                : pageUnassignedCount > 0
                                  ? `${pageUnassignedCount} item${pageUnassignedCount === 1 ? '' : 's'} still need a trade allocation on this page.`
                                  : 'Trade allocation is complete for this page.'}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
                          <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, section.id, undefined, type, page.id)} />
                          {onPageTradeAssign && pagePricedItems.length > 0 && (
                            <TradeAssignDropdown
                              trades={trades}
                              onSelect={(tradeId: string) => onPageTradeAssign(activeBill.id, section.id, page.id, tradeId)}
                              label={
                                pageSingleTrade
                                  ? `Page trade: ${pageSingleTrade.name}`
                                  : pageAssignedCount > 0
                                    ? 'Set full page trade'
                                    : 'Assign full page trade'
                              }
                              selectionCount={pagePricedItems.length}
                              helperText={
                                pageSingleTrade
                                  ? `${displayPageName} is currently aligned to ${pageSingleTrade.name}. Choose another trade to reassign all ${pagePricedItems.length} priced item${pagePricedItems.length === 1 ? '' : 's'} on this page.`
                                  : pageAssignedCount > 0
                                    ? `Apply one trade package to every priced item on ${displayPageName}. This will replace mixed item-level assignments across ${pagePricedItems.length} priced line${pagePricedItems.length === 1 ? '' : 's'}.`
                                    : `Assign one trade package to all ${pagePricedItems.length} priced item${pagePricedItems.length === 1 ? '' : 's'} on ${displayPageName}.`
                              }
                              onCreateTrade={() => onOpenPrompt('CREATE_TRADE')}
                            />
                          )}
                          <span className={workspaceMetaChipClass}>
                            {pagePricedItems.length} priced item{pagePricedItems.length === 1 ? '' : 's'}
                          </span>
                          <span className={`rounded-full border px-2.5 py-1 ${isCleanWorkspace ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900' : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200'}`}>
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
                    <div className={`overflow-x-auto overflow-y-auto ${isCleanWorkspace ? 'max-h-[60vh]' : 'max-h-[50vh]'}`}>
                      <div className="origin-top-left" style={tableScaleStyle}>
                      <table className="w-full text-left border-collapse table-fixed">
                        <thead className={pageTableHeadClass}>
                          <tr className={tableHeadRowClass}>
                            <th className="px-3 py-2 w-9 text-center">Sel</th>
                            <th className="px-3 py-2 w-14 font-mono">Ref</th>
                            <th className="px-3 py-2">Description</th>
                            <th className="px-3 py-2 w-20 text-right tabular-nums">Qty</th>
                            <th className="px-3 py-2 w-14 text-center">Unit</th>
                            <th className="px-3 py-2 w-24 text-right tabular-nums">Rate</th>
                            <th className="px-3 py-2 w-24 text-right tabular-nums">Value</th>
                            <th className="px-3 py-2 w-28">Trade</th>
                            <th className="px-3 py-2 w-24 text-center">State</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageItemsToRender.length === 0 ? (
                            <tr>
                              <td colSpan={9} className={emptyTableRowClass}>
                                No items yet - use Add item to begin this page.
                              </td>
                            </tr>
                          ) : pageItemsToRender.map((item: BoQItem, idx: number) => {
                            const trade = trades.find(t => t.id === item.tradePackageId);
                            const isActive = activeItemId === item.id;
                            const isSelected = selectedItemIds.has(item.id);
                            const canAssignTrade = isCostItem(item.type);
                            const winnerName = trade?.winnerId ? trade.contractors.find(c => c.id === trade.winnerId)?.name : null;
                            const costRowIndex = pageItemsToRender.slice(0, idx + 1).filter((i: BoQItem) => isCostItem(i.type)).length - 1;
                            return (
                              <tr
                                key={item.id}
                                data-bill-row-id={item.id}
                                data-bill-section-id={section.id}
                                data-bill-page-id={page.id}
                                className={`${getRowStyles(item.type, isActive, isSelected, canAssignTrade && !trade, isCostItem(item.type) ? costRowIndex : undefined)} ${pointerDraggedItemState?.itemId === item.id && pointerDraggedItemState.sectionId === section.id && (pointerDraggedItemState.pageId || null) === page.id ? 'opacity-55 bg-primary-50/70 dark:bg-primary-900/20' : ''} ${pointerDropIndicatorState?.targetItemId === item.id && pointerDropIndicatorState.sectionId === section.id && (pointerDropIndicatorState.pageId || null) === page.id ? (pointerDropIndicatorState.placement === 'before' ? 'border-t-2 border-t-primary-500' : 'border-b-2 border-b-primary-500') : ''}`}
                                style={getRowInlineStyle(item.type, isActive, isSelected)}
                                onDragOver={preventRowDragOver}
                                onDrop={(event) => onItemDrop(event, item.id, section.id, page.id)}
                                onMouseMove={(event) => onPointerDragHover(event, item.id, section.id, page.id)}
                              >
                                <td className="px-3 py-1.5 align-top text-center">
                                  <div className={`flex flex-col items-center ${canAssignTrade ? 'gap-0.5' : 'gap-0'}`}>
                                    <div draggable onMouseDown={(event) => onPointerDragStart(event, item.id, section.id, page.id)} onDragStart={(event) => onItemDragStart(event, item.id, section.id, page.id)} onDragEnd={onItemDragEnd} className="flex cursor-grab justify-center rounded-app-sm p-0.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-slate-300" title="Drag to reorder item">
                                      <GripVertical className="h-3.5 w-3.5" />
                                    </div>
                                    {canAssignTrade && (
                                      <button
                                        type="button"
                                        onClick={() => toggleSelectedBillItem(item.id, setSelectedItemIds)}
                                        aria-pressed={isSelected}
                                        aria-label={`${isSelected ? 'Deselect' : 'Select'} ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                                        className="flex justify-center rounded-app-sm p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-primary-400"
                                      >
                                        {isSelected ? <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-500" />}
                                      </button>
                                    )}
                                  </div>
                                </td>
                                <td className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono align-top pt-2">{getDisplayRef(item)}</td>
                                <td className="relative px-3 py-1.5 align-top">
                                  <button
                                    type="button"
                                    onClick={() => onOpenEditor(activeBill.id, section.id, item, undefined, page.id)}
                                    aria-label={`Open ${getItemAccessibilityLabel(item, getDisplayRef)} in editor`}
                                    className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
                                  >
                                    {item.type === 'PROVISIONAL_SUM' && <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                                    {item.type === 'PC_SUM' && <Banknote className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />}
                                    <div className="min-w-0 flex-1">
                                      {renderBillDescription(item.description, `leading-[1.25] py-0 ${getTextStyles(item.type)}`, getDescriptionInlineStyle(item.type))}
                                    </div>
                                  </button>
                                  <div className="absolute right-2 top-1.5 flex items-center justify-end text-[11px] opacity-100">
                                    <BillRowActionsMenu
                                      item={item}
                                      itemTypeLabel={getBillItemTypeLabel(item.type)}
                                      trades={trades}
                                      trade={trade}
                                      canAssignTrade={canAssignTrade}
                                      canMoveUp={idx > 0}
                                      canMoveDown={idx < pageItemsToRender.length - 1}
                                      onEdit={() => onOpenEditor(activeBill.id, section.id, item, undefined, page.id)}
                                      onAssignTrade={(tradeId) => onSingleItemTradeAssign(item.id, tradeId)}
                                      onMoveUp={() => onShiftBillItem(item.id, 'UP', section.id, page.id)}
                                      onMoveDown={() => onShiftBillItem(item.id, 'DOWN', section.id, page.id)}
                                      onDelete={() => onDeleteBillItem(section.id, item.id, page.id)}
                                    />
                                  </div>
                                </td>
                                <td className="px-3 py-1.5 text-right text-sm font-medium text-slate-600 dark:text-slate-400 align-top pt-2 font-mono tabular-nums">
                                  {isCostItem(item.type) ? (
                                    <InlineQuantityEditor
                                      item={item}
                                      onSave={(itemId, quantity) => onInlineQuantityUpdate(itemId, quantity, section.id, page.id)}
                                    />
                                  ) : ''}
                                </td>
                                <td className="px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 align-top text-center pt-2 truncate max-w-[3.5rem]" title={isCostItem(item.type) ? normalizeUnit(item.unit) : ''}>{isCostItem(item.type) ? normalizeUnit(item.unit) : ''}</td>
                                <td className="px-3 py-1.5 text-right text-sm font-medium text-slate-500 dark:text-slate-400 align-top pt-2 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.rate) : ''}</td>
                                <td className="px-3 py-1.5 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 align-top pt-2 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.total) : ''}</td>
                                <td className="px-3 py-1.5 align-top pt-1.5">
                                  {canAssignTrade ? (
                                    <div className="flex flex-col gap-1 items-start">
                                      <TradeAssignDropdown
                                        trades={trades}
                                        onSelect={(tradeId) => onSingleItemTradeAssign(item.id, tradeId)}
                                        label={getTradeAssignmentLabel(item, trade)}
                                        helperText={getTradeAssignmentHelperText(item, trade)}
                                        triggerClassName={trade
                                          ? `${getTradeColor(trade.id)} inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase`
                                          : 'inline-flex items-center gap-1 rounded border border-dashed border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-700 dark:border-amber-700 dark:bg-amber-950/20 dark:text-amber-300'}
                                      />
                                      {winnerName && <div className="bg-emerald-50 text-emerald-700 text-[8px] font-medium uppercase px-1.5 py-0.5 rounded border border-emerald-100 flex items-center gap-1 w-fit truncate max-w-full"><Award className="w-2.5 h-2.5" /> {winnerName}</div>}
                                    </div>
                                  ) : null}
                                </td>
                                <td className="px-3 py-1.5 text-center align-top pt-1.5">
                                  {canAssignTrade && (
                                    <div className={`h-full flex items-start justify-end transition-opacity ${isSelected || isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
                                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${trade ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300' : 'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300'}`}>
                                        {trade ? 'Assigned' : 'Unassigned'}
                                      </span>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className={tableFootClass}>
                          <tr>
                            <td colSpan={6} className={`px-4 py-2 text-right ${isCleanWorkspace ? 'text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400' : 'text-xs font-medium text-slate-500 dark:text-slate-400'}`}>Page total</td>
                            <td className={`px-4 py-2 text-right tabular-nums ${isCleanWorkspace ? 'text-base font-semibold text-slate-950 dark:text-slate-50' : 'text-sm font-semibold text-slate-900 dark:text-slate-100'}`}>{formatCurrency(pageTotal)}</td>
                            <td colSpan={2}></td>
                          </tr>
                        </tfoot>
                      </table>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
          <div ref={sectionScrollRef} className={`overflow-x-auto overflow-y-auto ${isCleanWorkspace ? 'max-h-[68vh]' : 'max-h-[65vh]'}`}>
            <div className="origin-top-left" style={tableScaleStyle}>
            <table className="w-full text-left border-collapse table-fixed">
              <thead className={tableHeadClass}>
                <tr className={tableHeadRowClass}>
                  <th className="px-3 py-2.5 w-9 text-center">Sel</th>
                  <th className="px-3 py-2.5 w-14 font-mono">Ref</th>
                  <th className="px-3 py-2.5">Description</th>
                  <th className="px-3 py-2.5 w-20 text-right tabular-nums">Qty</th>
                  <th className="px-3 py-2.5 w-14 text-center">Unit</th>
                  <th className="px-3 py-2.5 w-24 text-right tabular-nums">Rate</th>
                  <th className="px-3 py-2.5 w-24 text-right tabular-nums">Value</th>
                  <th className="px-3 py-2.5 w-28">Trade</th>
                  <th className="px-3 py-2.5 w-24 text-center">State</th>
                </tr>
              </thead>
              <tbody>
                {itemsToRender.length === 0 ? (
                  <tr>
                    <td colSpan={9} className={emptyTableRowClass}>
                      No items yet - use Add item to begin this section.
                    </td>
                  </tr>
                ) : itemsToRender.length >= VIRTUALIZE_ITEMS_THRESHOLD ? (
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
                    getRowInlineStyle={getRowInlineStyle}
                    getDescriptionInlineStyle={getDescriptionInlineStyle}
                    onOpenEditor={onOpenEditor}
                    onSingleItemTradeAssign={onSingleItemTradeAssign}
                    onDeleteBillItem={onDeleteBillItem}
                    onShiftBillItem={onShiftBillItem}
                    onInlineQuantityUpdate={onInlineQuantityUpdate}
                    onItemDragStart={onItemDragStart}
                    onPointerDragStart={onPointerDragStart}
                    onPointerDragHover={onPointerDragHover}
                    onItemDragOver={preventRowDragOver}
                    onItemDragEnd={onItemDragEnd}
                    onItemDrop={onItemDrop}
                    getDisplayRef={getDisplayRef}
                    pageId={undefined}
                    pointerDraggedItemState={pointerDraggedItemState}
                    pointerDropIndicatorState={pointerDropIndicatorState}
                  />
                ) : (
                  itemsToRender.map((item, idx) => {
                    const trade = trades.find(t => t.id === item.tradePackageId);
                    const isActive = activeItemId === item.id;
                    const isSelected = selectedItemIds.has(item.id);
                    const canAssignTrade = isCostItem(item.type);
                    const winnerName = trade?.winnerId ? trade.contractors.find(c => c.id === trade.winnerId)?.name : null;
                    const costRowIndex = itemsToRender.slice(0, idx + 1).filter(i => isCostItem(i.type)).length - 1;
                    return (
                      <tr
                        key={item.id}
                        data-bill-row-id={item.id}
                        data-bill-section-id={section.id}
                        className={`${getRowStyles(item.type, isActive, isSelected, canAssignTrade && !trade, isCostItem(item.type) ? costRowIndex : undefined)} ${pointerDraggedItemState?.itemId === item.id && pointerDraggedItemState.sectionId === section.id && !pointerDraggedItemState.pageId ? 'opacity-55 bg-primary-50/70 dark:bg-primary-900/20' : ''} ${pointerDropIndicatorState?.targetItemId === item.id && pointerDropIndicatorState.sectionId === section.id && !pointerDropIndicatorState.pageId ? (pointerDropIndicatorState.placement === 'before' ? 'border-t-2 border-t-primary-500' : 'border-b-2 border-b-primary-500') : ''}`}
                        style={getRowInlineStyle(item.type, isActive, isSelected)}
                        onDragOver={preventRowDragOver}
                        onDrop={(event) => onItemDrop(event, item.id, section.id, undefined)}
                        onMouseMove={(event) => onPointerDragHover(event, item.id, section.id, undefined)}
                      >
                        <td className="px-3 py-1.5 align-top text-center">
                          <div className={`flex flex-col items-center ${canAssignTrade ? 'gap-0.5' : 'gap-0'}`}>
                            <div draggable onMouseDown={(event) => onPointerDragStart(event, item.id, section.id, undefined)} onDragStart={(event) => onItemDragStart(event, item.id, section.id, undefined)} onDragEnd={onItemDragEnd} className="flex cursor-grab justify-center rounded-app-sm p-0.5 text-slate-300 transition hover:bg-slate-100 hover:text-slate-500 active:cursor-grabbing dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-slate-300" title="Drag to reorder item">
                              <GripVertical className="h-3.5 w-3.5" />
                            </div>
                            {canAssignTrade && (
                              <button
                                type="button"
                                onClick={() => toggleSelectedBillItem(item.id, setSelectedItemIds)}
                                aria-pressed={isSelected}
                                aria-label={`${isSelected ? 'Deselect' : 'Select'} ${getItemAccessibilityLabel(item, getDisplayRef)}`}
                                className="flex justify-center rounded-app-sm p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-slate-500 dark:hover:bg-surface-800 dark:hover:text-primary-400"
                              >
                                {isSelected ? <CheckSquare className="w-4 h-4 text-primary-600 dark:text-primary-400" /> : <Square className="w-4 h-4 text-slate-300 dark:text-slate-500" />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 font-mono align-top pt-2">
                          {getDisplayRef(item)}
                        </td>
                        <td className="relative px-3 py-1.5 align-top">
                          <button
                            type="button"
                            onClick={() => onOpenEditor(activeBill.id, section.id, item, undefined, undefined)}
                            aria-label={`Open ${getItemAccessibilityLabel(item, getDisplayRef)} in editor`}
                            className="flex w-full items-start gap-2 rounded-app-sm px-1 py-0 text-left transition hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-surface-800/80"
                          >
                            {item.type === 'PROVISIONAL_SUM' && <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />}
                            {item.type === 'PC_SUM' && <Banknote className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />}
                            <div className="min-w-0 flex-1">
                              {renderBillDescription(item.description, `leading-[1.25] py-0 ${getTextStyles(item.type)}`, getDescriptionInlineStyle(item.type))}
                            </div>
                          </button>
                          <div className="absolute right-2 top-1.5 flex items-center justify-end text-[11px] opacity-100">
                            <BillRowActionsMenu
                              item={item}
                              itemTypeLabel={getBillItemTypeLabel(item.type)}
                              trades={trades}
                              trade={trade}
                              canAssignTrade={canAssignTrade}
                              canMoveUp={idx > 0}
                              canMoveDown={idx < itemsToRender.length - 1}
                              onEdit={() => onOpenEditor(activeBill.id, section.id, item, undefined, undefined)}
                              onAssignTrade={(tradeId) => onSingleItemTradeAssign(item.id, tradeId)}
                              onMoveUp={() => onShiftBillItem(item.id, 'UP', section.id, undefined)}
                              onMoveDown={() => onShiftBillItem(item.id, 'DOWN', section.id, undefined)}
                              onDelete={() => onDeleteBillItem(section.id, item.id, undefined)}
                            />
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-right text-sm font-medium text-slate-600 dark:text-slate-400 align-top pt-2 font-mono tabular-nums">
                          {isCostItem(item.type) ? (
                            <InlineQuantityEditor
                              item={item}
                              onSave={(itemId, quantity) => onInlineQuantityUpdate(itemId, quantity, section.id, undefined)}
                            />
                          ) : ''}
                        </td>
                        <td className="px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 align-top text-center pt-2 truncate max-w-[3.5rem]" title={isCostItem(item.type) ? normalizeUnit(item.unit) : ''}>{isCostItem(item.type) ? normalizeUnit(item.unit) : ''}</td>
                        <td className="px-3 py-1.5 text-right text-sm font-medium text-slate-500 dark:text-slate-400 align-top pt-2 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.rate) : ''}</td>
                        <td className="px-3 py-1.5 text-right text-sm font-semibold text-slate-900 dark:text-slate-100 align-top pt-2 tabular-nums">{isCostItem(item.type) ? formatCurrency(item.total) : ''}</td>
                        <td className="px-3 py-1.5 align-top pt-1.5">
                          {canAssignTrade ? (
                            <div className="flex flex-col gap-1 items-start">
                              <TradeAssignDropdown
                                trades={trades}
                                onSelect={(tradeId) => onSingleItemTradeAssign(item.id, tradeId)}
                                label={getTradeAssignmentLabel(item, trade)}
                                helperText={getTradeAssignmentHelperText(item, trade)}
                                triggerClassName={trade
                                  ? `${getTradeColor(trade.id)} inline-flex max-w-full items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase`
                                  : 'inline-flex items-center gap-1 rounded border border-dashed border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-700 dark:border-amber-700 dark:bg-amber-950/20 dark:text-amber-300'}
                              />
                              {winnerName && <div className="bg-emerald-50 text-emerald-700 text-[8px] font-medium uppercase px-1.5 py-0.5 rounded border border-emerald-100 flex items-center gap-1 w-fit truncate max-w-full"><Award className="w-2.5 h-2.5" /> {winnerName}</div>}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-1.5 text-center align-top pt-1.5">
                          {canAssignTrade && (
                            <div className={`h-full flex items-start justify-end transition-opacity ${isSelected || isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'}`}>
                              <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${trade ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300' : 'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300'}`}>
                                {trade ? 'Assigned' : 'Unassigned'}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className={tableFootClass}>
                <tr>
                  <td colSpan={6} className={`px-4 py-2.5 text-right ${isCleanWorkspace ? 'text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400' : 'text-xs font-medium text-slate-500 dark:text-slate-400'}`}>Section total</td>
                  <td className={`px-4 py-2.5 text-right tabular-nums ${isCleanWorkspace ? 'text-base font-semibold text-slate-950 dark:text-slate-50' : 'text-sm font-semibold text-slate-900 dark:text-slate-100'}`}>{formatCurrency(sectionTotal)}</td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
            </div>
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
  onOpenImportLines?: () => void;
  onDeleteBillItem: (sectionId: string, itemId: string, pageId?: string | null) => void;
  onMoveBillItem: (draggedItemId: string, targetItemId: string, placement: 'before' | 'after', sectionId: string, pageId?: string | null) => void;
  onShiftBillItem: (itemId: string, direction: 'UP' | 'DOWN', sectionId: string, pageId?: string | null) => void;
  onInlineQuantityUpdate: (itemId: string, quantity: number, sectionId: string, pageId?: string | null) => void;
  onBatchAssign: (tradeId: string) => void;
  onSingleItemTradeAssign: (itemId: string, tradeId: string) => void;
  onBillTradeAssign?: (billId: string, tradeId: string) => void;
  onSectionTradeAssign: (billId: string, sectionId: string, tradeId: string) => void;
  onPageTradeAssign?: (billId: string, sectionId: string, pageId: string, tradeId: string) => void;
  onDeleteItem?: (sectionId: string, itemId: string) => void;
  activeItemId: string | null;
  onChangeTradeFilter: (tradeId: string) => void;
  onOpenTenderView?: () => void;
  onExportSection?: (section: BoQSection) => void;
  onSaveSectionAssembly?: (sectionId: string) => void;
  onDeleteSection?: (billId: string, sectionId: string) => void;
  onMoveSection?: (billId: string, sectionId: string, direction: 'UP' | 'DOWN') => void;
  onCopySection?: (billId: string, sectionId: string) => void;
  onCopyPage?: (billId: string, sectionId: string, pageId: string) => void;
  selectedSectionId?: string | null;
  jumpToSectionId?: string | null;
  jumpToPageId?: string | null;
  onJumpHandled?: () => void;
  onPageJumpHandled?: () => void;
  workspaceLayout?: BillWorkspaceLayout;
  workspaceZoom?: number;
  isWorkspaceMaximized?: boolean;
}

export const BillView = ({
  activeBill,
  activeProject,
  viewMode: legacyWorkspaceMode,
  selectedTradeFilter: _selectedTradeFilter,
  trades,
  selectedItemIds,
  setSelectedItemIds,
  onOpenEditor,
  onOpenPrompt,
  onOpenLibrary,
  onOpenImportLines,
  onDeleteBillItem,
  onMoveBillItem,
  onShiftBillItem,
  onInlineQuantityUpdate,
  onBatchAssign,
  onSingleItemTradeAssign,
  onBillTradeAssign,
  onSectionTradeAssign,
  onPageTradeAssign,
  onDeleteItem,
  activeItemId,
  onChangeTradeFilter: _onChangeTradeFilter,
  onOpenTenderView,
  onExportSection,
  onSaveSectionAssembly,
  onDeleteSection,
  onMoveSection,
  onCopySection,
  onCopyPage,
  selectedSectionId,
  jumpToSectionId,
  jumpToPageId,
  onJumpHandled,
  onPageJumpHandled,
  workspaceLayout = 'FOCUSED_SECTION',
  workspaceZoom = 100,
  isWorkspaceMaximized = false,
}: BillViewProps) => {
  const sectionCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pageCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [draggedItemState, setDraggedItemState] = useState<{ itemId: string; sectionId: string; pageId?: string | null } | null>(null);
  const draggedItemRef = useRef<{ itemId: string; sectionId: string; pageId?: string | null } | null>(null);
  const [pointerDraggedItemState, setPointerDraggedItemState] = useState<{ itemId: string; sectionId: string; pageId?: string | null } | null>(null);
  const [pointerDropIndicatorState, setPointerDropIndicatorState] = useState<{ targetItemId: string; sectionId: string; pageId?: string | null; placement: 'before' | 'after' } | null>(null);
  const pointerDropTargetRef = useRef<{ targetItemId: string; sectionId: string; pageId?: string | null; placement: 'before' | 'after' } | null>(null);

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
    if (!activeBill || !jumpToSectionId) return;
    focusSection(jumpToSectionId, onJumpHandled);
  }, [activeBill, jumpToSectionId, onJumpHandled]);

  useEffect(() => {
    if (!activeBill || !jumpToPageId) return;
    focusPage(jumpToPageId, onPageJumpHandled);
  }, [activeBill, jumpToPageId, onPageJumpHandled]);

  const handleItemDragStart = (event: React.DragEvent<HTMLElement>, itemId: string, sectionId: string, pageId?: string | null) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    const normalizedPageId = pageId || null;
    const payload = JSON.stringify({
      itemId,
      sectionId,
      pageId: normalizedPageId,
    });
    event.dataTransfer.setData('text/plain', payload);
    event.dataTransfer.setData('application/x-qs-bill-item', payload);
    draggedItemRef.current = { itemId, sectionId, pageId: normalizedPageId };
    setDraggedItemState({ itemId, sectionId, pageId: normalizedPageId });
  };

  const handlePointerDragStart = (event: React.MouseEvent<HTMLElement>, itemId: string, sectionId: string, pageId?: string | null) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const normalizedPageId = pageId || null;
    setPointerDraggedItemState({ itemId, sectionId, pageId: normalizedPageId });
    setPointerDropIndicatorState(null);
    pointerDropTargetRef.current = null;
  };

  const handlePointerDragHover = (
    event: React.MouseEvent<HTMLTableRowElement>,
    targetItemId: string,
    sectionId: string,
    pageId?: string | null,
  ) => {
    if (!pointerDraggedItemState || event.buttons !== 1) return;
    const normalizedPageId = pageId || null;
    if (
      pointerDraggedItemState.sectionId !== sectionId ||
      (pointerDraggedItemState.pageId || null) !== normalizedPageId ||
      pointerDraggedItemState.itemId === targetItemId
    ) {
      return;
    }
    const rowRect = event.currentTarget.getBoundingClientRect();
    const placement: 'before' | 'after' = event.clientY - rowRect.top < rowRect.height / 2 ? 'before' : 'after';
    pointerDropTargetRef.current = {
      targetItemId,
      sectionId,
      pageId: normalizedPageId,
      placement,
    };
    setPointerDropIndicatorState({
      targetItemId,
      sectionId,
      pageId: normalizedPageId,
      placement,
    });
  };

  const handleItemDragEnd = () => {
    window.setTimeout(() => {
      draggedItemRef.current = null;
      setDraggedItemState(null);
    }, 120);
  };

  useEffect(() => {
    if (!pointerDraggedItemState) return;

    const handlePointerMove = (event: MouseEvent) => {
      const row = (document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null)?.closest<HTMLTableRowElement>('[data-bill-row-id]');
      if (!row) {
        pointerDropTargetRef.current = null;
        setPointerDropIndicatorState(null);
        return;
      }

      const targetItemId = row.dataset.billRowId;
      const sectionId = row.dataset.billSectionId ?? '';
      const pageId = row.dataset.billPageId || null;
      if (!targetItemId) return;

      if (
        pointerDraggedItemState.sectionId !== sectionId ||
        (pointerDraggedItemState.pageId || null) !== pageId ||
        pointerDraggedItemState.itemId === targetItemId
      ) {
        pointerDropTargetRef.current = null;
        setPointerDropIndicatorState(null);
        return;
      }

      const rowRect = row.getBoundingClientRect();
      const placement: 'before' | 'after' = event.clientY - rowRect.top < rowRect.height / 2 ? 'before' : 'after';
      const dropTarget = { targetItemId, sectionId, pageId, placement };
      pointerDropTargetRef.current = dropTarget;
      setPointerDropIndicatorState(dropTarget);
    };

    const handlePointerRelease = () => {
      const dropTarget = pointerDropTargetRef.current;
      if (
        dropTarget &&
        (pointerDraggedItemState.pageId || null) === (dropTarget.pageId || null) &&
        pointerDraggedItemState.sectionId === dropTarget.sectionId &&
        pointerDraggedItemState.itemId !== dropTarget.targetItemId
      ) {
        onMoveBillItem(
          pointerDraggedItemState.itemId,
          dropTarget.targetItemId,
          dropTarget.placement,
          dropTarget.sectionId,
          dropTarget.pageId,
        );
      }
      pointerDropTargetRef.current = null;
      setPointerDropIndicatorState(null);
      setPointerDraggedItemState(null);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      pointerDropTargetRef.current = null;
      setPointerDropIndicatorState(null);
      setPointerDraggedItemState(null);
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerRelease);
    window.addEventListener('keydown', handleEscape);
    document.body.classList.add('cursor-grabbing');

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerRelease);
      window.removeEventListener('keydown', handleEscape);
      document.body.classList.remove('cursor-grabbing');
    };
  }, [onMoveBillItem, pointerDraggedItemState]);

  const handleItemDrop = (
    event: React.DragEvent<HTMLTableRowElement>,
    targetItemId: string,
    sectionId: string,
    pageId?: string | null,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    let dragState = draggedItemRef.current || draggedItemState;
    if (!dragState) {
      const rawPayload = event.dataTransfer.getData('application/x-qs-bill-item');
      const fallbackPayload = rawPayload || event.dataTransfer.getData('text/plain');
      if (fallbackPayload) {
        try {
          const parsed = JSON.parse(fallbackPayload) as { itemId?: string; sectionId?: string; pageId?: string | null };
          if (parsed.itemId && typeof parsed.sectionId === 'string') {
            dragState = {
              itemId: parsed.itemId,
              sectionId: parsed.sectionId,
              pageId: parsed.pageId || null,
            };
          }
        } catch {
          if (fallbackPayload) {
            dragState = {
              itemId: fallbackPayload,
              sectionId,
              pageId: pageId || null,
            };
          }
        }
      }
    }
    if (!dragState) return;
    if (dragState.sectionId !== sectionId || (dragState.pageId || null) !== (pageId || null)) {
      setDraggedItemState(null);
      return;
    }

    const rowRect = event.currentTarget.getBoundingClientRect();
    const placement: 'before' | 'after' = event.clientY - rowRect.top < rowRect.height / 2 ? 'before' : 'after';
    onMoveBillItem(dragState.itemId, targetItemId, placement, sectionId, pageId);
    draggedItemRef.current = null;
    setDraggedItemState(null);
  };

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

  const getRowStyles = (type: string, isActive: boolean, isSelected = false, isUnassigned = false, costRowIndex?: number) => {
    const customLineStyle = getBillLineStyleConfig(activeProject, type);
    const base = 'transition-colors border-b border-slate-100 group text-sm';
    if (isActive) return `${base} bg-primary-50/80 dark:bg-primary-900/20 border-l-2 border-l-primary-500`;
    if (isSelected && isUnassigned) return `${base} bg-primary-50/60 border-l-2 border-l-amber-400 dark:bg-primary-900/15`;
    if (isSelected) return `${base} bg-primary-50/60 border-l-2 border-l-primary-400 dark:bg-primary-900/15`;
    if (customLineStyle) {
      return `${base} hover:bg-slate-50/50`;
    }

    const stripe = isUnassigned
      ? 'bg-amber-50/20'
      : costRowIndex !== undefined && costRowIndex % 2 === 1
          ? 'bg-slate-50/50'
          : 'bg-white';
    return `${base} ${stripe} hover:bg-slate-50/70`;
  };

  const getTextStyles = (type: string) => {
    const customLineStyle = getBillLineStyleConfig(activeProject, type);
    if (customLineStyle) {
      const sizeClassMap = {
        xs: 'text-xs',
        sm: 'text-sm',
        base: 'text-base',
        lg: 'text-lg',
      } as const;
      const familyClassMap = {
        sans: 'font-sans',
        serif: 'font-serif',
        mono: 'font-mono',
      } as const;
      const indentClassMap: Record<BillLineStyleKey, string> = {
        GENERAL_HEADING: 'pl-3',
        MAJOR_HEADING: 'pl-3',
        SUB_SECTION: 'pl-5',
        COMMENT: 'pl-8',
        PROVISIONAL_SUM: 'pl-5',
        PC_SUM: 'pl-5',
      };
      return `${familyClassMap[customLineStyle.fontFamily]} ${sizeClassMap[customLineStyle.fontSize]} ${customLineStyle.bold ? 'font-semibold' : 'font-medium'} ${customLineStyle.italic ? 'italic' : ''} ${customLineStyle.underline ? 'underline underline-offset-4' : ''} ${customLineStyle.uppercase ? 'uppercase tracking-[0.08em]' : ''} ${indentClassMap[type as BillLineStyleKey] || 'pl-8'}`.trim();
    }
    return 'font-medium text-sm text-slate-700 pl-8';
  };

  const getRowInlineStyle = (type: string, isActive: boolean, isSelected = false): React.CSSProperties | undefined => {
    if (isActive || isSelected) return undefined;
    const customLineStyle = getBillLineStyleConfig(activeProject, type);
    if (!customLineStyle) return undefined;
    return {
      backgroundColor: customLineStyle.backgroundColor !== 'transparent' ? customLineStyle.backgroundColor : undefined,
    };
  };

  const getDescriptionInlineStyle = (type: string): React.CSSProperties | undefined => {
    const customLineStyle = getBillLineStyleConfig(activeProject, type);
    if (!customLineStyle) return undefined;
    return {
      color: customLineStyle.fontColor,
    };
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
  const billStatusDetail = pricedItems.length === 0
    ? 'Add priced items before assigning a bill-level trade package.'
    : unassignedItemsCount > 0
      ? `${unassignedItemsCount} priced item${unassignedItemsCount === 1 ? '' : 's'} still need a trade package in this bill.`
      : 'Every priced item in this bill is allocated and ready for tender review.';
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
  const workspaceVariant: 'guided' | 'clean' = legacyWorkspaceMode === 'trade' ? 'clean' : 'guided';
  const isCleanWorkspace = workspaceVariant === 'clean';
  const showWorkflowGuidance = activeProject?.showWorkflowGuidance !== false && !isCleanWorkspace;
  const showGuidancePanels = showWorkflowGuidance && !isWorkspaceMaximized;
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
        primaryLabel: 'Open tender analysis',
        primaryAction: () => onOpenTenderView?.(),
        secondaryLabel: 'Add section',
        secondaryAction: () => onOpenPrompt('ADD_SECTION'),
      };
    }

    if (tradeIdsInBill.length > 0 && invitedTradeCount === 0) {
      return {
        title: 'Invite contractors before tender analysis can do useful work',
        detail: `You have ${tradeIdsInBill.length} trade package${tradeIdsInBill.length === 1 ? '' : 's'} allocated, but none of them have invited contractors yet.`,
        primaryLabel: 'Open tender analysis',
        primaryAction: () => onOpenTenderView?.(),
        secondaryLabel: 'Open standards',
        secondaryAction: () => onOpenLibrary(true),
      };
    }

    if (tradeIdsInBill.length > 0 && returnedTradeCount === 0) {
      return {
        title: 'Tender setup is in place - now collect the first live returns',
        detail: `${invitedTradeCount} trade package${invitedTradeCount === 1 ? '' : 's'} already have invited contractors, but no submitted rates are recorded yet.`,
        primaryLabel: 'Open tender analysis',
        primaryAction: () => onOpenTenderView?.(),
        secondaryLabel: 'Add priced item',
        secondaryAction: () => onOpenEditor(activeBill.id, '', undefined, 'PRICED'),
      };
    }

    return {
      title: 'This bill is ready for tender comparison',
      detail: winnerCount > 0
        ? 'Tender returns are active and at least one winning commercial position has already been selected.'
        : 'Tender returns are now in play. Use tender analysis to compare contractors and lock a winning commercial position.',
      primaryLabel: 'Open tender analysis',
      primaryAction: () => onOpenTenderView?.(),
      secondaryLabel: 'Add priced item',
      secondaryAction: () => onOpenEditor(activeBill.id, '', undefined, 'PRICED'),
    };
  })();

  return (
    <div data-help-id="help-bill-table" className={`w-full mx-auto animate-in fade-in duration-300 ${isWorkspaceMaximized ? 'max-w-[98rem] px-3 sm:px-4 py-3 sm:py-4 pb-16' : isCleanWorkspace ? 'max-w-[96rem] px-5 sm:px-6 py-6 sm:py-7 pb-24' : 'max-w-[96rem] px-6 sm:px-8 py-8 sm:py-10 pb-28'}`}>
      {/* Bill title bar */}
      {!isWorkspaceMaximized && (
      <div className={`flex items-center justify-between border-b border-slate-200 dark:border-slate-700 ${isCleanWorkspace ? 'pb-3 mb-1.5' : 'pb-4 mb-2'}`}>
        <div className="group flex flex-1 items-center gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Bill workspace</div>
            <h2 className={`${isCleanWorkspace ? 'mt-1 text-[1.15rem]' : 'mt-1 text-xl'} font-semibold tracking-tight text-slate-900 dark:text-slate-100`}>
              {activeBill.name}
            </h2>
          </div>
        <button
          onClick={() => onOpenPrompt('RENAME_BILL', activeBill)}
          className="p-1.5 text-slate-400 hover:text-primary-500 dark:hover:text-primary-400 opacity-0 group-hover:opacity-100 transition-all rounded-app-sm"
          aria-label="Rename bill"
        >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          {onOpenImportLines && (
            <button
              type="button"
              onClick={onOpenImportLines}
              className="workspace-secondary-btn px-3 py-2 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              Import lines
            </button>
          )}
          {activeBill && onBillTradeAssign && pricedItems.length > 0 && (
            <TradeAssignDropdown
              trades={trades}
              onSelect={(tradeId: string) => onBillTradeAssign(activeBill.id, tradeId)}
              label="Bill trade"
              selectionCount={pricedItems.length}
              helperText={billStatusDetail}
              onCreateTrade={() => onOpenPrompt('CREATE_TRADE')}
            />
          )}
          {activeBill.sections.length === 0 && (
            <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, '', undefined, type)} />
          )}
        </div>
      </div>
      )}

      {!isWorkspaceMaximized && (isCleanWorkspace ? (
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-slate-200/80 pb-2 text-[11px] dark:border-slate-700/80">
          <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
            {selectedSection && workspaceLayout === 'FOCUSED_SECTION' && activeBill.sections.length > 1 && (
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Section {activeBill.sections.findIndex((section) => section.id === selectedSection.id) + 1} of {activeBill.sections.length}
              </span>
            )}
            <span>{activeBill.sections.length} section{activeBill.sections.length === 1 ? '' : 's'}</span>
          </div>
        </div>
      ) : (
        <div className="rounded-app-lg border border-slate-200/80 bg-white/90 px-4 py-3 shadow-sm dark:border-slate-700 dark:bg-surface-900/92">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
                Current workspace
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-950 dark:text-slate-50">
                {workspaceModeLabel}
              </div>
              <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500 dark:text-slate-400">
                {workspaceModeDetail}
              </p>
            </div>
            {selectedSection && workspaceLayout === 'FOCUSED_SECTION' && activeBill.sections.length > 1 && (
              <div className="rounded-app border border-slate-200 bg-surface px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-300">
                Section {activeBill.sections.findIndex((section) => section.id === selectedSection.id) + 1} of {activeBill.sections.length}
              </div>
            )}
          </div>
        </div>
      ))}
      <div
        className={`${isWorkspaceMaximized ? 'space-y-4' : isCleanWorkspace ? 'space-y-6' : 'space-y-10'} min-w-0`}
      >

      {showGuidancePanels && (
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
      )}

      {showGuidancePanels && tradeIdsInBill.length > 0 && unassignedItemsCount === 0 && (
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
          {!isCleanWorkspace && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Add items directly to this bill, or add a section (optional) to group them.
            </p>
          )}
          {(activeBill.items || []).length === 0 ? (
            isCleanWorkspace ? (
              <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-white/92 dark:bg-surface-900/95 shadow-card px-6 py-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                      Empty bill
                    </div>
                    <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Add the first item or section to begin working.
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <ItemTypeDropdown onSelect={(type) => onOpenEditor(activeBill.id, '', undefined, type)} />
                  </div>
                </div>
              </div>
            ) : (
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
            )
          ) : (
            <BillSectionCard
              key="bill-items"
              section={{ id: '', name: 'Items', items: activeBill.items || [] }}
              sectionIndex={0}
              activeBill={activeBill}
              viewMode={legacyWorkspaceMode}
              selectedTradeFilter={_selectedTradeFilter}
              trades={trades}
              selectedItemIds={selectedItemIds}
              setSelectedItemIds={setSelectedItemIds}
              activeItemId={activeItemId}
              onOpenEditor={(billId, sectionId, item, type) => onOpenEditor(billId, sectionId, item, type, undefined)}
              onOpenPrompt={onOpenPrompt}
              onOpenLibrary={onOpenLibrary}
              onSingleItemTradeAssign={onSingleItemTradeAssign}
              onSectionTradeAssign={onSectionTradeAssign}
                onDeleteBillItem={(_, itemId) => onDeleteBillItem('', itemId)}
                onMoveBillItem={(draggedItemId, targetItemId, placement) => onMoveBillItem(draggedItemId, targetItemId, placement, '')}
                onShiftBillItem={(itemId, direction) => onShiftBillItem(itemId, direction, '')}
                onInlineQuantityUpdate={(itemId, quantity) => onInlineQuantityUpdate(itemId, quantity, '')}
                onItemDragStart={(event, itemId) => handleItemDragStart(event, itemId, '', undefined)}
                onPointerDragStart={(event, itemId) => handlePointerDragStart(event, itemId, '', undefined)}
                  onPointerDragHover={(event, targetItemId) => handlePointerDragHover(event, targetItemId, '', undefined)}
                  onItemDragEnd={handleItemDragEnd}
                  onItemDrop={(event, targetItemId) => handleItemDrop(event, targetItemId, '', undefined)}
                pointerDraggedItemState={pointerDraggedItemState}
                pointerDropIndicatorState={pointerDropIndicatorState}
                isCostItem={isCostItem}
                getRowStyles={getRowStyles}
                getTextStyles={getTextStyles}
                getRowInlineStyle={getRowInlineStyle}
                getDescriptionInlineStyle={getDescriptionInlineStyle}
                getDisplayRef={getDisplayRef}
              isCollapsed={false}
              onToggleCollapse={() => {}}
              isBillLevel
              pageCardRefs={pageCardRefs}
              isCleanWorkspace={isCleanWorkspace}
              isWorkspaceMaximized={isWorkspaceMaximized}
              workspaceZoom={workspaceZoom}
            />
          )}
        </div>
      ) : (
        <div className={`${isWorkspaceMaximized ? 'space-y-4' : 'space-y-8'} min-w-0`}>
            {!isWorkspaceMaximized && !isCleanWorkspace && selectedSection && workspaceLayout === 'FOCUSED_SECTION' && activeBill.sections.length > 1 && (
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
                  viewMode={legacyWorkspaceMode}
                  selectedTradeFilter={_selectedTradeFilter}
                  trades={trades}
                  selectedItemIds={selectedItemIds}
                  setSelectedItemIds={setSelectedItemIds}
                  activeItemId={activeItemId}
                  onOpenEditor={onOpenEditor}
                  onOpenPrompt={onOpenPrompt}
                  onOpenLibrary={onOpenLibrary}
                  onSingleItemTradeAssign={onSingleItemTradeAssign}
                  onSectionTradeAssign={onSectionTradeAssign}
                    onDeleteBillItem={onDeleteBillItem}
                    onMoveBillItem={onMoveBillItem}
                    onShiftBillItem={onShiftBillItem}
                    onInlineQuantityUpdate={onInlineQuantityUpdate}
                    onItemDragStart={handleItemDragStart}
                    onPointerDragStart={handlePointerDragStart}
                      onPointerDragHover={handlePointerDragHover}
                      onItemDragEnd={handleItemDragEnd}
                      onItemDrop={handleItemDrop}
                    pointerDraggedItemState={pointerDraggedItemState}
                    pointerDropIndicatorState={pointerDropIndicatorState}
                    isCostItem={isCostItem}
                    getRowStyles={getRowStyles}
                    getTextStyles={getTextStyles}
                    getRowInlineStyle={getRowInlineStyle}
                    getDescriptionInlineStyle={getDescriptionInlineStyle}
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
                  onCopySection={
                    onCopySection ? () => onCopySection(activeBill.id, section.id) : undefined
                  }
                  pageCardRefs={pageCardRefs}
                  isCleanWorkspace={isCleanWorkspace}
                  isWorkspaceMaximized={isWorkspaceMaximized}
                  workspaceZoom={workspaceZoom}
                  onCopyPage={onCopyPage}
                />
              </div>
            );})}
        </div>
      )}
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

