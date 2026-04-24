
export enum UnitType {
  M = 'm',
  M2 = 'm2',
  M3 = 'm3',
  KG = 'kg',
  NR = 'nr',
  T = 't',
  SUM = 'sum',
  HRS = 'hrs'
}

export type ItemType = 
  | 'SUB_SECTION' 
  | 'MAJOR_HEADING' 
  | 'GENERAL_HEADING' 
  | 'COMMENT' 
  | 'PRICED'
  | 'PROVISIONAL_SUM'
  | 'PC_SUM';

export interface DimensionRow {
  id: string;
  multiplier: number;
  length: number;
  width: number;
  height: number;
  comment?: string;
  isDeduction?: boolean;
}

export interface BoQItem {
  id: string;
  type: ItemType;
  reference: string;
  description: string;
  unit: UnitType | string;
  quantity: number;
  rate: number;
  total: number;
  dimensionRows?: DimensionRow[]; 
  tradePackageId?: string;
  rateSource?: 'LOWEST' | 'AVERAGE' | 'HIGHEST' | 'PLUGGED' | string; // string for specific contractor ID
  aiLocks?: AiFieldLocks;
}

export interface BoQSection {
  id: string;
  name: string;
  items: BoQItem[];
  /** Optional pages. When present, items live in page.items; section.items is unused. */
  pages?: BoQPage[];
}

export interface BoQPage {
  id: string;
  name?: string;
  items: BoQItem[];
}

export interface BoQBill {
  id: string;
  name: string;
  billType?: 'STANDARD' | 'HOUSE_TYPE';
  houseTypeName?: string;
  houseTypeQuantity?: number;
  sections: BoQSection[];
  /** When sections.length === 0, items can live here (optional section level). */
  items?: BoQItem[];
}

export interface ProjectSnapshot {
  id: string;
  label: string;
  createdAt: string;
  summary?: string;
  projectData: Omit<Project, 'snapshots'>;
}

export interface ImportQaSummary {
  billsImported: number;
  sectionsInferred: number;
  rowsSkipped: number;
  headingsPromoted: number;
}

export interface AiFieldLocks {
  description: boolean;
  rate: boolean;
  measurements: boolean;
}

export interface TenderTradeStatus {
  dueDate?: string;
  budgetValue?: number;
  lastReturnReceivedAt?: string;
  responseState?: TenderResponseState;
  winnerRationale?: string;
}

export type TenderApprovalStatus =
  | 'WINNER_SELECTED'
  | 'APPROVAL_FORM_CREATED'
  | 'SIGNED_APPROVAL_UPLOADED'
  | 'APPROVED'
  | 'REJECTED';

export interface TenderApplySummary {
  appliedAt: string;
  contractorId: string;
  sourceTenderPackageId: string;
  sourceTenderPackageName: string;
  itemsUpdated: number;
  itemsSkipped: number;
  itemsWithNoContractorRate: number;
  updatedItemIds: string[];
  skippedItemIds: string[];
  noRateItemIds: string[];
}

export interface TenderApprovalUpload {
  fileName: string;
  uploadedAt: string;
  uploadedBy?: string;
  pdfDataUrl?: string;
  signatureDetection?: 'DETECTED' | 'UNCERTAIN' | 'NOT_DETECTED';
  manuallyConfirmed?: boolean;
}

export interface TenderAwardRecord {
  tradeId: string;
  contractorId: string;
  contractorName: string;
  selectedAt: string;
  sourceTenderPackageId: string;
  sourceTenderPackageName: string;
  approvalStatus: TenderApprovalStatus;
  preparedBy?: string;
  checkedBy?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  approvalFormCreatedAt?: string;
  approvalWorkbookFileName?: string;
  signedApproval?: TenderApprovalUpload;
  billApplyHistory: TenderApplySummary[];
}

export type TenderResponseState =
  | 'NOT_ISSUED'
  | 'ISSUED'
  | 'PARTIAL_RETURNS'
  | 'RETURNS_RECEIVED'
  | 'WINNER_SELECTED';

export type CostPlanSource =
  | 'BILL_NAMES'
  | 'BILL_SECTIONS'
  | 'AI'
  | 'HYBRID'
  | 'AI_CONCEPT';

export type CostPlanDrawingBasis =
  | 'DETAILED_DRAWINGS'
  | 'OUTLINE_DRAWINGS'
  | 'NO_DRAWINGS';

export type CostPlanContingencyMode =
  | 'SEPARATE'
  | 'PRORATED';

export interface CostPlanLine {
  id: string;
  title: string;
  source: 'BILL' | 'SECTION' | 'AI' | 'MANUAL';
  sourceBillId?: string;
  sourceSectionId?: string;
  provenance?: string[];
  notes?: string;
  baseValue: number;
  lowValue?: number;
  highValue?: number;
  confidenceLabel?: 'LOW' | 'MEDIUM' | 'HIGH';
  confidenceNote?: string;
  contingencyValue: number;
  totalValue: number;
}

export interface CostPlan {
  id: string;
  title: string;
  source: CostPlanSource;
  drawingBasis: CostPlanDrawingBasis;
  contingencyMode: CostPlanContingencyMode;
  contingencyPercentage: number;
  createdAt: string;
  updatedAt: string;
  notes?: string;
  assumptions?: string[];
  confidenceSummary?: string;
  totalLowValue?: number;
  totalHighValue?: number;
  lines: CostPlanLine[];
}

export interface SectionAssembly {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  sourceBillId?: string;
  sourceBillName?: string;
  sourceSectionId?: string;
  sourceSectionName?: string;
  section: BoQSection;
}

export type BillWorkspaceLayout =
  | 'FOCUSED_SECTION'
  | 'FULL_BILL';

export type BillWorkspaceMode =
  | 'GUIDED'
  | 'CLEAN';

export type ProjectSummaryMode =
  | 'BILLS'
  | 'BILLS_AND_SECTIONS';

export type HelpContextId =
  | 'HOME'
  | 'BILL_WORKSPACE'
  | 'LIBRARY'
  | 'TRADES'
  | 'TENDER_ANALYSIS'
  | 'ANALYTICS'
  | 'COST_PLAN'
  | 'PROJECT_SUMMARY'
  | 'PROJECT_SETTINGS'
  | 'APP_PREFERENCES'
  | 'KEYBOARD_SHORTCUTS'
  | 'ITEM_EDITOR'
  | 'QUICK_ADD'
  | 'INSPECTOR'
  | 'IMPORT_BILL_LINES'
  | 'COPY_CONTENT'
  | 'ASK_AI'
  | 'ASSEMBLIES'
  | 'BILL_SETTINGS'
  | 'PROMPT_MODAL'
  | 'VERSION_HISTORY';

export interface HelpSection {
  title: string;
  bullets: string[];
}

export interface WalkthroughStep {
  id: string;
  title: string;
  body: string;
  targetId?: string;
}

export interface HelpHowTo {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  walkthroughStepId?: string;
}

export interface HelpArticle {
  id: HelpContextId;
  title: string;
  summary: string;
  sections: HelpSection[];
  howTos?: HelpHowTo[];
  walkthroughSteps?: WalkthroughStep[];
}

export type HeadingDisplayStyle =
  | 'BOLD'
  | 'BOLD_UPPERCASE'
  | 'BOLD_UNDERLINE';

export type CommentDisplayStyle =
  | 'MUTED_ITALIC'
  | 'ITALIC'
  | 'PLAIN';

export type BillLineStyleKey =
  | 'GENERAL_HEADING'
  | 'MAJOR_HEADING'
  | 'SUB_SECTION'
  | 'COMMENT'
  | 'PROVISIONAL_SUM'
  | 'PC_SUM';

export type BillLineFontFamily = 'sans' | 'serif' | 'mono';

export type BillLineFontSize = 'xs' | 'sm' | 'base' | 'lg';

export interface BillLineStyleConfig {
  fontFamily: BillLineFontFamily;
  fontSize: BillLineFontSize;
  fontColor: string;
  backgroundColor: string;
  bold: boolean;
  underline: boolean;
  italic: boolean;
  uppercase: boolean;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  location: string;
  reference: string;
  updatedAt: string;
  measurementStandard: 'SMM7' | 'NRM2';
  ohpPercentage: number;
  bills: BoQBill[];
  // Map ItemID -> ContractorID (or 'QS_ESTIMATE') -> Rate
  tenderData?: Record<string, Record<string, number>>;
  // Map ItemID -> ContractorID -> { isPlugged?: boolean; source?: string }
  tenderAttributes?: Record<string, Record<string, { isPlugged?: boolean; source?: string }>>;
  /** Per trade: contractor IDs invited to this project's tender (from the global trades database). */
  tenderContractors?: Record<string, string[]>;
  /** Project-specific tender workflow metadata per trade package. */
  tenderTradeStatus?: Record<string, TenderTradeStatus>;
  /** Controlled tender award and approval records per trade package. */
  tenderAwards?: Record<string, TenderAwardRecord>;
  /** Manual restore points for user confidence and rollback. */
  snapshots?: ProjectSnapshot[];
  /** Allow automatic restore points before risky operations. Defaults to enabled. */
  autoSnapshotsEnabled?: boolean;
  /** Optional compiled cost plan for elemental / high-level reporting. */
  costPlan?: CostPlan | null;
  /** Previous cost plan revisions for comparison and rollback of commercial reporting. */
  costPlanHistory?: CostPlan[];
  /** Reusable section templates saved from this project's live sections. */
  sectionAssemblies?: SectionAssembly[];
  /** Preferred bill workspace layout for this project. */
  billWorkspaceLayout?: BillWorkspaceLayout;
  /** Preferred bill workspace mode for this project. */
  billWorkspaceMode?: BillWorkspaceMode;
  /** Renumber default numeric bill names like "Bill 1" when bills are reordered. */
  renumberNumericBillsOnReorder?: boolean;
  /** Show workflow guidance panels and next-step coaching. Defaults to enabled. */
  showWorkflowGuidance?: boolean;
  /** Visual treatment for bill heading lines in the live workspace. */
  headingDisplayStyle?: HeadingDisplayStyle;
  /** Visual treatment for comment lines in the live workspace. */
  commentDisplayStyle?: CommentDisplayStyle;
  /** Fine-grained bill line styling for headings, comments, and allowance rows. */
  billLineStyles?: Partial<Record<BillLineStyleKey, BillLineStyleConfig>>;
}

// Hierarchical Library Structure
export interface ItemLibrary {
  id: string;
  name: string;
  folders: LibraryFolder[];
}

export interface LibraryFolder {
  id: string;
  name: string;
  sections: LibrarySection[];
}

export interface LibrarySection {
  id: string;
  name: string;
  items: Omit<BoQItem, 'total' | 'quantity' | 'id'>[];
}

export type ContractorRating = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export interface Contractor {
  id: string;
  name: string;
  address: string;
  email: string;
  phone?: string;
  companyReg?: string;
  vatNumber?: string;
  pointOfContact?: string;
  rating?: ContractorRating;
}

export interface TradePackage {
  id: string;
  name: string;
  contractors: Contractor[];
  winnerId?: string; // ID of the winning contractor
}

export interface AISuggestion {
  description: string;
  unit: UnitType;
}

export interface AIResponse {
  suggestions: AISuggestion[];
}

export interface AIClarification {
  needsClarification: boolean;
  questions: string[];
  phase?: 'items' | 'measurements';
  title?: string;
  description?: string;
  canSkip?: boolean;
}

export interface AiGenerationOptions {
  includeRates: boolean;
  includeMeasurements: boolean;
}

export interface AiProjectSetupConfig {
  enabled: boolean;
  brief: string;
  drawingBasis: CostPlanDrawingBasis;
  conversation: string[];
}

export interface PromptSubmitMeta {
  projectAiSetup?: AiProjectSetupConfig;
}

export interface AiMeasurementTarget {
  description: string;
  unit: UnitType | string;
  type?: ItemType;
}

export interface AiMeasurementRowDraft {
  multiplier?: number;
  length?: number;
  width?: number;
  height?: number;
  comment?: string;
  isDeduction?: boolean;
}

export interface AiMeasurementItem {
  description: string;
  unit?: UnitType | string;
  type?: ItemType;
  quantity?: number;
  dimensionRows: AiMeasurementRowDraft[];
}

export interface AiMeasurementStep {
  needsClarification: boolean;
  nextField?: 'drawing' | 'length' | 'width' | 'height' | 'thickness' | 'depth' | 'count' | 'spacing' | 'other';
  question?: string;
  items?: AiMeasurementItem[];
  summary?: string;
}

export interface AIHierarchyItem {
  type: ItemType;
  description: string;
  unit?: UnitType | string;
  estimatedRate?: number;
  defaultDims?: { length?: number; width?: number; height?: number };
}

export interface ProductSuggestion {
  name: string;
  manufacturer?: string;
  description: string;
  priceIndication?: string;
  url?: string;
}

export type PromptType = 
  | 'CREATE_PROJECT' 
  | 'ADD_BILL'
  | 'RENAME_PROJECT'
  | 'RENAME_BILL' 
  | 'ADD_SECTION' 
  | 'RENAME_SECTION' 
  | 'ADD_PAGE'
  | 'RENAME_PAGE'
  | 'CREATE_LIBRARY' 
  | 'CREATE_FOLDER' 
  | 'CREATE_LIB_SECTION'
  | 'CREATE_TRADE'
  | 'ADD_CONTRACTOR'
  | 'AI_GENERATE_HIERARCHY';

/** Context passed when opening a prompt (e.g. AI_GENERATE_HIERARCHY, RENAME_BILL). */
export interface PromptConfigContext {
  billId?: string;
  sectionId?: string;
  pageId?: string;
  libId?: string;
  folderId?: string;
  tradeId?: string;
  standard?: 'SMM7' | 'NRM2';
  aiOptions?: AiGenerationOptions;
  aiPhase?: 'items' | 'measurements';
  name?: string;
  id?: string;
  projectAiSetup?: Partial<AiProjectSetupConfig>;
}

/** Editor modal/panel state (bill or library item editing) */
export interface EditorConfig {
  billId: string | null;
  sectionId: string | null;
  /** When set, item belongs to this page (section has pages). Empty string = bill-level items when no sections. */
  pageId?: string | null;
  item?: BoQItem | null;
  type?: ItemType;
  insertAfterItemId?: string | null;
  libId?: string;
  folderId?: string;
  libSectionId?: string;
  itemIdx?: number;
  focusDimensions?: boolean;
}

/** Initial edit form state for the item editor */
export interface EditFormState {
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  reference: string;
  tradePackageId: string;
  dimensionRows: DimensionRow[];
  type: ItemType;
  aiLocks: AiFieldLocks;
}
