import React, { useState } from 'react';
import { Info, KeyRound, Monitor, Moon, Paintbrush2, Save, Settings, Sun, Trash2, Upload, X } from 'lucide-react';
import { open } from '@tauri-apps/plugin-dialog';
import type {
  BillLineFontFamily,
  BillLineFontSize,
  BillLineStyleConfig,
  BillLineStyleKey,
  BillWorkspaceLayout,
  BillWorkspaceMode,
  Project,
} from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import type { ThemePreference } from '../../contexts/ThemeContext';
import { useModalFocus } from '../../hooks/useModalFocus';
import { useToast } from '../../contexts/ToastContext';
import { useAppContext } from '../../contexts/AppContext';
import { importGeminiConfigFromPath, removeGeminiConfig } from '../../services/geminiService';
import { useHelpContext } from '../../hooks/useHelpContext';
import { HelpButton } from '../Help/HelpButton';

interface ProjectSettingsModalProps {
  project: Project;
  onSave: (updates: Partial<Project>) => void;
  onClose: () => void;
}

type SettingsTab = 'workspace' | 'styles' | 'project' | 'recovery';

const fieldLabelClass = 'mb-2 block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500';

const STYLE_LABELS: Record<BillLineStyleKey, string> = {
  GENERAL_HEADING: 'General heading',
  MAJOR_HEADING: 'Major heading',
  SUB_SECTION: 'Sub heading',
  COMMENT: 'Comment',
  PROVISIONAL_SUM: 'Provisional sum',
  PC_SUM: 'Prime cost sum',
};

const DEFAULT_LINE_STYLES: Record<BillLineStyleKey, BillLineStyleConfig> = {
  GENERAL_HEADING: { fontFamily: 'sans', fontSize: 'sm', fontColor: '#ffffff', backgroundColor: '#0f172a', bold: true, underline: false, italic: false, uppercase: false },
  MAJOR_HEADING: { fontFamily: 'sans', fontSize: 'sm', fontColor: '#0f172a', backgroundColor: '#f1f5f9', bold: true, underline: false, italic: false, uppercase: false },
  SUB_SECTION: { fontFamily: 'sans', fontSize: 'sm', fontColor: '#0f172a', backgroundColor: '#ffffff', bold: true, underline: false, italic: false, uppercase: false },
  COMMENT: { fontFamily: 'sans', fontSize: 'sm', fontColor: '#64748b', backgroundColor: '#ffffff', bold: false, underline: false, italic: true, uppercase: false },
  PROVISIONAL_SUM: { fontFamily: 'sans', fontSize: 'sm', fontColor: '#92400e', backgroundColor: '#fffbeb', bold: true, underline: false, italic: false, uppercase: false },
  PC_SUM: { fontFamily: 'sans', fontSize: 'sm', fontColor: '#6b21a8', backgroundColor: '#faf5ff', bold: true, underline: false, italic: false, uppercase: false },
};

function legacyProjectLineStyles(project: Project): Record<BillLineStyleKey, BillLineStyleConfig> {
  const headingStyle = project.headingDisplayStyle || 'BOLD';
  const commentStyle = project.commentDisplayStyle || 'MUTED_ITALIC';
  return {
    GENERAL_HEADING: { ...DEFAULT_LINE_STYLES.GENERAL_HEADING, uppercase: headingStyle === 'BOLD_UPPERCASE', underline: headingStyle === 'BOLD_UNDERLINE' },
    MAJOR_HEADING: { ...DEFAULT_LINE_STYLES.MAJOR_HEADING, uppercase: headingStyle === 'BOLD_UPPERCASE', underline: headingStyle === 'BOLD_UNDERLINE' },
    SUB_SECTION: { ...DEFAULT_LINE_STYLES.SUB_SECTION, uppercase: headingStyle === 'BOLD_UPPERCASE', underline: headingStyle === 'BOLD_UNDERLINE' },
    COMMENT: { ...DEFAULT_LINE_STYLES.COMMENT, italic: commentStyle !== 'PLAIN', fontColor: commentStyle === 'MUTED_ITALIC' ? '#64748b' : '#475569' },
    PROVISIONAL_SUM: { ...DEFAULT_LINE_STYLES.PROVISIONAL_SUM },
    PC_SUM: { ...DEFAULT_LINE_STYLES.PC_SUM },
  };
}

function buildLineStyles(project: Project): Record<BillLineStyleKey, BillLineStyleConfig> {
  const legacy = legacyProjectLineStyles(project);
  const next = {} as Record<BillLineStyleKey, BillLineStyleConfig>;
  (Object.keys(DEFAULT_LINE_STYLES) as BillLineStyleKey[]).forEach((key) => {
    next[key] = { ...DEFAULT_LINE_STYLES[key], ...legacy[key], ...(project.billLineStyles?.[key] || {}) };
  });
  return next;
}

function compactCardClass(selected: boolean) {
  return selected
    ? 'rounded-app border border-primary-300 bg-primary-50 px-3 py-3 text-left shadow-sm dark:border-primary-700 dark:bg-primary-900/25'
    : 'rounded-app border border-slate-200 bg-surface px-3 py-3 text-left transition hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600';
}

function ToggleCard({ enabled, title, detail, onClick }: { enabled: boolean; title: string; detail: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start justify-between gap-4 rounded-app border p-4 text-left transition-all ${
        enabled ? 'border-primary-300 bg-primary-50 shadow-sm dark:border-primary-700 dark:bg-primary-900/25' : 'border-slate-200 bg-surface hover:border-slate-300 dark:border-slate-700 dark:bg-surface-800 dark:hover:border-slate-600'
      }`}
    >
      <div>
        <div className={`text-sm font-semibold ${enabled ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>{title}</div>
        <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{detail}</p>
      </div>
      <div className={`mt-1 flex h-6 w-11 items-center rounded-full px-1 transition-colors ${enabled ? 'bg-primary-500 dark:bg-primary-400' : 'bg-slate-300 dark:bg-slate-600'}`}>
        <div className={`h-4 w-4 rounded-full bg-white transition-transform ${enabled ? 'translate-x-5' : 'translate-x-0'}`} />
      </div>
    </button>
  );
}

function StyleToggle({ checked, label, onChange }: { checked: boolean; label: string; onChange: (next: boolean) => void }) {
  return (
    <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-surface-950 dark:text-slate-200">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" />
      {label}
    </label>
  );
}

export const ProjectSettingsModal: React.FC<ProjectSettingsModalProps> = ({ project, onSave, onClose }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('workspace');
  const [name, setName] = useState(project.name);
  const [client, setClient] = useState(project.client);
  const [location, setLocation] = useState(project.location);
  const [standard, setStandard] = useState<'SMM7' | 'NRM2'>(project.measurementStandard || 'SMM7');
  const [ohp, setOhp] = useState(project.ohpPercentage || 0);
  const [billWorkspaceLayout, setBillWorkspaceLayout] = useState<BillWorkspaceLayout>(project.billWorkspaceLayout || 'FOCUSED_SECTION');
  const [billWorkspaceMode, setBillWorkspaceMode] = useState<BillWorkspaceMode>(project.billWorkspaceMode || 'GUIDED');
  const [renumberNumericBillsOnReorder, setRenumberNumericBillsOnReorder] = useState(project.renumberNumericBillsOnReorder !== false);
  const [showWorkflowGuidance, setShowWorkflowGuidance] = useState(project.showWorkflowGuidance !== false);
  const [autoSnapshotsEnabled, setAutoSnapshotsEnabled] = useState(project.autoSnapshotsEnabled !== false);
  const [billLineStyles, setBillLineStyles] = useState<Record<BillLineStyleKey, BillLineStyleConfig>>(() => buildLineStyles(project));
  const [activeStyleKey, setActiveStyleKey] = useState<BillLineStyleKey>('GENERAL_HEADING');
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();
  const { isGeminiConfigured, geminiConfigSource, refreshGeminiConfiguration, openHelp } = useAppContext();
  useHelpContext('PROJECT_SETTINGS');
  const [isAiConfigBusy, setIsAiConfigBusy] = useState(false);
  const { contentRef, contentProps } = useModalFocus(true, onClose);

  const previewStyle = billLineStyles[activeStyleKey];
  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'workspace', label: 'Workspace' },
    { id: 'styles', label: 'Bill styles' },
    { id: 'project', label: 'Project rules' },
    { id: 'recovery', label: 'Recovery & AI' },
  ];

  const updateStyle = <K extends keyof BillLineStyleConfig>(key: K, value: BillLineStyleConfig[K]) => {
    setBillLineStyles((current) => ({ ...current, [activeStyleKey]: { ...current[activeStyleKey], [key]: value } }));
  };

  const handleSave = () => {
    onSave({
      name,
      client,
      location,
      measurementStandard: standard,
      ohpPercentage: Number(ohp),
      billWorkspaceLayout,
      billWorkspaceMode,
      renumberNumericBillsOnReorder,
      showWorkflowGuidance,
      autoSnapshotsEnabled,
      billLineStyles,
    });
    onClose();
  };

  const handleImportAiConfig = async () => {
    try {
      const selected = await open({ multiple: false, filters: [{ name: 'JSON files', extensions: ['json'] }] });
      if (!selected || Array.isArray(selected)) return;
      setIsAiConfigBusy(true);
      await importGeminiConfigFromPath(selected);
      await refreshGeminiConfiguration();
      showToast({ type: 'success', message: 'AI configuration imported.' });
    } catch (error) {
      showToast({ type: 'error', message: error instanceof Error ? error.message : 'Unable to import AI configuration.' });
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
      showToast({ type: 'error', message: error instanceof Error ? error.message : 'Unable to remove AI configuration.' });
    } finally {
      setIsAiConfigBusy(false);
    }
  };

  const fontPreviewClass = previewStyle.fontFamily === 'serif' ? 'font-serif' : previewStyle.fontFamily === 'mono' ? 'font-mono' : 'font-sans';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 p-4 dark:bg-black/70" onClick={onClose}>
      <div ref={contentRef} {...contentProps} aria-labelledby="project-settings-title" data-help-id="help-project-settings" className="workspace-shell flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden" onClick={(event) => event.stopPropagation()}>
        <div className="border-b border-slate-200/80 bg-white/95 px-6 py-5 dark:border-slate-700/80 dark:bg-surface-900/95">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="workspace-chip mb-3">
                <Settings className="h-3.5 w-3.5" />
                Project settings
              </div>
              <h2 id="project-settings-title" className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-slate-50">Workspace preferences and bill styling</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">Keep project rules, workspace density, recovery options, and line styling together in one tighter settings panel.</p>
            </div>
            <div className="flex items-center gap-2">
              <HelpButton compact onClick={() => openHelp('PROJECT_SETTINGS')} />
              <button type="button" onClick={onClose} aria-label="Close project settings" className="workspace-secondary-btn px-3 py-2 text-xs">
                <X className="h-4 w-4" />
                Close
              </button>
            </div>
          </div>
        </div>
        <div className="border-b border-slate-200/80 bg-white/90 px-6 py-3 dark:border-slate-700/80 dark:bg-surface-900/90">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={compactCardClass(activeTab === tab.id)}>
                <div className={`text-sm font-semibold ${activeTab === tab.id ? 'text-primary-700 dark:text-primary-300' : 'text-slate-700 dark:text-slate-200'}`}>{tab.label}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto bg-white/90 px-6 py-5 dark:bg-surface-900/92">
          {activeTab === 'workspace' && (
            <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Appearance</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Theme and density</h3>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {([
                    { value: 'light' as ThemePreference, label: 'Light', icon: Sun },
                    { value: 'dark' as ThemePreference, label: 'Dark', icon: Moon },
                    { value: 'system' as ThemePreference, label: 'System', icon: Monitor },
                  ]).map(({ value, label, icon: Icon }) => (
                    <button key={value} type="button" onClick={() => setPreference(value)} className={compactCardClass(preference === value)}>
                      <div className="flex items-center gap-3">
                        <Icon className="h-4 w-4" />
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</span>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="mt-5 grid gap-3">
                  <ToggleCard enabled={showWorkflowGuidance} title="Show workflow guidance" detail="Keep next-step coaching visible for newer users, or turn it off for a cleaner advanced workspace." onClick={() => setShowWorkflowGuidance((prev) => !prev)} />
                  <ToggleCard enabled={renumberNumericBillsOnReorder} title="Renumber numeric bill names after reorder" detail="Only bill names already following Bill 1, Bill 2, and similar patterns are renamed." onClick={() => setRenumberNumericBillsOnReorder((prev) => !prev)} />
                </div>
              </section>

              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Bill workspace</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Mode and layout</h3>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <button type="button" onClick={() => setBillWorkspaceMode('GUIDED')} className={compactCardClass(billWorkspaceMode === 'GUIDED')}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Guided workspace</div>
                    <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Shows coaching panels and next-step guidance.</div>
                  </button>
                  <button type="button" onClick={() => setBillWorkspaceMode('CLEAN')} className={compactCardClass(billWorkspaceMode === 'CLEAN')}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Clean workspace</div>
                    <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Keeps the schedule denser and quieter for experienced users.</div>
                  </button>
                  <button type="button" onClick={() => setBillWorkspaceLayout('FOCUSED_SECTION')} className={compactCardClass(billWorkspaceLayout === 'FOCUSED_SECTION')}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Focused section</div>
                    <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Work through one section at a time.</div>
                  </button>
                  <button type="button" onClick={() => setBillWorkspaceLayout('FULL_BILL')} className={compactCardClass(billWorkspaceLayout === 'FULL_BILL')}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">Full bill</div>
                    <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Keep the entire bill visible as one continuous schedule.</div>
                  </button>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'styles' && (
            <div className="grid gap-5 xl:grid-cols-[0.92fr_1.08fr]">
              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Line styles</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Choose the line family</h3>
                </div>
                <div className="space-y-2">
                  {(Object.keys(STYLE_LABELS) as BillLineStyleKey[]).map((key) => (
                    <button key={key} type="button" onClick={() => setActiveStyleKey(key)} className={compactCardClass(activeStyleKey === key)}>
                      <div className="flex items-center gap-3">
                        <Paintbrush2 className="h-4 w-4" />
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{STYLE_LABELS[key]}</span>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="mt-5 rounded-app-lg border border-slate-200/80 bg-surface p-4 dark:border-slate-700 dark:bg-surface-900">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Live preview</div>
                  <div className={`mt-3 rounded-app border border-slate-200/80 px-4 py-3 ${fontPreviewClass} ${previewStyle.bold ? 'font-semibold' : 'font-medium'} ${previewStyle.italic ? 'italic' : ''} ${previewStyle.underline ? 'underline underline-offset-4' : ''} ${previewStyle.uppercase ? 'uppercase tracking-[0.08em]' : ''} ${previewStyle.fontSize === 'xs' ? 'text-xs' : previewStyle.fontSize === 'base' ? 'text-base' : previewStyle.fontSize === 'lg' ? 'text-lg' : 'text-sm'}`} style={{ color: previewStyle.fontColor, backgroundColor: previewStyle.backgroundColor }}>
                    {STYLE_LABELS[activeStyleKey]} preview
                  </div>
                </div>
              </section>

              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Style controls</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">{STYLE_LABELS[activeStyleKey]}</h3>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="text-sm">
                    <div className={fieldLabelClass}>Font family</div>
                    <select value={previewStyle.fontFamily} onChange={(event) => updateStyle('fontFamily', event.target.value as BillLineFontFamily)} className="workspace-input">
                      <option value="sans">Sans</option>
                      <option value="serif">Serif</option>
                      <option value="mono">Mono</option>
                    </select>
                  </label>
                  <label className="text-sm">
                    <div className={fieldLabelClass}>Text size</div>
                    <select value={previewStyle.fontSize} onChange={(event) => updateStyle('fontSize', event.target.value as BillLineFontSize)} className="workspace-input">
                      <option value="xs">Extra small</option>
                      <option value="sm">Small</option>
                      <option value="base">Base</option>
                      <option value="lg">Large</option>
                    </select>
                  </label>
                  <label className="text-sm">
                    <div className={fieldLabelClass}>Font colour</div>
                    <div className="flex items-center gap-3 rounded-app border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-surface-950">
                      <input type="color" value={previewStyle.fontColor} onChange={(event) => updateStyle('fontColor', event.target.value)} className="h-8 w-10 rounded border border-slate-200 bg-transparent p-0 dark:border-slate-700" />
                      <input value={previewStyle.fontColor} onChange={(event) => updateStyle('fontColor', event.target.value)} className="w-full bg-transparent text-sm text-slate-700 outline-none dark:text-slate-200" />
                    </div>
                  </label>
                  <label className="text-sm">
                    <div className={fieldLabelClass}>Background colour</div>
                    <div className="flex items-center gap-3 rounded-app border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-surface-950">
                      <input type="color" value={previewStyle.backgroundColor} onChange={(event) => updateStyle('backgroundColor', event.target.value)} className="h-8 w-10 rounded border border-slate-200 bg-transparent p-0 dark:border-slate-700" />
                      <input value={previewStyle.backgroundColor} onChange={(event) => updateStyle('backgroundColor', event.target.value)} className="w-full bg-transparent text-sm text-slate-700 outline-none dark:text-slate-200" />
                    </div>
                  </label>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <StyleToggle checked={previewStyle.bold} label="Bold" onChange={(next) => updateStyle('bold', next)} />
                  <StyleToggle checked={previewStyle.underline} label="Underline" onChange={(next) => updateStyle('underline', next)} />
                  <StyleToggle checked={previewStyle.italic} label="Italic" onChange={(next) => updateStyle('italic', next)} />
                  <StyleToggle checked={previewStyle.uppercase} label="Uppercase" onChange={(next) => updateStyle('uppercase', next)} />
                </div>
                <div className="mt-5 rounded-app-lg border border-slate-200/80 bg-surface p-4 dark:border-slate-700 dark:bg-surface-900">
                  <div className="flex items-start gap-3">
                    <div className="rounded-app bg-slate-100 p-2 text-slate-600 dark:bg-surface-800 dark:text-slate-300">
                      <Info className="h-4 w-4" />
                    </div>
                    <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">These styles affect the live bill workspace after save. Active and selected rows still use their stronger focus highlights so editing feedback remains clear.</p>
                  </div>
                </div>
              </section>
            </div>
          )}
          {activeTab === 'project' && (
            <div className="grid gap-5 xl:grid-cols-[0.92fr_1.08fr]">
              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Identity</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Project details</h3>
                </div>
                <div className="grid gap-4">
                  <div>
                    <label className={fieldLabelClass}>Project name</label>
                    <input aria-label="Project name" value={name} onChange={(event) => setName(event.target.value)} className="workspace-input" />
                  </div>
                  <div>
                    <label className={fieldLabelClass}>Client</label>
                    <input aria-label="Client" value={client} onChange={(event) => setClient(event.target.value)} className="workspace-input" />
                  </div>
                  <div>
                    <label className={fieldLabelClass}>Location</label>
                    <input aria-label="Location" value={location} onChange={(event) => setLocation(event.target.value)} className="workspace-input" />
                  </div>
                </div>
              </section>

              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Commercial defaults</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Measurement and markup</h3>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <button type="button" onClick={() => setStandard('SMM7')} className={compactCardClass(standard === 'SMM7')}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">SMM7</div>
                    <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Traditional UK measurement method for established workflows.</div>
                  </button>
                  <button type="button" onClick={() => setStandard('NRM2')} className={compactCardClass(standard === 'NRM2')}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">NRM2</div>
                    <div className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">Modern detailed measurement standard for clearer cost reporting.</div>
                  </button>
                </div>
                <div className="mt-5 rounded-app-lg border border-amber-200/80 bg-amber-50/80 p-4 dark:border-amber-900/70 dark:bg-amber-900/20">
                  <div className="flex items-start gap-4">
                    <div className="rounded-app bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/35 dark:text-amber-300">
                      <Info className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-amber-900 dark:text-amber-100">Default markup</div>
                      <p className="mt-2 text-sm leading-6 text-amber-800/85 dark:text-amber-200/85">This allowance is applied to the measured net total to calculate the gross project value used across the workspace.</p>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <label className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">Markup %</label>
                        <input type="number" step="0.5" value={ohp} onChange={(event) => setOhp(parseFloat(event.target.value) || 0)} className="w-28 rounded-app-sm border border-amber-200 bg-white px-3 py-2 text-right text-sm font-semibold text-amber-900 outline-none dark:border-amber-800 dark:bg-surface-900 dark:text-amber-100" />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
          {activeTab === 'recovery' && (
            <div className="grid gap-5 xl:grid-cols-[0.86fr_1.14fr]">
              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">Recovery</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Protect your work</h3>
                </div>
                <ToggleCard enabled={autoSnapshotsEnabled} title="Auto-snapshot before risky actions" detail="Create restore points automatically before imports, AI bulk generation, and tender apply-back actions." onClick={() => setAutoSnapshotsEnabled((prev) => !prev)} />
              </section>

              <section className="workspace-sidebar p-5">
                <div className="mb-5">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-500">AI configuration</div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-950 dark:text-slate-50">Desktop AI access</h3>
                </div>
                <div className="rounded-app-lg border border-slate-200/80 bg-surface p-4 dark:border-slate-700 dark:bg-surface-900">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${isGeminiConfigured ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300' : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-surface-800 dark:text-slate-300'}`}>
                          <KeyRound className="h-3.5 w-3.5" />
                          {isGeminiConfigured ? 'Configured' : 'Not configured'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">Source: {geminiConfigSource === 'env' ? 'Local developer environment' : geminiConfigSource === 'imported' ? 'Imported private JSON' : 'None'}</div>
                      </div>
                      <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">Import a private AI config JSON on each trusted machine. It stays local to the desktop app and is excluded from project exports and backups.</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button type="button" onClick={handleImportAiConfig} disabled={isAiConfigBusy} className="workspace-secondary-btn">
                        <Upload className="h-4 w-4" />
                        {isGeminiConfigured ? 'Replace AI config' : 'Import AI config'}
                      </button>
                      <button type="button" onClick={handleRemoveAiConfig} disabled={isAiConfigBusy || geminiConfigSource !== 'imported'} className="workspace-secondary-btn">
                        <Trash2 className="h-4 w-4" />
                        Remove imported config
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
        <div className="bg-white/95 px-6 py-4 dark:bg-surface-900/95">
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
