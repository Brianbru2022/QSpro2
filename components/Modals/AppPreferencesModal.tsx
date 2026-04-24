import React, { useRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, Keyboard, Lock, Monitor, Moon, Settings, Sun, Trash2, Upload, X } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import type { ThemePreference } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { useAppContext } from '../../contexts/AppContext';
import { useModalFocus } from '../../hooks/useModalFocus';
import { useSpellcheckPreference } from '../../hooks/useSpellcheckPreference';
import { importGeminiConfigFromDialog, importGeminiConfigFromJson, removeGeminiConfig, validateAndStoreGeminiConfig } from '../../services/geminiService';
import { useHelpContext } from '../../hooks/useHelpContext';
import { HelpButton } from '../Help/HelpButton';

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
  const { isGeminiConfigured, geminiConfigSource, refreshGeminiConfiguration, openHelp } = useAppContext();
  useHelpContext('APP_PREFERENCES');
  const [isAiConfigBusy, setIsAiConfigBusy] = useState(false);
  const [showManualConfig, setShowManualConfig] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [manualProvider] = useState('gemini');
  const [manualApiKey, setManualApiKey] = useState('');
  const [manualDefaultModel, setManualDefaultModel] = useState('gemini-3-flash-preview');
  const [manualAnalysisModel, setManualAnalysisModel] = useState('gemini-3-flash-preview');
  const [manualHierarchyModel, setManualHierarchyModel] = useState('gemini-3-pro-preview');
  const { preference: spellcheckPreference, setPreference: setSpellcheckPreference } = useSpellcheckPreference();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { contentRef, contentProps } = useModalFocus(isOpen, onClose);

  if (!isOpen) return null;

  const importAiConfigJson = async (json: string) => {
    setIsAiConfigBusy(true);
    try {
      await importGeminiConfigFromJson(json);
      await refreshGeminiConfiguration();
      showToast({ type: 'success', message: 'AI configuration imported.' });
    } finally {
      setIsAiConfigBusy(false);
    }
  };

  const handleImportAiConfig = async () => {
    try {
      setIsAiConfigBusy(true);
      const status = await importGeminiConfigFromDialog();
      if (!status) {
        setIsAiConfigBusy(false);
        fileInputRef.current?.click();
        return;
      }
      await refreshGeminiConfiguration();
      setIsAiConfigBusy(false);
      showToast({ type: 'success', message: 'AI configuration imported.' });
    } catch {
      setIsAiConfigBusy(false);
      fileInputRef.current?.click();
    }
  };

  const handleAiConfigFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const json = await file.text();
      await importAiConfigJson(json);
    } catch (error) {
      showToast({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to import AI configuration.',
      });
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

  const handleManualAiConfigSave = async () => {
    try {
      setIsAiConfigBusy(true);
      await validateAndStoreGeminiConfig({
        provider: manualProvider,
        apiKey: manualApiKey,
        defaultModel: manualDefaultModel,
        analysisModel: manualAnalysisModel,
        hierarchyModel: manualHierarchyModel,
      });
      await refreshGeminiConfiguration();
      setShowManualConfig(false);
      setShowApiKey(false);
      setManualApiKey('');
      showToast({ type: 'success', message: 'AI configuration validated and stored securely.' });
    } catch (error) {
      showToast({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to validate AI configuration.',
      });
    } finally {
      setIsAiConfigBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-md dark:bg-black/60" onClick={onClose}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleAiConfigFileChange}
      />
      <div
        ref={contentRef}
        {...contentProps}
        aria-labelledby="app-preferences-title"
        data-help-id="help-app-preferences"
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
            <div className="flex items-center gap-2">
              <HelpButton compact onClick={() => openHelp('APP_PREFERENCES')} />
              <button type="button" onClick={onClose} aria-label="Close preferences" className="workspace-secondary-btn px-3 py-2 text-xs">
                <X className="h-4 w-4" />
                Close
              </button>
            </div>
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
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Writing tools</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Spell check</h3>
            </div>
            <div className="grid gap-4 rounded-app-lg border border-slate-200/80 bg-surface p-5 dark:border-slate-700 dark:bg-surface-900 md:grid-cols-[1fr_auto] md:items-start">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Desktop spelling assistance</div>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Use browser-native spell checking in editors and text areas. Default language is UK English.
                </p>
              </div>
              <label className="inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-surface-950 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={spellcheckPreference.enabled}
                  onChange={(event) => setSpellcheckPreference({ ...spellcheckPreference, enabled: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                Enable spell check
              </label>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {([
                { value: 'en-GB' as const, label: 'UK English', hint: 'Default for this app' },
                { value: 'en-US' as const, label: 'US English', hint: 'Alternative dictionary' },
              ]).map(({ value, label, hint }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSpellcheckPreference({ ...spellcheckPreference, language: value })}
                  aria-pressed={spellcheckPreference.language === value}
                  className={`rounded-app border p-4 text-left transition-all ${spellcheckPreference.language === value ? 'border-primary-300 bg-primary-50 shadow-sm dark:border-primary-700 dark:bg-primary-900/30' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'}`}
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div>
                </button>
              ))}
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
                  <button
                    type="button"
                    onClick={() => setShowManualConfig((prev) => !prev)}
                    disabled={isAiConfigBusy}
                    className="workspace-secondary-btn"
                  >
                    <Lock className="h-4 w-4" />
                    {showManualConfig ? 'Hide manual setup' : isGeminiConfigured ? 'Replace manually' : 'Enter manually'}
                  </button>
                </div>
              </div>
              {isGeminiConfigured ? (
                <div className="mt-4 rounded-app-lg border border-emerald-200/80 bg-emerald-50/80 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200">
                  AI credentials are stored locally and hidden. Remove or replace the stored config to change them.
                </div>
              ) : null}
              {showManualConfig ? (
                <div className="mt-5 rounded-app-lg border border-slate-200/80 bg-white/80 p-4 dark:border-slate-700 dark:bg-surface-950/60">
                  <div className="mb-4">
                    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">Manual secure setup</div>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      Enter the AI credentials once, validate them against Gemini, then the app stores them locally and hides the secret.
                    </p>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="text-sm">
                      <div className="mb-2 font-medium text-slate-700 dark:text-slate-200">Provider</div>
                      <input
                        value={manualProvider}
                        disabled
                        className="w-full rounded-app border border-slate-200 bg-slate-50 px-3 py-2 text-slate-500 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-400"
                      />
                    </label>
                    <label className="text-sm md:col-span-2">
                      <div className="mb-2 font-medium text-slate-700 dark:text-slate-200">API key</div>
                      <div className="flex gap-2">
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          value={manualApiKey}
                          onChange={(event) => setManualApiKey(event.target.value)}
                          placeholder="Paste your Gemini API key"
                          className="w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey((prev) => !prev)}
                          className="workspace-secondary-btn px-3"
                        >
                          {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </label>
                    <label className="text-sm">
                      <div className="mb-2 font-medium text-slate-700 dark:text-slate-200">Default model</div>
                      <input
                        value={manualDefaultModel}
                        onChange={(event) => setManualDefaultModel(event.target.value)}
                        className="w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm">
                      <div className="mb-2 font-medium text-slate-700 dark:text-slate-200">Analysis model</div>
                      <input
                        value={manualAnalysisModel}
                        onChange={(event) => setManualAnalysisModel(event.target.value)}
                        className="w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm md:col-span-2">
                      <div className="mb-2 font-medium text-slate-700 dark:text-slate-200">Hierarchy model</div>
                      <input
                        value={manualHierarchyModel}
                        onChange={(event) => setManualHierarchyModel(event.target.value)}
                        className="w-full rounded-app border border-slate-200 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-surface-900 dark:text-slate-100"
                      />
                    </label>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleManualAiConfigSave}
                      disabled={isAiConfigBusy || !manualApiKey.trim()}
                      className="workspace-primary-btn"
                    >
                      <KeyRound className="h-4 w-4" />
                      Validate and store securely
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowManualConfig(false);
                        setShowApiKey(false);
                      }}
                      className="workspace-secondary-btn"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
