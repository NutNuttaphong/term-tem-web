export type UserRole =
  | 'ADMIN'
  | 'GUARDIAN'
  | 'VOLUNTEER'
  | 'CASE_WORKER'
  | 'LOCAL_EXECUTIVE'
  | 'PROVINCIAL_COMMITTEE';

export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type Dimension = 'EDUCATION' | 'SOCIAL' | 'LIVELIHOOD' | 'HEALTH';
export type CaseStatus = 'ACTIVE' | 'MONITORING' | 'CLOSED';
export type CarePlanStatus = 'ACTIVE' | 'COMPLETED';
export type CarePlanItemStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type EscortStatus = 'SCHEDULED' | 'ESCORTING' | 'COMPLETED' | 'BLOCKED';
export type AreaStatus = 'PLANNING' | 'ACTIVE' | 'EXPANDED';
export type NewsCategory = 'NEWS' | 'ALERT' | 'LITERACY';
export type ConstraintSeverity = 'MEDIUM' | 'HIGH' | 'EMERGENCY';
export type ConstraintLevel = 'DISTRICT' | 'PROVINCE';
export type ConstraintStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
export type BudgetStatus = 'APPROVED' | 'DISBURSED';
export type AttachmentCategory =
  | 'CONSENT_FORM'
  | 'HOME_VISIT_PHOTO'
  | 'SCHOOL_HEALTH_DOC'
  | 'OTHER';

export interface CaseAttachment {
  id: string;
  beneficiaryId: string;
  uploadedById: string;
  category: AttachmentCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  note?: string | null;
  createdAt: string;
  uploadedBy?: {
    id: string;
    fullName: string;
    role: UserRole;
  };
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  specialtyDimension?: Dimension | null;
  areaCode: string;
  district?: string;
  province?: string;
  organization: string;
  status: UserStatus;
  createdAt?: string;
}

export interface AssigneeOption {
  id: string;
  fullName: string;
  role: UserRole;
  specialtyDimension?: Dimension | null;
  areaCode: string;
  organization: string;
}

export interface GuardianOption {
  id: string;
  fullName: string;
  email: string;
  areaCode: string;
  organization: string;
}

export interface Assessment {
  id: string;
  beneficiaryId: string;
  educationScore: number;
  socialScore: number;
  livelihoodScore: number;
  healthScore: number;
  overallRisk: RiskLevel;
  summaryNote?: string | null;
  assessedAt: string;
  assessor?: {
    id: string;
    fullName: string;
    role: UserRole;
    organization: string;
  };
}

export interface ServiceEscort {
  id: string;
  carePlanItemId: string;
  servicePlace: string;
  scheduledAt: string;
  status: EscortStatus;
  barrierNote?: string | null;
  linkedConstraintId?: string | null;
  linkedConstraint?: {
    id: string;
    title: string;
    level: ConstraintLevel;
    status: ConstraintStatus;
    resolutionNote?: string | null;
  } | null;
  volunteer?: { id: string; fullName: string };
  carePlanItem?: {
    id: string;
    dimension: Dimension;
    goalTitle: string;
    carePlan?: {
      beneficiary?: {
        id: string;
        caseCode: string;
        fullName: string;
        nickname?: string | null;
      };
    };
  };
}

export interface CarePlanFeedback {
  id: string;
  carePlanId: string;
  acknowledged: boolean;
  suggestion: string;
  createdAt: string;
  guardian?: { id: string; fullName: string };
}

export interface CarePlanItem {
  id: string;
  carePlanId: string;
  dimension: Dimension;
  goalTitle: string;
  actionDetail?: string | null;
  status: CarePlanItemStatus;
  dueDate?: string | null;
  progressNote?: string | null;
  owner?: {
    id: string;
    fullName: string;
    role: UserRole;
  } | null;
  escorts?: ServiceEscort[];
}

export interface CarePlan {
  id: string;
  beneficiaryId: string;
  fiscalYear: number;
  title: string;
  status: CarePlanStatus;
  items: CarePlanItem[];
  feedbacks?: CarePlanFeedback[];
  beneficiary?: {
    id: string;
    caseCode: string;
    fullName: string;
    nickname?: string | null;
    district: string;
    province: string;
    riskLevel: RiskLevel;
    status?: CaseStatus;
  };
}

export interface CoordinationLog {
  id: string;
  beneficiaryId: string;
  channel: string;
  note: string;
  guardianConsented: boolean;
  createdAt: string;
  beneficiary?: {
    id: string;
    caseCode: string;
    fullName: string;
    nickname?: string | null;
  };
  volunteer?: { id: string; fullName: string; role: UserRole };
}

export interface Beneficiary {
  id: string;
  caseCode: string;
  fullName: string;
  nickname?: string | null;
  birthDate: string;
  nationalIdMask: string;
  areaCode: string;
  district: string;
  province: string;
  guardianName: string;
  guardianPhone: string;
  guardianUserId?: string | null;
  riskLevel: RiskLevel;
  status: CaseStatus;
  summary?: string | null;
  closeReason?: string | null;
  closedAt?: string | null;
  pdpaConsentedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  assessments?: Assessment[];
  carePlans?: CarePlan[];
  coordinations?: CoordinationLog[];
  assignments?: Array<{
    id: string;
    userId: string;
    roleInCase: string;
    assignedAt: string;
    user: {
      id: string;
      fullName: string;
      role: UserRole;
      organization: string;
    };
  }>;
  auditTimeline?: Array<{
    id: string;
    action: string;
    detail?: string | null;
    createdAt: string;
    actor: {
      id: string;
      fullName: string;
      role: UserRole;
    };
  }>;
  attachments?: CaseAttachment[];
  _count?: {
    assessments: number;
    carePlans: number;
  };
}

export interface PublicAreaOption {
  id: string;
  areaCode: string;
  subdistrict: string;
  district: string;
  province: string;
  status: AreaStatus;
}

export type ConversationFilter = 'WAITING_REPLY' | 'ACTIVE' | 'ALL';

export interface ConversationThreadItem {
  beneficiaryId: string;
  caseCode: string;
  fullName: string;
  nickname?: string | null;
  guardianName: string;
  guardianPhone: string;
  areaCode: string;
  district: string;
  riskLevel: RiskLevel;
  status: CaseStatus;
  assessed: boolean;
  messageCount: number;
  waitingForReply: boolean;
  lastActivityAt: string;
  lastMessage: {
    id: string;
    channel: string;
    note: string;
    createdAt: string;
    senderName: string;
    senderRole: string;
  } | null;
}

export interface ConversationsResponse {
  items: ConversationThreadItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  waitingCount: number;
}

export interface CaseCoordinationsResponse {
  beneficiary: {
    id: string;
    caseCode: string;
    fullName: string;
    nickname?: string | null;
    guardianName: string;
    guardianPhone: string;
    areaCode: string;
    district: string;
    riskLevel: RiskLevel;
    status: CaseStatus;
    assessed: boolean;
  };
  messages: CoordinationLog[];
  totalMessages: number;
}

export interface ProtectionArea {
  id: string;
  areaCode: string;
  subdistrict: string;
  district: string;
  province: string;
  status: AreaStatus;
  targetChildren: number;
  volunteerCount: number;
  activeVolunteers?: number;
  caseCount?: number;
  urgentCount?: number;
  dimensionAverages?: {
    education: number;
    social: number;
    livelihood: number;
    health: number;
  };
}

export interface ProtectionNews {
  id: string;
  district: string;
  category: NewsCategory;
  dimension: string;
  title: string;
  content: string;
  published: boolean;
  publishedAt: string;
  author?: { fullName: string; organization: string };
}

export interface PolicyConstraint {
  id: string;
  areaCode: string;
  district: string;
  dimension: Dimension;
  severity: ConstraintSeverity;
  title: string;
  description: string;
  level: ConstraintLevel;
  status: ConstraintStatus;
  resolutionNote?: string | null;
  createdAt: string;
  reporter?: { fullName: string; role: UserRole; organization: string };
}

export interface StrategicPolicy {
  id: string;
  fiscalYear: number;
  title: string;
  dimension: string;
  objective: string;
  status: string;
  budgets?: EmergencyBudget[];
}

export interface EmergencyBudget {
  id: string;
  policyId: string;
  constraintId?: string | null;
  district: string;
  title: string;
  allocatedAmount: number;
  disbursedAmount: number;
  targetBeneficiaries?: number;
  isEmergency: boolean;
  status: BudgetStatus;
  policy?: { id: string; title: string; fiscalYear: number };
  constraint?: {
    id: string;
    title: string;
    dimension: Dimension;
    status: ConstraintStatus;
  } | null;
}

export interface OutcomeComparison {
  evaluatedCasesCount: number;
  multiAssessmentCount: number;
  graduatedClosedCount?: number;
  improvedCasesCount: number;
  riskReducedCount: number;
  baselineAverages: {
    education: number;
    social: number;
    livelihood: number;
    health: number;
  };
  currentAverages: {
    education: number;
    social: number;
    livelihood: number;
    health: number;
  };
}

export interface AuditLogEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  detail?: string | null;
  createdAt: string;
  actor: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    organization: string;
  };
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface CarePlanSummaryStats {
  totalPlans?: number;
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  completionRate: number;
}

export interface PaginatedCarePlansResponse extends PaginatedResponse<CarePlan> {
  summary: CarePlanSummaryStats;
}

export type NotificationType =
  | 'CRITICAL_CASE'
  | 'EMERGENCY_CONSTRAINT'
  | 'HANDOVER_ASSIGNED'
  | 'SYSTEM';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  linkPath?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardSummary {
  totals: {
    beneficiaries: number;
    activeCases: number;
    monitoringCases?: number;
    closedCases?: number;
    unassessedCases?: number;
    criticalAndHigh: number;
    planCompletionRate: number;
    totalPlanItems: number;
    donePlanItems: number;
  };
  riskCounts: Record<RiskLevel, number>;
  dimensionAverages: {
    education: number;
    social: number;
    livelihood: number;
    health: number;
  };
  urgentCases: Array<{
    id: string;
    caseCode: string;
    fullName: string;
    nickname?: string | null;
    district: string;
    province: string;
    riskLevel: RiskLevel;
    latestAssessment: Assessment | null;
  }>;
}

export interface DistrictOverview {
  totals: {
    totalCases: number;
    unassessedCases?: number;
    urgentCases: number;
    totalAreas: number;
    activeOrExpandedAreas: number;
    totalVolunteers: number;
    activeVolunteerAccounts?: number;
    openConstraints: number;
    newsCount?: number;
    allocatedBudget?: number;
    disbursedBudget?: number;
  };
  riskCounts: Record<RiskLevel, number>;
  dimensionProgress: Array<{
    dimension: Dimension;
    total: number;
    done: number;
    rate: number;
  }>;
  areaBreakdown: ProtectionArea[];
  constraints: PolicyConstraint[];
  news: ProtectionNews[];
  budgets?: EmergencyBudget[];
  outcomeComparison?: OutcomeComparison;
}

export interface ProvinceOverview {
  totals: {
    districtsCount: number;
    areaCoverageRate: number;
    escalatedConstraints: number;
    totalAllocated: number;
    totalDisbursed: number;
    emergencyAllocated: number;
  };
  districtComparison: Array<{
    district: string;
    totalCases: number;
    urgentCases: number;
    areasCovered: number;
    totalAreas: number;
    dimensionAverages: {
      education: number;
      social: number;
      livelihood: number;
      health: number;
    };
  }>;
  constraints: PolicyConstraint[];
  policies: StrategicPolicy[];
  budgets: EmergencyBudget[];
  outcomeComparison?: OutcomeComparison;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'ผู้ดูแลระบบกลาง',
  GUARDIAN: 'ระบบ 1: เด็กและผู้ปกครอง',
  VOLUNTEER: 'ระบบ 2: ข่ายงานสังคม (อสม./ชุมชน)',
  CASE_WORKER: 'ระบบ 3: ทีมผู้ให้บริการ 4 มิติ',
  LOCAL_EXECUTIVE: 'ระบบ 4: ผู้บริหารท้องถิ่น/อำเภอ',
  PROVINCIAL_COMMITTEE: 'ระบบ 5: คณะกรรมการคุ้มครองเด็กจังหวัด',
};

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'GUARDIAN':
      return '/portal/family';
    case 'VOLUNTEER':
      return '/portal/network';
    case 'CASE_WORKER':
      return '/portal/providers';
    case 'LOCAL_EXECUTIVE':
      return '/portal/district';
    case 'PROVINCIAL_COMMITTEE':
      return '/portal/province';
    default:
      return '/dashboard';
  }
}

export const RISK_LABELS: Record<RiskLevel, string> = {
  LOW: 'ปกติ',
  MEDIUM: 'เฝ้าระวัง',
  HIGH: 'เสี่ยงสูง',
  CRITICAL: 'วิกฤตเร่งด่วน',
};

export const DIMENSION_META: Record<
  Dimension,
  { label: string; shortLabel: string; description: string; colorClass: string }
> = {
  EDUCATION: {
    label: 'ด้านการเรียนรู้',
    shortLabel: 'การเรียนรู้',
    description: 'การเข้าเรียน ทุนการศึกษา อุปกรณ์การเรียน และพัฒนาการเรียนรู้',
    colorClass: 'bg-[#3CA4EE]',
  },
  SOCIAL: {
    label: 'ด้านสังคมสงเคราะห์',
    shortLabel: 'สังคมสงเคราะห์',
    description: 'ความปลอดภัย สิทธิสวัสดิการ การคุ้มครองเด็ก และเครือข่ายชุมชน',
    colorClass: 'bg-[#F7CE4A]',
  },
  LIVELIHOOD: {
    label: 'ด้านอาชีพและความเป็นอยู่',
    shortLabel: 'อาชีพ/ความเป็นอยู่',
    description: 'รายได้ครัวเรือน ที่อยู่อาศัย และความมั่นคงทางอาหาร',
    colorClass: 'bg-[#E26A00]',
  },
  HEALTH: {
    label: 'ด้านสุขภาพ',
    shortLabel: 'สุขภาพ',
    description: 'โภชนาการ พัฒนาการตามวัย การเข้าถึงสาธารณสุข และสุขภาพจิต',
    colorClass: 'bg-[#3BAB80]',
  },
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  ACTIVE: 'กำลังช่วยเหลือ',
  MONITORING: 'ติดตามต่อเนื่อง',
  CLOSED: 'ปิดเคสแล้ว',
};

export const PLAN_ITEM_STATUS_LABELS: Record<CarePlanItemStatus, string> = {
  TODO: 'รอดำเนินการ',
  IN_PROGRESS: 'กำลังดำเนินการ',
  DONE: 'เสร็จสิ้น',
};

export const ESCORT_STATUS_LABELS: Record<EscortStatus, string> = {
  SCHEDULED: 'นัดหมายพาเข้าบริการ',
  ESCORTING: 'กำลังพาเข้าบริการ',
  COMPLETED: 'เข้ารับบริการสำเร็จ',
  BLOCKED: 'พบอุปสรรค',
};

export const AREA_STATUS_LABELS: Record<AreaStatus, string> = {
  PLANNING: 'เตรียมขยายพื้นที่',
  ACTIVE: 'เปิดพื้นที่คุ้มครองแล้ว',
  EXPANDED: 'ขยายเครือข่ายเต็มพื้นที่',
};

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  NEWS: 'ข่าวประชาสัมพันธ์',
  ALERT: 'ประกาศเฝ้าระวัง',
  LITERACY: 'สื่อความรอบรู้',
};

export const COORDINATION_CHANNEL_LABELS: Record<string, string> = {
  HOME_VISIT: 'เยี่ยมบ้าน',
  PHONE: 'โทรประสาน',
  COMMUNITY: 'พบในชุมชน',
  FAMILY_SELF_CHECK: 'ครอบครัวแจ้งความกังวล',
};

export const CONSTRAINT_LEVEL_LABELS: Record<ConstraintLevel, string> = {
  DISTRICT: 'ระดับอำเภอ',
  PROVINCE: 'ระดับจังหวัด',
};

export const CONSTRAINT_STATUS_LABELS: Record<ConstraintStatus, string> = {
  OPEN: 'รอพิจารณา',
  IN_REVIEW: 'กำลังพิจารณา',
  RESOLVED: 'แก้ไขแล้ว',
};

export const CONSTRAINT_SEVERITY_LABELS: Record<ConstraintSeverity, string> = {
  MEDIUM: 'ปกติ',
  HIGH: 'เร่งด่วน',
  EMERGENCY: 'ฉุกเฉิน',
};

export const CARE_PLAN_STATUS_LABELS: Record<CarePlanStatus, string> = {
  ACTIVE: 'กำลังดำเนินการ',
  COMPLETED: 'เสร็จสิ้นครบทุกกิจกรรม',
};

export function calculatePreviewRisk(scores: {
  educationScore: number;
  socialScore: number;
  livelihoodScore: number;
  healthScore: number;
}): RiskLevel {
  const values = [
    scores.educationScore,
    scores.socialScore,
    scores.livelihoodScore,
    scores.healthScore,
  ];
  const minScore = Math.min(...values);
  const avgScore = values.reduce((a, b) => a + b, 0) / values.length;

  if (minScore < 30 || avgScore < 35) return 'CRITICAL';
  if (minScore < 50 || avgScore < 55) return 'HIGH';
  if (avgScore < 75) return 'MEDIUM';
  return 'LOW';
}

export function formatThaiDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Returns today's date in YYYY-MM-DD using the user's local timezone
 * (prevents UTC midnight offset bugs in Thailand UTC+7).
 */
export function getLocalTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the current Thai Fiscal Year (Oct 1 – Sep 30, Buddhist Era).
 * E.g. Oct–Dec 2026 (2569) => Fiscal Year 2570; Jan–Sep 2027 (2570) => 2570.
 */
export function getCurrentThaiFiscalYear(now: Date = new Date()): number {
  const beYear = now.getFullYear() + 543;
  return now.getMonth() >= 9 ? beYear + 1 : beYear;
}

/**
 * Largest Remainder Method so percentage breakdowns ALWAYS sum to exactly 100% (QA-N5).
 */
export function calculateNormalizedPercentages(counts: number[]): number[] {
  const total = counts.reduce((sum, n) => sum + Math.max(0, n), 0);
  if (total <= 0) return counts.map(() => 0);

  const exact = counts.map((n) => (Math.max(0, n) / total) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((sum, v) => sum + v, 0);

  const order = exact
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < order.length && remainder > 0; i += 1) {
    floors[order[i].idx] += 1;
    remainder -= 1;
  }
  return floors;
}

/**
 * Returns number of full days overdue for an open JOS CarePlanItem (0 if not overdue or DONE).
 */
export function getOverdueDays(
  dueDate: string | null | undefined,
  status: CarePlanItemStatus,
  now: Date = new Date(),
): number {
  if (!dueDate || status === 'DONE') return 0;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return 0;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dueStart = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const diffDays = Math.floor((todayStart - dueStart) / (24 * 60 * 60 * 1000));
  return diffDays > 0 ? diffDays : 0;
}

/**
 * Returns hours elapsed since an ISO timestamp (for 48h intake SLA alerts).
 */
export function getHoursElapsed(
  iso: string | null | undefined,
  now: Date = new Date(),
): number {
  if (!iso) return 0;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((now.getTime() - ts) / (60 * 60 * 1000)));
}

export function formatThb(amount: number): string {
  return `${amount.toLocaleString('th-TH')} บาท`;
}

export const ATTACHMENT_CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  CONSENT_FORM: 'ใบยินยอมผู้ปกครอง (PDPA)',
  HOME_VISIT_PHOTO: 'ภาพถ่ายเยี่ยมบ้าน',
  SCHOOL_HEALTH_DOC: 'เอกสารโรงเรียน / รพ.',
  OTHER: 'เอกสารประกอบอื่น',
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface NextActionBadgeInfo {
  label: string;
  toneClass: string;
}

/**
 * Determines who acts next on a JOS CarePlanItem across the 5-system workflow.
 */
export function getNextActionSummary(
  item: CarePlanItem,
  planHasGuardianFeedback: boolean,
): NextActionBadgeInfo {
  if (item.status === 'DONE') {
    return {
      label: 'ดำเนินการเสร็จสิ้นแล้ว',
      toneClass: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    };
  }

  const activeEscort = item.escorts?.find(
    (e) => e.status === 'SCHEDULED' || e.status === 'ESCORTING',
  );
  if (activeEscort) {
    return {
      label: `อสม. พาเข้าบริการ: ${activeEscort.volunteer?.fullName || 'เครือข่ายชุมชน'} (${activeEscort.servicePlace})`,
      toneClass: 'bg-amber-50 text-amber-800 ring-amber-200',
    };
  }

  if (item.owner) {
    const ownerLabel = `${item.owner.fullName}`;
    if (!planHasGuardianFeedback && item.status === 'TODO') {
      return {
        label: `ผู้รับผิดชอบเตรียมดำเนินการ: ${ownerLabel} • รอผู้ปกครองยืนยันแผน`,
        toneClass: 'bg-sky-50 text-sky-800 ring-sky-200',
      };
    }
    return {
      label: `ผู้ดำเนินการต่อ: ${ownerLabel} (${ROLE_LABELS[item.owner.role]})`,
      toneClass: 'bg-teal-50 text-teal-800 ring-teal-200',
    };
  }

  return {
    label: 'รอมอบหมายผู้รับผิดชอบ',
    toneClass: 'bg-rose-50 text-rose-700 ring-rose-200',
  };
}
