import React, { useState } from 'react';
import { ArrowLeft, Briefcase, Upload, Download, X, Plus, Trash2, Building, Phone, Mail, User, ShieldCheck, MapPin, AlertTriangle, AlertOctagon, FileSpreadsheet } from 'lucide-react';
import { TradePackage, Contractor, ContractorRating, TenderTradeStatus, TenderResponseState } from '../../types';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useModalFocus } from '../../hooks/useModalFocus';
import { useHelpContext } from '../../hooks/useHelpContext';
import { useAppContextOptional } from '../../contexts/AppContext';
import { HelpButton } from '../Help/HelpButton';

interface ContractorModalProps {
  contractor: Contractor;
  onSave: (c: Contractor) => void;
  onDelete: () => void;
  onClose: () => void;
}

const ContractorModal: React.FC<ContractorModalProps> = ({ contractor, onSave, onDelete, onClose }) => {
  const [formData, setFormData] = useState<Contractor>({ ...contractor });
  const { contentRef, contentProps } = useModalFocus(true, onClose);

  const ratings: { value: ContractorRating; color: string; icon: any; label: string }[] = [
    { value: 'GREEN', color: 'bg-emerald-500', icon: ShieldCheck, label: 'Approved' },
    { value: 'YELLOW', color: 'bg-yellow-400', icon: AlertTriangle, label: 'Minor Issues' },
    { value: 'ORANGE', color: 'bg-orange-500', icon: AlertTriangle, label: 'Warning' },
    { value: 'RED', color: 'bg-red-500', icon: AlertOctagon, label: 'Do Not Use' },
  ];

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-md animate-in zoom-in-95 dark:bg-black/60">
      <div ref={contentRef} {...contentProps} aria-labelledby="contractor-modal-title" className="workspace-shell flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 py-5 dark:border-slate-700/80 dark:bg-surface-900/95">
          <div className="flex items-center gap-4">
            <div className="rounded-app bg-slate-100 p-3 dark:bg-surface-800"><Building className="h-6 w-6 text-slate-700 dark:text-slate-300" /></div>
            <div>
              <h2 id="contractor-modal-title" className="text-xl font-semibold text-slate-900 dark:text-slate-100">Contractor details</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Edit information</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close contractor details" className="workspace-secondary-btn px-3 py-2 text-xs">
            <X className="h-4 w-4" />
            Close
          </button>
        </div>

        <div className="flex-1 space-y-8 overflow-y-auto p-8">
          <div className="grid grid-cols-2 gap-6">
            <div className="col-span-2">
              <label className="mb-2 block text-xs font-medium text-slate-500 dark:text-slate-400">Company Name</label>
              <input aria-label="Company name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="workspace-input text-base" placeholder="e.g. ABC Construction Ltd" />
            </div>
            <div className="col-span-2">
              <label className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"><MapPin className="h-3 w-3" /> Address</label>
              <textarea aria-label="Registered office address" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} className="workspace-input min-h-[80px]" placeholder="Registered office address..." />
            </div>
            <div>
              <label className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"><Mail className="h-3 w-3" /> Email</label>
              <input aria-label="Email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="workspace-input" placeholder="info@abc.co.uk" />
            </div>
            <div>
              <label className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"><Phone className="h-3 w-3" /> Phone</label>
              <input aria-label="Phone" value={formData.phone || ''} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="workspace-input" placeholder="+44 20 1234 5678" />
            </div>
          </div>

          <div className="h-px w-full bg-slate-200 dark:bg-slate-700" />

          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"><User className="h-3 w-3" /> Point of Contact</label>
              <input aria-label="Point of contact" value={formData.pointOfContact || ''} onChange={e => setFormData({ ...formData, pointOfContact: e.target.value })} className="workspace-input" placeholder="e.g. John Smith (Director)" />
            </div>
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500 dark:text-slate-400">Company Reg No.</label>
              <input aria-label="Company registration number" value={formData.companyReg || ''} onChange={e => setFormData({ ...formData, companyReg: e.target.value })} className="workspace-input" placeholder="XXXXXXXX" />
            </div>
          </div>

          <div className="workspace-sidebar p-6">
            <label className="mb-4 block text-xs font-medium text-slate-500 dark:text-slate-400">Contractor Rating Status</label>
            <div className="flex gap-4">
              {ratings.map((r) => (
                <button
                  type="button"
                  key={r.value}
                  onClick={() => setFormData({ ...formData, rating: r.value })}
                  aria-pressed={formData.rating === r.value}
                  aria-label={`Set contractor rating to ${r.label}`}
                  className={`flex-1 rounded-app border-2 py-4 transition-all ${formData.rating === r.value ? 'border-primary-500 bg-surface shadow-app dark:border-primary-400 dark:bg-surface-900' : 'border-transparent bg-surface-muted/50 opacity-60 hover:bg-surface hover:opacity-100 dark:bg-surface-800/50 dark:hover:bg-surface-900/50'}`}
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full ${r.color} text-white shadow-sm`}>
                      <r.icon className="h-4 w-4" />
                    </div>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{r.label}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-200/80 bg-white/90 p-4 dark:border-slate-700/80 dark:bg-surface-900/95">
          <button type="button" onClick={onDelete} className="flex items-center gap-2 rounded-app-sm px-4 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20">
            <Trash2 className="h-4 w-4" /> Delete
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="workspace-secondary-btn">Cancel</button>
            <button type="button" onClick={() => onSave(formData)} className="workspace-primary-btn px-5 py-2">Save changes</button>
          </div>
        </div>
      </div>
    </div>
  );
};

const workspaceMetaChipClass = 'rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300';
const workspaceEmptyStateClass = 'flex max-w-xl flex-col items-center justify-center rounded-app-xl border border-dashed border-slate-300 bg-white/70 px-8 py-14 text-center dark:border-slate-700 dark:bg-surface-900/70';

export const TradesWindow: React.FC<{
  trades: TradePackage[];
  setTrades: React.Dispatch<React.SetStateAction<TradePackage[]>>;
  tenderTradeStatus?: Record<string, TenderTradeStatus>;
  onClose: () => void;
  onNewTrade: () => void;
  onAddContractor: (tradeId: string) => void;
  onOpenTenderView?: () => void;
  onExport: () => void;
  onImport: () => void;
  onExportTradeBoQ?: (trade: TradePackage) => void | Promise<void>;
  onExportBlankTender?: (trade: TradePackage) => void | Promise<void>;
  onExportTenderSheets?: (trade: TradePackage) => void | Promise<void>;
}> = ({ trades, setTrades, tenderTradeStatus, onClose, onNewTrade, onAddContractor, onOpenTenderView, onExport, onImport, onExportTradeBoQ, onExportBlankTender, onExportTenderSheets }) => {
  const { askConfirm } = useConfirm();
  const app = useAppContextOptional();
  useHelpContext('TRADES');
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [editingContractor, setEditingContractor] = useState<Contractor | null>(null);
  const [tradeFilter, setTradeFilter] = useState<string>('');

  const selectedTrade = trades.find((t: any) => t.id === selectedTradeId);

  const handleUpdateContractor = (updated: Contractor) => {
    if (!selectedTradeId) return;

    setTrades((prev: TradePackage[]) => prev.map(t => {
      if (t.id !== selectedTradeId) return t;
      return {
        ...t,
        contractors: t.contractors.map(c => c.id === updated.id ? updated : c)
      };
    }));
    setEditingContractor(null);
  };

  const handleDeleteContractor = async (id: string) => {
    const ok = await askConfirm({
      title: 'Delete contractor',
      message: 'Are you sure you want to delete this contractor?',
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      variant: 'danger',
    });
    if (!ok || !selectedTradeId) return;

    setTrades((prev: TradePackage[]) => prev.map(t => {
      if (t.id !== selectedTradeId) return t;
      return {
        ...t,
        contractors: t.contractors.filter(c => c.id !== id)
      };
    }));
    setEditingContractor(null);
  };

  const getRatingColor = (rating?: ContractorRating) => {
    switch (rating) {
      case 'GREEN': return 'border-emerald-400 bg-emerald-50/10';
      case 'YELLOW': return 'border-yellow-400 bg-yellow-50/10';
      case 'ORANGE': return 'border-orange-400 bg-orange-50/10';
      case 'RED': return 'border-red-400 bg-red-50/10';
      default: return 'border-slate-100 dark:border-slate-700';
    }
  };

  const getRatingBadge = (rating?: ContractorRating) => {
    switch (rating) {
      case 'GREEN': return <span className="flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[9px] font-black uppercase text-emerald-700"><ShieldCheck className="h-3 w-3" /> Approved</span>;
      case 'YELLOW': return <span className="flex items-center gap-1 rounded bg-yellow-100 px-2 py-0.5 text-[9px] font-black uppercase text-yellow-700"><AlertTriangle className="h-3 w-3" /> Review</span>;
      case 'ORANGE': return <span className="flex items-center gap-1 rounded bg-orange-100 px-2 py-0.5 text-[9px] font-black uppercase text-orange-700"><AlertTriangle className="h-3 w-3" /> Warning</span>;
      case 'RED': return <span className="flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[9px] font-black uppercase text-red-700"><AlertOctagon className="h-3 w-3" /> Blocked</span>;
      default: return <span className="rounded bg-slate-100 px-2 py-0.5 text-[9px] font-black uppercase text-slate-500">Unrated</span>;
    }
  };

  const filteredTrades = trades.filter((t: any) =>
    !tradeFilter ? true : t.name.toLowerCase().includes(tradeFilter.toLowerCase())
  );

  const selectedTenderStatus = selectedTrade ? tenderTradeStatus?.[selectedTrade.id] : undefined;
  const selectedTradeStats = selectedTrade
    ? {
        contractorCount: selectedTrade.contractors.length,
        approvedCount: selectedTrade.contractors.filter((c) => c.rating === 'GREEN').length,
        reviewCount: selectedTrade.contractors.filter((c) => c.rating === 'YELLOW' || c.rating === 'ORANGE').length,
        blockedCount: selectedTrade.contractors.filter((c) => c.rating === 'RED').length,
      }
    : null;

  const selectedTradeResponseState: TenderResponseState | undefined = selectedTenderStatus?.responseState;
  const selectedTradeHasReturns =
    selectedTradeResponseState === 'PARTIAL_RETURNS' ||
    selectedTradeResponseState === 'RETURNS_RECEIVED' ||
    selectedTradeResponseState === 'WINNER_SELECTED' ||
    Boolean(selectedTenderStatus?.lastReturnReceivedAt);
  const selectedTradeHasWinner = Boolean(selectedTrade?.winnerId) || selectedTradeResponseState === 'WINNER_SELECTED';
  const nextAction = selectedTrade
    ? selectedTrade.contractors.length === 0
      ? {
          eyebrow: 'Next best action',
          title: 'Link contractors before issue',
          body: 'This package needs a live tender list before you can issue pricing documents or track returns.',
          buttonLabel: 'Add contractors',
          onClick: () => onAddContractor(selectedTrade.id),
          helper: 'Start by building the shortlist for this package.',
          accentClass: 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20',
        }
      : selectedTradeHasReturns
        ? {
            eyebrow: selectedTradeHasWinner ? 'Tender review' : 'Returns received',
            title: selectedTradeHasWinner ? 'Review tender outcome' : 'Open tender comparison',
            body: selectedTradeHasWinner
              ? 'A winning contractor has been selected. Review the package outcome, comparisons, and apply-back choices.'
              : 'Tender returns are now in. Open the tender comparison to review pricing, compare contractors, and choose the next commercial move.',
            buttonLabel: selectedTradeHasWinner ? 'Review tender outcome' : 'Open tender comparison',
            onClick: () => onOpenTenderView?.(),
            helper: selectedTenderStatus?.lastReturnReceivedAt
              ? `Latest return recorded ${new Date(selectedTenderStatus.lastReturnReceivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.`
              : 'Tender analysis is ready for commercial review.',
            accentClass: 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/20',
          }
        : {
            eyebrow: 'Tender issue',
            title: 'Issue pricing documents',
            body: 'This package has a linked contractor list and is ready to move into tender issue and return tracking.',
            buttonLabel: 'Issue blank tender',
            onClick: () => onExportBlankTender?.(selectedTrade),
            helper: selectedTrade.contractors.length === 1
              ? 'Use the blank tender workbook to issue this package to the current contractor.'
              : 'Use the blank tender workbook or contractor sheets to issue this package to the current shortlist.',
            accentClass: 'border-sky-200 bg-sky-50/70 dark:border-sky-900/50 dark:bg-sky-950/20',
          }
    : null;

  return (
    <>
      <div className="fixed inset-0 z-[100] flex flex-col bg-[radial-gradient(circle_at_top_left,_rgba(71,100,118,0.1),_transparent_28%),linear-gradient(180deg,#f8fafc_0%,#eef2f5_100%)] animate-in slide-in-from-bottom-10 dark:bg-[linear-gradient(180deg,#0f161b_0%,#0d1318_100%)]">
        <div className="shrink-0 border-b border-slate-200/80 bg-[rgb(255_255_255_/_0.9)] px-6 py-5 shadow-app backdrop-blur-xl dark:border-slate-700/80 dark:bg-[rgb(19_27_34_/_0.96)]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button type="button" onClick={onClose} aria-label="Back from trade directory" className="workspace-compact-btn"><ArrowLeft className="w-4 h-4" />Back</button>
              <div className="rounded-app border border-slate-200 bg-white/85 p-3 shadow-sm dark:border-slate-700 dark:bg-surface-800">
                <Briefcase className="w-6 h-6 text-slate-700 dark:text-slate-200" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Procurement workspace</div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Trade packages and contractors</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Manage tender-ready work packages, contractor lists, and issue exports.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <HelpButton compact onClick={() => app?.openHelp('TRADES')} />
              <button type="button" onClick={onClose} aria-label="Close trade directory" className="workspace-compact-btn"><X className="w-4 h-4" />Close</button>
            </div>
          </div>
        </div>
        <div className="flex flex-1 overflow-hidden bg-[rgb(247_248_248_/_0.78)] dark:bg-[rgb(13_19_24_/_0.96)]">
          <div className="grid flex-1 grid-cols-[20rem_minmax(0,1fr)] gap-0 overflow-hidden px-5 py-5">
            <aside data-help-id="help-trades-list" className="min-h-0 border-r border-slate-200/80 pr-5 dark:border-slate-700/80">
              <div className="flex h-full flex-col rounded-app-xl border border-slate-200/80 bg-white/90 shadow-card dark:border-slate-700 dark:bg-surface-900/95">
                <div className="border-b border-slate-200/80 px-4 py-4 dark:border-slate-700/80">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">Trade packages</div>
                      <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{trades.length} package{trades.length === 1 ? '' : 's'}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={onImport} aria-label="Import trade directory" className="workspace-icon-btn"><Upload className="w-4 h-4" /></button>
                      <button type="button" onClick={onExport} aria-label="Export trade directory" className="workspace-icon-btn"><Download className="w-4 h-4" /></button>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={onNewTrade} className="workspace-primary-btn w-full justify-center px-3 py-2 text-xs"><Plus className="w-4 h-4" />New trade package</button>
                  </div>
                  <div className="mt-4">
                    <input aria-label="Filter trade packages" value={tradeFilter} onChange={e => setTradeFilter(e.target.value)} placeholder="Find a trade package..." className="workspace-input py-2.5 text-sm" />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto px-3 py-3">
                  <div className="space-y-2">
                    {filteredTrades.map((trade: any) => {
                      const isActive = selectedTradeId === trade.id;
                      const approvedCount = trade.contractors.filter((c: Contractor) => c.rating === 'GREEN').length;
                      return (
                        <button
                          type="button"
                          key={trade.id}
                          onClick={() => setSelectedTradeId(trade.id)}
                          aria-pressed={isActive}
                          aria-label={`Select trade package ${trade.name}`}
                          className={`w-full rounded-app-lg border px-3 py-3 text-left transition-all ${isActive ? 'border-slate-300 bg-slate-100 shadow-sm dark:border-slate-600 dark:bg-surface-800' : 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-surface-800/80'}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{trade.name}</div>
                              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className={workspaceMetaChipClass}>{trade.contractors.length} contractor{trade.contractors.length === 1 ? '' : 's'}</span>
                                <span className={workspaceMetaChipClass}>{approvedCount} approved</span>
                              </div>
                            </div>
                            <Briefcase className={`mt-0.5 h-4 w-4 shrink-0 ${isActive ? 'text-slate-600 dark:text-slate-300' : 'text-slate-300 dark:text-slate-600'}`} />
                          </div>
                        </button>
                      );
                    })}
                    {filteredTrades.length === 0 && <div className="rounded-app-lg border border-dashed border-slate-300 bg-slate-50/80 px-4 py-5 text-sm text-slate-500 dark:border-slate-700 dark:bg-surface-800/60 dark:text-slate-400">{tradeFilter ? 'No trade packages match the current filter.' : 'Create your first trade package to start building a tender issue list.'}</div>}
                  </div>
                </div>
              </div>
            </aside>
            <main className="min-h-0 overflow-y-auto pl-5">
              {selectedTrade ? (
                <div className="mx-auto max-w-6xl space-y-5">
                  <div className="overflow-hidden rounded-app-xl border border-slate-200/80 bg-white/90 shadow-card dark:border-slate-700 dark:bg-surface-900/95">
                    <div className="border-b border-slate-200/80 px-6 py-5 dark:border-slate-700/80">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Selected package</div>
                          <h3 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-slate-950 dark:text-slate-50">{selectedTrade.name}</h3>
                          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">Control contractor coverage, prepare issue sheets, and manage the package handoff into tendering.</p>
                          {selectedTradeStats && (
                            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className={workspaceMetaChipClass}>{selectedTradeStats.contractorCount} linked contractors</span>
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:text-emerald-300">{selectedTradeStats.approvedCount} approved</span>
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300">{selectedTradeStats.reviewCount} under review</span>
                              <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-red-700 dark:border-red-900/60 dark:bg-red-950/20 dark:text-red-300">{selectedTradeStats.blockedCount} blocked</span>
                              {selectedTenderStatus?.dueDate && (
                                <span className={workspaceMetaChipClass}>Due {new Date(selectedTenderStatus.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                              )}
                              {selectedTenderStatus?.lastReturnReceivedAt && (
                                <span className={workspaceMetaChipClass}>Last return {new Date(selectedTenderStatus.lastReturnReceivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" onClick={() => onAddContractor(selectedTrade.id)} aria-label={`Add contractor to ${selectedTrade.name}`} className="workspace-primary-btn px-3 py-2 text-xs"><Plus className="w-4 h-4" />Add contractor</button>
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-0 xl:grid-cols-[1.05fr_0.95fr]">
                      <div className="border-b border-slate-200/80 px-6 py-5 dark:border-slate-700/80 xl:border-b-0 xl:border-r">
                        {nextAction && (
                          <div data-help-id="help-trades-next-step" className={`mb-4 rounded-app-lg border px-4 py-4 ${nextAction.accentClass}`}>
                            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{nextAction.eyebrow}</div>
                            <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
                              <div className="min-w-0">
                                <div className="text-base font-semibold text-slate-900 dark:text-slate-100">{nextAction.title}</div>
                                <div className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{nextAction.body}</div>
                                <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{nextAction.helper}</div>
                              </div>
                              <button
                                type="button"
                                onClick={nextAction.onClick}
                                className="workspace-primary-btn shrink-0 px-3 py-2 text-xs"
                              >
                                {nextAction.buttonLabel}
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Issue outputs</div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <button type="button" onClick={() => onExportTradeBoQ?.(selectedTrade)} disabled={!onExportTradeBoQ} className="rounded-app-lg border border-slate-200 bg-slate-50/90 p-4 text-left transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-surface-800/80 dark:hover:bg-surface-800">
                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200"><FileSpreadsheet className="h-4 w-4" /><span className="text-sm font-semibold">Trade workbook</span></div>
                            <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Export the live BoQ for this package with current rates and values.</div>
                          </button>
                          <button type="button" onClick={() => onExportBlankTender?.(selectedTrade)} disabled={!onExportBlankTender} className="rounded-app-lg border border-slate-200 bg-slate-50/90 p-4 text-left transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-surface-800/80 dark:hover:bg-surface-800">
                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200"><FileSpreadsheet className="h-4 w-4" /><span className="text-sm font-semibold">Blank tender</span></div>
                            <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Issue a clean pricing workbook for competitive tender returns.</div>
                          </button>
                          <button type="button" onClick={() => onExportTenderSheets?.(selectedTrade)} disabled={!onExportTenderSheets} className="rounded-app-lg border border-slate-200 bg-slate-50/90 p-4 text-left transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-surface-800/80 dark:hover:bg-surface-800">
                            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200"><FileSpreadsheet className="h-4 w-4" /><span className="text-sm font-semibold">Tender sheets</span></div>
                            <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Create one issue sheet per contractor for controlled distribution.</div>
                          </button>
                        </div>
                      </div>
                      <div className="px-6 py-5">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Package status</div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-app-lg border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-700 dark:bg-surface-800/80">
                            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Procurement readiness</div>
                            <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {selectedTrade.contractors.length === 0
                                ? 'Contractor shortlist needed'
                                : selectedTradeHasReturns
                                  ? 'Tender review in progress'
                                  : 'Tender issue can begin'}
                            </div>
                            <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                              {selectedTrade.contractors.length === 0
                                ? 'Add contractors before issuing tender information for this package.'
                                : selectedTradeHasReturns
                                  ? 'Returns or winner decisions already exist, so the next commercial step is review rather than re-issue.'
                                  : 'This package already has linked contractors and can move into issue and return workflows.'}
                            </div>
                          </div>
                          <div className="rounded-app-lg border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-700 dark:bg-surface-800/80">
                            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Tender progress</div>
                            <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {selectedTradeHasWinner
                                ? 'Winner selected'
                                : selectedTradeHasReturns
                                  ? 'Returns received'
                                  : selectedTrade.contractors.length === 0
                                    ? 'No issue in progress'
                                    : 'Ready to issue'}
                            </div>
                            <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                              {selectedTradeHasWinner
                                ? 'Tender review is complete enough to revisit comparison or apply-back choices.'
                                : selectedTradeHasReturns
                                  ? 'Open tender comparison to review returned prices and move toward a decision.'
                                  : selectedTrade.contractors.length === 0
                                    ? 'There is no live tender yet because this package still needs a contractor shortlist.'
                                    : 'Issue the blank tender or contractor sheets to begin collecting returns.'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div data-help-id="help-trades-contractors" className="overflow-hidden rounded-app-xl border border-slate-200/80 bg-white/90 shadow-card dark:border-slate-700 dark:bg-surface-900/95">
                    <div className="border-b border-slate-200/80 px-6 py-4 dark:border-slate-700/80">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Linked contractors</div>
                          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">Tender team for {selectedTrade.name}</div>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{selectedTrade.contractors.length} contractor{selectedTrade.contractors.length === 1 ? '' : 's'}</div>
                      </div>
                    </div>
                    <div className="p-5">
                      {selectedTrade.contractors.length > 0 ? (
                        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                          {selectedTrade.contractors.map((c: Contractor) => (
                            <button
                              type="button"
                              key={c.id}
                              onClick={() => setEditingContractor(c)}
                              aria-label={`Open contractor ${c.name}`}
                              className={`group relative overflow-hidden rounded-app-xl border bg-white/85 p-4 text-left transition-all hover:shadow-card-hover dark:bg-surface-900/90 ${getRatingColor(c.rating)}`}
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex min-w-0 items-center gap-4">
                                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-base font-semibold text-slate-600 dark:bg-surface-800 dark:text-slate-300">{c.name.charAt(0)}</div>
                                  <div className="min-w-0">
                                    <div className="truncate text-base font-semibold text-slate-900 dark:text-slate-100">{c.name}</div>
                                    <div className="mt-1">{getRatingBadge(c.rating)}</div>
                                  </div>
                                </div>
                                <div className="rounded-app-sm border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-200">Edit</div>
                              </div>
                              <div className="mt-4 grid gap-3 rounded-app-lg border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-surface-800/80 dark:text-slate-400">
                                <div className="flex items-center gap-3"><Mail className="w-4 h-4 text-slate-400 dark:text-slate-500" /><span className="truncate">{c.email || 'No email recorded'}</span></div>
                                <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-slate-400 dark:text-slate-500" /><span>{c.phone || 'No phone recorded'}</span></div>
                                <div className="flex items-center gap-3"><User className="w-4 h-4 text-slate-400 dark:text-slate-500" /><span className="truncate font-medium text-slate-600 dark:text-slate-300">{c.pointOfContact || 'No named contact'}</span></div>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className={workspaceEmptyStateClass}>
                          <Briefcase className="mb-4 h-12 w-12 text-slate-300 dark:text-slate-600" />
                          <div className="text-base font-semibold text-slate-700 dark:text-slate-200">No contractors linked yet</div>
                          <p className="mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">Build a shortlist for this package so it is ready for tender issue, return tracking, and commercial review.</p>
                          <button type="button" onClick={() => onAddContractor(selectedTrade.id)} className="workspace-primary-btn mt-5 px-4 py-2 text-sm"><Plus className="w-4 h-4" />Add first contractor</button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center p-6">
                  <div className={workspaceEmptyStateClass}>
                    <Briefcase className="mb-4 h-14 w-14 text-slate-300 dark:text-slate-600" />
                    <div className="text-lg font-semibold tracking-tight text-slate-700 dark:text-slate-200">Select a trade package</div>
                    <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">Open a package to review contractor coverage, issue exports, and procurement readiness in one working view.</p>
                  </div>
                </div>
              )}
            </main>
          </div>
        </div>
      </div>

      {editingContractor && (
        <ContractorModal
          contractor={editingContractor}
          onSave={handleUpdateContractor}
          onDelete={() => handleDeleteContractor(editingContractor.id)}
          onClose={() => setEditingContractor(null)}
        />
      )}
    </>
  );
};
