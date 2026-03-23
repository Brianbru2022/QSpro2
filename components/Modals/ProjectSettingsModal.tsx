import React, { useState } from 'react';
import { Info, KeyRound, Monitor, Moon, Save, Settings, Sun, Trash2, Upload, X } from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';
import { Project, BillWorkspaceLayout } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import type { ThemePreference } from '../../contexts/ThemeContext';
import { useModalFocus } from '../../hooks/useModalFocus';
import { useToast } from '../../contexts/ToastContext';
import { useAppContext } from '../../contexts/AppContext';
import { importGeminiConfigFromPath, removeGeminiConfig } from '../../services/geminiService';

interface ProjectSettingsModalProps {
  project: Project;
  onSave: (updates: Partial<Project>) => void;
  onClose: () => void;
}

export const ProjectSettingsModal: React.FC<ProjectSettingsModalProps> = ({ project, onSave, onClose }) => {
  const [name, setName] = useState(project.name);
  const [client, setClient] = useState(project.client);
  const [location, setLocation] = useState(project.location);
  const [standard, setStandard] = useState<'SMM7' | 'NRM2'>(project.measurementStandard || 'SMM7');
  const [ohp, setOhp] = useState(project.ohpPercentage || 0);
  const [billWorkspaceLayout, setBillWorkspaceLayout] = useState<BillWorkspaceLayout>(project.billWorkspaceLayout || 'FOCUSED_SECTION');
  const [autoSnapshotsEnabled, setAutoSnapshotsEnabled] = useState(project.autoSnapshotsEnabled !== false);
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();
  const { isGeminiConfigured, geminiConfigSource, refreshGeminiConfiguration } = useAppContext();
  const [isAiConfigBusy, setIsAiConfigBusy] = useState(false);
  const { contentRef, contentProps } = useModalFocus(true, onClose);

  const handleSave = () => {
    onSave({
      name,
      client,
      location,
      measurementStandard: standard,
      ohpPercentage: Number(ohp),
      billWorkspaceLayout,
      autoSnapshotsEnabled,
    });
    onClose();
  };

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
        aria-labelledby="project-settings-title"
        aria-describedby="project-settings-desc"
        className="workspace-shell flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="border-b border-slate-200/80 bg-white/92 px-6 py-5 dark:border-slate-700/80 dark:bg-surface-900/95">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="workspace-chip mb-3">
                <Settings className="h-3.5 w-3.5" />
                Project settings
              </div>
              <h2 id="project-settings-title" className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Workspace preferences and project rules</h2>
              <p id="project-settings-desc" className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">
                Update project identity, measurement rules, display theme, and default commercial markup from one place.
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close project settings" className="workspace-secondary-btn px-3 py-2 text-xs">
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
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Bill workspace</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Layout mode</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {([
                {
                  value: 'FOCUSED_SECTION' as BillWorkspaceLayout,
                  label: 'Focused section',
                  hint: 'Show one selected section at a time with the side navigator driving the workspace.',
                },
                {
                  value: 'FULL_BILL' as BillWorkspaceLayout,
                  label: 'Full bill',
                  hint: 'Show the whole bill in one continuous schedule while keeping the side navigator for jumping around.',
                },
              ]).map(({ value, label, hint }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setBillWorkspaceLayout(value)}
                  aria-pressed={billWorkspaceLayout === value}
                  className={`rounded-app border p-5 text-left transition-all ${billWorkspaceLayout === value ? 'border-primary-300 bg-primary-50 shadow-sm dark:border-primary-700 dark:bg-primary-900/30' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${billWorkspaceLayout === value ? 'border-primary-600 dark:border-primary-400' : 'border-slate-300 dark:border-slate-600'}`}>
                      {billWorkspaceLayout === value && <div className="h-2.5 w-2.5 rounded-full bg-primary-600 dark:bg-primary-400" />}
                    </div>
                    <span className={`text-sm font-semibold ${billWorkspaceLayout === value ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>{label}</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                    {hint}
                  </p>
                </button>
              ))}
            </div>
          </section>

          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Project details</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">General information</h3>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Project name</label>
                <input aria-label="Project name" value={name} onChange={e => setName(e.target.value)} className="workspace-input" />
              </div>
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Client</label>
                <input aria-label="Client" value={client} onChange={e => setClient(e.target.value)} className="workspace-input" />
              </div>
              <div className="md:col-span-2">
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Location</label>
                <input aria-label="Location" value={location} onChange={e => setLocation(e.target.value)} className="workspace-input" />
              </div>
            </div>
          </section>

          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Measurement rules</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Standard selection</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setStandard('SMM7')}
                aria-pressed={standard === 'SMM7'}
                className={`rounded-app border p-5 text-left transition-all ${standard === 'SMM7' ? 'border-primary-300 bg-primary-50 shadow-sm dark:border-primary-700 dark:bg-primary-900/30' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${standard === 'SMM7' ? 'border-primary-600 dark:border-primary-400' : 'border-slate-300 dark:border-slate-600'}`}>
                    {standard === 'SMM7' && <div className="h-2.5 w-2.5 rounded-full bg-primary-600 dark:bg-primary-400" />}
                  </div>
                  <span className={`text-sm font-semibold ${standard === 'SMM7' ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>SMM7</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Standard Method of Measurement 7. Traditional UK method, widely used for established estimating workflows.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setStandard('NRM2')}
                aria-pressed={standard === 'NRM2'}
                className={`rounded-app border p-5 text-left transition-all ${standard === 'NRM2' ? 'border-emerald-300 bg-emerald-50 shadow-sm dark:border-emerald-700 dark:bg-emerald-900/25' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${standard === 'NRM2' ? 'border-emerald-600 dark:border-emerald-400' : 'border-slate-300 dark:border-slate-600'}`}>
                    {standard === 'NRM2' && <div className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />}
                  </div>
                  <span className={`text-sm font-semibold ${standard === 'NRM2' ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-200'}`}>NRM2</span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  New Rules of Measurement 2. Modern detailed measurement standard for building works and commercial clarity.
                </p>
              </button>
            </div>
          </section>

          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Commercials</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Overheads and profit</h3>
            </div>
            <div className="rounded-app-lg border border-amber-200/80 bg-amber-50/80 p-5 dark:border-amber-900/70 dark:bg-amber-900/20">
              <div className="flex items-start gap-4">
                <div className="rounded-app bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/35 dark:text-amber-300">
                  <Info className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-100">Default markup</h4>
                  <p className="mt-2 text-sm leading-6 text-amber-800/85 dark:text-amber-200/85">
                    This percentage is applied to the net bill total to calculate the gross project value used across the workspace.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">Markup %</label>
                    <input
                      type="number"
                      step="0.5"
                      aria-label="Markup percentage"
                      value={ohp}
                      onChange={e => setOhp(parseFloat(e.target.value) || 0)}
                      className="w-28 rounded-app-sm border border-amber-200 bg-white px-3 py-2 text-right text-sm font-semibold text-amber-900 outline-none dark:border-amber-800 dark:bg-surface-900 dark:text-amber-100"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="workspace-sidebar p-5">
            <div className="mb-5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400 dark:text-slate-500">Safety</div>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Automatic restore points</h3>
            </div>
            <button
              type="button"
              onClick={() => setAutoSnapshotsEnabled((prev) => !prev)}
              className={`flex w-full items-start justify-between gap-4 rounded-app border p-5 text-left transition-all ${autoSnapshotsEnabled ? 'border-emerald-300 bg-emerald-50 shadow-sm dark:border-emerald-700 dark:bg-emerald-900/25' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'}`}
            >
              <div>
                <div className={`text-sm font-semibold ${autoSnapshotsEnabled ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-200'}`}>
                  Auto-snapshot before risky actions
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Create restore points automatically before schedule imports, AI bulk generation, and tender apply-back.
                </p>
              </div>
              <div className={`mt-1 flex h-6 w-11 items-center rounded-full px-1 transition-colors ${autoSnapshotsEnabled ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'}`}>
                <div className={`h-4 w-4 rounded-full bg-white transition-transform ${autoSnapshotsEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
              </div>
            </button>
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
                    Import a private AI config JSON on each machine you trust. The app stores it locally for desktop use and does not include it in project exports or backups.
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

        <div className="bg-white/92 px-6 py-4 dark:bg-surface-900/95">
          <div className="workspace-toolbar flex justify-end gap-3">
            <button type="button" onClick={onClose} className="workspace-secondary-btn">Cancel</button>
            <button type="button" onClick={handleSave} className="workspace-primary-btn">
              <Save className="h-4 w-4" />
              Save settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
