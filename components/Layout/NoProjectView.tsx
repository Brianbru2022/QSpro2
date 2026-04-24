/**
 * Layout when no project is selected: Rail, TopBar, ProjectList, and shared modals.
 */
import React from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { TitleBar } from './TitleBar';
import { Rail } from './Rail';
import { TopBar } from './TopBar';
import { ProjectList } from '../Project/ProjectList';
import { useAppContext } from '../../contexts/AppContext';
import type { Project } from '../../types';
import { getPreferredBillId } from '../../utils/projectSelection';
import type { PersistedSessionState } from '../../utils/appPersistence';
import { HelpPanel } from '../Help/HelpPanel';
import { useHelpContext } from '../../hooks/useHelpContext';
import { getHelpArticle } from '../../utils/helpContent';

const LibraryWindow = React.lazy(() =>
  import('../Library/LibraryWindow').then((module) => ({ default: module.LibraryWindow }))
);
const TradesWindow = React.lazy(() =>
  import('../Trades/TradesWindow').then((module) => ({ default: module.TradesWindow }))
);
const PromptModal = React.lazy(() =>
  import('../Modals/PromptModal').then((module) => ({ default: module.PromptModal }))
);
const ItemEditorModal = React.lazy(() =>
  import('../Modals/ItemEditorModal').then((module) => ({ default: module.ItemEditorModal }))
);
const KeyboardShortcutsModal = React.lazy(() =>
  import('../Modals/KeyboardShortcutsModal').then((module) => ({ default: module.KeyboardShortcutsModal }))
);
const AppPreferencesModal = React.lazy(() =>
  import('../Modals/AppPreferencesModal').then((module) => ({ default: module.AppPreferencesModal }))
);
const VersionHistoryModal = React.lazy(() =>
  import('../Modals/VersionHistoryModal').then((module) => ({ default: module.VersionHistoryModal }))
);

export function NoProjectView({
  recoverySession,
  onReopenLastSession,
  onDismissRecovery,
}: {
  recoverySession?: PersistedSessionState | null;
  onReopenLastSession?: () => void;
  onDismissRecovery?: () => void;
}) {
  const lazyModalFallback = null;
  const {
    projects,
    libraries,
    trades,
    setProjects,
    setLibraries,
    setTrades,
    setCurrentProjectId,
    setActiveBillId,
    isLibraryWindowOpen,
    setIsLibraryWindowOpen,
    isTradesWindowOpen,
    setIsTradesWindowOpen,
    isVersionHistoryOpen,
    setIsVersionHistoryOpen,
    helpContextId,
    isHelpOpen,
    openHelp,
    closeHelp,
    startWalkthrough,
    isPromptOpen,
    setIsPromptOpen,
    isEditorOpen,
    isShortcutsOpen,
    setIsShortcutsOpen,
    setIsEditorOpen,
    isAiLoading,
    editorConfig,
    editFormData,
    setEditFormData,
    aiSuggestions,
    promptConfig,
    actions,
  } = useAppContext();
  const [isPreferencesOpen, setIsPreferencesOpen] = React.useState(false);
  useHelpContext('HOME');

  const editorContext = React.useMemo(() => {
    if (!editorConfig.libId) {
      return { title: undefined, detail: undefined };
    }

    const library = libraries.find((entry) => entry.id === editorConfig.libId);
    const folder = library?.folders.find((entry) => entry.id === editorConfig.folderId);
    const section = folder?.sections.find((entry) => entry.id === editorConfig.libSectionId);

    return {
      title: library ? `${library.name}${folder ? ` / ${folder.name}` : ''}` : 'Library workspace',
      detail: section ? `Editing a reusable item in ${section.name}.` : 'Editing a reusable library item.',
    };
  }, [editorConfig, libraries]);

  return (
    <div
      className="flex flex-col h-screen bg-surface-50 dark:bg-surface-950 text-slate-900 dark:text-slate-100 overflow-hidden font-sans"
      onDragOver={actions.handleWindowDragOver}
      onDrop={actions.handleWindowDrop}
    >
      <TitleBar />
      <div className="flex flex-1 min-h-0">
        <Rail
          onGoHome={() => {}}
          onOpenLibrary={() => setIsLibraryWindowOpen(true)}
          onOpenTrades={() => setIsTradesWindowOpen(true)}
          onOpenSettings={() => {}}
          onOpenPreferences={() => setIsPreferencesOpen(true)}
          currentProject={null}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar
            isHome={true}
            appName="QS Pro"
            onNewProject={() => actions.openPrompt('CREATE_PROJECT')}
            onOpenVersionHistory={() => setIsVersionHistoryOpen(true)}
            onOpenHelp={() => openHelp('HOME')}
          />
          <HelpPanel
            isOpen={isHelpOpen}
            article={getHelpArticle(helpContextId)}
            onClose={closeHelp}
            onStartWalkthrough={(stepId) => startWalkthrough(helpContextId, stepId)}
          />
          {recoverySession && (
            <div className="border-b border-amber-200/80 bg-amber-50/90 px-6 py-3 dark:border-amber-900/60 dark:bg-amber-950/30">
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-app bg-amber-100 p-2 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                      Reopen your last workspace?
                    </div>
                    <div className="mt-1 text-sm text-amber-800/85 dark:text-amber-200/85">
                      The previous session may not have closed cleanly. Reopen the last active project and bill, or dismiss this reminder.
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={onDismissRecovery} className="workspace-secondary-btn px-3 py-2 text-xs">
                    <X className="h-4 w-4" />
                    Dismiss
                  </button>
                  <button type="button" onClick={onReopenLastSession} className="workspace-primary-btn px-3 py-2 text-xs">
                    <RotateCcw className="h-4 w-4" />
                    Reopen last session
                  </button>
                </div>
              </div>
            </div>
          )}
          <ProjectList
            projects={projects}
            onSelectProject={(id: string) => {
              setCurrentProjectId(id);
              setActiveBillId(getPreferredBillId(projects.find((p) => p.id === id)));
            }}
            onImportProject={(data: Project | Project[]) => {
              const incoming = Array.isArray(data) ? data : [data];
              const existingIds = new Set(projects.map((project) => project.id));
              const freshProjects = incoming.filter((project) => !existingIds.has(project.id));
              const skipped = incoming.length - freshProjects.length;

              if (freshProjects.length > 0) {
                setProjects((prev) => [...prev, ...freshProjects]);
                setCurrentProjectId(freshProjects[0].id);
                setActiveBillId(getPreferredBillId(freshProjects[0]));
              }

              return { added: freshProjects.length, skipped };
            }}
            onDeleteProject={(id: string) => setProjects((prev) => prev.filter((p) => p.id !== id))}
            onDownloadProject={(p: Project) => actions.downloadJson(p, `project-${p.name.replace(/\s+/g, '-').toLowerCase()}.json`)}
            onNewProject={() => actions.openPrompt('CREATE_PROJECT')}
            onOpenLibrary={() => setIsLibraryWindowOpen(true)}
            onOpenTrades={() => setIsTradesWindowOpen(true)}
            onOpenShortcuts={() => setIsShortcutsOpen(true)}
            embedInShell={true}
          />
        </div>
      </div>

      <React.Suspense fallback={lazyModalFallback}>
        {isLibraryWindowOpen && (
          <LibraryWindow
            libraries={libraries}
            setLibraries={setLibraries}
            openPrompt={actions.openPrompt}
            openEditor={actions.openEditor}
            isAiLoading={isAiLoading}
            onImport={() => actions.handleImport(setLibraries, 'Libraries')}
            onExport={() => actions.downloadJson(libraries, `qs-libraries-${new Date().toISOString().split('T')[0]}.json`)}
            onUseInProject={() => {}}
            onClose={() => setIsLibraryWindowOpen(false)}
          />
        )}
        {isTradesWindowOpen && (
          <TradesWindow
            trades={trades}
            setTrades={setTrades}
            onClose={() => setIsTradesWindowOpen(false)}
            onImport={() => actions.handleImport(setTrades, 'Trade Directory')}
            onExport={() => actions.downloadJson(trades, `qs-trades-${new Date().toISOString().split('T')[0]}.json`)}
            onNewTrade={() => actions.openPrompt('CREATE_TRADE')}
            onAddContractor={(tradeId: string) => actions.openPrompt('ADD_CONTRACTOR', { tradeId })}
          />
        )}
        {isPromptOpen && (
          <PromptModal
            config={promptConfig}
            onSubmit={actions.handlePromptSubmit}
            onClose={() => setIsPromptOpen(false)}
          />
        )}
        {isEditorOpen && (
          <ItemEditorModal
            config={editorConfig}
            contextTitle={editorContext.title}
            contextDetail={editorContext.detail}
            trades={trades}
            formData={editFormData}
            setFormData={setEditFormData}
            onSave={actions.handleSaveItem}
            onSaveMultiple={actions.handleSaveMultipleItems}
            onClose={() => setIsEditorOpen(false)}
            onAiFetch={actions.handleAiFetchSuggestions}
            isAiLoading={isAiLoading}
            aiSuggestions={aiSuggestions}
            onSuggestionSelect={actions.onSuggestionSelect}
            onIntervalExpand={actions.handleIntervalExpandAndSave}
          />
        )}
        <AppPreferencesModal
          isOpen={isPreferencesOpen}
          onClose={() => setIsPreferencesOpen(false)}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
        />
        <VersionHistoryModal
          isOpen={isVersionHistoryOpen}
          onClose={() => setIsVersionHistoryOpen(false)}
        />
        <KeyboardShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      </React.Suspense>
    </div>
  );
}
