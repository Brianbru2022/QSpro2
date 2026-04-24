import React from 'react';
import { X, ExternalLink, Tag, Calculator, ChevronLeft, ChevronRight, Expand, Bold, Underline, Palette, List } from 'lucide-react';
import { UnitType } from '../../types';
import type { BoQItem, TradePackage } from '../../types';
import { formatCurrency } from '../../utils/formatting';
import { normalizeUnit } from '../../utils/formatting';
import { safeMul } from '../../utils/calculations';
import { looksLikeRichText, stripRichText } from '../../utils/richText';
import { useSpellcheckPreference } from '../../hooks/useSpellcheckPreference';
import { useHelpContext } from '../../hooks/useHelpContext';
import { useAppContextOptional } from '../../contexts/AppContext';
import { HelpButton } from '../Help/HelpButton';

interface InspectorPanelProps {
  config: { item?: BoQItem | null; type?: string };
  contextTitle?: string;
  contextDetail?: string;
  formData: {
    description: string;
    unit: string;
    quantity: number;
    rate: number;
    reference: string;
    tradePackageId: string;
    type: string;
  };
  setFormData: (data: any) => void;
  trades: TradePackage[];
  onClose: () => void;
  onOpenFullEditor: () => void;
  onPreviousItem?: () => void;
  onNextItem?: () => void;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
  itemPositionLabel?: string;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  config,
  contextTitle: _contextTitle,
  contextDetail: _contextDetail,
  formData,
  setFormData,
  trades,
  onClose,
  onOpenFullEditor,
  onPreviousItem,
  onNextItem,
  canGoPrevious = false,
  canGoNext = false,
  itemPositionLabel,
}) => {
  const [isDescriptionEditorOpen, setIsDescriptionEditorOpen] = React.useState(false);
  const app = useAppContextOptional();
  useHelpContext('INSPECTOR');
  const { preference: spellcheckPreference } = useSpellcheckPreference();
  const isPriced = ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(formData.type || config.item?.type || '');
  const total = safeMul(formData.quantity, formData.rate);
  const activeTrade = trades.find((trade) => trade.id === formData.tradePackageId);
  const tradeSummaryLabel = activeTrade ? activeTrade.name : 'Unassigned';
  const itemType = (config.item?.type || formData.type || 'PRICED') as string;
  const itemTypeLabel = itemType === 'GENERAL_HEADING'
    ? 'General heading'
    : itemType === 'MAJOR_HEADING'
      ? 'Major heading'
      : itemType === 'SUB_SECTION'
        ? 'Sub heading'
        : itemType === 'COMMENT'
          ? 'Comment'
          : itemType === 'PROVISIONAL_SUM'
            ? 'Provisional sum'
            : itemType === 'PC_SUM'
              ? 'Prime cost sum'
              : 'Priced item';
  const tradeSummaryTone = activeTrade
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300'
    : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300';
  const editableDescription = looksLikeRichText(formData.description)
    ? stripRichText(formData.description)
    : formData.description;
  const handleNumericFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    event.currentTarget.select();
  };

  return (
    <>
    <aside data-help-id="help-inspector-panel" className="z-20 h-full max-h-full w-[380px] shrink-0 overflow-hidden border-l border-slate-200/80 bg-surface/92 shadow-[-18px_0_40px_-30px_rgba(15,23,42,0.35)] dark:border-slate-700/80 dark:bg-surface-900/94">
      <div className="flex h-full min-h-0 flex-col">
      <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 shrink-0 bg-surface-muted/40 dark:bg-surface-800/65">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-100 dark:border-primary-900/60 bg-primary-50 dark:bg-primary-900/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">
              <Calculator className="w-3 h-3" />
              Quick inspector
            </div>
            <h2 className="mt-2.5 text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {config.item ? (config.item.reference || 'Selected item') : 'New item'}
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full border border-primary-100 bg-primary-50 px-2.5 py-1 font-medium text-primary-700 dark:border-primary-900/60 dark:bg-primary-900/25 dark:text-primary-300">
                Selected row
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                {itemTypeLabel}
              </span>
              {itemPositionLabel && (
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300">
                  {itemPositionLabel}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <HelpButton compact onClick={() => app?.openHelp('INSPECTOR')} />
            <button
              type="button"
              onClick={onOpenFullEditor}
              title="Open the detailed editor for dimensions, AI tools, and market research"
              className="workspace-primary-btn px-3 py-2 text-xs"
            >
              <span>Full editor</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-app-sm hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              aria-label="Close inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {(canGoPrevious || canGoNext) && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-app border border-slate-200/80 bg-white/80 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-surface-900/80 dark:text-slate-300">
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-100">Item navigation</div>
              <div className="mt-0.5 text-slate-500 dark:text-slate-400">Arrow up/down outside fields.</div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onPreviousItem} disabled={!canGoPrevious} className="workspace-secondary-btn px-3 py-1.5 text-xs disabled:opacity-50">
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button type="button" onClick={onNextItem} disabled={!canGoNext} className="workspace-secondary-btn px-3 py-1.5 text-xs disabled:opacity-50">
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4 bg-surface-50/70 dark:bg-surface-950/60">
        <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Description</div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{itemTypeLabel}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDescriptionEditorOpen(true)}
                title="Open a larger description editor"
                className="workspace-icon-btn"
              >
                <Expand className="w-4 h-4" />
              </button>
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${tradeSummaryTone}`}>
                {tradeSummaryLabel}
              </span>
            </div>
          </div>
          <textarea
            aria-label="Item description"
            value={editableDescription}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            spellCheck={spellcheckPreference.enabled}
            lang={spellcheckPreference.language}
            className="w-full min-h-[108px] px-3 py-3 text-sm border border-slate-200 dark:border-slate-600 rounded-app resize-y bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            placeholder="Describe the work item..."
          />
        </div>

        <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block">
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="w-3 h-3" />
                  Trade assignment
                </span>
              </label>
            </div>
            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${tradeSummaryTone}`}>
              {activeTrade ? 'Assigned' : 'Unassigned'}
            </span>
          </div>
          <select
            aria-label="Trade package"
            value={formData.tradePackageId}
            onChange={(e) => setFormData({ ...formData, tradePackageId: e.target.value })}
            className="mt-2 w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
          >
            <option value="">- None -</option>
            {trades.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        {isPriced && (
          <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Measurement and pricing</div>
              <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/40 dark:bg-surface-800/60 px-2.5 py-1.5">
                <div className="text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Total</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatCurrency(total)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/40 dark:bg-surface-800/60 px-3 py-2">
                <div className="text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Unit</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{normalizeUnit(formData.unit) || 'None'}</div>
              </div>
              <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/40 dark:bg-surface-800/60 px-3 py-2">
                <div className="text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Quantity</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formData.quantity.toFixed(3)}</div>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-[0.92fr_0.92fr_1.16fr]">
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-1">Unit</label>
                <select
                  aria-label="Unit"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                >
                  {Object.values(UnitType).map((u) => (
                    <option key={u} value={u}>{normalizeUnit(u)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-1">Quantity</label>
                <input
                  type="number"
                  step="0.001"
                  aria-label="Quantity"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 0 })}
                  onFocus={handleNumericFocus}
                  onWheel={(event) => event.currentTarget.blur()}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app font-mono bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-1">Rate (GBP)</label>
                <input
                  type="number"
                  step="0.01"
                  aria-label="Rate in GBP"
                  value={formData.rate}
                  onChange={(e) => setFormData({ ...formData, rate: parseFloat(e.target.value) || 0 })}
                  onFocus={handleNumericFocus}
                  onWheel={(event) => event.currentTarget.blur()}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app font-mono bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>
            </div>
          </div>
        )}

      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 shrink-0 bg-surface/90 dark:bg-surface-900/95">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Live changes are applied to the selected row automatically.
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-app hover:bg-slate-200 dark:hover:bg-slate-600"
        >
          Close
        </button>
      </div>
      </div>
    </aside>
    {isDescriptionEditorOpen && (
      <RichDescriptionEditor
        value={formData.description}
        onClose={() => setIsDescriptionEditorOpen(false)}
        onSave={(value) => {
          setFormData({ ...formData, description: value });
          setIsDescriptionEditorOpen(false);
        }}
      />
    )}
    </>
  );
};

const COLOR_OPTIONS = [
  { label: 'Default', value: '#0f172a' },
  { label: 'Blue', value: '#1d4ed8' },
  { label: 'Green', value: '#047857' },
  { label: 'Amber', value: '#b45309' },
  { label: 'Red', value: '#b91c1c' },
  { label: 'Purple', value: '#7c3aed' },
];

function applyEditorCommand(command: string, value?: string) {
  globalThis.document?.execCommand(command, false, value);
}

const RichDescriptionEditor: React.FC<{
  value: string;
  onClose: () => void;
  onSave: (value: string) => void;
}> = ({ value, onClose, onSave }) => {
  const editorRef = React.useRef<HTMLDivElement | null>(null);
  const [html, setHtml] = React.useState(value || '');
  const { preference: spellcheckPreference } = useSpellcheckPreference();

  React.useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = value || '';
  }, [value]);

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/65 p-4 dark:bg-black/75">
      <div className="w-full max-w-3xl rounded-app-lg border border-slate-300 bg-white shadow-[0_28px_72px_-24px_rgba(15,23,42,0.5)] dark:border-slate-700 dark:bg-surface-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Description editor</div>
            <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Long-form item description</div>
          </div>
          <button type="button" onClick={onClose} className="workspace-secondary-btn px-3 py-2 text-xs">
            <X className="w-4 h-4" />
            Close
          </button>
        </div>
        <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => applyEditorCommand('bold')} className="workspace-secondary-btn px-3 py-1.5 text-xs"><Bold className="w-3.5 h-3.5" />Bold</button>
            <button type="button" onClick={() => applyEditorCommand('underline')} className="workspace-secondary-btn px-3 py-1.5 text-xs"><Underline className="w-3.5 h-3.5" />Underline</button>
            <button type="button" onClick={() => applyEditorCommand('insertUnorderedList')} className="workspace-secondary-btn px-3 py-1.5 text-xs"><List className="w-3.5 h-3.5" />Bullets</button>
            <div className="flex items-center gap-2 rounded-app border border-slate-200 px-2 py-1.5 dark:border-slate-700">
              <Palette className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              {COLOR_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  title={option.label}
                  onClick={() => applyEditorCommand('foreColor', option.value)}
                  className="h-4 w-4 rounded-full border border-slate-200 dark:border-slate-700"
                  style={{ backgroundColor: option.value }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="p-5">
          <div
            ref={editorRef}
            contentEditable
            spellCheck={spellcheckPreference.enabled}
            lang={spellcheckPreference.language}
            suppressContentEditableWarning
            onInput={(e) => setHtml((e.target as HTMLDivElement).innerHTML)}
            className="min-h-[320px] rounded-app border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-900 outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 dark:border-slate-700 dark:bg-surface-950 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-5 py-4 dark:border-slate-700">
          <button type="button" onClick={onClose} className="workspace-secondary-btn px-4 py-2 text-xs">Cancel</button>
          <button type="button" onClick={() => onSave(html)} className="workspace-primary-btn px-4 py-2 text-xs">Apply description</button>
        </div>
      </div>
    </div>
  );
};
