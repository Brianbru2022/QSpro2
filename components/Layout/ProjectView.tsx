/**
 * Layout when a project is open: Rail, TopBar, BillView, InspectorPanel, and modals.
 */
import React from 'react';
import { TitleBar } from './TitleBar';
import { Rail } from './Rail';
import { TopBar } from './TopBar';
import { BillView } from '../Project/BillView';
import { InspectorPanel } from './InspectorPanel';
import type { CommandPaletteAction } from '../Modals/CommandPalette';
import { useAppContext } from '../../contexts/AppContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useToast } from '../../contexts/ToastContext';
import { reindexBillReferences, safeMul } from '../../utils/calculations';
import { formatCurrency } from '../../utils/formatting';
import { updateBillItems, updateBillSectionItems, updateBillSectionPageItems } from '../../utils/billUpdates';
import { feedbackError, feedbackSuccess } from '../../utils/feedback';
import { generateId } from '../../utils/generateId';
import { getPreferredBillId } from '../../utils/projectSelection';
import { createSnapshotEntry, prependSnapshot, shouldAutoSnapshot } from '../../utils/projectSnapshots';
import type { Project, BoQItem, SectionAssembly, TenderResponseState } from '../../types';
import { buildSectionAssembly, cloneAssemblySection } from '../../utils/assemblies';

const CommandPalette = React.lazy(() =>
  import('../Modals/CommandPalette').then((module) => ({ default: module.CommandPalette }))
);
const LibraryWindow = React.lazy(() =>
  import('../Library/LibraryWindow').then((module) => ({ default: module.LibraryWindow }))
);
const TradesWindow = React.lazy(() =>
  import('../Trades/TradesWindow').then((module) => ({ default: module.TradesWindow }))
);
const TenderComparisonView = React.lazy(() =>
  import('../Tender/TenderComparisonView').then((module) => ({ default: module.TenderComparisonView }))
);
const AnalyticsModal = React.lazy(() =>
  import('../Modals/AnalyticsModal').then((module) => ({ default: module.AnalyticsModal }))
);
const CostPlanModal = React.lazy(() =>
  import('../Modals/CostPlanModal').then((module) => ({ default: module.CostPlanModal }))
);
const AskAiModal = React.lazy(() =>
  import('../Modals/AskAiModal').then((module) => ({ default: module.AskAiModal }))
);
const AssembliesModal = React.lazy(() =>
  import('../Modals/AssembliesModal').then((module) => ({ default: module.AssembliesModal }))
);
const BillSettingsModal = React.lazy(() =>
  import('../Modals/BillSettingsModal').then((module) => ({ default: module.BillSettingsModal }))
);
const ProjectSettingsModal = React.lazy(() =>
  import('../Modals/ProjectSettingsModal').then((module) => ({ default: module.ProjectSettingsModal }))
);
const ProjectSummaryModal = React.lazy(() =>
  import('../Modals/ProjectSummaryModal').then((module) => ({ default: module.ProjectSummaryModal }))
);
const PromptModal = React.lazy(() =>
  import('../Modals/PromptModal').then((module) => ({ default: module.PromptModal }))
);
const ItemEditorModal = React.lazy(() =>
  import('../Modals/ItemEditorModal').then((module) => ({ default: module.ItemEditorModal }))
);
const VersionHistoryModal = React.lazy(() =>
  import('../Modals/VersionHistoryModal').then((module) => ({ default: module.VersionHistoryModal }))
);
const KeyboardShortcutsModal = React.lazy(() =>
  import('../Modals/KeyboardShortcutsModal').then((module) => ({ default: module.KeyboardShortcutsModal }))
);
const AppPreferencesModal = React.lazy(() =>
  import('../Modals/AppPreferencesModal').then((module) => ({ default: module.AppPreferencesModal }))
);

async function loadExcelExports() {
  return import('../../utils/excelExport');
}

export function ProjectView() {
  const [billSectionJumpTarget, setBillSectionJumpTarget] = React.useState<string | null>(null);
  const [billPageJumpTarget, setBillPageJumpTarget] = React.useState<string | null>(null);
  const [activeSectionSidebarId, setActiveSectionSidebarId] = React.useState<string | null>(null);
  const [isAssembliesOpen, setIsAssembliesOpen] = React.useState(false);
  const [isBillSettingsOpen, setIsBillSettingsOpen] = React.useState(false);
  const [isProjectSummaryOpen, setIsProjectSummaryOpen] = React.useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = React.useState(false);
  const {
    projects,
    currentProject,
    saveStatus,
    lastSavedAt,
    persistenceBackend,
    activeBill,
    activeBillId,
    setActiveBillId,
    setCurrentProjectId,
    libraries,
    trades,
    setLibraries,
    setTrades,
    updateProject,
    viewMode,
    selectedTradeFilter,
    setViewMode,
    setSelectedTradeFilter,
    selectedItemIds,
    setSelectedItemIds,
    editorConfig,
    setEditorConfig,
    editFormData,
    setEditFormData,
    isEditorOpen,
    setIsEditorOpen,
    isPaletteOpen,
    setIsPaletteOpen,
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
    isExporting,
    setIsExporting,
    isVersionHistoryOpen,
    setIsVersionHistoryOpen,
    isShortcutsOpen,
    setIsShortcutsOpen,
    isAiLoading,
    aiSuggestions,
    promptConfig,
    actions,
  } = useAppContext();
  const { askConfirm } = useConfirm();
  const { showToast } = useToast();
  const lazyModalFallback = null;

  if (!currentProject) return null;
  const billWorkspaceLayout = currentProject.billWorkspaceLayout || 'FOCUSED_SECTION';

  React.useEffect(() => {
    if (!activeBill?.sections?.length) {
      setActiveSectionSidebarId(null);
      return;
    }

    if (!activeSectionSidebarId || !activeBill.sections.some((section) => section.id === activeSectionSidebarId)) {
      setActiveSectionSidebarId(activeBill.sections[0].id);
    }
  }, [activeBill, activeSectionSidebarId]);

  React.useEffect(() => {
    if (!billSectionJumpTarget) return;
    setActiveSectionSidebarId(billSectionJumpTarget);
    setBillPageJumpTarget(null);
  }, [billSectionJumpTarget]);

  const activeSectionForNavigation = React.useMemo(() => {
    if (!activeBill?.sections?.length) return null;
    return activeBill.sections.find((section) => section.id === activeSectionSidebarId) || activeBill.sections[0] || null;
  }, [activeBill, activeSectionSidebarId]);

  const activeSectionPages = React.useMemo(
    () => (activeSectionForNavigation?.pages || []).map((page) => ({ id: page.id, name: page.name || 'Unnamed page' })),
    [activeSectionForNavigation]
  );

  const handleCreateSnapshot = React.useCallback(() => {
    const label = `Restore point ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`;
    const summary = activeBill ? `Captured while working in ${activeBill.name}.` : 'Manual restore point.';
    const snapshot = createSnapshotEntry(currentProject, label, summary);
    const nextSnapshots = prependSnapshot(currentProject.snapshots, snapshot);

    updateProject(currentProject.id, { snapshots: nextSnapshots });
    showToast({ type: 'success', message: `Created restore point "${label}".`, duration: 3000 });
  }, [activeBill, createSnapshotEntry, currentProject, showToast, updateProject]);

  const handleSaveSectionAssembly = React.useCallback((sectionId: string) => {
    if (!currentProject || !activeBill) return;
    const section = activeBill.sections.find((entry) => entry.id === sectionId);
    if (!section) return;

    const assembly = buildSectionAssembly(currentProject, section, activeBill.id);
    updateProject(currentProject.id, {
      sectionAssemblies: [...(currentProject.sectionAssemblies || []), assembly],
    });
    showToast({ type: 'success', message: `Saved "${section.name}" as a reusable assembly.`, duration: 3000 });
  }, [activeBill, currentProject, showToast, updateProject]);

  const handleApplyAssembly = React.useCallback((assembly: SectionAssembly) => {
    if (!currentProject || !activeBill) return;
    const clonedSection = cloneAssemblySection(assembly.section);
    const billIndex = currentProject.bills.findIndex((entry) => entry.id === activeBill.id);
    if (billIndex === -1) return;

    const updatedBill = reindexBillReferences(
      {
        ...activeBill,
        sections: [...activeBill.sections, clonedSection],
      },
      billIndex
    );

    updateProject(currentProject.id, {
      bills: currentProject.bills.map((bill) => (bill.id === activeBill.id ? updatedBill : bill)),
    });
    setActiveSectionSidebarId(clonedSection.id);
    setBillSectionJumpTarget(clonedSection.id);
    setIsAssembliesOpen(false);
    showToast({ type: 'success', message: `Applied "${assembly.name}" to ${activeBill.name}.`, duration: 3000 });
  }, [activeBill, currentProject, showToast, updateProject]);

  const handleDeleteAssembly = React.useCallback((assemblyId: string) => {
    if (!currentProject) return;
    updateProject(currentProject.id, {
      sectionAssemblies: (currentProject.sectionAssemblies || []).filter((entry) => entry.id !== assemblyId),
    });
    showToast({ type: 'success', message: 'Assembly removed.', duration: 2500 });
  }, [currentProject, showToast, updateProject]);

  const handleRestoreSnapshot = React.useCallback(async (snapshotId: string) => {
    const snapshot = (currentProject.snapshots || []).find((entry) => entry.id === snapshotId);
    if (!snapshot) return;

    const ok = await askConfirm({
      title: 'Restore project snapshot',
      message: `Restore "${snapshot.label}"? The current project state will be saved as a new restore point first, then the live project will roll back to the selected snapshot.`,
      confirmLabel: 'Restore',
      cancelLabel: 'Cancel',
    });
    if (!ok) return;

    const preRestoreSnapshot = createSnapshotEntry(
      currentProject,
      `Before restore ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`,
      `Automatic restore point created before rolling back to "${snapshot.label}".`,
    );
    const nextSnapshots = prependSnapshot(currentProject.snapshots, preRestoreSnapshot);

    updateProject(currentProject.id, {
      ...snapshot.projectData,
      snapshots: nextSnapshots,
    });
    showToast({ type: 'success', message: `Restored "${snapshot.label}". A pre-restore snapshot was saved automatically.`, duration: 3500 });
    setIsVersionHistoryOpen(false);
  }, [askConfirm, createSnapshotEntry, currentProject, setIsVersionHistoryOpen, showToast, updateProject]);

  const activeItemId =
    (editorConfig.billId && editorConfig.sectionId && !editorConfig.libId) || isEditorOpen
      ? editorConfig.item?.id ?? null
      : null;

  const editorContext = React.useMemo(() => {
    if (editorConfig.libId) {
      const library = libraries.find((lib) => lib.id === editorConfig.libId);
      const folder = library?.folders.find((entry) => entry.id === editorConfig.folderId);
      const section = folder?.sections.find((entry) => entry.id === editorConfig.libSectionId);

      return {
        title: library ? `${library.name}${folder ? ` / ${folder.name}` : ''}` : 'Library workspace',
        detail: section ? `Editing standard item in ${section.name}.` : 'Editing a reusable library item.',
      };
    }

    if (!currentProject || !editorConfig.billId) {
      return { title: undefined, detail: undefined };
    }

    const bill = currentProject.bills.find((entry) => entry.id === editorConfig.billId);
    const section = bill?.sections.find((entry) => entry.id === editorConfig.sectionId);
    const page = section?.pages?.find((entry) => entry.id === editorConfig.pageId);

    const titleParts = [currentProject.name, bill?.name, section?.name].filter(Boolean);
    const detail = page
      ? `Editing item on ${page.name || 'selected page'}. Save here to keep the page breakdown intact.`
      : section
        ? 'Editing an item directly inside this section.'
        : 'Editing an item in the current project workspace.';

    return {
      title: titleParts.join(' / '),
      detail,
    };
  }, [currentProject, editorConfig, libraries]);

  const editorItems = React.useMemo<BoQItem[]>(() => {
    if (!currentProject || !editorConfig.billId || editorConfig.libId) return [];
    const bill = currentProject.bills.find((entry) => entry.id === editorConfig.billId);
    if (!bill) return [];

    if (editorConfig.sectionId === '' || !editorConfig.sectionId) {
      return bill.items || [];
    }

    const section = bill.sections.find((entry) => entry.id === editorConfig.sectionId);
    if (!section) return [];

    if (editorConfig.pageId) {
      return section.pages?.find((entry) => entry.id === editorConfig.pageId)?.items || [];
    }

    return section.items || [];
  }, [currentProject, editorConfig]);

  const activeEditorItemIndex = React.useMemo(
    () => (editorConfig.item ? editorItems.findIndex((entry) => entry.id === editorConfig.item?.id) : -1),
    [editorItems, editorConfig.item]
  );

  const isEditorDirty = React.useMemo(() => {
    if (editorConfig.libId || !editorConfig.item) return false;

    const source = {
      description: editorConfig.item.description || '',
      unit: String(editorConfig.item.unit || ''),
      quantity: editorConfig.item.quantity ?? 1,
      rate: editorConfig.item.rate ?? 0,
      reference: editorConfig.item.reference || '',
      tradePackageId: editorConfig.item.tradePackageId || '',
      dimensionRows: editorConfig.item.dimensionRows || [],
      type: editorConfig.item.type,
      aiLocks: editorConfig.item.aiLocks || { description: false, rate: false, measurements: false },
    };

    const draft = {
      description: editFormData.description,
      unit: editFormData.unit,
      quantity: editFormData.quantity,
      rate: editFormData.rate,
      reference: editFormData.reference,
      tradePackageId: editFormData.tradePackageId,
      dimensionRows: editFormData.dimensionRows,
      type: editFormData.type,
      aiLocks: editFormData.aiLocks,
    };

    return JSON.stringify(source) !== JSON.stringify(draft);
  }, [editorConfig.item, editorConfig.libId, editFormData]);

  const persistActiveEditorItem = React.useCallback(() => {
    if (!currentProject || editorConfig.libId || !editorConfig.billId) return;

    const { billId, sectionId, pageId, item, type } = editorConfig;
    const newItem: BoQItem = {
      id: item?.id || generateId(),
      type: (type || item?.type || 'PRICED'),
      ...editFormData,
      total: safeMul(editFormData.quantity, editFormData.rate),
    };

    if (sectionId === '' || !sectionId) {
      const updatedBills = updateBillItems(currentProject, billId, (items) => (
        item ? items.map((entry) => (entry.id === item.id ? newItem : entry)) : [...items, newItem]
      ));
      updateProject(currentProject.id, { bills: updatedBills });
      return;
    }

    if (pageId) {
      const updatedBills = updateBillSectionPageItems(currentProject, billId, sectionId, pageId, (items) => (
        item ? items.map((entry) => (entry.id === item.id ? newItem : entry)) : [...items, newItem]
      ));
      updateProject(currentProject.id, { bills: updatedBills });
      return;
    }

    const updatedBills = updateBillSectionItems(currentProject, billId, sectionId, (items) => (
      item ? items.map((entry) => (entry.id === item.id ? newItem : entry)) : [...items, newItem]
    ));
    updateProject(currentProject.id, { bills: updatedBills });
  }, [currentProject, editorConfig, editFormData, updateProject]);

  const openSiblingEditorItem = React.useCallback((direction: -1 | 1) => {
    if (!editorConfig.billId) return;
    const nextIndex = activeEditorItemIndex + direction;
    if (nextIndex < 0 || nextIndex >= editorItems.length) return;
    const nextItem = editorItems[nextIndex];
    if (!nextItem) return;

    actions.openEditor(
      editorConfig.billId,
      editorConfig.sectionId ?? '',
      nextItem,
      nextItem.type,
      undefined,
      undefined,
      undefined,
      undefined,
      editorConfig.pageId
    );
    setIsEditorOpen(true);
  }, [actions, activeEditorItemIndex, editorConfig.billId, editorConfig.pageId, editorConfig.sectionId, editorItems, setIsEditorOpen]);

  const handleNavigateEditorItem = React.useCallback(async (direction: -1 | 1) => {
    if (activeEditorItemIndex === -1) return;

    if (isEditorDirty) {
      const shouldSave = await askConfirm({
        title: 'Save changes before moving?',
        message: 'This item has unsaved changes. Save them before moving to the next item?',
        confirmLabel: 'Save changes',
        cancelLabel: 'Stay here',
      });

      if (shouldSave) {
        persistActiveEditorItem();
      } else {
        const discard = await askConfirm({
          title: 'Move without saving?',
          message: 'Your edits to this item will be discarded if you move now.',
          confirmLabel: 'Move without saving',
          cancelLabel: 'Stay here',
          variant: 'danger',
        });
        if (!discard) return;
      }
    }

    openSiblingEditorItem(direction);
  }, [activeEditorItemIndex, askConfirm, isEditorDirty, openSiblingEditorItem, persistActiveEditorItem]);

  const commandPaletteActions = React.useMemo<CommandPaletteAction[]>(() => {
    const actionsList: CommandPaletteAction[] = [
      {
        id: 'open-library',
        title: 'Open standards library',
        description: 'Browse reusable standards and insert them into the live bill.',
        keywords: ['library', 'standards', 'insert item'],
        onSelect: () => setIsLibraryWindowOpen(true),
      },
      {
        id: 'open-trades',
        title: 'Open trade directory',
        description: 'Manage trade packages and contractor lists.',
        keywords: ['trades', 'contractors', 'trade directory'],
        onSelect: () => setIsTradesWindowOpen(true),
      },
      {
        id: 'create-restore-point',
        title: 'Create restore point',
        description: 'Save the current project as a manual rollback point before major changes.',
        keywords: ['snapshot', 'restore point', 'backup'],
        onSelect: handleCreateSnapshot,
      },
      {
        id: 'open-cost-plan',
        title: 'Open cost plan',
        description: 'Compile or export a project-level cost plan with contingency handling.',
        keywords: ['cost plan', 'cost planning', 'contingency'],
        onSelect: () => setIsCostPlanOpen(true),
      },
      {
        id: 'open-assemblies',
        title: 'Open section assemblies',
        description: 'Apply or manage reusable section templates saved from live bills.',
        keywords: ['assemblies', 'templates', 'section template'],
        onSelect: () => setIsAssembliesOpen(true),
      },
    ];

    if (activeBill) {
      actionsList.unshift({
        id: 'new-section',
        title: 'Add section',
        description: `Create a new section in ${activeBill.name}.`,
        keywords: ['section', 'bill structure', 'new section'],
        onSelect: () => actions.openPrompt('ADD_SECTION'),
      });
    } else {
      actionsList.unshift({
        id: 'new-bill',
        title: 'Create first bill',
        description: 'Add the first live bill to this project before building sections or items.',
        keywords: ['bill', 'new bill', 'first bill'],
        onSelect: () => actions.openPrompt('ADD_BILL'),
      });
    }

    if (activeBill) {
      const targetSection = activeBill.sections.length > 0 ? activeBill.sections[activeBill.sections.length - 1] : null;
      const targetPage = targetSection?.pages && targetSection.pages.length > 0
        ? targetSection.pages[targetSection.pages.length - 1]
        : null;

      actionsList.push(
        {
          id: 'add-priced-item',
          title: 'Add priced item',
          description: `Open the editor and add a new priced item in ${activeBill.name}.`,
          keywords: ['item', 'priced item', 'new line'],
          onSelect: () => actions.openEditor(activeBill.id, targetSection?.id ?? '', undefined, 'PRICED', undefined, undefined, undefined, undefined, targetPage?.id),
        },
        {
          id: 'open-tender-analysis',
          title: 'Open tender analysis',
          description: 'Review invites, returns, and apply tender rates back into the active bill.',
          keywords: ['tender', 'analysis', 'returns', 'winner'],
          onSelect: () => setIsTenderViewOpen(true),
        },
      );
    }

    if (activeBill && currentProject) {
      actionsList.push(
        {
          id: 'export-bill-pdf',
          title: 'Export bill PDF',
          description: `Generate a presentation-ready PDF for ${activeBill.name}.`,
          keywords: ['pdf', 'export', 'bill pdf'],
          onSelect: async () => {
            setIsExporting(true);
            try {
              await actions.handleExportPdf();
            } finally {
              setIsExporting(false);
            }
          },
        },
        {
          id: 'export-bill-workbook',
          title: 'Export current bill workbook',
          description: `Export ${activeBill.name} to Excel as a focused working workbook.`,
          keywords: ['excel', 'workbook', 'current bill'],
          onSelect: async () => {
            setIsExporting(true);
            try {
              const { exportBillToExcel } = await loadExcelExports();
              await exportBillToExcel(currentProject, activeBill, trades);
              showToast({ type: 'success', message: feedbackSuccess(`Bill "${activeBill.name}" Excel export`), duration: 3000 });
            } catch (e) {
              showToast({ type: 'error', message: feedbackError(`Bill "${activeBill.name}" Excel export`, e, 'Please try the export again.') });
            } finally {
              setIsExporting(false);
            }
          },
        },
      );
    }

    return actionsList;
  }, [
    activeBill,
    actions,
    currentProject,
    handleCreateSnapshot,
    setIsLibraryWindowOpen,
    setIsTenderViewOpen,
    setIsTradesWindowOpen,
    setIsExporting,
    showToast,
    trades,
  ]);

  return (
    <div
      className="flex flex-col h-screen bg-surface-50 dark:bg-surface-950 text-slate-900 dark:text-slate-100 overflow-hidden font-sans"
      onDragOver={actions.handleWindowDragOver}
      onDrop={actions.handleWindowDrop}
    >
      <TitleBar />
      <div className="flex flex-1 min-h-0">
        <Rail
          onGoHome={() => {
            setCurrentProjectId(null);
            setActiveBillId(null);
          }}
          onOpenLibrary={() => setIsLibraryWindowOpen(true)}
          onOpenTrades={() => setIsTradesWindowOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenPreferences={() => setIsPreferencesOpen(true)}
          currentProject={currentProject}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar
            isHome={false}
            projects={projects}
            currentProject={currentProject}
            activeBill={activeBill}
            activeBillId={activeBillId}
            activeBillSections={(activeBill?.sections || []).map((section) => ({ id: section.id, name: section.name }))}
            activeBillPages={activeSectionPages}
            setActiveBillId={setActiveBillId}
            onJumpToSection={(sectionId: string) => {
              setActiveSectionSidebarId(sectionId);
              setBillSectionJumpTarget(sectionId);
            }}
            onJumpToPage={(pageId: string) => {
              setBillPageJumpTarget(pageId);
            }}
            onBackToProjects={() => {
              setCurrentProjectId(null);
              setActiveBillId(null);
            }}
            onSelectProject={(id: string) => {
              const proj = projects.find((p) => p.id === id);
              setCurrentProjectId(id);
              setActiveBillId(getPreferredBillId(proj));
            }}
          onExportPdf={async () => {
            setIsExporting(true);
            await actions.handleExportPdf();
            setIsExporting(false);
            }}
            isExporting={isExporting}
            onOpenVersionHistory={() => setIsVersionHistoryOpen(true)}
            onOpenPrompt={actions.openPrompt}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenAnalytics={() => setIsAnalyticsOpen(true)}
            onOpenCostPlan={() => setIsCostPlanOpen(true)}
            onOpenAssemblies={() => setIsAssembliesOpen(true)}
            onOpenBillSettings={() => setIsBillSettingsOpen(true)}
            onOpenProjectSummary={() => setIsProjectSummaryOpen(true)}
            onOpenAskAi={() => setIsAskAiOpen(true)}
            onOpenTenderView={() => setIsTenderViewOpen(true)}
            onDownloadProject={() =>
              currentProject && actions.downloadJson(currentProject, `project-${currentProject.name.replace(/\s+/g, '-').toLowerCase()}.json`)
            }
            onExportExcel={async () => {
              if (!currentProject) return;
              setIsExporting(true);
              try {
                const { exportProjectToExcel } = await loadExcelExports();
                await exportProjectToExcel(currentProject, trades);
                showToast({ type: 'success', message: feedbackSuccess('Project Excel export'), duration: 3000 });
              } catch (e) {
                showToast({ type: 'error', message: feedbackError('Project Excel export', e, 'Please try the export again.') });
              } finally {
                setIsExporting(false);
              }
            }}
            onExportExcelCurrentBill={
              activeBill
                ? async () => {
                    if (!currentProject || !activeBill) return;
                    setIsExporting(true);
                    try {
                      const { exportBillToExcel } = await loadExcelExports();
                      await exportBillToExcel(currentProject, activeBill, trades);
                      showToast({ type: 'success', message: feedbackSuccess(`Bill "${activeBill.name}" Excel export`), duration: 3000 });
                    } catch (e) {
                      showToast({ type: 'error', message: feedbackError(`Bill "${activeBill.name}" Excel export`, e, 'Please try the export again.') });
                    } finally {
                      setIsExporting(false);
                    }
                  }
                : undefined
            }
            viewMode={viewMode}
            selectedTradeFilter={selectedTradeFilter}
            isAiLoading={isAiLoading}
            saveStatus={saveStatus}
            lastSavedAt={lastSavedAt}
            persistenceBackend={persistenceBackend}
          />
          <div className="flex flex-1 min-h-0">
            <main className="flex-1 flex flex-col overflow-hidden bg-surface-50 dark:bg-surface-950 min-w-0">
              <div className="flex flex-1 overflow-hidden">
                {activeBill && activeBill.sections.length > 1 && (
                  <aside className="hidden xl:block w-[260px] shrink-0 border-r border-slate-200/80 bg-surface/86 p-4 dark:border-slate-700/80 dark:bg-surface-900/92">
                    <div className="sticky top-0 rounded-app-lg border border-slate-200/80 bg-white/92 p-4 shadow-card dark:border-slate-700 dark:bg-surface-900/95">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
                        Sections
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Navigate this bill
                      </h3>
                      <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                        Jump between sections without losing space in the main schedule.
                      </p>
                      <div className="mt-4 max-h-[calc(100vh-240px)] space-y-2 overflow-y-auto pr-1">
                        {activeBill.sections.map((section, sectionIndex) => {
                          const sectionItems = section.pages?.length
                            ? section.pages.flatMap((page) => page.items || [])
                            : section.items || [];
                          const sectionTotal = sectionItems.reduce((sum, item) => sum + (item.total || 0), 0);
                          const isActive = activeSectionSidebarId === section.id;

                          return (
                            <button
                              key={section.id}
                              type="button"
                              onClick={() => {
                                setActiveSectionSidebarId(section.id);
                                setBillSectionJumpTarget(section.id);
                              }}
                              className={`w-full rounded-app border px-3 py-3 text-left transition ${
                                isActive
                                  ? 'border-slate-900 bg-slate-900 text-white shadow-app dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                                  : 'border-slate-200 bg-surface text-slate-700 hover:border-slate-300 hover:bg-surface-muted dark:border-slate-700 dark:bg-surface-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-surface-800'
                              }`}
                              aria-pressed={isActive}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${isActive ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'}`}>
                                    Section {sectionIndex + 1}
                                  </div>
                                  <div className="mt-1 truncate text-sm font-semibold">
                                    {section.name}
                                  </div>
                                </div>
                                <div className={`rounded-full px-2 py-1 text-[10px] font-semibold ${isActive ? 'bg-white/10 text-white dark:bg-slate-900/10 dark:text-slate-900' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                                  {sectionItems.filter((item) => item.type === 'PRICED' || item.type === 'PROVISIONAL_SUM' || item.type === 'PC_SUM').length}
                                </div>
                              </div>
                              <div className={`mt-3 flex items-center justify-between text-[11px] ${isActive ? 'text-slate-200 dark:text-slate-700' : 'text-slate-500 dark:text-slate-400'}`}>
                                <span>{section.pages?.length ? `${section.pages.length} page${section.pages.length === 1 ? '' : 's'}` : 'Direct items'}</span>
                                <span>{formatCurrency(sectionTotal)}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </aside>
                )}
                <div className="flex-1 overflow-y-auto p-6 bg-surface-50 dark:bg-surface-950 min-w-0">
                  <BillView
                    activeBill={activeBill}
                    activeProject={currentProject}
                    viewMode={viewMode}
                    selectedTradeFilter={selectedTradeFilter}
                    trades={trades}
                    selectedItemIds={selectedItemIds}
                    setSelectedItemIds={setSelectedItemIds}
                    onOpenEditor={(billId, sectionId, item?, type?, pageId?) =>
                      actions.openEditor(billId, sectionId, item, type, undefined, undefined, undefined, undefined, pageId)
                    }
                    onOpenPrompt={actions.openPrompt}
                    onOpenLibrary={setIsLibraryWindowOpen}
                    onDeleteBillItem={actions.handleDeleteItem}
                    onBatchAssign={actions.handleBatchAssign}
                    onSectionTradeAssign={actions.handleSectionTradeAssign}
                    activeItemId={activeItemId}
                    onChangeViewMode={setViewMode}
                    onChangeTradeFilter={setSelectedTradeFilter}
                    onOpenTenderView={() => setIsTenderViewOpen(true)}
                    onExportSection={
                      activeBill && currentProject
                        ? async (section) => {
                            setIsExporting(true);
                            try {
                              const { exportSectionToExcel } = await loadExcelExports();
                              await exportSectionToExcel(currentProject, activeBill, section, trades);
                              showToast({ type: 'success', message: feedbackSuccess(`Section "${section.name}" Excel export`), duration: 3000 });
                            } catch (e) {
                              showToast({ type: 'error', message: feedbackError(`Section "${section.name}" Excel export`, e, 'Please try the export again.') });
                            } finally {
                              setIsExporting(false);
                            }
                          }
                        : undefined
                    }
                    onDeleteSection={actions.handleDeleteSection}
                    onMoveSection={actions.handleMoveSection}
                    onSaveSectionAssembly={handleSaveSectionAssembly}
                    selectedSectionId={billWorkspaceLayout === 'FOCUSED_SECTION' ? activeSectionSidebarId : null}
                    jumpToSectionId={billSectionJumpTarget}
                    jumpToPageId={billPageJumpTarget}
                    onJumpHandled={() => setBillSectionJumpTarget(null)}
                    onPageJumpHandled={() => setBillPageJumpTarget(null)}
                    workspaceLayout={billWorkspaceLayout}
                  />
                </div>
                {editorConfig.billId && editorConfig.sectionId && !editorConfig.libId && !isEditorOpen && (
                  <InspectorPanel
                    config={editorConfig}
                    contextTitle={editorContext.title}
                    contextDetail={editorContext.detail}
                    formData={editFormData}
                    setFormData={setEditFormData}
                    trades={trades}
                    onSave={actions.handleSaveItem}
                    onClose={() => setEditorConfig({ billId: '', sectionId: '' })}
                    onOpenFullEditor={() => setIsEditorOpen(true)}
                  />
                )}
              </div>
            </main>
          </div>
        </div>
      </div>

      {/* Modals */}
      <React.Suspense fallback={lazyModalFallback}>
        {isPaletteOpen && (
          <CommandPalette
            libraries={libraries}
            quickActions={commandPaletteActions}
            isOpen={isPaletteOpen}
            onClose={() => setIsPaletteOpen(false)}
            onSelect={actions.handlePaletteSelect}
          />
        )}
        {isLibraryWindowOpen && (
          <LibraryWindow
            libraries={libraries}
            setLibraries={setLibraries}
            openPrompt={actions.openPrompt}
            openEditor={actions.openEditor}
            isAiLoading={isAiLoading}
            onImport={() => actions.handleImport(setLibraries, 'Libraries')}
            onExport={() => actions.downloadJson(libraries, `qs-libraries-${new Date().toISOString().split('T')[0]}.json`)}
            onUseInProject={actions.onUseInProject}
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
            onExportTradeBoQ={
              currentProject
                ? async (trade) => {
                    setIsExporting(true);
                    try {
                      const { exportTradeBoQToExcel } = await loadExcelExports();
                      await exportTradeBoQToExcel(currentProject, trade);
                      showToast({ type: 'success', message: feedbackSuccess(`Trade BoQ export for "${trade.name}"`), duration: 3000 });
                    } catch (e) {
                      showToast({ type: 'error', message: feedbackError(`Trade BoQ export for "${trade.name}"`, e, 'Please try the export again.') });
                    } finally {
                      setIsExporting(false);
                    }
                  }
                : undefined
            }
            onExportBlankTender={
              currentProject
                ? async (trade) => {
                  try {
                    const { exportBlankTenderTemplate } = await loadExcelExports();
                    await exportBlankTenderTemplate(currentProject, trade);
                    showToast({ type: 'success', message: feedbackSuccess(`Blank tender template for "${trade.name}"`), duration: 3000 });
                  } catch (e) {
                      showToast({ type: 'error', message: feedbackError(`Blank tender template for "${trade.name}"`, e, 'Please try the export again.') });
                    }
                  }
                : undefined
            }
            onExportTenderSheets={
              currentProject
                ? async (trade) => {
                  try {
                    const { exportTenderSheetsTemplate } = await loadExcelExports();
                    await exportTenderSheetsTemplate(currentProject, trade);
                    showToast({ type: 'success', message: feedbackSuccess(`Tender sheets for "${trade.name}"`), duration: 3000 });
                  } catch (e) {
                      showToast({ type: 'error', message: feedbackError(`Tender sheets for "${trade.name}"`, e, 'Please try the export again.') });
                    }
                  }
                : undefined
            }
          />
        )}
        {isTenderViewOpen && currentProject && (
          <TenderComparisonView
          project={currentProject}
          trades={trades}
          onClose={() => setIsTenderViewOpen(false)}
          onUpdateRates={(updates) => {
            if (!activeBillId) return;
            const snapshotPatch = shouldAutoSnapshot(currentProject)
              ? {
                  snapshots: prependSnapshot(
                    currentProject.snapshots,
                    createSnapshotEntry(
                      currentProject,
                      `Before tender apply-back ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`,
                      'Automatic restore point created before tender rates were applied back into the active bill.'
                    )
                  ),
                }
              : {};
            updateProject(currentProject.id, {
              ...snapshotPatch,
              bills: currentProject.bills.map((b) =>
                b.id !== activeBillId
                  ? b
                  : {
                      ...b,
                      sections: b.sections.map((s) => ({
                        ...s,
                        items: s.items.map((i) => {
                          const up = updates.find((u) => u.id === i.id);
                          if (up) return { ...i, rate: up.rate, rateSource: up.rateSource, total: safeMul(i.quantity, up.rate) };
                          return i;
                        }),
                        pages: (s.pages || []).map((page) => ({
                          ...page,
                          items: (page.items || []).map((i) => {
                            const up = updates.find((u) => u.id === i.id);
                            if (up) return { ...i, rate: up.rate, rateSource: up.rateSource, total: safeMul(i.quantity, up.rate) };
                            return i;
                          }),
                        })),
                      })),
                    }
              ),
            });
          }}
          onUpdateTenderData={(newData, newAttrs) => updateProject(currentProject.id, { tenderData: newData, tenderAttributes: newAttrs })}
          onSetWinner={(tradeId, winnerId) => {
            setTrades((prev) => prev.map((t) => (t.id === tradeId ? { ...t, winnerId } : t)));
            const derivedResponseState: TenderResponseState = winnerId ? 'WINNER_SELECTED' : 'RETURNS_RECEIVED';
            updateProject(currentProject.id, {
              tenderTradeStatus: {
                ...(currentProject.tenderTradeStatus || {}),
                [tradeId]: {
                  ...(currentProject.tenderTradeStatus?.[tradeId] || {}),
                  responseState: derivedResponseState,
                },
              },
            });
          }}
          onUpdateTenderContractors={(tradeId, contractorIds) =>
            updateProject(currentProject.id, {
              tenderContractors: { ...(currentProject.tenderContractors || {}), [tradeId]: contractorIds },
            })
          }
          onUpdateTenderTradeStatus={(tradeId, statusUpdates) =>
            updateProject(currentProject.id, {
              tenderTradeStatus: {
                ...(currentProject.tenderTradeStatus || {}),
                [tradeId]: {
                  ...(currentProject.tenderTradeStatus?.[tradeId] || {}),
                  ...statusUpdates,
                },
              },
            })
          }
          />
        )}
        {isAnalyticsOpen && currentProject && (
          <AnalyticsModal project={currentProject} trades={trades} onClose={() => setIsAnalyticsOpen(false)} />
        )}
        {isCostPlanOpen && currentProject && (
          <CostPlanModal
          isOpen={isCostPlanOpen}
          project={currentProject}
          onClose={() => setIsCostPlanOpen(false)}
          onSave={(plan) => {
            const previousPlan = currentProject.costPlan;
            const nextHistory = previousPlan && JSON.stringify(previousPlan) !== JSON.stringify(plan)
              ? [previousPlan, ...(currentProject.costPlanHistory || [])].slice(0, 10)
              : (currentProject.costPlanHistory || []);
            updateProject(currentProject.id, { costPlan: plan, costPlanHistory: nextHistory });
          }}
          showToast={showToast}
          />
        )}
        {isAssembliesOpen && currentProject && (
          <AssembliesModal
          isOpen={isAssembliesOpen}
          project={currentProject}
          activeBill={activeBill}
          onClose={() => setIsAssembliesOpen(false)}
          onApplyAssembly={handleApplyAssembly}
          onDeleteAssembly={handleDeleteAssembly}
          />
        )}
        {isAskAiOpen && (
          <AskAiModal
          isOpen={isAskAiOpen}
          project={currentProject}
          libraries={libraries}
          trades={trades}
          activeBillId={activeBillId}
          onClose={() => setIsAskAiOpen(false)}
          showToast={showToast}
          />
        )}
        {isProjectSummaryOpen && currentProject && (
          <ProjectSummaryModal
          isOpen={isProjectSummaryOpen}
          project={currentProject}
          showToast={showToast}
          onClose={() => setIsProjectSummaryOpen(false)}
          />
        )}
        {isSettingsOpen && currentProject && (
          <ProjectSettingsModal project={currentProject} onClose={() => setIsSettingsOpen(false)} onSave={(updates) => updateProject(currentProject.id, updates)} />
        )}
        {isBillSettingsOpen && currentProject && activeBill && (
          <BillSettingsModal
          bill={activeBill}
          onClose={() => setIsBillSettingsOpen(false)}
          onSave={(updates) => {
            updateProject(currentProject.id, {
              bills: currentProject.bills.map((bill) => (bill.id === activeBill.id ? { ...bill, ...updates } : bill)),
            });
            showToast({ type: 'success', message: `Saved bill settings for "${activeBill.name}".`, duration: 3000 });
          }}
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
          onPreviousItem={() => { void handleNavigateEditorItem(-1); }}
          onNextItem={() => { void handleNavigateEditorItem(1); }}
          canGoPrevious={activeEditorItemIndex > 0}
          canGoNext={activeEditorItemIndex !== -1 && activeEditorItemIndex < editorItems.length - 1}
          itemPositionLabel={activeEditorItemIndex !== -1 ? `Item ${activeEditorItemIndex + 1} of ${editorItems.length}` : undefined}
          />
        )}
        {isPromptOpen && (
          <PromptModal config={promptConfig} onSubmit={actions.handlePromptSubmit} onClose={() => setIsPromptOpen(false)} />
        )}
        <VersionHistoryModal
          isOpen={isVersionHistoryOpen}
          currentProject={currentProject}
          onCreateSnapshot={handleCreateSnapshot}
          onRestoreSnapshot={handleRestoreSnapshot}
          onClose={() => setIsVersionHistoryOpen(false)}
        />
        <KeyboardShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
        <AppPreferencesModal
          isOpen={isPreferencesOpen}
          onClose={() => setIsPreferencesOpen(false)}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
        />
      </React.Suspense>
    </div>
  );
}
