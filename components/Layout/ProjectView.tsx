/**
 * Layout when a project is open: Rail, TopBar, BillView, InspectorPanel, and modals.
 */
import React from 'react';
import { TitleBar } from './TitleBar';
import { Rail } from './Rail';
import { TopBar } from './TopBar';
import { HelpPanel } from '../Help/HelpPanel';
import { BillView } from '../Project/BillView';
import { InspectorPanel } from './InspectorPanel';
import type { CommandPaletteAction } from '../Modals/CommandPalette';
import { useAppContext } from '../../contexts/AppContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import { useToast } from '../../contexts/ToastContext';
import { reindexBillReferences, safeMul } from '../../utils/calculations';
import { formatCurrency, normalizeUnit } from '../../utils/formatting';
import { updateBillItems, updateBillSectionItems, updateBillSectionPageItems } from '../../utils/billUpdates';
import { feedbackError, feedbackSuccess } from '../../utils/feedback';
import { generateId } from '../../utils/generateId';
import { getPreferredBillId } from '../../utils/projectSelection';
import { createSnapshotEntry, prependSnapshot, shouldAutoSnapshot } from '../../utils/projectSnapshots';
import type { Project, BoQItem, SectionAssembly, TenderApplySummary, TenderAwardRecord, TenderResponseState } from '../../types';
import { stripRichText } from '../../utils/richText';
import { buildSectionAssembly, cloneAssemblySection } from '../../utils/assemblies';
import type { BoQBill, BoQSection, BoQPage, ItemLibrary } from '../../types';
import type { CopySourceKind, CopyContentSubmitPayload, CopyTargetProjectOption, CopyTargetLibraryOption } from '../Modals/CopyContentModal';
import { useHelpContext } from '../../hooks/useHelpContext';
import { getHelpArticle } from '../../utils/helpContent';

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
const CopyContentModal = React.lazy(() =>
  import('../Modals/CopyContentModal').then((module) => ({ default: module.CopyContentModal }))
);
const ImportBillLinesModal = React.lazy(() =>
  import('../Modals/ImportBillLinesModal').then((module) => ({ default: module.ImportBillLinesModal }))
);

async function loadExcelExports() {
  return import('../../utils/excelExport');
}

type CopySourceState = {
  kind: CopySourceKind;
  billId: string;
  sectionId?: string;
  pageId?: string;
  label: string;
};

function cloneDimensionRows(rows?: BoQItem['dimensionRows']) {
  return (rows || []).map((row) => ({ ...row, id: generateId() }));
}

function cloneBoQItem(item: BoQItem): BoQItem {
  return {
    ...item,
    id: generateId(),
    dimensionRows: cloneDimensionRows(item.dimensionRows),
  };
}

function cloneBoQPage(page: BoQPage, nameOverride?: string): BoQPage {
  return {
    ...page,
    id: generateId(),
    name: nameOverride || page.name,
    items: (page.items || []).map(cloneBoQItem),
  };
}

function cloneBoQSection(section: BoQSection, nameOverride?: string): BoQSection {
  return {
    ...section,
    id: generateId(),
    name: nameOverride || section.name,
    items: (section.items || []).map(cloneBoQItem),
    pages: section.pages?.map((page) => cloneBoQPage(page)),
  };
}

function appendPageToSection(section: BoQSection, page: BoQPage, pageName?: string): BoQSection {
  const copiedPage = cloneBoQPage(page, pageName || page.name);
  if (section.pages?.length) {
    return {
      ...section,
      pages: [...section.pages, copiedPage],
    };
  }

  const carriedItems = (section.items || []).map((item) => ({ ...item }));
  const starterPages: BoQPage[] = carriedItems.length > 0
    ? [{
        id: generateId(),
        name: 'Page 01',
        items: carriedItems,
      }]
    : [];

  return {
    ...section,
    items: [],
    pages: [...starterPages, copiedPage],
  };
}

function cloneBoQBill(bill: BoQBill, nameOverride?: string): BoQBill {
  return {
    ...bill,
    id: generateId(),
    name: nameOverride || bill.name,
    sections: (bill.sections || []).map((section) => cloneBoQSection(section)),
    items: (bill.items || []).map(cloneBoQItem),
  };
}

function createHeadingItem(type: BoQItem['type'], description: string): BoQItem {
  return {
    id: generateId(),
    type,
    reference: '',
    description,
    unit: '',
    quantity: 0,
    rate: 0,
    total: 0,
    dimensionRows: [],
    aiLocks: {
      description: false,
      rate: false,
      measurements: false,
    },
  };
}

function flattenPageToItems(page: BoQPage, options?: { includePageHeading?: boolean }): BoQItem[] {
  const items: BoQItem[] = [];
  if (options?.includePageHeading && page.name) {
    items.push(createHeadingItem('SUB_SECTION', page.name));
  }
  items.push(...(page.items || []).map(cloneBoQItem));
  return items;
}

function flattenSectionToItems(section: BoQSection, options?: { includeSectionHeading?: boolean; includePageHeadings?: boolean }): BoQItem[] {
  const items: BoQItem[] = [];
  if (options?.includeSectionHeading) {
    items.push(createHeadingItem('MAJOR_HEADING', section.name));
  }
  if (section.pages?.length) {
    section.pages.forEach((page) => {
      items.push(...flattenPageToItems(page, { includePageHeading: options?.includePageHeadings !== false }));
    });
    return items;
  }
  items.push(...(section.items || []).map(cloneBoQItem));
  return items;
}

function flattenBillToItems(bill: BoQBill, options?: { includeBillHeading?: boolean; includeSectionHeadings?: boolean; includePageHeadings?: boolean }): BoQItem[] {
  const items: BoQItem[] = [];
  if (options?.includeBillHeading) {
    items.push(createHeadingItem('GENERAL_HEADING', bill.name));
  }
  if (bill.items?.length) {
    items.push(...bill.items.map(cloneBoQItem));
  }
  bill.sections.forEach((section) => {
    items.push(...flattenSectionToItems(section, {
      includeSectionHeading: options?.includeSectionHeadings !== false,
      includePageHeadings: options?.includePageHeadings !== false,
    }));
  });
  return items;
}

function flattenBillToImportLines(bill: BoQBill): BoQItem[] {
  const items: BoQItem[] = [];
  if (bill.items?.length) {
    items.push(...bill.items);
  }
  bill.sections.forEach((section) => {
    if (section.pages?.length) {
      section.pages.forEach((page) => {
        items.push(...(page.items || []));
      });
      return;
    }
    items.push(...(section.items || []));
  });
  return items;
}

function toLibraryItems(items: BoQItem[]): ItemLibrary['folders'][number]['sections'][number]['items'] {
  return items.map((item) => ({
    type: item.type,
    reference: item.reference,
    description: item.description,
      unit: normalizeUnit(item.unit),
    rate: item.rate,
    dimensionRows: cloneDimensionRows(item.dimensionRows),
    tradePackageId: item.tradePackageId,
    rateSource: item.rateSource,
    aiLocks: item.aiLocks ? { ...item.aiLocks } : undefined,
  }));
}

function createProjectFromSource(projectName: string, bill: BoQBill): Project {
  return {
    id: generateId(),
    name: projectName,
    client: '',
    location: '',
    reference: 'REF',
    updatedAt: new Date().toISOString(),
    measurementStandard: 'SMM7',
    ohpPercentage: 0,
    bills: [bill],
    billWorkspaceLayout: 'FULL_BILL',
    billWorkspaceMode: 'GUIDED',
      renumberNumericBillsOnReorder: true,
      showWorkflowGuidance: true,
      headingDisplayStyle: 'BOLD',
      commentDisplayStyle: 'MUTED_ITALIC',
      billLineStyles: {},
    };
}

export function ProjectView() {
  const [billSectionJumpTarget, setBillSectionJumpTarget] = React.useState<string | null>(null);
  const [billPageJumpTarget, setBillPageJumpTarget] = React.useState<string | null>(null);
  const [activeSectionSidebarId, setActiveSectionSidebarId] = React.useState<string | null>(null);
  const [activePageSidebarId, setActivePageSidebarId] = React.useState<string | null>(null);
  const [isAssembliesOpen, setIsAssembliesOpen] = React.useState(false);
  const [isBillSettingsOpen, setIsBillSettingsOpen] = React.useState(false);
  const [isProjectSummaryOpen, setIsProjectSummaryOpen] = React.useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = React.useState(false);
  const [copySource, setCopySource] = React.useState<CopySourceState | null>(null);
  const [isImportLinesOpen, setIsImportLinesOpen] = React.useState(false);
  const [billWorkspaceZoom, setBillWorkspaceZoom] = React.useState<number>(100);
  const [isBillWorkspaceFocused, setIsBillWorkspaceFocused] = React.useState<boolean>(false);
  const {
    projects,
    setProjects,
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
    helpContextId,
    isHelpOpen,
    openHelp,
    closeHelp,
    startWalkthrough,
    isAiLoading,
    aiSuggestions,
    promptConfig,
    actions,
  } = useAppContext();
  const { askConfirm } = useConfirm();
  const { showToast } = useToast();
  const lazyModalFallback = null;
  useHelpContext('BILL_WORKSPACE');

  if (!currentProject) return null;
  const billWorkspaceLayout = currentProject.billWorkspaceLayout || 'FOCUSED_SECTION';
  const effectiveBillViewMode = currentProject.billWorkspaceMode === 'CLEAN' ? 'trade' : 'standard';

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
    setActivePageSidebarId(null);
    setBillPageJumpTarget(null);
  }, [billSectionJumpTarget]);

  const parseNumberedBillName = React.useCallback((name?: string | null) => {
    const match = (name || '').trim().match(/^(.*\D)\s*(\d+)$/);
    if (!match) return null;
    return {
      prefix: match[1].trim().replace(/\s+/g, ' '),
      number: Number(match[2]),
    };
  }, []);

  const handleReorderBills = React.useCallback((draggedBillId: string, targetBillId: string) => {
    if (!currentProject || draggedBillId === targetBillId) return;

    const currentBills = [...currentProject.bills];
    const draggedIndex = currentBills.findIndex((bill) => bill.id === draggedBillId);
    const targetIndex = currentBills.findIndex((bill) => bill.id === targetBillId);
    if (draggedIndex === -1 || targetIndex === -1) return;

    const draggedBill = currentBills[draggedIndex];
    const targetBill = currentBills[targetIndex];
    const draggedPattern = parseNumberedBillName(draggedBill?.name);
    const targetPattern = parseNumberedBillName(targetBill?.name);
    if (!draggedPattern || !targetPattern || draggedPattern.prefix !== targetPattern.prefix) return;

    const [movedBill] = currentBills.splice(draggedIndex, 1);
    currentBills.splice(targetIndex, 0, movedBill);

    const shouldRenumber = currentProject.renumberNumericBillsOnReorder !== false;
    const renumberedBills = shouldRenumber
      ? (() => {
          let nextNumber = 1;
          return currentBills.map((bill) => {
            const pattern = parseNumberedBillName(bill.name);
            if (!pattern || pattern.prefix !== draggedPattern.prefix) return bill;
            return { ...bill, name: `${draggedPattern.prefix} ${nextNumber++}` };
          });
        })()
      : currentBills;

    updateProject(currentProject.id, { bills: renumberedBills });
    showToast({ type: 'success', message: 'Reordered bills.', duration: 2500 });
  }, [currentProject, parseNumberedBillName, showToast, updateProject]);

  const activeSectionForNavigation = React.useMemo(() => {
    if (!activeBill?.sections?.length) return null;
    return activeBill.sections.find((section) => section.id === activeSectionSidebarId) || activeBill.sections[0] || null;
  }, [activeBill, activeSectionSidebarId]);

  const activeSectionPages = React.useMemo(
    () => (activeSectionForNavigation?.pages || []).map((page) => ({ id: page.id, name: page.name || 'Unnamed page' })),
    [activeSectionForNavigation]
  );

  const activePageForNavigation = React.useMemo(() => {
    if (!activeSectionForNavigation?.pages?.length) return null;
    return activeSectionForNavigation.pages.find((page) => page.id === activePageSidebarId) || null;
  }, [activePageSidebarId, activeSectionForNavigation]);

  const workspaceLocationLabel = React.useMemo(() => {
    if (!activeBill) return undefined;
    const parts = [activeBill.name || 'Bill'];
    if (activeSectionForNavigation) {
      const sectionIndex = activeBill.sections.findIndex((section) => section.id === activeSectionForNavigation.id);
      parts.push(`Section ${sectionIndex + 1}`);
    }
    if (activePageForNavigation) {
      const pageIndex = activeSectionForNavigation?.pages?.findIndex((page) => page.id === activePageForNavigation.id) ?? -1;
      parts.push(`Page ${pageIndex + 1}`);
    } else if (activeSectionForNavigation?.pages?.length) {
      parts.push('Page workspace');
    }
    return parts.join(' > ');
  }, [activeBill, activePageForNavigation, activeSectionForNavigation]);

  const copyTargetProjects = React.useMemo<CopyTargetProjectOption[]>(() => (
    projects.map((project) => ({
      id: project.id,
      name: project.name,
      bills: project.bills.map((bill) => ({
        id: bill.id,
        name: bill.name,
        sections: bill.sections.map((section) => ({
          id: section.id,
          name: section.name,
          hasPages: Boolean(section.pages?.length),
          pages: (section.pages || []).map((page) => ({
            id: page.id,
            name: page.name || 'Unnamed page',
          })),
        })),
      })),
    }))
  ), [projects]);

  const copyTargetLibraries = React.useMemo<CopyTargetLibraryOption[]>(() => (
    libraries.map((library) => ({
      id: library.id,
      name: library.name,
      folders: library.folders.map((folder) => ({ id: folder.id, name: folder.name })),
    }))
  ), [libraries]);

  const openCopyModal = React.useCallback((source: CopySourceState) => {
    setCopySource(source);
  }, []);

  const getCopyBill = React.useCallback((source: CopySourceState, requestedName?: string) => {
    const sourceBill = currentProject.bills.find((bill) => bill.id === source.billId);
    if (!sourceBill) return null;

    if (source.kind === 'BILL') {
      return cloneBoQBill(sourceBill, requestedName || sourceBill.name);
    }

    if (source.kind === 'SECTION') {
      const section = sourceBill.sections.find((entry) => entry.id === source.sectionId);
      if (!section) return null;
      return {
        id: generateId(),
        name: requestedName || section.name,
        billType: 'STANDARD',
        houseTypeName: undefined,
        houseTypeQuantity: 1,
        sections: [cloneBoQSection(section)],
        items: [],
      };
    }

    const section = sourceBill.sections.find((entry) => entry.id === source.sectionId);
    const page = section?.pages?.find((entry) => entry.id === source.pageId);
    if (!section || !page) return null;
    return {
      id: generateId(),
      name: requestedName || (page.name || `${section.name} page`),
      billType: 'STANDARD',
      houseTypeName: undefined,
      houseTypeQuantity: 1,
      sections: [{
        id: generateId(),
        name: section.name,
        items: [],
        pages: [cloneBoQPage(page)],
      }],
      items: [],
    };
  }, [currentProject]);

  const getFlattenedCopyItems = React.useCallback((source: CopySourceState) => {
    const sourceBill = currentProject.bills.find((bill) => bill.id === source.billId);
    if (!sourceBill) return [] as BoQItem[];
    if (source.kind === 'BILL') {
      return flattenBillToItems(sourceBill, {
        includeBillHeading: true,
        includeSectionHeadings: true,
        includePageHeadings: true,
      });
    }
    if (source.kind === 'SECTION') {
      const section = sourceBill.sections.find((entry) => entry.id === source.sectionId);
      return section ? flattenSectionToItems(section, { includeSectionHeading: true, includePageHeadings: true }) : [];
    }
    const section = sourceBill.sections.find((entry) => entry.id === source.sectionId);
    const page = section?.pages?.find((entry) => entry.id === source.pageId);
    return page ? flattenPageToItems(page, { includePageHeading: true }) : [];
  }, [currentProject]);

  const handleCopyContent = React.useCallback((payload: CopyContentSubmitPayload) => {
    if (!copySource) return;

    const copiedBill = getCopyBill(copySource, payload.newName);
    const flattenedItems = getFlattenedCopyItems(copySource);

    if (payload.destination === 'NEW_PROJECT') {
      if (!copiedBill || !payload.newName) return;
      const nextProject = createProjectFromSource(payload.newName, copiedBill);
      setProjects((prev) => [...prev, nextProject]);
      setCurrentProjectId(nextProject.id);
      setActiveBillId(nextProject.bills[0]?.id || null);
      setCopySource(null);
      showToast({ type: 'success', message: `Copied ${copySource.label} into a new project.`, duration: 3000 });
      return;
    }

    if (payload.destination === 'PROJECT') {
      if (!payload.targetProjectId || !copiedBill || !payload.newName) return;
      const targetProject = projects.find((project) => project.id === payload.targetProjectId);
      if (!targetProject) return;
      updateProject(targetProject.id, { bills: [...targetProject.bills, copiedBill] });
      setCopySource(null);
      showToast({ type: 'success', message: `Copied ${copySource.label} into ${targetProject.name}.`, duration: 3000 });
      return;
    }

    if (payload.destination === 'BILL') {
      if (!payload.targetProjectId || !payload.targetBillId) return;
      const targetProject = projects.find((project) => project.id === payload.targetProjectId);
      const targetBillIndex = targetProject?.bills.findIndex((bill) => bill.id === payload.targetBillId) ?? -1;
      if (!targetProject || targetBillIndex === -1) return;
      const targetBill = targetProject.bills[targetBillIndex];
      let mergedBill: BoQBill = targetBill;
      if (copySource.kind === 'SECTION') {
        const sourceBill = currentProject.bills.find((bill) => bill.id === copySource.billId);
        const sourceSection = sourceBill?.sections.find((section) => section.id === copySource.sectionId);
        if (!sourceSection) return;
        mergedBill = {
          ...targetBill,
          sections: [...targetBill.sections, cloneBoQSection(sourceSection, payload.newName || sourceSection.name)],
        };
      } else if (copySource.kind === 'PAGE') {
        const sourceBill = currentProject.bills.find((bill) => bill.id === copySource.billId);
        const sourceSection = sourceBill?.sections.find((section) => section.id === copySource.sectionId);
        const sourcePage = sourceSection?.pages?.find((page) => page.id === copySource.pageId);
        if (!sourceSection || !sourcePage) return;
        mergedBill = {
          ...targetBill,
          sections: [...targetBill.sections, {
            id: generateId(),
            name: payload.newName || sourceSection.name,
            items: [],
            pages: [cloneBoQPage(sourcePage)],
          }],
        };
      } else {
        return;
      }
      const nextBills = targetProject.bills.map((bill, index) => (
        index === targetBillIndex ? reindexBillReferences(mergedBill, index) : bill
      ));
      updateProject(targetProject.id, { bills: nextBills });
      setCopySource(null);
      showToast({ type: 'success', message: `Copied ${copySource.label} into ${targetBill.name}.`, duration: 3000 });
      return;
    }

    if (payload.destination === 'SECTION') {
      if (!payload.targetProjectId || !payload.targetBillId || !payload.targetSectionId) return;
      if (copySource.kind !== 'PAGE') return;
      const targetProject = projects.find((project) => project.id === payload.targetProjectId);
      const targetBillIndex = targetProject?.bills.findIndex((bill) => bill.id === payload.targetBillId) ?? -1;
      if (!targetProject || targetBillIndex === -1) return;
      const sourceBill = currentProject.bills.find((bill) => bill.id === copySource.billId);
      const sourceSection = sourceBill?.sections.find((section) => section.id === copySource.sectionId);
      const sourcePage = sourceSection?.pages?.find((page) => page.id === copySource.pageId);
      if (!sourceSection || !sourcePage) return;

      const nextBills = targetProject.bills.map((bill, index) => {
        if (bill.id !== payload.targetBillId) return bill;
        const nextSections = bill.sections.map((section) => {
          if (section.id !== payload.targetSectionId) return section;
          return appendPageToSection(section, sourcePage, payload.newName || sourcePage.name || copySource.label);
        });
        return reindexBillReferences({ ...bill, sections: nextSections }, index);
      });

      updateProject(targetProject.id, { bills: nextBills });
      setCopySource(null);
      showToast({ type: 'success', message: `Copied ${copySource.label} into the selected section.`, duration: 3000 });
      return;
    }

    if (payload.destination === 'LIBRARY') {
      if (!payload.targetLibraryId || !payload.targetFolderId) return;
      const libraryItems = toLibraryItems(flattenedItems);
      setLibraries((prev) => prev.map((library) => (
        library.id !== payload.targetLibraryId
          ? library
          : {
              ...library,
              folders: library.folders.map((folder) => (
                folder.id !== payload.targetFolderId
                  ? folder
                  : {
                      ...folder,
                      sections: [
                        ...folder.sections,
                        {
                          id: generateId(),
                          name: payload.newName || copySource.label,
                          items: libraryItems,
                        },
                      ],
                    }
              )),
            }
      )));
      setCopySource(null);
      showToast({ type: 'success', message: `Copied ${copySource.label} into the library.`, duration: 3000 });
    }
  }, [copySource, currentProject, getCopyBill, getFlattenedCopyItems, projects, setActiveBillId, setCurrentProjectId, setLibraries, setProjects, showToast, updateProject]);

  const handleCreateSnapshot = React.useCallback(() => {
    const label = `Restore point ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`;
    const summary = activeBill ? `Captured while working in ${activeBill.name}.` : 'Manual restore point.';
    const snapshot = createSnapshotEntry(currentProject, label, summary);
    const nextSnapshots = prependSnapshot(currentProject.snapshots, snapshot);

    updateProject(currentProject.id, { snapshots: nextSnapshots });
    showToast({ type: 'success', message: `Created restore point "${label}".`, duration: 3000 });
  }, [activeBill, createSnapshotEntry, currentProject, showToast, updateProject]);

  const handleAdjustBillWorkspaceZoom = React.useCallback((direction: -1 | 1) => {
    setBillWorkspaceZoom((current) => {
      const next = current + direction * 10;
      return Math.max(50, Math.min(130, next));
    });
  }, []);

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

  const buildDraftFromItem = React.useCallback((item?: BoQItem | null, fallbackType?: string) => ({
    description: item?.description || '',
    unit: normalizeUnit(String(item?.unit || '')),
    quantity: item?.quantity ?? 0,
    rate: item?.rate ?? 0,
    reference: item?.reference || '',
    tradePackageId: item?.tradePackageId || '',
    dimensionRows: item?.dimensionRows || [],
    type: (fallbackType || item?.type || 'PRICED') as BoQItem['type'],
    aiLocks: item?.aiLocks || { description: false, rate: false, measurements: false },
  }), []);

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

  const quickAddTargets = React.useMemo(() => {
    if (!currentProject || !editorConfig.billId || editorConfig.libId) return [];
    const bill = currentProject.bills.find((entry) => entry.id === editorConfig.billId);
    if (!bill) return [];
    const targets: Array<{ value: string; label: string; sectionId: string; pageId?: string | null; insertAfterItemId?: string | null }> = [];

    const buildPlacementTargets = (
      labelPrefix: string,
      items: BoQItem[],
      sectionId: string,
      pageId?: string | null,
    ) => {
      if (items.length === 0) {
        targets.push({
          value: `${sectionId || '__bill__'}::${pageId || '__page__'}::__top__`,
          label: `${labelPrefix} - First item`,
          sectionId,
          pageId,
          insertAfterItemId: null,
        });
        return;
      }

      const describeItem = (item: BoQItem, index: number) => item.reference || stripRichText(item.description).trim() || `Item ${index + 1}`;

      targets.push({
        value: `${sectionId || '__bill__'}::${pageId || '__page__'}::__top__`,
        label: `${labelPrefix} - Before ${describeItem(items[0], 0)}`,
        sectionId,
        pageId,
        insertAfterItemId: null,
      });

      items.forEach((item, index) => {
        const currentLabel = describeItem(item, index);
        const nextItem = items[index + 1];
        targets.push({
          value: `${sectionId || '__bill__'}::${pageId || '__page__'}::${item.id}`,
          label: nextItem
            ? `${labelPrefix} - After ${currentLabel} / Before ${describeItem(nextItem, index + 1)}`
            : `${labelPrefix} - After ${currentLabel}`,
          sectionId,
          pageId,
          insertAfterItemId: item.id,
        });
      });
    };

    buildPlacementTargets(`${bill.name} - Bill level`, bill.items || [], '', undefined);

    bill.sections.forEach((section, sectionIndex) => {
      if (section.pages?.length) {
        section.pages.forEach((page, pageIndex) => {
          buildPlacementTargets(
            `Section ${sectionIndex + 1} - Page ${pageIndex + 1}`,
            page.items || [],
            section.id,
            page.id,
          );
        });
      } else {
        buildPlacementTargets(
          `Section ${sectionIndex + 1} - ${section.name}`,
          section.items || [],
          section.id,
          undefined,
        );
      }
    });

    return targets;
  }, [currentProject, editorConfig.billId, editorConfig.libId]);

  const importLineTargets = React.useMemo(() => {
    if (!activeBill) return [] as Array<{ value: string; label: string; sectionId: string; pageId?: string | null; insertAfterItemId?: string | null }>;
    const targets: Array<{ value: string; label: string; sectionId: string; pageId?: string | null; insertAfterItemId?: string | null }> = [];

    const buildPlacementTargets = (
      labelPrefix: string,
      items: BoQItem[],
      sectionId: string,
      pageId?: string | null,
    ) => {
      if (items.length === 0) {
        targets.push({
          value: `${sectionId || '__bill__'}::${pageId || '__page__'}::__top__`,
          label: `${labelPrefix} - First item`,
          sectionId,
          pageId,
          insertAfterItemId: null,
        });
        return;
      }

      const describeItem = (item: BoQItem, index: number) => item.reference || stripRichText(item.description).trim() || `Item ${index + 1}`;

      targets.push({
        value: `${sectionId || '__bill__'}::${pageId || '__page__'}::__top__`,
        label: `${labelPrefix} - Before ${describeItem(items[0], 0)}`,
        sectionId,
        pageId,
        insertAfterItemId: null,
      });

      items.forEach((item, index) => {
        const currentLabel = describeItem(item, index);
        const nextItem = items[index + 1];
        targets.push({
          value: `${sectionId || '__bill__'}::${pageId || '__page__'}::${item.id}`,
          label: nextItem
            ? `${labelPrefix} - After ${currentLabel} / Before ${describeItem(nextItem, index + 1)}`
            : `${labelPrefix} - After ${currentLabel}`,
          sectionId,
          pageId,
          insertAfterItemId: item.id,
        });
      });
    };

    buildPlacementTargets(`${activeBill.name} - Bill level`, activeBill.items || [], '', undefined);
    activeBill.sections.forEach((section, sectionIndex) => {
      if (section.pages?.length) {
        section.pages.forEach((page, pageIndex) => {
          buildPlacementTargets(`Section ${sectionIndex + 1} - Page ${pageIndex + 1}`, page.items || [], section.id, page.id);
        });
      } else {
        buildPlacementTargets(`Section ${sectionIndex + 1} - ${section.name}`, section.items || [], section.id, undefined);
      }
    });
    return targets;
  }, [activeBill]);

  const importLineProjects = React.useMemo(() => (
    projects.map((project) => ({
      id: project.id,
      name: project.name,
      bills: project.bills.map((bill) => ({
        id: bill.id,
        name: bill.name,
        lines: flattenBillToImportLines(bill).map((item, index) => ({
          id: item.id,
          label: item.reference || stripRichText(item.description).trim() || `Line ${index + 1}`,
          typeLabel: item.type.replace(/_/g, ' ').toLowerCase(),
          description: stripRichText(item.description),
        })),
      })),
    }))
  ), [projects]);

  const handleImportLines = React.useCallback((payload: {
    sourceProjectId: string;
    sourceBillId: string;
    lineIds: string[];
    targetValue: string;
  }) => {
    if (!currentProject || !activeBill) return;
    const sourceProject = projects.find((project) => project.id === payload.sourceProjectId);
    const sourceBill = sourceProject?.bills.find((bill) => bill.id === payload.sourceBillId);
    if (!sourceBill) return;

    const sourceItems = flattenBillToImportLines(sourceBill)
      .filter((item) => payload.lineIds.includes(item.id))
      .map(cloneBoQItem);
    if (sourceItems.length === 0) return;

    const target = importLineTargets.find((entry) => entry.value === payload.targetValue);
    if (!target) return;

    const insertImportedItems = (items: BoQItem[]) => {
      if (!target.insertAfterItemId) {
        return [...sourceItems, ...items];
      }
      const nextItems = [...items];
      const targetIndex = nextItems.findIndex((entry) => entry.id === target.insertAfterItemId);
      if (targetIndex === -1) {
        return [...nextItems, ...sourceItems];
      }
      nextItems.splice(targetIndex + 1, 0, ...sourceItems);
      return nextItems;
    };

    let updatedBills = currentProject.bills;
    if (!target.sectionId) {
      updatedBills = updateBillItems(currentProject, activeBill.id, insertImportedItems);
    } else if (target.pageId) {
      updatedBills = updateBillSectionPageItems(currentProject, activeBill.id, target.sectionId, target.pageId, insertImportedItems);
    } else {
      updatedBills = updateBillSectionItems(currentProject, activeBill.id, target.sectionId, insertImportedItems);
    }

    updateProject(currentProject.id, { bills: updatedBills });
    setIsImportLinesOpen(false);
    showToast({
      type: 'success',
      message: `Imported ${sourceItems.length} line${sourceItems.length === 1 ? '' : 's'} from ${sourceBill.name}.`,
      duration: 3000,
    });
  }, [activeBill, currentProject, importLineTargets, projects, showToast, updateProject]);

  const quickAddTargetValue = React.useMemo(() => {
    return `${editorConfig.sectionId || '__bill__'}::${editorConfig.pageId || '__page__'}::${editorConfig.insertAfterItemId || '__top__'}`;
  }, [editorConfig.insertAfterItemId, editorConfig.pageId, editorConfig.sectionId]);

  const handleQuickAddTargetChange = React.useCallback((targetValue: string) => {
    const target = quickAddTargets.find((entry) => entry.value === targetValue);
    if (!target) return;
    setEditorConfig((prev) => ({
      ...prev,
      sectionId: target.sectionId,
      pageId: target.pageId ?? undefined,
      insertAfterItemId: target.insertAfterItemId ?? null,
    }));
  }, [quickAddTargets, setEditorConfig]);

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

  const quickAddAnchorInfo = React.useMemo(() => {
    const selectedScopeItems = editorItems.filter((entry) => selectedItemIds.has(entry.id));
    if (selectedScopeItems.length !== 1) return null;
    const anchorItem = selectedScopeItems[0];
    const anchorIndex = editorItems.findIndex((entry) => entry.id === anchorItem.id);
    if (anchorIndex === -1) return null;
    const previousItem = anchorIndex > 0 ? editorItems[anchorIndex - 1] : null;
    const anchorLabel = anchorItem.reference || stripRichText(anchorItem.description).trim() || `Item ${anchorIndex + 1}`;
    return {
      anchorItemId: anchorItem.id,
      anchorLabel,
      previousItemId: previousItem?.id ?? null,
      placement: editorConfig.insertAfterItemId === anchorItem.id ? 'after' as const : 'before' as const,
    };
  }, [editorConfig.insertAfterItemId, editorItems, selectedItemIds]);

  const handleQuickAddPlacementChange = React.useCallback((placement: 'before' | 'after') => {
    if (!quickAddAnchorInfo) return;
    setEditorConfig((prev) => ({
      ...prev,
      insertAfterItemId: placement === 'after' ? quickAddAnchorInfo.anchorItemId : quickAddAnchorInfo.previousItemId,
    }));
  }, [quickAddAnchorInfo, setEditorConfig]);

  const activeEditorItemIndex = React.useMemo(
    () => (editorConfig.item ? editorItems.findIndex((entry) => entry.id === editorConfig.item?.id) : -1),
    [editorItems, editorConfig.item]
  );

  const liveEditorItem = React.useMemo(
    () => (activeEditorItemIndex !== -1 ? editorItems[activeEditorItemIndex] : editorConfig.item || null),
    [activeEditorItemIndex, editorItems, editorConfig.item]
  );

  const isEditorDirty = React.useMemo(() => {
    if (editorConfig.libId || !liveEditorItem) return false;

    const source = buildDraftFromItem(liveEditorItem, liveEditorItem.type);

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
  }, [buildDraftFromItem, editorConfig.libId, editFormData, liveEditorItem]);

  const persistActiveEditorItem = React.useCallback(() => {
    if (!currentProject || editorConfig.libId || !editorConfig.billId) return;

    const { billId, sectionId, pageId, item, type } = editorConfig;
    const newItem: BoQItem = {
      id: item?.id || generateId(),
      type: (type || item?.type || 'PRICED'),
      ...editFormData,
      unit: normalizeUnit(editFormData.unit),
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
    setEditorConfig((prev) => ({ ...prev, item: newItem, type: newItem.type }));
  }, [currentProject, editorConfig, editFormData, setEditorConfig, updateProject]);

  const handleInlineQuantityUpdate = React.useCallback((itemId: string, quantity: number, sectionId: string, pageId?: string | null) => {
    if (!currentProject || !activeBill?.id) return;

    const applyQuantity = (items: BoQItem[]) => items.map((entry) => (
      entry.id === itemId
        ? { ...entry, quantity, total: safeMul(quantity, entry.rate) }
        : entry
    ));

    let updatedBills = currentProject.bills;

    if (!sectionId) {
      updatedBills = updateBillItems(currentProject, activeBill.id, applyQuantity);
    } else if (pageId) {
      updatedBills = updateBillSectionPageItems(currentProject, activeBill.id, sectionId, pageId, applyQuantity);
    } else {
      updatedBills = updateBillSectionItems(currentProject, activeBill.id, sectionId, applyQuantity);
    }

    updateProject(currentProject.id, { bills: updatedBills });
  }, [activeBill?.id, currentProject, updateProject]);

  const handleMoveBillItem = React.useCallback((
    draggedItemId: string,
    targetItemId: string,
    placement: 'before' | 'after',
    sectionId: string,
    pageId?: string | null,
  ) => {
    if (!currentProject || !activeBill?.id || draggedItemId === targetItemId) return;

    const moveItems = (items: BoQItem[]) => {
      const sourceIndex = items.findIndex((entry) => entry.id === draggedItemId);
      const targetIndex = items.findIndex((entry) => entry.id === targetItemId);
      if (sourceIndex === -1 || targetIndex === -1) return items;

      const nextItems = [...items];
      const [movedItem] = nextItems.splice(sourceIndex, 1);
      const adjustedTargetIndex = nextItems.findIndex((entry) => entry.id === targetItemId);
      if (adjustedTargetIndex === -1) return items;
      const insertionIndex = placement === 'after' ? adjustedTargetIndex + 1 : adjustedTargetIndex;
      nextItems.splice(insertionIndex, 0, movedItem);
      return nextItems;
    };

    let updatedBills = currentProject.bills;
    if (sectionId === '' || !sectionId) {
      updatedBills = updateBillItems(currentProject, activeBill.id, moveItems);
    } else if (pageId) {
      updatedBills = updateBillSectionPageItems(currentProject, activeBill.id, sectionId, pageId, moveItems);
    } else {
      updatedBills = updateBillSectionItems(currentProject, activeBill.id, sectionId, moveItems);
    }

    updateProject(currentProject.id, { bills: updatedBills });
  }, [activeBill?.id, currentProject, updateProject]);

  const handleShiftBillItem = React.useCallback((
    itemId: string,
    direction: 'UP' | 'DOWN',
    sectionId: string,
    pageId?: string | null,
  ) => {
    if (!currentProject || !activeBill?.id) return;

    const moveItems = (items: BoQItem[]) => {
      const sourceIndex = items.findIndex((entry) => entry.id === itemId);
      if (sourceIndex === -1) return items;
      const targetIndex = direction === 'UP' ? sourceIndex - 1 : sourceIndex + 1;
      if (targetIndex < 0 || targetIndex >= items.length) return items;

      const nextItems = [...items];
      const [movedItem] = nextItems.splice(sourceIndex, 1);
      nextItems.splice(targetIndex, 0, movedItem);
      return nextItems;
    };

    let updatedBills = currentProject.bills;
    if (sectionId === '' || !sectionId) {
      updatedBills = updateBillItems(currentProject, activeBill.id, moveItems);
    } else if (pageId) {
      updatedBills = updateBillSectionPageItems(currentProject, activeBill.id, sectionId, pageId, moveItems);
    } else {
      updatedBills = updateBillSectionItems(currentProject, activeBill.id, sectionId, moveItems);
    }

    updateProject(currentProject.id, { bills: updatedBills });
  }, [activeBill?.id, currentProject, updateProject]);

  const resetEditorDraftToLiveItem = React.useCallback(() => {
    if (editorConfig.libId) return;
    setEditFormData(buildDraftFromItem(liveEditorItem || editorConfig.item || null, editorConfig.type));
  }, [buildDraftFromItem, editorConfig.item, editorConfig.libId, editorConfig.type, liveEditorItem, setEditFormData]);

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
  }, [actions, activeEditorItemIndex, editorConfig.billId, editorConfig.pageId, editorConfig.sectionId, editorItems]);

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

    setIsEditorOpen(true);
    openSiblingEditorItem(direction);
  }, [activeEditorItemIndex, askConfirm, isEditorDirty, openSiblingEditorItem, persistActiveEditorItem, setIsEditorOpen]);

  const handleNavigateInspectorItem = React.useCallback(async (direction: -1 | 1) => {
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

    setIsEditorOpen(false);
    openSiblingEditorItem(direction);
  }, [activeEditorItemIndex, askConfirm, isEditorDirty, openSiblingEditorItem, persistActiveEditorItem, setIsEditorOpen]);

  React.useEffect(() => {
    if (isEditorOpen || !editorConfig.billId || !editorConfig.sectionId || editorConfig.libId || !liveEditorItem) return;

    const source = JSON.stringify(buildDraftFromItem(liveEditorItem, liveEditorItem.type));
    const draft = JSON.stringify({
      description: editFormData.description,
      unit: editFormData.unit,
      quantity: editFormData.quantity,
      rate: editFormData.rate,
      reference: editFormData.reference,
      tradePackageId: editFormData.tradePackageId,
      dimensionRows: editFormData.dimensionRows,
      type: editFormData.type,
      aiLocks: editFormData.aiLocks,
    });

    if (source === draft) return;

    const timeoutId = window.setTimeout(() => {
      persistActiveEditorItem();
    }, 120);

    return () => window.clearTimeout(timeoutId);
  }, [buildDraftFromItem, editFormData, editorConfig.billId, editorConfig.libId, editorConfig.sectionId, isEditorOpen, liveEditorItem, persistActiveEditorItem]);

  const handleCloseFullEditor = React.useCallback(async () => {
    if (isEditorDirty) {
      const discard = await askConfirm({
        title: 'Discard changes?',
        message: 'Close the detailed editor and discard the unsaved changes made there?',
        confirmLabel: 'Discard changes',
        cancelLabel: 'Keep editing',
        variant: 'danger',
      });
      if (!discard) return;
      resetEditorDraftToLiveItem();
    }

    setIsEditorOpen(false);
  }, [askConfirm, isEditorDirty, resetEditorDraftToLiveItem, setIsEditorOpen]);

  React.useEffect(() => {
    if (isEditorOpen || !editorConfig.billId || !editorConfig.sectionId || editorConfig.libId || activeEditorItemIndex === -1) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tagName = target.tagName;
        const isEditable =
          target.isContentEditable ||
          tagName === 'INPUT' ||
          tagName === 'TEXTAREA' ||
          tagName === 'SELECT';
        if (isEditable) return;
      }

      if (event.key === 'ArrowUp' && activeEditorItemIndex > 0) {
        event.preventDefault();
        void handleNavigateInspectorItem(-1);
      }

      if (event.key === 'ArrowDown' && activeEditorItemIndex < editorItems.length - 1) {
        event.preventDefault();
        void handleNavigateInspectorItem(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeEditorItemIndex, editorConfig.billId, editorConfig.libId, editorConfig.sectionId, editorItems.length, handleNavigateInspectorItem, isEditorOpen]);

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
            selectedSectionId={activeSectionForNavigation?.id || null}
            workspaceLocationLabel={workspaceLocationLabel}
            activeBillTradeTargets={
              activeBill
                ? [
                    { id: activeBill.id, label: activeBill.name, kind: 'BILL' as const },
                    ...(activeBill.sections || []).map((section, index) => ({
                      id: section.id,
                      label: `Section ${index + 1}: ${section.name}`,
                      kind: 'SECTION' as const,
                      sectionId: section.id,
                    })),
                    ...(activeBill.sections || []).flatMap((section, sectionIndex) =>
                      (section.pages || []).map((page, pageIndex) => ({
                        id: page.id,
                        label: `Section ${sectionIndex + 1} / Page ${pageIndex + 1}: ${page.name || `Page ${pageIndex + 1}`}`,
                        kind: 'PAGE' as const,
                        sectionId: section.id,
                        pageId: page.id,
                      }))
                    ),
                  ]
                : []
            }
            availableTrades={trades.map((trade) => ({ id: trade.id, name: trade.name }))}
            setActiveBillId={setActiveBillId}
            onReorderBills={handleReorderBills}
            onJumpToSection={(sectionId: string) => {
              setActiveSectionSidebarId(sectionId);
              setActivePageSidebarId(null);
              setBillSectionJumpTarget(sectionId);
            }}
            onJumpToPage={(pageId: string) => {
              setActivePageSidebarId(pageId);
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
            onCopyBill={() => {
              if (!activeBill) return;
              openCopyModal({
                kind: 'BILL',
                billId: activeBill.id,
                label: activeBill.name,
              });
            }}
            onOpenProjectSummary={() => setIsProjectSummaryOpen(true)}
            onOpenAskAi={() => setIsAskAiOpen(true)}
            onOpenTenderView={() => setIsTenderViewOpen(true)}
            onApplyTradeScope={(target, tradeId) => {
              if (!activeBill) return;
              if (target.kind === 'BILL') {
                void actions.handleBillTradeAssign(activeBill.id, tradeId);
                return;
              }
              if (target.kind === 'SECTION' && target.sectionId) {
                void actions.handleSectionTradeAssign(activeBill.id, target.sectionId, tradeId);
                return;
              }
              if (target.kind === 'PAGE' && target.sectionId && target.pageId) {
                void actions.handlePageTradeAssign(activeBill.id, target.sectionId, target.pageId, tradeId);
              }
            }}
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
            selectedTradeFilter={selectedTradeFilter}
            isAiLoading={isAiLoading}
            saveStatus={saveStatus}
            lastSavedAt={lastSavedAt}
            persistenceBackend={persistenceBackend}
            workspaceZoom={billWorkspaceZoom}
            onZoomOutWorkspace={() => handleAdjustBillWorkspaceZoom(-1)}
            onZoomResetWorkspace={() => setBillWorkspaceZoom(100)}
            onZoomInWorkspace={() => handleAdjustBillWorkspaceZoom(1)}
            isWorkspaceFocused={isBillWorkspaceFocused}
            onToggleWorkspaceFocus={() => setIsBillWorkspaceFocused((current) => !current)}
            onOpenHelp={() => openHelp('BILL_WORKSPACE')}
          />
          <HelpPanel
            isOpen={isHelpOpen}
            article={getHelpArticle(helpContextId)}
            onClose={closeHelp}
            onStartWalkthrough={(stepId) => startWalkthrough(helpContextId, stepId)}
          />
          <div className="flex flex-1 min-h-0">
            <main className="flex-1 flex flex-col overflow-hidden bg-surface-50 dark:bg-surface-950 min-w-0">
              <div className="flex flex-1 min-h-0 items-stretch overflow-hidden">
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
                    viewMode={effectiveBillViewMode}
                    selectedTradeFilter={selectedTradeFilter}
                    trades={trades}
                    selectedItemIds={selectedItemIds}
                    setSelectedItemIds={setSelectedItemIds}
                    onOpenEditor={(billId, sectionId, item?, type?, pageId?) =>
                      actions.openEditor(billId, sectionId, item, type, undefined, undefined, undefined, undefined, pageId)
                    }
                    onOpenPrompt={actions.openPrompt}
                    onOpenLibrary={setIsLibraryWindowOpen}
                    onOpenImportLines={() => setIsImportLinesOpen(true)}
                      onDeleteBillItem={actions.handleDeleteItem}
                      onMoveBillItem={handleMoveBillItem}
                      onShiftBillItem={handleShiftBillItem}
                      onInlineQuantityUpdate={handleInlineQuantityUpdate}
                    onBatchAssign={actions.handleBatchAssign}
                    onSingleItemTradeAssign={actions.handleSingleItemTradeAssign}
                    onBillTradeAssign={actions.handleBillTradeAssign}
                    onSectionTradeAssign={actions.handleSectionTradeAssign}
                    onPageTradeAssign={actions.handlePageTradeAssign}
                    activeItemId={activeItemId}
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
                    onCopySection={(billId, sectionId) => {
                      const section = activeBill?.sections.find((entry) => entry.id === sectionId);
                      if (!section) return;
                      openCopyModal({
                        kind: 'SECTION',
                        billId,
                        sectionId,
                        label: section.name,
                      });
                    }}
                    onCopyPage={(billId, sectionId, pageId) => {
                      const section = activeBill?.sections.find((entry) => entry.id === sectionId);
                      const page = section?.pages?.find((entry) => entry.id === pageId);
                      if (!section || !page) return;
                      openCopyModal({
                        kind: 'PAGE',
                        billId,
                        sectionId,
                        pageId,
                        label: page.name || `Page in ${section.name}`,
                      });
                    }}
                    onSaveSectionAssembly={handleSaveSectionAssembly}
                    selectedSectionId={billWorkspaceLayout === 'FOCUSED_SECTION' ? activeSectionSidebarId : null}
                    jumpToSectionId={billSectionJumpTarget}
                    jumpToPageId={billPageJumpTarget}
                    onJumpHandled={() => setBillSectionJumpTarget(null)}
                    onPageJumpHandled={() => setBillPageJumpTarget(null)}
                    workspaceLayout={billWorkspaceLayout}
                    workspaceZoom={billWorkspaceZoom}
                    isWorkspaceMaximized={isBillWorkspaceFocused}
                  />
                </div>
                {editorConfig.billId && editorConfig.sectionId && !editorConfig.libId && !isEditorOpen && (
                  <div className="h-full max-h-full shrink-0 overflow-hidden">
                    <InspectorPanel
                      config={editorConfig}
                      contextTitle={editorContext.title}
                      contextDetail={editorContext.detail}
                      formData={editFormData}
                      setFormData={setEditFormData}
                      trades={trades}
                      onClose={() => setEditorConfig({ billId: '', sectionId: '' })}
                      onOpenFullEditor={() => setIsEditorOpen(true)}
                      onPreviousItem={() => { void handleNavigateInspectorItem(-1); }}
                      onNextItem={() => { void handleNavigateInspectorItem(1); }}
                      canGoPrevious={activeEditorItemIndex > 0}
                      canGoNext={activeEditorItemIndex !== -1 && activeEditorItemIndex < editorItems.length - 1}
                      itemPositionLabel={activeEditorItemIndex !== -1 ? `Item ${activeEditorItemIndex + 1} of ${editorItems.length}` : undefined}
                    />
                  </div>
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
        {copySource && (
          <CopyContentModal
            isOpen={Boolean(copySource)}
            onClose={() => setCopySource(null)}
            onSubmit={handleCopyContent}
            sourceKind={copySource.kind}
            sourceLabel={copySource.label}
            projects={copyTargetProjects}
            libraries={copyTargetLibraries}
            currentProjectId={currentProject.id}
          />
        )}
        {isImportLinesOpen && (
          <ImportBillLinesModal
            isOpen={isImportLinesOpen}
            onClose={() => setIsImportLinesOpen(false)}
            onSubmit={handleImportLines}
            projects={importLineProjects}
            currentProjectId={currentProject.id}
            targetOptions={importLineTargets.map((target) => ({ value: target.value, label: target.label }))}
            defaultTargetValue={importLineTargets[0]?.value}
          />
        )}
        {isTradesWindowOpen && (
          <TradesWindow
            trades={trades}
            setTrades={setTrades}
            tenderTradeStatus={currentProject?.tenderTradeStatus}
            onClose={() => setIsTradesWindowOpen(false)}
            onImport={() => actions.handleImport(setTrades, 'Trade Directory')}
            onExport={() => actions.downloadJson(trades, `qs-trades-${new Date().toISOString().split('T')[0]}.json`)}
            onNewTrade={() => actions.openPrompt('CREATE_TRADE')}
            onAddContractor={(tradeId: string) => actions.openPrompt('ADD_CONTRACTOR', { tradeId })}
            onOpenTenderView={() => setIsTenderViewOpen(true)}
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
          onSetWinner={(tradeId, winnerId, awardDetails) => {
            const trade = trades.find((entry) => entry.id === tradeId);
            const existingAward = currentProject.tenderAwards?.[tradeId];
            const contractorName =
              awardDetails?.contractorName ||
              trade?.contractors.find((contractor) => contractor.id === winnerId)?.name ||
              existingAward?.contractorName ||
              'Selected contractor';
            const selectedAt = awardDetails?.selectedAt || new Date().toISOString();
            const sourceTenderPackageName = awardDetails?.sourceTenderPackageName || trade?.name || existingAward?.sourceTenderPackageName || 'Tender package';
            const nextAward: TenderAwardRecord = {
              tradeId,
              contractorId: winnerId,
              contractorName,
              selectedAt,
              sourceTenderPackageId: tradeId,
              sourceTenderPackageName,
              approvalStatus: existingAward?.approvalStatus === 'APPROVED' || existingAward?.approvalStatus === 'SIGNED_APPROVAL_UPLOADED' || existingAward?.approvalStatus === 'APPROVAL_FORM_CREATED' || existingAward?.approvalStatus === 'REJECTED'
                ? existingAward.approvalStatus
                : 'WINNER_SELECTED',
              preparedBy: existingAward?.preparedBy,
              checkedBy: existingAward?.checkedBy,
              approvedBy: existingAward?.approvedBy,
              approvedAt: existingAward?.approvedAt,
              rejectedBy: existingAward?.rejectedBy,
              rejectedAt: existingAward?.rejectedAt,
              rejectionReason: existingAward?.rejectionReason,
              approvalFormCreatedAt: existingAward?.approvalFormCreatedAt,
              approvalWorkbookFileName: existingAward?.approvalWorkbookFileName,
              signedApproval: existingAward?.signedApproval,
              billApplyHistory: existingAward?.billApplyHistory || [],
            };

            setTrades((prev) => prev.map((t) => (t.id === tradeId ? { ...t, winnerId } : t)));
            const derivedResponseState: TenderResponseState = winnerId ? 'WINNER_SELECTED' : 'RETURNS_RECEIVED';
            updateProject(currentProject.id, {
              tenderAwards: {
                ...(currentProject.tenderAwards || {}),
                [tradeId]: nextAward,
              },
              tenderTradeStatus: {
                ...(currentProject.tenderTradeStatus || {}),
                [tradeId]: {
                  ...(currentProject.tenderTradeStatus?.[tradeId] || {}),
                  responseState: derivedResponseState,
                },
              },
            });
          }}
          onUpdateTenderAward={(tradeId, updates) => {
            const existingAward = currentProject.tenderAwards?.[tradeId];
            if (!existingAward) return;
            updateProject(currentProject.id, {
              tenderAwards: {
                ...(currentProject.tenderAwards || {}),
                [tradeId]: {
                  ...existingAward,
                  ...updates,
                },
              },
            });
          }}
          onRecordTenderBillApply={(tradeId, summary: TenderApplySummary) => {
            const existingAward = currentProject.tenderAwards?.[tradeId];
            if (!existingAward) return;
            updateProject(currentProject.id, {
              tenderAwards: {
                ...(currentProject.tenderAwards || {}),
                [tradeId]: {
                  ...existingAward,
                  billApplyHistory: [summary, ...(existingAward.billApplyHistory || [])],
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
          <AnalyticsModal
            project={currentProject}
            trades={trades}
            onClose={() => setIsAnalyticsOpen(false)}
            onOpenPrompt={actions.openPrompt}
            onOpenTrades={() => {
              setIsAnalyticsOpen(false);
              setIsTradesWindowOpen(true);
            }}
            onOpenTenderView={() => {
              setIsAnalyticsOpen(false);
              setIsTenderViewOpen(true);
            }}
          />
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
            onSaveAndAddAnother={actions.handleSaveItemAndContinue}
            onSaveMultiple={actions.handleSaveMultipleItems}
            onClose={() => { void handleCloseFullEditor(); }}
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
          quickAddTargets={quickAddTargets}
          quickAddTargetValue={quickAddTargetValue}
          onQuickAddTargetChange={handleQuickAddTargetChange}
          quickAddAnchorLabel={quickAddAnchorInfo?.anchorLabel}
          quickAddPlacement={quickAddAnchorInfo?.placement}
          onQuickAddPlacementChange={quickAddAnchorInfo ? handleQuickAddPlacementChange : undefined}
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
