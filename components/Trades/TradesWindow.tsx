
import React, { useState } from 'react';
import { ArrowLeft, Briefcase, Upload, Download, X, MessageSquare, Plus, Trash2, Building, Phone, Mail, User, ShieldCheck, MapPin, AlertTriangle, AlertOctagon, FileSpreadsheet } from 'lucide-react';
import { TradePackage, Contractor, ContractorRating } from '../../types';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useModalFocus } from '../../hooks/useModalFocus';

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
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/60 backdrop-blur-md animate-in zoom-in-95">
      <div ref={contentRef} {...contentProps} aria-labelledby="contractor-modal-title" className="workspace-shell w-full max-w-2xl flex max-h-[90vh] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 py-5 dark:border-slate-700/80 dark:bg-surface-900/95">
          <div className="flex items-center gap-4">
            <div className="rounded-app bg-slate-100 p-3 dark:bg-surface-800"><Building className="w-6 h-6 text-slate-700 dark:text-slate-300" /></div>
            <div>
              <h2 id="contractor-modal-title" className="text-xl font-semibold text-slate-900 dark:text-slate-100">Contractor details</h2>
              <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Edit information</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close contractor details" className="workspace-secondary-btn px-3 py-2 text-xs">
            <X className="w-4 h-4" />
            Close
          </button>
        </div>

        {/* Body */}
        <div className="p-8 overflow-y-auto space-y-8 flex-1">
          
          {/* General Info */}
          <div className="grid grid-cols-2 gap-6">
            <div className="col-span-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 block">Company Name</label>
              <input 
                aria-label="Company name"
                value={formData.name} 
                onChange={e => setFormData({...formData, name: e.target.value})}
                className="workspace-input text-base" 
                placeholder="e.g. ABC Construction Ltd"
              />
            </div>
            
            <div className="col-span-2">
               <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 block flex items-center gap-2"><MapPin className="w-3 h-3"/> Address</label>
               <textarea 
                  aria-label="Registered office address"
                  value={formData.address}
                  onChange={e => setFormData({...formData, address: e.target.value})}
                  className="workspace-input min-h-[80px]"
                  placeholder="Registered office address..."
               />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 block flex items-center gap-2"><Mail className="w-3 h-3"/> Email</label>
              <input 
                aria-label="Email"
                value={formData.email} 
                onChange={e => setFormData({...formData, email: e.target.value})}
                className="workspace-input" 
                placeholder="info@abc.co.uk"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 block flex items-center gap-2"><Phone className="w-3 h-3"/> Phone</label>
              <input 
                aria-label="Phone"
                value={formData.phone || ''} 
                onChange={e => setFormData({...formData, phone: e.target.value})}
                className="workspace-input" 
                placeholder="+44 20 1234 5678"
              />
            </div>
          </div>

          <div className="h-px bg-slate-200 dark:bg-slate-700 w-full" />

          {/* Business Details */}
          <div className="grid grid-cols-2 gap-6">
             <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 block flex items-center gap-2"><User className="w-3 h-3"/> Point of Contact</label>
              <input 
                aria-label="Point of contact"
                value={formData.pointOfContact || ''} 
                onChange={e => setFormData({...formData, pointOfContact: e.target.value})}
                className="workspace-input" 
                placeholder="e.g. John Smith (Director)"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 block">Company Reg No.</label>
              <input 
                aria-label="Company registration number"
                value={formData.companyReg || ''} 
                onChange={e => setFormData({...formData, companyReg: e.target.value})}
                className="workspace-input" 
                placeholder="XXXXXXXX"
              />
            </div>
          </div>

          {/* Rating */}
          <div className="workspace-sidebar p-6">
             <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-4 block">Contractor Rating Status</label>
             <div className="flex gap-4">
                {ratings.map((r) => (
                   <button
                      type="button"
                      key={r.value}
                      onClick={() => setFormData({...formData, rating: r.value})}
                      aria-pressed={formData.rating === r.value}
                      aria-label={`Set contractor rating to ${r.label}`}
                      className={`flex-1 py-4 rounded-app flex flex-col items-center justify-center gap-2 transition-all border-2 ${formData.rating === r.value ? `border-primary-500 dark:border-primary-400 shadow-app bg-surface dark:bg-surface-900` : 'border-transparent hover:bg-surface dark:hover:bg-surface-900/50 bg-surface-muted/50 dark:bg-surface-800/50 opacity-60 hover:opacity-100'}`}
                   >
                      <div className={`w-8 h-8 rounded-full ${r.color} flex items-center justify-center text-white shadow-sm`}>
                         <r.icon className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{r.label}</span>
                   </button>
                ))}
             </div>
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-slate-200/80 bg-white/90 p-4 dark:border-slate-700/80 dark:bg-surface-900/95">
          <button type="button" onClick={onDelete} className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 px-4 py-2 rounded-app-sm font-medium text-xs transition-colors flex items-center gap-2">
             <Trash2 className="w-4 h-4" /> Delete
          </button>
          <div className="flex gap-2">
             <button type="button" onClick={onClose} className="workspace-secondary-btn">Cancel</button>
             <button type="button" onClick={() => onSave(formData)} className="workspace-primary-btn px-5 py-2">
               Save changes
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TradesWindow: React.FC<{
  trades: TradePackage[];
  setTrades: React.Dispatch<React.SetStateAction<TradePackage[]>>;
  onClose: () => void;
  onNewTrade: () => void;
  onAddContractor: (tradeId: string) => void;
  onExport: () => void;
  onImport: () => void;
  onExportTradeBoQ?: (trade: TradePackage) => void | Promise<void>;
  onExportBlankTender?: (trade: TradePackage) => void | Promise<void>;
  onExportTenderSheets?: (trade: TradePackage) => void | Promise<void>;
}> = ({ trades, setTrades, onClose, onNewTrade, onAddContractor, onExport, onImport, onExportTradeBoQ, onExportBlankTender, onExportTenderSheets }) => {
  const { askConfirm } = useConfirm();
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
     switch(rating) {
        case 'GREEN': return 'border-emerald-400 bg-emerald-50/10';
        case 'YELLOW': return 'border-yellow-400 bg-yellow-50/10';
        case 'ORANGE': return 'border-orange-400 bg-orange-50/10';
        case 'RED': return 'border-red-400 bg-red-50/10';
        default: return 'border-slate-100';
     }
  };
  
  const getRatingBadge = (rating?: ContractorRating) => {
      switch(rating) {
        case 'GREEN': return <span className="bg-emerald-100 text-emerald-700 text-[9px] font-black px-2 py-0.5 rounded uppercase flex items-center gap-1"><ShieldCheck className="w-3 h-3"/> Approved</span>;
        case 'YELLOW': return <span className="bg-yellow-100 text-yellow-700 text-[9px] font-black px-2 py-0.5 rounded uppercase flex items-center gap-1"><AlertTriangle className="w-3 h-3"/> Review</span>;
        case 'ORANGE': return <span className="bg-orange-100 text-orange-700 text-[9px] font-black px-2 py-0.5 rounded uppercase flex items-center gap-1"><AlertTriangle className="w-3 h-3"/> Warning</span>;
        case 'RED': return <span className="bg-red-100 text-red-700 text-[9px] font-black px-2 py-0.5 rounded uppercase flex items-center gap-1"><AlertOctagon className="w-3 h-3"/> Blocked</span>;
        default: return <span className="bg-slate-100 text-slate-500 text-[9px] font-black px-2 py-0.5 rounded uppercase">Unrated</span>;
     }
  };

  return (
    <>
      <div className="fixed inset-0 z-[100] flex flex-col bg-[radial-gradient(circle_at_top_left,_rgba(71,100,118,0.1),_transparent_28%),linear-gradient(180deg,#f8fafc_0%,#eef2f5_100%)] dark:bg-[linear-gradient(180deg,#0f161b_0%,#0d1318_100%)] animate-in slide-in-from-bottom-10">
        <div className="shrink-0 border-b border-slate-200/80 bg-[rgb(255_255_255_/_0.9)] px-6 py-5 shadow-app backdrop-blur-xl dark:border-slate-700/80 dark:bg-[rgb(19_27_34_/_0.96)]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
            <button type="button" onClick={onClose} aria-label="Back from trade directory" className="workspace-compact-btn">
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <div className="rounded-app bg-slate-100 p-3 dark:bg-surface-800"><Briefcase className="w-6 h-6 text-slate-700 dark:text-slate-200" /></div>
            <div><h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Trade directory</h2><p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Manage contractors and packages</p></div>
            </div>
          <button type="button" onClick={onClose} aria-label="Close trade directory" className="workspace-compact-btn"><X className="w-4 h-4" />Close</button>
          </div>
        </div>
        <div className="flex-1 flex overflow-hidden bg-[rgb(247_248_248_/_0.78)] dark:bg-[rgb(13_19_24_/_0.96)]">
          <div className="m-6 mr-0 flex w-72 flex-col gap-4">
            <div className="workspace-sidebar flex flex-1 flex-col overflow-hidden">
            <div className="workspace-toolbar m-4 flex gap-2">
              <button type="button" onClick={onNewTrade} className="workspace-primary-btn flex-1 px-3 py-2 text-xs"><Plus className="w-4 h-4" />New trade</button>
              <button type="button" onClick={onImport} aria-label="Import trade directory" className="workspace-icon-btn"><Upload className="w-4 h-4" /></button>
              <button type="button" onClick={onExport} aria-label="Export trade directory" className="workspace-icon-btn"><Download className="w-4 h-4" /></button>
            </div>
            <div className="px-4 pb-4">
              <input
                aria-label="Filter trade packages"
                value={tradeFilter}
                onChange={e => setTradeFilter(e.target.value)}
                placeholder="Filter trades..."
                className="workspace-input py-2 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {trades
                .filter((t: any) =>
                  !tradeFilter
                    ? true
                    : t.name.toLowerCase().includes(tradeFilter.toLowerCase())
                )
                .map((t: any) => (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setSelectedTradeId(t.id)}
                    aria-pressed={selectedTradeId === t.id}
                    aria-label={`Select trade package ${t.name}`}
                    className={`w-full rounded-app-sm border px-3 py-2.5 text-left font-semibold text-xs transition-all ${
                      selectedTradeId === t.id
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-surface-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                        : 'border-transparent text-slate-600 hover:bg-surface-muted dark:text-slate-400 dark:hover:bg-surface-800'
                    }`}
                  >
                    <span className="block truncate">{t.name}</span>
                    <span className="mt-1 block text-[10px] text-slate-400 font-medium">
                      {t.contractors.length} Contractors
                    </span>
                  </button>
                ))}
            </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            {selectedTrade ? (
              <div className="mx-auto max-w-5xl space-y-6">
                <div className="workspace-shell p-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <div className="workspace-chip">Trade package</div>
                      <h3 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">{selectedTrade.name}</h3>
                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{selectedTrade.contractors.length} contractors linked to this package.</p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                    {onExportTradeBoQ && (
                      <button
                        type="button"
                        onClick={() => onExportTradeBoQ(selectedTrade)}
                        className="workspace-compact-btn"
                        title="Export BoQ for this trade to Excel"
                      >
                        <FileSpreadsheet className="w-4 h-4" /> Export BoQ (Excel)
                      </button>
                    )}
                    {onExportBlankTender && (
                      <button
                        type="button"
                        onClick={() => onExportBlankTender(selectedTrade)}
                        className="workspace-compact-btn"
                        title="Export blank tender template (one sheet, rate/total empty)"
                      >
                        <FileSpreadsheet className="w-4 h-4" /> Blank tender (Excel)
                      </button>
                    )}
                    {onExportTenderSheets && (
                      <button
                        type="button"
                        onClick={() => onExportTenderSheets(selectedTrade)}
                        className="workspace-compact-btn"
                        title="Export one sheet per contractor (blank for pricing)"
                      >
                        <FileSpreadsheet className="w-4 h-4" /> Per-contractor sheets
                      </button>
                    )}
                    <button type="button" onClick={() => onAddContractor(selectedTrade.id)} aria-label={`Add contractor to ${selectedTrade.name}`} className="workspace-compact-btn"><Plus className="w-4 h-4" />Add contractor</button>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 md:grid-cols-3">
                    <div className="rounded-app border border-slate-200 bg-surface p-4 dark:border-slate-700 dark:bg-surface-800">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Working BoQ</div>
                      <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Trade workbook</div>
                      <div className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Use this when the package needs a live Excel BoQ with current rates and values.</div>
                    </div>
                    <div className="rounded-app border border-slate-200 bg-surface p-4 dark:border-slate-700 dark:bg-surface-800">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Tender issue</div>
                      <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Blank tender workbook</div>
                      <div className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Send this when you want one blank pricing sheet for the trade package.</div>
                    </div>
                    <div className="rounded-app border border-slate-200 bg-surface p-4 dark:border-slate-700 dark:bg-surface-800">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Tender return set</div>
                      <div className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">Per-contractor sheets</div>
                      <div className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">Generate one blank sheet per contractor when you are issuing or collecting returns.</div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {selectedTrade.contractors.map((c: Contractor) => (
                    <button 
                       type="button"
                       key={c.id} 
                       onClick={() => setEditingContractor(c)}
                       aria-label={`Open contractor ${c.name}`}
                    className={`workspace-shell group relative overflow-hidden p-4 text-left transition-all hover:shadow-card-hover ${getRatingColor(c.rating)}`}
                    >
                      <div className="flex justify-between items-start mb-4">
                         <div className="flex items-center gap-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-base font-semibold text-slate-600 dark:bg-surface-800 dark:text-slate-300">{c.name.charAt(0)}</div>
                            <div>
                               <div className="mb-1 text-base font-bold leading-tight text-slate-900 dark:text-slate-100">{c.name}</div>
                               {getRatingBadge(c.rating)}
                            </div>
                         </div>
                      </div>
                      
                      <div className="space-y-3 rounded-app border border-slate-200 bg-surface p-4 text-sm text-slate-500 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-400">
                        <div className="flex items-center gap-3"><Mail className="w-4 h-4 text-slate-400 dark:text-slate-500" /> <span className="truncate">{c.email || 'No email'}</span></div>
                        <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-slate-400 dark:text-slate-500" /> <span>{c.phone || 'No phone'}</span></div>
                        {c.pointOfContact && <div className="flex items-center gap-3"><User className="w-4 h-4 text-slate-400 dark:text-slate-500" /> <span className="font-medium text-slate-600 dark:text-slate-300">{c.pointOfContact}</span></div>}
                      </div>

                      <div className="absolute right-4 top-4 rounded-app-sm border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-200">Edit</div>
                    </button>
                  ))}
                  {selectedTrade.contractors.length === 0 && (
                    <div className="workspace-empty col-span-full flex flex-col items-center justify-center text-slate-500 dark:text-slate-400">
                       <Briefcase className="w-12 h-12 mb-4 opacity-30" />
                       <div className="font-medium text-sm">No contractors assigned yet.</div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="workspace-empty m-6 flex h-[calc(100%-3rem)] flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                <Briefcase className="w-16 h-16 mb-4" />
                <div className="text-lg font-semibold text-slate-600 dark:text-slate-400">Select a trade package</div>
              </div>
            )}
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
