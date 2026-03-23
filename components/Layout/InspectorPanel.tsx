import React from 'react';
import { X, ExternalLink, Tag, Calculator } from 'lucide-react';
import { UnitType } from '../../types';
import type { BoQItem, TradePackage } from '../../types';
import { formatCurrency } from '../../utils/formatting';
import { safeMul } from '../../utils/calculations';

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
  onSave: () => void;
  onClose: () => void;
  onOpenFullEditor: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  config,
  contextTitle,
  contextDetail,
  formData,
  setFormData,
  trades,
  onSave,
  onClose,
  onOpenFullEditor,
}) => {
  const isPriced = ['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(formData.type || config.item?.type || '');
  const total = safeMul(formData.quantity, formData.rate);

  return (
    <aside className="w-[380px] shrink-0 flex flex-col bg-surface/92 dark:bg-surface-900/94 border-l border-slate-200/80 dark:border-slate-700/80 z-20 backdrop-blur-xl shadow-[-18px_0_40px_-30px_rgba(15,23,42,0.35)]">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 shrink-0 bg-surface-muted/40 dark:bg-surface-800/65">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-100 dark:border-primary-900/60 bg-primary-50 dark:bg-primary-900/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">
              <Calculator className="w-3 h-3" />
              Quick inspector
            </div>
            <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {config.item ? (config.item.reference || 'Selected item') : 'New item'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Review the essentials here, or open the full editor for dimensions and market research.
            </p>
            {(contextTitle || contextDetail) && (
              <div className="mt-3 rounded-app border border-slate-200/80 bg-white/80 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-surface-900/80 dark:text-slate-300">
                {contextTitle && <div className="font-semibold text-slate-800 dark:text-slate-100">{contextTitle}</div>}
                {contextDetail && <div className="mt-1 text-slate-500 dark:text-slate-400">{contextDetail}</div>}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-app-sm hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            aria-label="Close inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-5 min-h-0 bg-surface-50/70 dark:bg-surface-950/60">
        <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4">
          <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-2">
            Description
          </label>
          <textarea
            aria-label="Item description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="w-full min-h-[132px] px-3 py-3 text-sm border border-slate-200 dark:border-slate-600 rounded-app resize-y bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            placeholder="Describe the work item..."
          />
        </div>

        {isPriced && (
          <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/50 dark:bg-surface-800/70 px-3 py-3">
                <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Unit</div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{formData.unit || 'None'}</div>
              </div>
              <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/50 dark:bg-surface-800/70 px-3 py-3">
                <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Quantity</div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formData.quantity.toFixed(3)}</div>
              </div>
              <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/50 dark:bg-surface-800/70 px-3 py-3">
                <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Total</div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatCurrency(total)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-2">Unit</label>
                <select
                  aria-label="Unit"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                >
                  {Object.values(UnitType).map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-2">Quantity</label>
                <input
                  type="number"
                  step="0.001"
                  aria-label="Quantity"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app font-mono bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-2">Rate (GBP)</label>
              <input
                type="number"
                step="0.01"
                aria-label="Rate in GBP"
                value={formData.rate}
                onChange={(e) => setFormData({ ...formData, rate: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app font-mono bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>
          </div>
        )}

        <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4">
          <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 block mb-2">
            <span className="inline-flex items-center gap-1.5">
              <Tag className="w-3 h-3" />
              Trade package
            </span>
          </label>
          <select
            aria-label="Trade package"
            value={formData.tradePackageId}
            onChange={(e) => setFormData({ ...formData, tradePackageId: e.target.value })}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 dark:border-slate-600 rounded-app bg-surface dark:bg-surface-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
          >
            <option value="">- None -</option>
            {trades.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenFullEditor}
          className="w-full flex items-center justify-between rounded-app-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-surface-900 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-primary-200 dark:hover:border-primary-900/60 hover:bg-slate-50 dark:hover:bg-surface-800 transition-colors"
        >
          <span>Open full editor for dimensions and market research</span>
          <ExternalLink className="w-4 h-4 shrink-0 text-primary-600 dark:text-primary-400" />
        </button>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex gap-2 shrink-0 bg-surface/90 dark:bg-surface-900/95">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-app hover:bg-slate-200 dark:hover:bg-slate-600"
        >
          Close
        </button>
        <button
          type="button"
          onClick={onSave}
          className="flex-1 px-3 py-2.5 text-sm font-medium text-white bg-primary-600 dark:bg-primary-500 rounded-app hover:bg-primary-700 dark:hover:bg-primary-600 shadow-app"
        >
          Apply
        </button>
      </div>
    </aside>
  );
};
