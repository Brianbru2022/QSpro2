
import React, { useState, useEffect } from 'react';
import { X, Wand2, Loader2, Sparkles, ListPlus, Trash2, MinusCircle, PlusCircle, Lightbulb, Search, ShoppingBag, Check, Filter, Paperclip, Ruler, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../utils/formatting';
import { UnitType, DimensionRow, ProductSuggestion, EditorConfig, EditFormState, AISuggestion, BoQItem } from '../../types';
import { calculateItemQuantity, safeMul } from '../../utils/calculations';
import { parseSmartDimensions } from '../../utils/smartParser';
import { captureBoQMeasurements, getBoQRateEstimate, getRealTimeProductAnalysis, suggestProducts, refineDescriptionWithProduct } from '../../services/geminiService';
import { useToast } from '../../contexts/ToastContext';
import { generateId } from '../../utils/generateId';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useModalFocus } from '../../hooks/useModalFocus';
import type { TradePackage } from '../../types';
import { feedbackError, feedbackSuccess } from '../../utils/feedback';

export interface ItemEditorModalProps {
  config: EditorConfig;
  contextTitle?: string;
  contextDetail?: string;
  trades: TradePackage[];
  formData: EditFormState;
  setFormData: React.Dispatch<React.SetStateAction<EditFormState>>;
  onSave: () => void;
  onSaveMultiple?: (items: BoQItem[]) => void;
  onClose: () => void;
  onAiFetch: () => void;
  isAiLoading: boolean;
  aiSuggestions: AISuggestion[];
  onSuggestionSelect: (s: AISuggestion) => void;
  onIntervalExpand: (interval: number, max: number) => Promise<void>;
  onPreviousItem?: () => void;
  onNextItem?: () => void;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
  itemPositionLabel?: string;
}

type AiMeasureFile = { name: string; mimeType: string; data: string };

const MAX_AI_MEASURE_FILE_SIZE_BYTES = 10 * 1024 * 1024;

function readMeasureFileAsBase64(file: File, maxBytes: number): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      reject(`File "${file.name}" is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject('Failed to read file.');
        return;
      }
      const base64 = result.split(',')[1];
      if (!base64) {
        reject('Failed to encode file.');
        return;
      }
      resolve({ data: base64, mimeType: file.type || 'application/octet-stream' });
    };
    reader.onerror = () => reject(reader.error?.message || 'Failed to read file.');
    reader.readAsDataURL(file);
  });
}

export const ItemEditorModal: React.FC<ItemEditorModalProps> = ({ config, contextTitle, contextDetail, trades, formData, setFormData, onSave, onSaveMultiple, onClose, onAiFetch, isAiLoading, aiSuggestions, onSuggestionSelect, onIntervalExpand, onPreviousItem, onNextItem, canGoPrevious = false, canGoNext = false, itemPositionLabel }) => {
  const { showToast } = useToast();
  const { askConfirm } = useConfirm();
  const { contentRef, contentProps } = useModalFocus(true, onClose);
  const [activeTab, setActiveTab] = useState<'general' | 'dimensions' | 'market'>('general');
  const [isExpanding, setIsExpanding] = useState(false);
  const [intervalStep, setIntervalStep] = useState(0.5);
  const [maxVal, setMaxVal] = useState(5.0);
  const [expandingWait, setExpandingWait] = useState(false);
  const [smartSuggestion, setSmartSuggestion] = useState<{ suggestedUnit?: string; height?: number; width?: number } | null>(null);
  const [isAiMeasureOpen, setIsAiMeasureOpen] = useState(false);
  const [isAiMeasureLoading, setIsAiMeasureLoading] = useState(false);
  const [aiMeasureQuestion, setAiMeasureQuestion] = useState('');
  const [aiMeasureAnswer, setAiMeasureAnswer] = useState('');
  const [aiMeasureSummary, setAiMeasureSummary] = useState('');
  const [aiMeasureFiles, setAiMeasureFiles] = useState<AiMeasureFile[]>([]);
  const [aiMeasureHistory, setAiMeasureHistory] = useState<string[]>([]);

  // Market Research State
  const [marketAnalysis, setMarketAnalysis] = useState<string>("");
  const [productSuggestions, setProductSuggestions] = useState<ProductSuggestion[]>([]);
  
  // Independent loading states for better UX
  const [isAnalysisLoading, setIsAnalysisLoading] = useState(false);
  const [isProductsLoading, setIsProductsLoading] = useState(false);
  const [isRateLoading, setIsRateLoading] = useState(false);
  
  const [isRefining, setIsRefining] = useState(false);
  const [marketRequirements, setMarketRequirements] = useState("");
  const [aiRateRationale, setAiRateRationale] = useState('');

  const isLibraryMode = !config.billId || !config.sectionId;
  const isPriced = config.type === 'PRICED' || config.item?.type === 'PRICED' || formData.type === 'PRICED';
  const hasNumbers = /\d/.test(formData.description);
  const aiRateInputs = [
    formData.description.trim() ? 'item description' : null,
    formData.unit ? `unit: ${formData.unit}` : null,
    marketRequirements.trim() ? 'user market requirements' : null,
  ].filter(Boolean) as string[];
  const aiMeasureBasis = [
    aiMeasureFiles.length > 0 ? `${aiMeasureFiles.length} drawing${aiMeasureFiles.length === 1 ? '' : 's'} attached` : null,
    aiMeasureHistory.filter((entry) => entry.startsWith('User answer:')).length > 0
      ? `${aiMeasureHistory.filter((entry) => entry.startsWith('User answer:')).length} direct answer${aiMeasureHistory.filter((entry) => entry.startsWith('User answer:')).length === 1 ? '' : 's'}`
      : null,
    aiMeasureSummary ? 'latest AI take-off summary available' : null,
  ].filter(Boolean) as string[];

  useEffect(() => {
    if (activeTab === 'dimensions' && formData.dimensionRows?.length > 0) {
       const qty = calculateItemQuantity(formData.dimensionRows, formData.unit);
       setFormData((prev) => ({ ...prev, quantity: qty }));
    }
  }, [formData.dimensionRows, formData.unit, activeTab]);

  useEffect(() => {
     const handleGlobalKey = (e: KeyboardEvent) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
           e.preventDefault();
           onSave();
        }
        const isTyping = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
        if ((!isTyping && (e.key === '+' || e.key === '=')) || (e.altKey && (e.key === '+' || e.key === '='))) {
           e.preventDefault();
           addDimensionRow();
        }
     };
     window.addEventListener('keydown', handleGlobalKey);
     return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [formData, onSave]);

  useEffect(() => {
     if (!formData.description) return;
     const result = parseSmartDimensions(formData.description);
     if (result.height || result.width || (result.suggestedUnit && result.suggestedUnit !== formData.unit)) {
        setSmartSuggestion(result);
     } else {
        setSmartSuggestion(null);
     }
  }, [formData.description]);

  const applySmartSuggestion = () => {
     if (!smartSuggestion) return;
     const updates: Partial<EditFormState> = {};
     if (smartSuggestion.suggestedUnit) updates.unit = smartSuggestion.suggestedUnit;
     const rows = [...(formData.dimensionRows || [])];
     if (rows.length === 0) rows.push({ id: generateId(), multiplier: 1, length: 0, width: 0, height: 0, comment: '', isDeduction: false });
     if (rows.length > 0) {
         if (smartSuggestion.height) rows[0].height = smartSuggestion.height;
         if (smartSuggestion.width) rows[0].width = smartSuggestion.width;
     }
     updates.dimensionRows = rows;
     setFormData({ ...formData, ...updates });
     setSmartSuggestion(null);
     setActiveTab('dimensions'); 
  };

  const addDimensionRow = () => {
     const newRow: DimensionRow = { id: generateId(), multiplier: 1, length: 0, width: 0, height: 0, comment: '', isDeduction: false };
     setFormData((prev) => ({ ...prev, dimensionRows: [...(prev.dimensionRows || []), newRow] }));
  };

  const updateDim = (id: string, field: keyof DimensionRow, val: string | number | boolean) => {
    const next = (formData.dimensionRows || []).map((r) => r.id === id ? { ...r, [field]: val } : r);
    setFormData({ ...formData, dimensionRows: next });
  };

  const toggleDeduction = (id: string) => {
    const next = (formData.dimensionRows || []).map((r) => r.id === id ? { ...r, isDeduction: !r.isDeduction } : r);
    setFormData({ ...formData, dimensionRows: next });
  };

  const handleExpand = async () => {
    setExpandingWait(true);
    await onIntervalExpand(intervalStep, maxVal);
    setExpandingWait(false);
  };

  const handleDimKeyDown = (e: React.KeyboardEvent, index: number, isLastField: boolean) => {
    if (e.key === 'Tab' && !e.shiftKey && index === (formData.dimensionRows?.length || 0) - 1 && isLastField) {
       e.preventDefault();
       addDimensionRow();
    }
  };

  const handleMarketResearch = async () => {
     if (!formData.description) return;
     
     setMarketAnalysis("");
     setProductSuggestions([]);

     setIsAnalysisLoading(true);
     getRealTimeProductAnalysis(formData.description, marketRequirements)
       .then((res) => {
         if ('error' in res) {
           showToast({ type: 'error', message: feedbackError('Market analysis', res.error, 'Please try the analysis again.') });
           setMarketAnalysis('');
           return;
         }
         setMarketAnalysis(res.data);
       })
       .catch((e) => { console.error(e); showToast({ type: 'error', message: feedbackError('Market analysis', e, 'Please try the analysis again.') }); })
       .finally(() => setIsAnalysisLoading(false));

     setIsProductsLoading(true);
     suggestProducts(formData.description, marketRequirements)
       .then((res) => {
         if ('error' in res) {
           showToast({ type: 'error', message: feedbackError('Product search', res.error, 'Please try the search again.') });
           setProductSuggestions([]);
           return;
         }
         setProductSuggestions(res.data);
       })
       .catch((e) => { console.error(e); showToast({ type: 'error', message: feedbackError('Product search', e, 'Please try the search again.') }); })
       .finally(() => setIsProductsLoading(false));
  };

  const handleAiRate = async () => {
    if (formData.aiLocks.rate) {
      showToast({ type: 'info', message: 'Rate is locked against AI overwrite. Unlock it first to run AI rate.' });
      return;
    }
    if (!formData.description.trim()) {
      showToast({ type: 'info', message: 'Add the item description first so AI can estimate a rate.' });
      return;
    }
    if (!formData.unit) {
      showToast({ type: 'info', message: 'Choose a unit first so AI can price the correct basis.' });
      return;
    }

    setIsRateLoading(true);
    const result = await getBoQRateEstimate(formData.description, formData.unit, marketRequirements);
    setIsRateLoading(false);

    if ('error' in result) {
      showToast({ type: 'error', message: feedbackError('AI rate estimate', result.error, 'Please try again or add more detail to the description.') });
      return;
    }

    setFormData((prev) => ({ ...prev, rate: result.data.rate }));
    setAiRateRationale(result.data.rationale);
    showToast({ type: 'success', message: feedbackSuccess('AI rate estimate', `Inserted ${formatCurrency(result.data.rate)} per ${formData.unit}.`) });
  };

  const applyProductSuggestion = async (prod: ProductSuggestion) => {
     if (formData.aiLocks.description) {
       showToast({ type: 'info', message: 'Description is locked. Unlock it before applying AI-generated wording.' });
       return;
     }
     const ok = await askConfirm({
       title: 'Update with product specification',
       message: `Rewrite this item's description to include the specification for "${prod.name}" (${prod.manufacturer})?`,
       confirmLabel: 'Update description',
       cancelLabel: 'Cancel',
     });
     if (!ok) return;
     setIsRefining(true);
     const result = await refineDescriptionWithProduct(formData.description, prod);
      if ('error' in result) {
        showToast({ type: 'error', message: feedbackError('Description refinement', result.error, 'Please try a different product suggestion.') });
        setIsRefining(false);
        return;
     }
     const refinedDescription = result.data;
     setFormData((prev) => ({ ...prev, description: refinedDescription }));
     showToast({ type: 'success', message: feedbackSuccess('Product specification update', 'Save changes when you are happy with the wording.') });
     setIsRefining(false);
  };

  const formatAIResponse = (text: string) => {
     if (!text) return null;
     const lines = text.split('\n');
     return lines.map((line, idx) => {
         // Handle Bullet Points
         const isBullet = line.trim().startsWith('-') || line.trim().startsWith('*');
         const content = line.replace(/^[\-*]\s*/, '');
         
         // Simple bold parser for **text**
         const parts = content.split(/(\*\*.*?\*\*)/g);
         
                     return (
                         <div key={idx} className={`mb-2 ${isBullet ? 'pl-4 relative' : ''}`}>
                                 {isBullet && <span className="absolute left-0 top-1.5 w-1.5 h-1.5 bg-slate-400 dark:bg-slate-500 rounded-full" />}
                                 {parts.map((part, pIdx) => {
                                     if (part.startsWith('**') && part.endsWith('**')) {
                                         return <strong key={pIdx} className="text-slate-900 dark:text-slate-100 font-semibold">{part.slice(2, -2)}</strong>;
                                     }
                                     return <span key={pIdx} className="text-slate-600 dark:text-slate-300">{part}</span>;
                                 })}
                             </div>
                         );
     });
  };

  const isLoadingAnything = isAnalysisLoading || isProductsLoading;

  const applyMeasuredRows = async (rows: DimensionRow[], quantityOverride?: number, summary?: string) => {
    if (formData.aiLocks.measurements) {
      showToast({ type: 'info', message: 'Measurements are locked. Unlock them before applying AI take-off updates.' });
      return;
    }
    if ((formData.dimensionRows || []).length > 0) {
      const ok = await askConfirm({
        title: 'Replace current dimensions',
        message: 'Replace the current dimension rows with the AI-measured take-off?',
        confirmLabel: 'Replace',
        cancelLabel: 'Keep current',
      });
      if (!ok) return;
    }

    const quantity = quantityOverride ?? calculateItemQuantity(rows, formData.unit);
    setFormData((prev) => ({
      ...prev,
      dimensionRows: rows,
      quantity,
    }));
    setAiMeasureSummary(summary || 'AI measurements applied.');
    setIsAiMeasureOpen(false);
    showToast({ type: 'success', message: feedbackSuccess('AI measure', 'Dimensions updated in the measurement grid.') });
  };

  const runAiMeasure = async (overrideAnswer?: string) => {
    if (formData.aiLocks.measurements) {
      showToast({ type: 'info', message: 'Measurements are locked against AI overwrite. Unlock them first to continue.' });
      return;
    }
    if (!formData.description.trim()) {
      showToast({ type: 'info', message: 'Add the item description first so AI measure knows what to quantify.' });
      return;
    }

    setIsAiMeasureOpen(true);
    setIsAiMeasureLoading(true);

    const answer = (overrideAnswer ?? aiMeasureAnswer).trim();
    const newHistory = [...aiMeasureHistory];
    if (answer) newHistory.push(`User answer: ${answer}`);
    if (aiMeasureFiles.length > 0) newHistory.push(`[Context: User provided ${aiMeasureFiles.length} measurement drawing file(s)]`);

    const result = await captureBoQMeasurements([
      { description: formData.description, unit: formData.unit, type: formData.type },
    ], newHistory, aiMeasureFiles);

    setIsAiMeasureLoading(false);

    if ('error' in result) {
      showToast({ type: 'error', message: feedbackError('AI measure', result.error, 'Please try again or upload clearer drawings.') });
      return;
    }

    setAiMeasureHistory(newHistory);
    setAiMeasureAnswer('');
    setAiMeasureSummary(result.data.summary || '');

    if (result.data.needsClarification) {
      setAiMeasureQuestion(result.data.question || 'Please provide the next missing size or upload the measurement drawing.');
      return;
    }

    const measuredItem = result.data.items?.[0];
    if (!measuredItem || measuredItem.dimensionRows.length === 0) {
      showToast({ type: 'info', message: 'AI measure could not find enough measurement detail yet. Please answer the next question or upload drawings.' });
      return;
    }

    const rows: DimensionRow[] = measuredItem.dimensionRows.map((row) => ({
      id: generateId(),
      multiplier: row.multiplier ?? 1,
      length: row.length ?? 0,
      width: row.width ?? 0,
      height: row.height ?? 0,
      comment: row.comment || 'AI measured',
      isDeduction: row.isDeduction ?? false,
    }));

    await applyMeasuredRows(rows, measuredItem.quantity, result.data.summary);
  };

  const startAiMeasure = async () => {
    setAiMeasureQuestion('');
    setAiMeasureSummary('');
    setAiMeasureAnswer('');
    setAiMeasureHistory([]);
    setAiMeasureFiles([]);
    await runAiMeasure('');
  };

  const handleAiMeasureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const nextFiles: AiMeasureFile[] = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const { data, mimeType } = await readMeasureFileAsBase64(files[i], MAX_AI_MEASURE_FILE_SIZE_BYTES);
        nextFiles.push({ name: files[i].name, mimeType, data });
      } catch (error) {
        showToast({ type: 'error', message: feedbackError(`Uploading "${files[i].name}" for AI measure`, error, 'Please try a smaller or different file.') });
      }
    }
    if (nextFiles.length > 0) {
      setAiMeasureFiles((prev) => [...prev, ...nextFiles]);
      setIsAiMeasureOpen(true);
    }
  };

  const handleAiMeasurePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') === -1) continue;
      const file = items[i].getAsFile();
      if (!file) continue;
      try {
        const { data, mimeType } = await readMeasureFileAsBase64(file, MAX_AI_MEASURE_FILE_SIZE_BYTES);
        setAiMeasureFiles((prev) => [...prev, { name: `Measurement snapshot ${new Date().toLocaleTimeString()}.png`, mimeType, data }]);
        setIsAiMeasureOpen(true);
      } catch (error) {
        showToast({ type: 'error', message: feedbackError('Pasting image for AI measure', error, 'Please try pasting the drawing again.') });
      }
      break;
    }
  };

  const toggleAiLock = (field: keyof EditFormState['aiLocks']) => {
    setFormData((prev) => ({
      ...prev,
      aiLocks: {
        ...prev.aiLocks,
        [field]: !prev.aiLocks[field],
      },
    }));
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div
        ref={contentRef}
        {...contentProps}
        aria-labelledby="item-editor-title"
        className={`bg-surface dark:bg-surface-900 w-full ${isLibraryMode ? 'max-w-2xl' : 'max-w-5xl'} rounded-app-lg border border-slate-200 dark:border-slate-700 shadow-app-lg flex flex-col max-h-[90vh] overflow-hidden`}
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700 shrink-0 bg-surface/90 dark:bg-surface-900/95">
          <div className="flex justify-between items-start gap-4">
            <div className="min-w-0">
              <div className="workspace-chip">
                {isLibraryMode ? <Lightbulb className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                {isLibraryMode ? 'Library editor' : 'Bill editor'}
              </div>
              <h2 id="item-editor-title" className="mt-3 text-xl font-semibold text-slate-900 dark:text-slate-100">{isLibraryMode ? 'Standard item' : 'Bill item editor'}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {isLibraryMode ? 'Create and refine reusable library wording.' : 'Edit the item details, then move into dimensions or market analysis when needed.'}
              </p>
              {(contextTitle || contextDetail) && (
                <div className="mt-4 rounded-app border border-slate-200/80 bg-surface-muted/50 px-3 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-surface-800/70 dark:text-slate-300">
                  {contextTitle && <div className="font-semibold text-slate-800 dark:text-slate-100">{contextTitle}</div>}
                  {contextDetail && <div className="mt-1 text-slate-500 dark:text-slate-400">{contextDetail}</div>}
                </div>
              )}
            </div>
                <button onClick={onClose} className="p-2 hover:bg-surface-muted dark:hover:bg-surface-800 rounded-app-sm transition-colors text-slate-500 dark:text-slate-400"><X className="w-5 h-5" /></button>
          </div>
          {!isLibraryMode && (
            <div className="flex gap-2 mt-4">
              <button onClick={() => setActiveTab('general')} className={activeTab === 'general' ? 'workspace-tab-btn-active' : 'workspace-tab-btn'}>General</button>
              {isPriced && <button onClick={() => setActiveTab('dimensions')} className={activeTab === 'dimensions' ? 'workspace-tab-btn-active' : 'workspace-tab-btn'}>Dimensions</button>}
              {isPriced && <button onClick={() => setActiveTab('market')} className={activeTab === 'market' ? 'workspace-tab-btn-active' : 'workspace-tab-btn'}>Market analysis</button>}
            </div>
          )}
          {!isLibraryMode && itemPositionLabel && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-app border border-slate-200/80 bg-surface-muted/60 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-surface-800/70 dark:text-slate-300">
              <span className="font-medium">{itemPositionLabel}</span>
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
        <div className="flex-1 overflow-y-auto p-6 bg-surface-50 dark:bg-surface-950">
          {!isLibraryMode && formData.description.trim() && (
            <div className="mb-5 rounded-app-lg border border-slate-200/80 bg-surface dark:border-slate-700 dark:bg-surface-900 px-4 py-3 shadow-card">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                Item description
              </div>
              <div className="mt-2 text-sm leading-6 text-slate-800 dark:text-slate-100">
                {formData.description}
              </div>
            </div>
          )}
           {activeTab === 'general' && (
             <div className="space-y-5 animate-in fade-in">
                <div className="space-y-2 relative">
                    <div className="flex justify-between items-center">
                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Description</label>
                    <div className="flex gap-3">
                      {hasNumbers && !isExpanding && !isLibraryMode && (
                        <button onClick={() => setIsExpanding(true)} className="workspace-tertiary-btn px-0 py-0 text-xs"><Wand2 className="w-3 h-3" /> Smart interval expand</button>
                      )}
                      {isPriced && !isLibraryMode && (
                        <button onClick={handleAiRate} disabled={isRateLoading || formData.aiLocks.rate} className="workspace-tertiary-btn px-0 py-0 text-xs disabled:opacity-60">
                          {isRateLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                          AI rate
                        </button>
                      )}
                      <button onClick={onAiFetch} disabled={isAiLoading || formData.aiLocks.description} className="workspace-tertiary-btn px-0 py-0 text-xs disabled:opacity-50">{isAiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />} AI refine</button>
                    </div>
                  </div>
                  {!isLibraryMode && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => toggleAiLock('description')} className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${formData.aiLocks.description ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300'}`}>
                        {formData.aiLocks.description ? 'Description locked' : 'Lock description'}
                      </button>
                      {isPriced && (
                        <button type="button" onClick={() => toggleAiLock('rate')} className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${formData.aiLocks.rate ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300'}`}>
                          {formData.aiLocks.rate ? 'Rate locked' : 'Lock rate'}
                        </button>
                      )}
                    </div>
                  )}
                  {isExpanding ? (
                    <div className="bg-surface-muted dark:bg-surface-800 p-5 rounded-app border border-slate-200 dark:border-slate-700 space-y-4">
                       <h4 className="text-xs font-medium text-slate-700 dark:text-slate-200">Interval expansion (m / nr / kg)</h4>
                       <div className="grid grid-cols-2 gap-4">
                          <div><label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">Increment step</label><input type="number" step="0.1" value={intervalStep} onChange={(e) => setIntervalStep(parseFloat(e.target.value) || 0)} className="w-full bg-surface dark:bg-surface-900 border border-slate-200 dark:border-slate-600 rounded-app-sm px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" /></div>
                          <div><label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">Max value</label><input type="number" step="0.1" value={maxVal} onChange={(e) => setMaxVal(parseFloat(e.target.value) || 0)} className="w-full bg-surface dark:bg-surface-900 border border-slate-200 dark:border-slate-600 rounded-app-sm px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" /></div>
                       </div>
                       <div className="flex gap-2">
                          <button onClick={handleExpand} disabled={expandingWait} className="workspace-primary-btn flex-1 text-xs disabled:opacity-70">{expandingWait ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListPlus className="w-4 h-4" />} Create sequence</button>
                          <button onClick={() => setIsExpanding(false)} className="workspace-tertiary-btn px-4 py-2 text-xs">Cancel</button>
                       </div>
                    </div>
                  ) : (
                    <textarea autoFocus className="w-full bg-surface dark:bg-surface-900 border border-slate-200 dark:border-slate-600 rounded-app p-4 text-sm min-h-[120px] outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} placeholder="Work description..." />
                  )}
                  {smartSuggestion && (
                     <div onClick={applySmartSuggestion} className="absolute bottom-2 right-2 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200 px-3 py-1.5 rounded-app-sm flex items-center gap-2 text-xs font-medium cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-700">
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>{smartSuggestion.suggestedUnit && `Use ${smartSuggestion.suggestedUnit}`} {smartSuggestion.height && `(H=${smartSuggestion.height}m)`}</span>
                     </div>
                  )}
                  {aiSuggestions.length > 0 && <div className="absolute top-full left-0 right-0 bg-surface dark:bg-surface-800 shadow-app-lg rounded-app border border-slate-200 dark:border-slate-700 z-50 overflow-hidden mt-1">{aiSuggestions.map((s, i) => <button key={i} onClick={() => onSuggestionSelect(s)} className="w-full text-left px-4 py-3 hover:bg-surface-muted dark:hover:bg-surface-800 border-b border-slate-200 dark:border-slate-700 last:border-0 text-xs font-medium text-slate-700 dark:text-slate-200">{s.description}</button>)}</div>}
                </div>
                
                {isPriced && (
                  <div className={`grid ${isLibraryMode ? 'grid-cols-1' : 'grid-cols-4'} gap-4`}>
                    {!isLibraryMode && (
                      <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Current total</div>
                        <div className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{formatCurrency(safeMul(formData.quantity, formData.rate))}</div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Updates live as quantity and rate change.</div>
                      </div>
                    )}
                    <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4"><label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2 block">Unit</label><select className="w-full bg-surface dark:bg-surface-900 border border-slate-200 dark:border-slate-600 rounded-app-sm px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" value={formData.unit} onChange={(e) => setFormData({...formData, unit: e.target.value})}>{Object.values(UnitType).map(u => <option key={u} value={u}>{u}</option>)}</select></div>
                    {!isLibraryMode && (
                      <>
                        <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4">
                          <div className="mb-2 flex items-center justify-between gap-3">
                            <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Rate (GBP)</label>
                            <span className="rounded-full border border-slate-200/80 bg-surface-muted/70 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-400">
                              AI-ready
                            </span>
                          </div>
                          <input type="number" step="0.01" className="w-full bg-surface dark:bg-surface-900 border border-slate-200 dark:border-slate-600 rounded-app-sm px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500" value={formData.rate} onChange={(e) => setFormData({...formData, rate: parseFloat(e.target.value) || 0})} />
                          {aiRateRationale && (
                            <div className="mt-3 rounded-app border border-primary-100/80 bg-primary-50/70 px-3 py-3 dark:border-primary-900/60 dark:bg-primary-950/20">
                              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">
                                AI rate assumptions
                              </div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {aiRateInputs.map((input) => (
                                  <span key={input} className="rounded-full border border-primary-200/70 bg-white/80 px-2.5 py-1 text-[10px] font-medium text-primary-700 dark:border-primary-800/70 dark:bg-surface-900/70 dark:text-primary-300">
                                    {input}
                                  </span>
                                ))}
                              </div>
                              <div className="mt-3 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
                                {aiRateRationale}
                              </div>
                            </div>
                          )}
                          {!aiRateRationale && (
                            <div className="mt-2 text-[11px] leading-5 text-slate-400 dark:text-slate-500">
                              Use <span className="font-semibold text-slate-600 dark:text-slate-300">AI rate</span> in the action row above to insert a working UK rate for this item.
                            </div>
                          )}
                        </div>
                        <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4 flex flex-col justify-end"><button onClick={onSave} className="workspace-primary-btn w-full text-xs" title="Save (Ctrl+S)">Save</button></div>
                      </>
                    )}
                  </div>
                )}
             </div>
           )}

           {activeTab === 'dimensions' && (
             <div className="space-y-4 animate-in fade-in h-full flex flex-col" onPaste={handleAiMeasurePaste}>
               <div className="flex justify-between items-center shrink-0">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Dimensions</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => toggleAiLock('measurements')} className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${formData.aiLocks.measurements ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-300'}`}>
                      {formData.aiLocks.measurements ? 'Measurements locked' : 'Lock measurements'}
                    </button>
                    <button onClick={startAiMeasure} className="workspace-secondary-btn px-3 py-1.5 text-xs" disabled={isAiMeasureLoading || formData.aiLocks.measurements}>
                      {isAiMeasureLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Ruler className="w-3.5 h-3.5" />}
                      AI measure
                    </button>
                    <button onClick={addDimensionRow} className="bg-surface-muted dark:bg-surface-800 text-slate-700 dark:text-slate-200 hover:bg-surface-200 dark:hover:bg-surface-900 px-3 py-1.5 rounded-app-sm text-xs font-medium transition-colors" title="Shortcut: Alt + Plus">+ Row</button>
                  </div>
               </div>

               {isAiMeasureOpen && (
                 <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-4 space-y-4 shrink-0">
                  {formData.aiLocks.measurements && (
                    <div className="rounded-app border border-amber-200/80 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/70 dark:bg-amber-900/20 dark:text-amber-200">
                      Measurements are currently locked, so AI can review the basis but will not overwrite the dimension grid until you unlock them.
                    </div>
                  )}
                   <div className="flex items-start justify-between gap-4">
                     <div>
                       <div className="workspace-chip">
                         <Ruler className="w-3 h-3" />
                         AI measure
                       </div>
                       <h4 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">One measurement at a time</h4>
                       <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                         The AI will ask for one exact missing size or drawing input at a time until it has enough to calculate the quantity.
                       </p>
                     </div>
                     <button type="button" onClick={() => setIsAiMeasureOpen(false)} className="workspace-tertiary-btn px-0 py-0 text-xs">
                       Close
                     </button>
                   </div>

                   {aiMeasureQuestion && (
                     <div className="rounded-app border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                       {aiMeasureQuestion}
                     </div>
                   )}

                   {aiMeasureSummary && (
                     <div className="rounded-app border border-slate-200/80 bg-surface-muted/50 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-surface-800/70 dark:text-slate-300">
                       {aiMeasureSummary}
                     </div>
                   )}

                   {(aiMeasureBasis.length > 0 || aiMeasureQuestion) && (
                     <div className="rounded-app border border-primary-100/80 bg-primary-50/60 px-4 py-3 dark:border-primary-900/60 dark:bg-primary-950/20">
                       <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-700 dark:text-primary-300">
                         AI measurement basis
                       </div>
                       {aiMeasureBasis.length > 0 && (
                         <div className="mt-2 flex flex-wrap gap-1.5">
                           {aiMeasureBasis.map((basis) => (
                             <span key={basis} className="rounded-full border border-primary-200/70 bg-white/80 px-2.5 py-1 text-[10px] font-medium text-primary-700 dark:border-primary-800/70 dark:bg-surface-900/70 dark:text-primary-300">
                               {basis}
                             </span>
                           ))}
                         </div>
                       )}
                       <p className="mt-3 text-[11px] leading-5 text-slate-600 dark:text-slate-300">
                         {aiMeasureQuestion
                           ? 'The AI is still gathering one exact missing input before it finalises the quantity.'
                           : 'The current measured rows were created from the drawings and answers gathered in this AI measure session.'}
                       </p>
                     </div>
                   )}

                   <div className="space-y-2">
                     <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Measurement drawings</label>
                     <div className="flex flex-wrap items-center gap-2">
                       <label className="workspace-secondary-btn cursor-pointer px-3 py-2 text-xs">
                         <Paperclip className="w-3.5 h-3.5" />
                         Upload drawings
                         <input type="file" multiple className="hidden" onChange={handleAiMeasureUpload} accept="image/*,.pdf,.txt,.csv" />
                       </label>
                       <span className="text-[11px] text-slate-400 dark:text-slate-500">Ctrl+V to paste</span>
                       {aiMeasureFiles.length > 0 && (
                         <div className="flex flex-wrap gap-1.5">
                           {aiMeasureFiles.map((file, index) => (
                             <span key={`${file.name}-${index}`} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                               {file.name}
                             </span>
                           ))}
                         </div>
                       )}
                     </div>
                   </div>

                   <div className="space-y-2">
                     <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Answer the current question</label>
                     <div className="flex flex-col gap-3 md:flex-row">
                       <input
                         type="text"
                         value={aiMeasureAnswer}
                         onChange={(e) => setAiMeasureAnswer(e.target.value)}
                         onKeyDown={(e) => {
                           if (e.key === 'Enter') {
                             e.preventDefault();
                             runAiMeasure();
                           }
                         }}
                         placeholder="e.g. trench run 18m"
                         className="workspace-input flex-1 text-sm"
                       />
                       <button type="button" onClick={() => runAiMeasure()} disabled={isAiMeasureLoading} className="workspace-primary-btn min-w-[150px] text-xs disabled:opacity-70">
                         {isAiMeasureLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                         Next step
                       </button>
                     </div>
                   </div>
                 </div>
               )}
               
               <div className="bg-surface-muted dark:bg-surface-800 rounded-app border border-slate-200 dark:border-slate-700 overflow-hidden flex-1 flex flex-col">
                  <div className="overflow-y-auto flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-surface dark:bg-surface-900 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="py-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 w-14 text-center border-r border-slate-200 dark:border-slate-700">Ded</th>
                          <th className="py-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 w-20 text-center border-r border-slate-200 dark:border-slate-700">Times</th>
                          <th className="py-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 w-24 text-center border-r border-slate-200 dark:border-slate-700">Dim 1 (L)</th>
                          {(formData.unit === UnitType.M2 || formData.unit === UnitType.M3) && (
                             <th className="py-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 w-24 text-center border-r border-slate-200 dark:border-slate-700">Dim 2 (W)</th>
                          )}
                          {formData.unit === UnitType.M3 && (
                             <th className="py-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 w-24 text-center border-r border-slate-200 dark:border-slate-700">Dim 3 (H)</th>
                          )}
                          <th className="py-2 px-3 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">Notes</th>
                          <th className="py-2 px-2 w-10 border-b border-slate-200 dark:border-slate-700"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {(formData.dimensionRows || []).map((r, idx) => {
                          const isM = formData.unit === UnitType.M;
                          const isM2 = formData.unit === UnitType.M2;
                          const isM3 = formData.unit === UnitType.M3;

                          return (
                            <tr key={r.id} className={`group transition-colors ${r.isDeduction ? 'bg-red-50/50 dark:bg-red-950/20' : 'hover:bg-slate-50 dark:hover:bg-surface-900/80'}`}>
                              <td className="p-0 border-r border-slate-100 text-center">
                                <button onClick={() => toggleDeduction(r.id)} className="w-full h-full py-3 flex items-center justify-center">
                                  {r.isDeduction ? <MinusCircle className="w-4 h-4 text-red-500" /> : <PlusCircle className="w-4 h-4 text-slate-300 group-hover:text-emerald-400" />}
                                </button>
                              </td>
                              <td className="p-0 border-r border-slate-100">
                                <input 
                                  type="number" 
                                  className={`w-full h-full py-3 px-2 text-center font-mono font-bold bg-transparent outline-none focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-surface-800 dark:focus:text-slate-100 ${r.isDeduction ? 'text-red-700 dark:text-red-300' : 'text-slate-700 dark:text-slate-200'}`} 
                                  value={r.multiplier} 
                                  placeholder="1"
                                  onChange={(e) => updateDim(r.id, 'multiplier', parseFloat(e.target.value) || 0)} 
                                />
                              </td>
                              <td className="p-0 border-r border-slate-100">
                                <input 
                                  type="number" step="0.01" 
                                  className="w-full h-full py-3 px-2 text-center font-mono text-slate-600 dark:text-slate-300 bg-transparent outline-none focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-surface-800 dark:focus:text-slate-100" 
                                  value={r.length} 
                                  onChange={(e) => updateDim(r.id, 'length', parseFloat(e.target.value) || 0)}
                                  onKeyDown={(e) => handleDimKeyDown(e, idx, !isM3 && !isM2)}
                                />
                              </td>
                              
                              {(isM2 || isM3) && (
                                <td className="p-0 border-r border-slate-100">
                                  <input 
                                    type="number" step="0.01" 
                                    className="w-full h-full py-3 px-2 text-center font-mono text-slate-600 dark:text-slate-300 bg-transparent outline-none focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-surface-800 dark:focus:text-slate-100" 
                                    value={r.height} 
                                    onChange={(e) => updateDim(r.id, 'height', parseFloat(e.target.value) || 0)}
                                    onKeyDown={(e) => handleDimKeyDown(e, idx, !isM3)}
                                  />
                                </td>
                              )}

                              {isM3 && (
                                <td className="p-0 border-r border-slate-100">
                                  <input 
                                    type="number" step="0.01" 
                                    className="w-full h-full py-3 px-2 text-center font-mono text-slate-600 dark:text-slate-300 bg-transparent outline-none focus:bg-slate-100 focus:text-slate-900 dark:focus:bg-surface-800 dark:focus:text-slate-100" 
                                    value={r.width} 
                                    onChange={(e) => updateDim(r.id, 'width', parseFloat(e.target.value) || 0)}
                                    onKeyDown={(e) => handleDimKeyDown(e, idx, false)}
                                  />
                                </td>
                              )}

                              <td className="p-0 relative">
                                <input 
                                  type="text" 
                                  className="w-full h-full py-3 px-4 text-xs font-medium text-slate-500 dark:text-slate-400 bg-transparent outline-none focus:bg-amber-50 focus:text-slate-800 dark:focus:bg-amber-950/20 dark:focus:text-slate-100 placeholder:text-slate-300 dark:placeholder:text-slate-500" 
                                  value={r.comment || ''}
                                  placeholder="Location / Ref..."
                                  onChange={(e) => updateDim(r.id, 'comment', e.target.value)}
                                  onKeyDown={(e) => handleDimKeyDown(e, idx, true)}
                                />
                              </td>
                              <td className="p-0 text-center">
                                <button onClick={() => setFormData({...formData, dimensionRows: formData.dimensionRows.filter((dr) => dr.id !== r.id)})} className="p-2 text-slate-300 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
                              </td>
                            </tr>
                          );
                        })}
                        {(formData.dimensionRows || []).length === 0 && (
                          <tr>
                             <td colSpan={7} className="py-10 text-center text-xs font-medium text-slate-400 dark:text-slate-500 italic bg-surface dark:bg-surface-900">
                                No measurements. Use smart expand or add rows.
                             </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="bg-surface dark:bg-surface-900 border-t border-slate-200 dark:border-slate-700 px-4 py-2 flex justify-between items-center text-xs font-medium text-slate-500 dark:text-slate-400">
                     <span>Rows: {(formData.dimensionRows || []).length}</span>
                     <span className="tabular-nums">Qty: {formData.quantity.toFixed(3)}</span>
                  </div>
               </div>
             </div>
           )}

           {activeTab === 'market' && (
             <div className="space-y-5 animate-in fade-in h-full overflow-y-auto">
               <div className="rounded-app-lg border border-slate-200/80 dark:border-slate-700 bg-surface dark:bg-surface-900 shadow-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="workspace-chip">
                        <ShoppingBag className="w-3 h-3" />
                        Research workspace
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-slate-800 dark:text-slate-100">Market research</h3>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">AI-assisted product intelligence, pricing direction, and specification cues.</p>
                    </div>
                    {!isLoadingAnything && (
                      <div className="rounded-app border border-slate-200/80 dark:border-slate-700 bg-surface-muted/50 dark:bg-surface-800/60 px-3 py-2 text-right">
                        <div className="text-[11px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Products</div>
                        <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{productSuggestions.length}</div>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex gap-3 items-end">
                     <div className="flex-1">
                        <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400 mb-2 block flex items-center gap-1.5"><Filter className="w-3 h-3"/> Requirements</label>
                        <input 
                           type="text" 
                           value={marketRequirements}
                           onChange={(e) => setMarketRequirements(e.target.value)}
                           onKeyDown={(e) => e.key === 'Enter' && handleMarketResearch()}
                           placeholder="e.g. Bosch only, under GBP 50/m2..."
                           className="w-full bg-surface dark:bg-surface-900 border border-slate-200 dark:border-slate-600 rounded-app-sm px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                        />
                     </div>
                     <button onClick={handleMarketResearch} disabled={isLoadingAnything} className="workspace-secondary-btn h-[42px] shrink-0 text-xs disabled:opacity-70">
                        {isLoadingAnything ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Refresh research
                     </button>
                  </div>
               </div>
               
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Market summary</span>
                        {isAnalysisLoading && <Loader2 className="w-3 h-3 animate-spin text-primary-500" />}
                      </div>
                      
                      {isAnalysisLoading ? (
                          <div className="bg-surface dark:bg-surface-900 rounded-app-lg border border-slate-200 dark:border-slate-700 p-6 flex flex-col items-center justify-center py-12 shadow-card">
                              <Loader2 className="w-6 h-6 animate-spin text-primary-400 mb-3" />
                              <span className="text-xs font-medium text-slate-400 dark:text-slate-500">Searching the market...</span>
                          </div>
                      ) : (
                          <div className="bg-surface dark:bg-surface-900 rounded-app-lg border border-slate-200 dark:border-slate-700 p-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed min-h-[180px] shadow-card">
                              {marketAnalysis ? formatAIResponse(marketAnalysis) : <span className="text-slate-400 dark:text-slate-500 italic">Run refresh to generate a market summary for this item.</span>}
                          </div>
                      )}
                  </div>

                  <div className="space-y-3">
                      <div className="flex items-center gap-2">
                         <ShoppingBag className="w-4 h-4 text-slate-400 dark:text-slate-500" /> 
                         <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Product recommendations</span>
                         {isProductsLoading && <Loader2 className="w-3 h-3 animate-spin text-primary-500" />}
                      </div>

                      {isProductsLoading ? (
                         <div className="bg-surface dark:bg-surface-900 rounded-app-lg border border-slate-200 dark:border-slate-700 p-6 flex flex-col items-center justify-center py-12 shadow-card">
                             <Loader2 className="w-6 h-6 animate-spin text-primary-400 mb-3" />
                             <span className="text-xs font-medium text-slate-400 dark:text-slate-500">Finding products...</span>
                         </div>
                      ) : (
                         <>
                           {productSuggestions.length > 0 ? (
                             <div className="space-y-3">
                                {productSuggestions.map((prod, idx) => (
                                  <button 
                                    key={idx} 
                                    onClick={() => applyProductSuggestion(prod)}
                                    disabled={isRefining}
                                    className="w-full text-left bg-surface dark:bg-surface-900 p-4 rounded-app-lg border border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-600 hover:shadow-card-hover transition-all group relative disabled:opacity-70"
                                  >
                                     <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <span className="inline-flex items-center gap-1 rounded-app-sm border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-sm dark:border-slate-700 dark:bg-surface-800 dark:text-slate-200">
                                          {isRefining ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Apply
                                        </span>
                                     </div>
                                     <div className="pr-16">
                                       <div className="flex items-start justify-between gap-3">
                                          <h5 className="font-semibold text-slate-900 dark:text-slate-100 text-sm leading-6">{prod.name}</h5>
                                       </div>
                                       <div className="flex flex-wrap items-center gap-2 mt-2 mb-2">
                                           <span className="text-xs text-slate-500 dark:text-slate-400">{prod.manufacturer}</span>
                                           <span className="bg-surface-muted dark:bg-surface-800 text-slate-700 dark:text-slate-300 px-2 py-1 rounded-full text-[11px] font-medium">{prod.priceIndication || 'POA'}</span>
                                       </div>
                                       <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-5">{prod.description}</p>
                                     </div>
                                  </button>
                                ))}
                             </div>
                           ) : (
                             <div className="bg-surface dark:bg-surface-900 rounded-app-lg p-8 text-center border border-slate-200 dark:border-slate-700 shadow-card">
                                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">No recommendations yet</div>
                                <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">Run refresh to surface product suggestions for this description.</div>
                             </div>
                           )}
                         </>
                      )}
                  </div>
               </div>
             </div>
           )}
        </div>
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center bg-surface-muted dark:bg-surface-800 shrink-0">
          {!isLibraryMode ? (
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 tabular-nums">Total: {formatCurrency(safeMul(formData.quantity, formData.rate))}</div>
          ) : (
             <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Library item</span>
          )}
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500 hidden lg:inline">Ctrl+S to save</span>
            <button onClick={onSave} className="workspace-primary-btn px-5 py-2 text-xs" title="Save (Ctrl+S)">
                {isLibraryMode ? 'Save standard' : 'Save changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
