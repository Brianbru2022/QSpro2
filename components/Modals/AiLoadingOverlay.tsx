/**
 * Full-screen overlay shown while AI is processing (e.g. generating BoQ hierarchy).
 */
import React from 'react';
import { Loader2, Cpu } from 'lucide-react';
import { useModalFocus } from '../../hooks/useModalFocus';

export interface AiLoadingOverlayProps {
  visible: boolean;
}

export function AiLoadingOverlay({ visible }: AiLoadingOverlayProps) {
  const { contentRef, contentProps } = useModalFocus(visible, () => {}, {
    closeOnEscape: false,
  });

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
      <div
        ref={contentRef}
        {...contentProps}
        aria-live="polite"
        aria-busy="true"
        aria-label="AI is working"
        className="bg-white dark:bg-slate-900 p-12 rounded-[3rem] shadow-2xl flex flex-col items-center gap-6 max-w-md w-full animate-in zoom-in"
      >
        <div className="relative">
          <Loader2 className="w-16 h-16 text-blue-600 dark:text-blue-400 animate-spin" />
          <Cpu className="w-6 h-6 text-indigo-500 dark:text-indigo-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <div className="text-center">
          <h3 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mb-2">AI is working…</h3>
          <p className="text-slate-500 dark:text-slate-400 font-medium">
            Processing your request and generating compliant bill items.
          </p>
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
          <div className="bg-blue-600 dark:bg-blue-500 h-full w-1/2 animate-[progress_2s_ease-in-out_infinite]" />
        </div>
      </div>
    </div>
  );
}
