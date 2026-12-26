import {
  CASE_STATUS_LABELS,
  DIMENSION_META,
  PLAN_ITEM_STATUS_LABELS,
  RISK_LABELS,
  ROLE_LABELS,
  type CarePlanItemStatus,
  type CaseStatus,
  type Dimension,
  type RiskLevel,
  type UserRole,
} from '../types/domain';

const RISK_STYLES: Record<RiskLevel, string> = {
  LOW: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  MEDIUM: 'bg-amber-50 text-amber-700 ring-amber-200',
  HIGH: 'bg-orange-50 text-orange-700 ring-orange-200',
  CRITICAL: 'bg-rose-50 text-rose-700 ring-rose-200',
};

const CASE_STATUS_STYLES: Record<CaseStatus, string> = {
  ACTIVE: 'bg-teal-50 text-teal-700 ring-teal-200',
  MONITORING: 'bg-sky-50 text-sky-700 ring-sky-200',
  CLOSED: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const PLAN_ITEM_STYLES: Record<CarePlanItemStatus, string> = {
  TODO: 'bg-slate-100 text-slate-700 ring-slate-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 ring-amber-200',
  DONE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

const DIMENSION_BADGE_STYLES: Record<Dimension, string> = {
  EDUCATION: 'bg-sky-50 text-sky-700 ring-sky-200',
  SOCIAL: 'bg-violet-50 text-violet-700 ring-violet-200',
  LIVELIHOOD: 'bg-amber-50 text-amber-700 ring-amber-200',
  HEALTH: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${RISK_STYLES[level]}`}
    >
      {RISK_LABELS[level]}
    </span>
  );
}

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${CASE_STATUS_STYLES[status]}`}
    >
      {CASE_STATUS_LABELS[status]}
    </span>
  );
}

export function PlanItemStatusBadge({ status }: { status: CarePlanItemStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${PLAN_ITEM_STYLES[status]}`}
    >
      {PLAN_ITEM_STATUS_LABELS[status]}
    </span>
  );
}

export function DimensionBadge({ dimension }: { dimension: Dimension }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${DIMENSION_BADGE_STYLES[dimension]}`}
    >
      {DIMENSION_META[dimension].shortLabel}
    </span>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-inset ring-teal-200">
      {ROLE_LABELS[role]}
    </span>
  );
}

export function ScoreBar({
  label,
  score,
  colorClass,
}: {
  label: string;
  score: number;
  colorClass: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">{clamped} / 100</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
