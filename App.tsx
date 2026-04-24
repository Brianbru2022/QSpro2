import React, { Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { BoQItem, ItemType, DimensionRow, AISuggestion, EditorConfig, HelpContextId } from './types';
import { useProjectData } from './hooks/useProjectData';
import { useToast } from './contexts/ToastContext';
import { useAiAssistant } from './hooks/useAiAssistant';
import { useAppActions } from './hooks/useAppActions';
import { AppContext } from './contexts/AppContext';
import { getGeminiConfigStatus, GEMINI_KEY_MESSAGE } from './services/geminiService';
import { getPreferredBillId } from './utils/projectSelection';
import { loadPersistedSessionState, persistSessionState, type PersistedSessionState } from './utils/appPersistence';
import { getHelpArticle } from './utils/helpContent';
import { HelpWalkthroughOverlay } from './components/Help/HelpWalkthroughOverlay';

const NoProjectView = React.lazy(() =>
  import('./components/Layout/NoProjectView').then((module) => ({ default: module.NoProjectView }))
);
const ProjectView = React.lazy(() =>
  import('./components/Layout/ProjectView').then((module) => ({ default: module.ProjectView }))
);
const AiClarificationOverlay = React.lazy(() =>
  import('./components/Modals/AiClarificationOverlay').then((module) => ({ default: module.AiClarificationOverlay }))
);
const AiLoadingOverlay = React.lazy(() =>
  import('./components/Modals/AiLoadingOverlay').then((module) => ({ default: module.AiLoadingOverlay }))
);

export const App: React.FC = () => {
  const { projects, setProjects, libraries, setLibraries, trades, setTrades, updateProject, saveStatus, lastSavedAt, saveError, persistenceBackend, isHydrated } = useProjectData();
  const { showToast } = useToast();

  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [activeBillId, setActiveBillId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'standard' | 'trade'>('standard');
  const [selectedTradeFilter, setSelectedTradeFilter] = useState<string>('UNASSIGNED');

  const [isLibraryWindowOpen, setIsLibraryWindowOpen] = useState(false);
  const [isTradesWindowOpen, setIsTradesWindowOpen] = useState(false);
  const [isTenderViewOpen, setIsTenderViewOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isCostPlanOpen, setIsCostPlanOpen] = useState(false);
  const [isAskAiOpen, setIsAskAiOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [helpContextId, setHelpContextId] = useState<HelpContextId>('HOME');
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [walkthroughContextId, setWalkthroughContextId] = useState<HelpContextId | null>(null);
  const [walkthroughStepIndex, setWalkthroughStepIndex] = useState(0);

  const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);

  const currentProject = useMemo(
    () => projects.find((p) => p.id === currentProjectId),
    [projects, currentProjectId]
  );
  const activeBill = useMemo(() => {
    if (!currentProject) return null;
    return currentProject.bills.find((b) => b.id === activeBillId) || null;
  }, [currentProject, activeBillId]);

  useEffect(() => {
    if (!currentProject) return;
    if (activeBillId && currentProject.bills.some((bill) => bill.id === activeBillId)) return;
    setActiveBillId(getPreferredBillId(currentProject));
  }, [currentProject, activeBillId]);

  const {
    isAiLoading,
    setIsAiLoading,
    isAskingAiQuestions,
    setIsAskingAiQuestions,
    aiClarification,
    setAiClarification,
    aiClarificationPhase,
    setAiClarificationPhase,
    aiAnswers,
    setAiAnswers,
    aiConversationHistory,
    setAiConversationHistory,
    aiFiles,
    setAiFiles,
    resetAiWorkflowFiles,
    promptConfig,
    setPromptConfig,
    handleFileUpload,
    handlePaste,
    handleAiHierarchyGeneration,
    submitAiClarification,
  } = useAiAssistant({
    currentProject,
    libraries,
    setLibraries,
    updateProject,
    setIsPromptOpen,
    showToast,
  });

  const [editorConfig, setEditorConfig] = useState<EditorConfig>({ billId: '', sectionId: '' });
  const [editFormData, setEditFormData] = useState({
    description: '',
    unit: '',
    quantity: 0,
    rate: 0,
    reference: '',
    tradePackageId: '',
    dimensionRows: [] as DimensionRow[],
    type: 'PRICED' as ItemType,
    aiLocks: {
      description: false,
      rate: false,
      measurements: false,
    },
  });
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [recoverySession, setRecoverySession] = useState<PersistedSessionState | null>(null);
  const [sessionStateLoaded, setSessionStateLoaded] = useState(false);
  const fallbackWarningShownRef = useRef(false);

  const [isGeminiConfigured, setIsGeminiConfigured] = useState<boolean | null>(null);
  const [geminiConfigSource, setGeminiConfigSource] = useState<'env' | 'imported' | 'none'>('none');
  const shellFallback = (
    <div className="flex h-screen items-center justify-center bg-surface-50 text-sm font-medium text-slate-500 dark:bg-surface-950 dark:text-slate-300">
      Loading workspace...
    </div>
  );
  const refreshGeminiConfiguration = useCallback(async () => {
    const status = await getGeminiConfigStatus();
    setIsGeminiConfigured(status.configured);
    setGeminiConfigSource(status.source);
  }, []);

  useEffect(() => {
    void refreshGeminiConfiguration();
  }, [refreshGeminiConfiguration]);

  useEffect(() => {
    if (!saveError) return;
    showToast({ type: 'error', message: `Autosave issue: ${saveError}` });
  }, [saveError, showToast]);

  const openHelp = useCallback((contextId?: HelpContextId) => {
    if (contextId) setHelpContextId(contextId);
    setIsHelpOpen(true);
  }, []);

  const closeHelp = useCallback(() => {
    setIsHelpOpen(false);
  }, []);

  const closeWalkthrough = useCallback(() => {
    setWalkthroughContextId(null);
    setWalkthroughStepIndex(0);
  }, []);

  const startWalkthrough = useCallback((contextId?: HelpContextId, stepId?: string) => {
    const nextContext = contextId || helpContextId;
    const steps = getHelpArticle(nextContext).walkthroughSteps || [];
    const initialIndex = stepId ? Math.max(0, steps.findIndex((step) => step.id === stepId)) : 0;
    setHelpContextId(nextContext);
    setIsHelpOpen(false);
    setWalkthroughContextId(nextContext);
    setWalkthroughStepIndex(initialIndex >= 0 ? initialIndex : 0);
  }, [helpContextId]);

  const nextWalkthroughStep = useCallback(() => {
    if (!walkthroughContextId) return;
    const steps = getHelpArticle(walkthroughContextId).walkthroughSteps || [];
    if (walkthroughStepIndex >= steps.length - 1) {
      closeWalkthrough();
      return;
    }
    setWalkthroughStepIndex((current) => current + 1);
  }, [closeWalkthrough, walkthroughContextId, walkthroughStepIndex]);

  const previousWalkthroughStep = useCallback(() => {
    setWalkthroughStepIndex((current) => Math.max(0, current - 1));
  }, []);

  useEffect(() => {
    if (!isHydrated || sessionStateLoaded) return;

    let cancelled = false;

    const hydrateSession = async () => {
      const persisted = await loadPersistedSessionState();
      if (cancelled) return;

      if (
        persisted?.wasOpen &&
        persisted.lastProjectId &&
        projects.some((project) => project.id === persisted.lastProjectId)
      ) {
        setRecoverySession(persisted);
      }

      setSessionStateLoaded(true);
    };

    void hydrateSession();

    return () => {
      cancelled = true;
    };
  }, [isHydrated, projects, sessionStateLoaded]);

  useEffect(() => {
    if (!isHydrated || !sessionStateLoaded) return;

    const writeOpenState = () => {
      void persistSessionState({
        lastProjectId: currentProjectId,
        lastBillId: activeBillId,
        wasOpen: true,
        updatedAt: new Date().toISOString(),
      });
    };

    writeOpenState();
  }, [activeBillId, currentProjectId, isHydrated, sessionStateLoaded]);

  useEffect(() => {
    if (!isHydrated || !sessionStateLoaded) return;

    const closeSession = () => {
      void persistSessionState({
        lastProjectId: currentProjectId,
        lastBillId: activeBillId,
        wasOpen: false,
        updatedAt: new Date().toISOString(),
      });
    };

    window.addEventListener('beforeunload', closeSession);
    window.addEventListener('pagehide', closeSession);

    return () => {
      window.removeEventListener('beforeunload', closeSession);
      window.removeEventListener('pagehide', closeSession);
    };
  }, [activeBillId, currentProjectId, isHydrated, sessionStateLoaded]);

  useEffect(() => {
    if (!isHydrated || persistenceBackend !== 'localStorage') return;
    if (fallbackWarningShownRef.current) return;
    fallbackWarningShownRef.current = true;
    showToast({
      type: 'error',
      message: 'Degraded mode: SQLite is unavailable. Export a JSON backup before closing the app.',
      duration: 6500,
    });
  }, [isHydrated, persistenceBackend, showToast]);

  useEffect(() => {
    if (persistenceBackend === 'sqlite') {
      fallbackWarningShownRef.current = false;
    }
  }, [persistenceBackend]);

  const actions = useAppActions({
    projects,
    currentProject: currentProject ?? null,
    activeBill,
    activeBillId,
    libraries,
    trades,
    updateProject,
    setProjects,
    setLibraries,
    setTrades,
    setCurrentProjectId,
    setActiveBillId,
    editorConfig,
    setEditorConfig,
    editFormData,
    setEditFormData,
    selectedItemIds,
    setSelectedItemIds,
    setIsEditorOpen,
    setIsPromptOpen,
    setIsAskingAiQuestions,
    setAiClarification,
    setIsAiLoading,
    setAiAnswers,
    setAiFiles,
    resetAiWorkflowFiles,
    setAiClarificationPhase,
    setPromptConfig,
    promptConfig,
    handleAiHierarchyGeneration,
    submitAiClarification,
    showToast,
    setAiSuggestions,
    setAiConversationHistory,
  });

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isTyping =
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        activeElement instanceof HTMLSelectElement ||
        activeElement?.getAttribute('contenteditable') === 'true';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen((prev) => !prev);
        return;
      }
      if (!isTyping && e.shiftKey && e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'n' && !e.shiftKey) {
        e.preventDefault();
        actions.openPrompt('CREATE_PROJECT');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'n' && e.shiftKey) {
        e.preventDefault();
        if (currentProject) actions.openPrompt('ADD_BILL');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (currentProject) {
          actions.downloadJson(
            currentProject,
            `project-${currentProject.name.replace(/\s+/g, '-').toLowerCase()}.json`
          );
          showToast({ type: 'success', message: 'Project exported.' });
        }
        return;
      }
      if (
        !isEditorOpen &&
        !isPromptOpen &&
        !isLibraryWindowOpen &&
        !isTradesWindowOpen &&
        currentProject &&
        !isTenderViewOpen &&
        !isAnalyticsOpen &&
        !isSettingsOpen &&
        !isPaletteOpen
      ) {
        if (e.altKey && e.key.toLowerCase() === 's') {
          e.preventDefault();
          actions.openPrompt('ADD_SECTION');
          return;
        }
        if (e.altKey && e.key.toLowerCase() === 'l') {
          e.preventDefault();
          setIsLibraryWindowOpen(true);
          return;
        }
        if (e.altKey && e.key.toLowerCase() === 't') {
          e.preventDefault();
          setIsTenderViewOpen(true);
          return;
        }
        if (e.altKey && e.key === 'n') {
          const targetBill = activeBillId
            ? currentProject.bills.find((b) => b.id === activeBillId)
            : currentProject.bills[0];
          if (targetBill && targetBill.sections.length > 0) {
            const targetSection = targetBill.sections[targetBill.sections.length - 1];
            actions.openEditor(targetBill.id, targetSection.id, undefined, 'PRICED');
            e.preventDefault();
          }
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    isEditorOpen,
    isPromptOpen,
    isLibraryWindowOpen,
    isTradesWindowOpen,
    currentProject,
    activeBillId,
    isTenderViewOpen,
    isAnalyticsOpen,
    isSettingsOpen,
    isPaletteOpen,
    setIsLibraryWindowOpen,
    setIsTenderViewOpen,
    setIsShortcutsOpen,
    actions.openPrompt,
    actions.openEditor,
    actions.downloadJson,
    showToast,
  ]);

  const contextValue = useMemo(
    () => ({
      projects,
      currentProject: currentProject ?? null,
      currentProjectId,
      saveStatus,
      lastSavedAt,
      saveError,
      persistenceBackend,
      activeBill,
      activeBillId,
      setCurrentProjectId,
      setActiveBillId,
      updateProject,
      setProjects,
      libraries,
      trades,
      setLibraries,
      setTrades,
      viewMode,
      setViewMode,
      selectedTradeFilter,
      setSelectedTradeFilter,
      selectedItemIds,
      setSelectedItemIds,
      editorConfig,
      setEditorConfig,
      editFormData,
      setEditFormData,
      isEditorOpen,
      setIsEditorOpen,
      isLibraryWindowOpen,
      setIsLibraryWindowOpen,
      isTradesWindowOpen,
      setIsTradesWindowOpen,
      isTenderViewOpen,
      setIsTenderViewOpen,
      isAnalyticsOpen,
      setIsAnalyticsOpen,
      isCostPlanOpen,
      setIsCostPlanOpen,
      isAskAiOpen,
      setIsAskAiOpen,
      isSettingsOpen,
      setIsSettingsOpen,
      isPromptOpen,
      setIsPromptOpen,
      isPaletteOpen,
      setIsPaletteOpen,
      isExporting,
      setIsExporting,
      isVersionHistoryOpen,
      setIsVersionHistoryOpen,
      isShortcutsOpen,
      setIsShortcutsOpen,
      isAiLoading,
      aiSuggestions,
      setAiSuggestions,
      isGeminiConfigured,
      geminiConfigSource,
      refreshGeminiConfiguration,
      helpContextId,
      setHelpContextId,
      isHelpOpen,
      openHelp,
      closeHelp,
      walkthroughContextId,
      walkthroughStepIndex,
      startWalkthrough,
      nextWalkthroughStep,
      previousWalkthroughStep,
      closeWalkthrough,
      promptConfig,
      actions,
    }),
    [
      projects,
      currentProject,
      currentProjectId,
      saveStatus,
      lastSavedAt,
      saveError,
      persistenceBackend,
      activeBill,
      activeBillId,
      updateProject,
      viewMode,
      setViewMode,
      selectedTradeFilter,
      setSelectedTradeFilter,
      selectedItemIds,
      editorConfig,
      editFormData,
      isEditorOpen,
      isLibraryWindowOpen,
      isTradesWindowOpen,
      isTenderViewOpen,
      isAnalyticsOpen,
      isCostPlanOpen,
      isAskAiOpen,
      isSettingsOpen,
      isPromptOpen,
      isPaletteOpen,
      isExporting,
      isVersionHistoryOpen,
      isShortcutsOpen,
      isAiLoading,
      aiSuggestions,
      isGeminiConfigured,
      geminiConfigSource,
      refreshGeminiConfiguration,
      helpContextId,
      isHelpOpen,
      openHelp,
      closeHelp,
      walkthroughContextId,
      walkthroughStepIndex,
      startWalkthrough,
      nextWalkthroughStep,
      previousWalkthroughStep,
      closeWalkthrough,
      promptConfig,
      actions,
    ]
  );

  const handleJustGenerate = useCallback(() => {
    if (aiClarificationPhase === 'measurements') {
      setIsAskingAiQuestions(false);
      setAiClarification(null);
      return;
    }
    handleAiHierarchyGeneration(
      promptConfig.defaultValue,
      aiAnswers,
      undefined,
      aiConversationHistory,
      aiFiles,
      promptConfig.context?.aiOptions
    );
  }, [
    aiClarificationPhase,
    setIsAskingAiQuestions,
    setAiClarification,
    promptConfig.defaultValue,
    promptConfig.context?.aiOptions,
    aiAnswers,
    aiConversationHistory,
    aiFiles,
    handleAiHierarchyGeneration,
  ]);

  return (
    <AppContext.Provider value={contextValue}>
      {isGeminiConfigured === false && (
        <div className="bg-amber-500 text-amber-950 px-3 py-2 text-sm text-center shrink-0 flex items-center justify-center gap-2 flex-wrap">
          <span>{GEMINI_KEY_MESSAGE}</span>
        </div>
      )}
      {isHydrated && persistenceBackend === 'localStorage' && (
        <div className="bg-red-100 text-red-900 dark:bg-red-950/70 dark:text-red-200 px-3 py-2 text-sm text-center shrink-0 flex items-center justify-center gap-2 flex-wrap border-b border-red-200 dark:border-red-900/60">
          <span>Degraded mode: SQLite is unavailable. Changes are being cached in temporary browser storage.</span>
          {currentProject && (
            <button
              type="button"
              onClick={() => actions.downloadJson(
                currentProject,
                `backup-${currentProject.name.replace(/\s+/g, '-').toLowerCase() || 'project'}.json`
              )}
              className="rounded-app-sm border border-red-300/80 bg-white/80 px-3 py-1 text-xs font-medium text-red-900 hover:bg-white dark:border-red-800 dark:bg-red-950/40 dark:text-red-100 dark:hover:bg-red-950/60"
            >
              Export JSON backup
            </button>
          )}
        </div>
      )}
      <Suspense fallback={shellFallback}>
        {!currentProjectId || !currentProject ? (
          <NoProjectView
            recoverySession={recoverySession}
            onReopenLastSession={() => {
              if (!recoverySession?.lastProjectId) return;
              setCurrentProjectId(recoverySession.lastProjectId);
              const recoveredProject = projects.find((project) => project.id === recoverySession.lastProjectId);
              setActiveBillId(recoverySession.lastBillId || getPreferredBillId(recoveredProject));
              setRecoverySession(null);
            }}
            onDismissRecovery={() => setRecoverySession(null)}
          />
        ) : <ProjectView />}
      </Suspense>
      <Suspense fallback={null}>
        <AiClarificationOverlay
          visible={isAskingAiQuestions}
          aiClarification={aiClarification}
          measurementModeEnabled={!!promptConfig.context?.aiOptions?.includeMeasurements}
          aiAnswers={aiAnswers}
          setAiAnswers={setAiAnswers}
          aiFiles={aiFiles}
          setAiFiles={setAiFiles}
          onFileUpload={handleFileUpload}
          onPaste={handlePaste}
          onCancel={() => setIsAskingAiQuestions(false)}
          onJustGenerate={() => {
            setIsAskingAiQuestions(false);
            handleJustGenerate();
          }}
          onSubmit={submitAiClarification}
        />
        <AiLoadingOverlay visible={isAiLoading} />
      </Suspense>
      {walkthroughContextId && (
        <HelpWalkthroughOverlay
          steps={getHelpArticle(walkthroughContextId).walkthroughSteps || []}
          stepIndex={walkthroughStepIndex}
          onPrevious={previousWalkthroughStep}
          onNext={nextWalkthroughStep}
          onClose={closeWalkthrough}
        />
      )}
    </AppContext.Provider>
  );
};
