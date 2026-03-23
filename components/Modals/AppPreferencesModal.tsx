import React, { useState } from 'react';
import { KeyRound, Keyboard, Monitor, Moon, Settings, Sun, Trash2, Upload, X } from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';
import { useTheme } from '../../contexts/ThemeContext';
import type { ThemePreference } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { useAppContext } from '../../contexts/AppContext';
import { useModalFocus } from '../../hooks/useModalFocus';
import { importGeminiConfigFromPath, removeGeminiConfig } from '../../services/geminiService';

export function AppPreferencesModal({
  isOpen,
  onClose,
  onOpenShortcuts,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOpenShortcuts: () => void;
}) {
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();
  const { isGeminiConfigured, geminiConfigSource, refreshGeminiConfiguration } = useAppContext();
  const [isAiConfigBusy, setIsAiConfigBusy] = useState(false);
  const { contentRef, contentProps } = useModalFocus(isOpen, onClose);

  if (!isOpen) return null;

  const handleImportAiConfig = async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{ name: 'JSON files', extensions: ['json'] }],
      });
      if (!selected || Array.isArray(selected)) return;

      setIsAiConfigBusy(true);
      await importGeminiConfigFromPath(selected);
      await refreshGeminiConfiguration();
      showToast({ type: 'success', message: 'AI configuration imported.' });
    } catch (error) {
      showToast({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to import AI configuration.',
      });
    } finally {
      setIsAiConfigBusy(false);
    }
  };

  const handleRemoveAiConfig = async () => {
    try {
      setIsAiConfigBusy(true);
      await removeGeminiConfig();
      await refreshGeminiConfiguration();
      showToast({ type: 'info', message: 'Imported AI configuration removed.' });
    } catch (error) {
      showToast({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to remove AI configuration.',
      });
    } finally {
      setIsAiConfigBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-md dark:bg-black/60" onClick={onClose}>
      <div
        ref={contentRef}
        {...contentProps}
        aria-labelledby="app-preferences-title"
        className="workspace-shell flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-slate-200/80 bg-white/92 px-6 py-5 dark:border-slate-700/80 dark:bg-surface-900/95">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="workspace-chip mb-3">
                <Settings className="h-3.5 w-3.5" />
                Preferences
              </div>
              <h2 id="app-preferences-title" className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">
                App preferences
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">
                Manage desktop theme, keyboard help, and your private AI configuration in one place.
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close preferences" className="workspace-secondary-btn px-3 py-2 text-xs">
              <X className="h-4 w-4" />
              Close
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto bg-white/88 px-6 py-6 dark:bg-surface-900/92">
          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Appearance</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Theme preference</h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {([
                { value: 'light' as ThemePreference, label: 'Light', icon: Sun, hint: 'Bright workspace' },
                { value: 'dark' as ThemePreference, label: 'Dark', icon: Moon, hint: 'Reduced glare' },
                { value: 'system' as ThemePreference, label: 'System', icon: Monitor, hint: 'Follow your OS' },
              ]).map(({ value, label, icon: Icon, hint }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPreference(value)}
                  aria-pressed={preference === value}
                  className={`rounded-app border p-4 text-left transition-all ${preference === value ? 'border-primary-300 bg-primary-50 shadow-sm dark:border-primary-700 dark:bg-primary-900/30' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`rounded-app-sm p-2 ${preference === value ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300' : 'bg-slate-100 text-slate-500 dark:bg-surface-800 dark:text-slate-300'}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{hint}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Navigation help</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Keyboard shortcuts</h3>
            </div>
            <div className="flex items-start justify-between gap-4 rounded-app-lg border border-slate-200/80 bg-surface p-5 dark:border-slate-700 dark:bg-surface-900">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Open the shortcuts guide</div>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Review workspace, bill-building, and tender shortcuts whenever you need a refresher.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShortcuts();
                }}
                className="workspace-secondary-btn shrink-0"
              >
                <Keyboard className="h-4 w-4" />
                View shortcuts
              </button>
            </div>
          </section>

          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">AI configuration</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Private desktop AI access</h3>
            </div>
            <div className="rounded-app-lg border border-slate-200/80 bg-surface p-5 dark:border-slate-700 dark:bg-surface-900">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${
                      isGeminiConfigured
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-300'
                    }`}>
                      <KeyRound className="h-3.5 w-3.5" />
                      {isGeminiConfigured ? 'Configured' : 'Not configured'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Source: {geminiConfigSource === 'env' ? 'Local developer environment' : geminiConfigSource === 'imported' ? 'Imported private JSON' : 'None'}
                    </div>
                  </div>
                  <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
                    Import your private AI config JSON on each machine you trust. It is stored locally for the desktop app and excluded from project exports and backups.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleImportAiConfig}
                    disabled={isAiConfigBusy}
                    className="workspace-secondary-btn"
                  >
                    <Upload className="h-4 w-4" />
                    {isGeminiConfigured ? 'Replace AI config' : 'Import AI config'}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveAiConfig}
                    disabled={isAiConfigBusy || geminiConfigSource !== 'imported'}
                    className="workspace-secondary-btn"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove imported config
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
