/**
 * Full-screen overlay when AI needs clarification questions from the user.
 */
import React, { useState, useEffect } from 'react';
import { HelpCircle, Send, Play, X, Paperclip } from 'lucide-react';
import type { AIClarification } from '../../types';
import { useModalFocus } from '../../hooks/useModalFocus';

export interface AiClarificationOverlayProps {
  visible: boolean;
  aiClarification: AIClarification | null;
  measurementModeEnabled?: boolean;
  aiAnswers: string;
  setAiAnswers: (v: string) => void;
  aiFiles: { name: string; mimeType: string; data: string }[];
  setAiFiles: React.Dispatch<React.SetStateAction<{ name: string; mimeType: string; data: string }[]>>;
  onFileUpload: (phase: 'items' | 'measurements', e: React.ChangeEvent<HTMLInputElement>) => void;
  onPaste: (phase: 'items' | 'measurements', e: React.ClipboardEvent) => void;
  onCancel: () => void;
  onJustGenerate: () => void;
  onSubmit: (combinedAnswers?: string) => void;
}

export function AiClarificationOverlay({
  visible,
  aiClarification,
  measurementModeEnabled = false,
  aiAnswers,
  setAiAnswers,
  aiFiles,
  setAiFiles,
  onFileUpload,
  onPaste,
  onCancel,
  onJustGenerate,
  onSubmit,
}: AiClarificationOverlayProps) {
  const { contentRef, contentProps } = useModalFocus(visible, onCancel);
  const [questionAnswers, setQuestionAnswers] = useState<string[]>([]);
  const isMeasurementPhase = aiClarification?.phase === 'measurements' || measurementModeEnabled;
  const phaseNumber = isMeasurementPhase ? 2 : 1;
  const phaseLabel = isMeasurementPhase ? 'Dimensions' : 'Bill items';

  useEffect(() => {
    if (visible && aiClarification?.questions?.length) {
      setQuestionAnswers(aiClarification.questions.map(() => ''));
    }
  }, [visible, aiClarification?.questions?.length]);

  const handleSubmit = () => {
    const parts: string[] = [];
    aiClarification?.questions.forEach((q, i) => {
      const a = questionAnswers[i]?.trim();
      if (a) parts.push(`Question: ${q}\nAnswer: ${a}`);
    });
    const general = aiAnswers.trim();
    if (general) parts.push(`Additional details: ${general}`);
    const combined = parts.join('\n\n') || general || '';
    onSubmit(combined);
  };

  if (!visible || !aiClarification) return null;

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-6"
      onPaste={(event) => onPaste(isMeasurementPhase ? 'measurements' : 'items', event)}
    >
      <div
        ref={contentRef}
        {...contentProps}
        aria-labelledby="ai-clarification-title"
        aria-describedby="ai-clarification-desc"
        className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-bottom-10 max-h-[90vh]"
      >
        <div className="px-6 py-4 border-b bg-indigo-50 dark:bg-indigo-900/20 flex items-center gap-3 shrink-0">
          <div className="bg-white dark:bg-slate-800 p-2 rounded-xl shadow-sm">
            <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700 dark:border-indigo-500/30 dark:bg-slate-800 dark:text-indigo-200">
                Phase {phaseNumber} of 2
              </span>
              <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                <span className={`h-2 w-8 rounded-full ${!isMeasurementPhase ? 'bg-slate-900 dark:bg-slate-100' : 'bg-slate-300 dark:bg-slate-700'}`} />
                <span className={`h-2 w-8 rounded-full ${isMeasurementPhase ? 'bg-slate-900 dark:bg-slate-100' : 'bg-slate-300 dark:bg-slate-700'}`} />
              </div>
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                {phaseLabel}
              </span>
            </div>
            <h3 id="ai-clarification-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {aiClarification.title || 'AI needs a few details'}
            </h3>
            <p id="ai-clarification-desc" className="text-slate-500 dark:text-slate-400 text-xs">
              {aiClarification.description || 'Refining scope and details'}
            </p>
          </div>
        </div>
        <div className="p-5 space-y-4 flex-1 overflow-y-auto min-h-0">
          <p className="text-slate-600 dark:text-slate-300 text-sm">
            {isMeasurementPhase
              ? 'Measurement mode is enabled, so the AI needs drawings or dimensional assumptions before it can generate reliable quantities.'
              : 'To generate accurate bill items, the AI needs a bit more information:'}
          </p>
          {isMeasurementPhase && (
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
              Upload measurement drawings, schedules, or mark-ups if you have them. If not, answer the question below with the exact size or assumption requested.
            </div>
          )}
          <div className="space-y-2">
            {aiClarification.questions.map((q, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center gap-1.5 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="bg-indigo-600 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0">
                    {idx + 1}
                  </span>
                  <p className="font-medium text-slate-800 dark:text-slate-200 text-sm">{q}</p>
                </div>
                <input
                  type="text"
                  aria-label={`Answer for question ${idx + 1}: ${q}`}
                  value={questionAnswers[idx] ?? ''}
                  onChange={(e) => {
                    setQuestionAnswers((prev) => {
                      const next = [...prev];
                      while (next.length <= idx) next.push('');
                      next[idx] = e.target.value;
                      return next;
                    });
                  }}
                  className="sm:w-48 w-full flex-shrink-0 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Your answer..."
                />
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {isMeasurementPhase ? 'Phase 2 drawings (optional)' : 'Phase 1 drawings / documents (optional)'}
            </label>
            <div className="flex flex-wrap gap-2 items-center">
              <label className="cursor-pointer bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-3 py-2 rounded-lg font-medium text-xs flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700">
                <Paperclip className="w-3.5 h-3.5" /> Upload
                <input type="file" multiple className="hidden" onChange={(event) => onFileUpload(isMeasurementPhase ? 'measurements' : 'items', event)} accept="image/*,.pdf,.txt,.csv,.json" aria-label="Upload clarification attachments" />
              </label>
              <span className="text-slate-400 dark:text-slate-500 text-[10px]">Ctrl+V to paste</span>
              {aiFiles.length > 0 && (
                <div className="flex gap-1.5 flex-wrap">
                  {aiFiles.map((f, i) => (
                    <span key={i} className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 border border-blue-100 dark:border-blue-800">
                      {f.name}
                      <button type="button" aria-label={`Remove attachment ${f.name}`} onClick={() => setAiFiles((prev) => prev.filter((_, j) => j !== i))} className="hover:text-red-500"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {isMeasurementPhase ? 'Measurement notes or assumptions (optional)' : 'General response (optional)'}
            </label>
            <textarea
              autoFocus={aiClarification.questions.length === 0}
              aria-label="General clarification response"
              value={aiAnswers}
              onChange={(e) => setAiAnswers(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg p-3 text-sm min-h-[72px] outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              placeholder={isMeasurementPhase ? 'e.g. external trench run 18m, average depth 1.2m, 600mm wide, 4 inspection pits...' : 'e.g. Concrete C35, 20mm aggregate...'}
            />
          </div>
        </div>
        <div className="px-5 py-4 border-t bg-slate-50 dark:bg-slate-800/50 flex gap-3 shrink-0">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 font-medium text-sm text-slate-500 dark:text-slate-400 hover:text-red-500">Cancel</button>
          {aiClarification.canSkip !== false && (
            <button type="button" aria-label="Continue without extra clarification" onClick={onJustGenerate} className="px-4 py-2.5 rounded-xl font-medium text-sm text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2">
              <Play className="w-3.5 h-3.5" /> {isMeasurementPhase ? 'Skip measurements' : 'Just generate'}
            </button>
          )}
          <button type="button" aria-label="Submit clarification answers to the AI assistant" onClick={handleSubmit} className="flex-1 px-4 py-2.5 bg-slate-900 dark:bg-slate-800 text-white rounded-xl font-medium text-sm shadow-lg flex items-center justify-center gap-2 hover:bg-slate-800 dark:hover:bg-slate-700">
            <Send className="w-4 h-4" /> Submit answers
          </button>
        </div>
      </div>
    </div>
  );
}
