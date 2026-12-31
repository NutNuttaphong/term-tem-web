import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  RefreshCw,
} from 'lucide-react';
import { ApiError, carePlansApi } from '../../api/client';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  DimensionBadge,
  PlanItemStatusBadge,
} from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import {
  DIMENSION_META,
  formatThaiDate,
  getOverdueDays,
  PLAN_ITEM_STATUS_LABELS,
  RISK_LABELS,
  type CarePlanItem,
  type CarePlanItemStatus,
  type Dimension,
  type RiskLevel,
} from '../../types/domain';

interface FlatPlanRow extends CarePlanItem {
  fiscalYear: number;
  planTitle: string;
  hasGuardianFeedback: boolean;
  beneficiary?: {
    id: string;
    caseCode: string;
    fullName: string;
    nickname?: string | null;
    district: string;
    province: string;
    riskLevel: RiskLevel;
  };
}

const RISK_DOT_COLOR: Record<RiskLevel, string> = {
  CRITICAL: 'bg-rose-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-amber-400',
  LOW: 'bg-emerald-500',
};

const DIMENSION_OPTIONS: Array<{ value: Dimension | ''; label: string }> = [
  { value: '', label: 'ทุกมิติ' },
  { value: 'EDUCATION', label: 'การเรียนรู้' },
  { value: 'SOCIAL', label: 'สังคมสงเคราะห์' },
  { value: 'LIVELIHOOD', label: 'อาชีพ/ความเป็นอยู่' },
  { value: 'HEALTH', label: 'สุขภาพ' },
];

export function CarePlansPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [dimFilter, setDimFilter] = useState<Dimension | ''>('');
  const [statusFilter, setStatusFilter] = useState<CarePlanItemStatus | ''>('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setPage(1);
  }, [dimFilter, statusFilter, pageSize]);

  const canExportPii =
    user?.role === 'ADMIN' || user?.role === 'CASE_WORKER';
  const canUpdateItem = (row: FlatPlanRow) =>
    user?.role === 'ADMIN' ||
    user?.role === 'CASE_WORKER' ||
    (user?.role === 'VOLUNTEER' && row.owner?.id === user.id);

  const { data: pagedPlans, isLoading, isError, refetch } = useQuery({
    queryKey: ['care-plans', dimFilter, statusFilter, page, pageSize],
    queryFn: () =>
      carePlansApi.listPaginated({
        dimension: dimFilter,
        status: statusFilter,
        page,
        pageSize,
      }),
  });

  const plans = useMemo(() => pagedPlans?.items ?? [], [pagedPlans?.items]);
  const meta = pagedPlans?.meta;

  const updateMutation = useMutation({
    mutationFn: ({
      itemId,
      status,
    }: {
      itemId: string;
      status: CarePlanItemStatus;
    }) => carePlansApi.updateItem(itemId, { status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['care-plans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      toast.success(
        `อัปเดตสถานะกิจกรรมเป็น "${PLAN_ITEM_STATUS_LABELS[updated.status]}" แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสถานะกิจกรรมได้',
      );
    },
  });

  const allLoadedItems = useMemo<FlatPlanRow[]>(() => {
    return plans.flatMap((plan) =>
      plan.items.map((item) => ({
        ...item,
        fiscalYear: plan.fiscalYear,
        planTitle: plan.title,
        hasGuardianFeedback: Boolean(
          plan.feedbacks && plan.feedbacks.length > 0,
        ),
        beneficiary: plan.beneficiary,
      })),
    );
  }, [plans]);

  const flatRows = useMemo<FlatPlanRow[]>(() => {
    return allLoadedItems.filter((row) => {
      if (dimFilter && row.dimension !== dimFilter) return false;
      if (statusFilter && row.status !== statusFilter) return false;
      if (onlyOverdue && getOverdueDays(row.dueDate, row.status) <= 0) return false;
      return true;
    });
  }, [allLoadedItems, dimFilter, statusFilter, onlyOverdue]);

  const loadedOverdueCount = useMemo(
    () =>
      allLoadedItems.filter((row) => getOverdueDays(row.dueDate, row.status) > 0)
        .length,
    [allLoadedItems],
  );

  // BUG-BA-003 & QA-N1: Use server-computed summary across ALL items & plans in scope (never distorted by status filter)
  const stats = useMemo(() => {
    if (pagedPlans?.summary) {
      return {
        totalPlans: pagedPlans.summary.totalPlans ?? meta?.total ?? plans.length,
        total: pagedPlans.summary.total,
        todo: pagedPlans.summary.todo,
        inProgress: pagedPlans.summary.inProgress,
        done: pagedPlans.summary.done,
        completionPct: pagedPlans.summary.completionRate,
      };
    }
    const scoped = dimFilter
      ? allLoadedItems.filter((i) => i.dimension === dimFilter)
      : allLoadedItems;
    const todo = scoped.filter((i) => i.status === 'TODO').length;
    const inProgress = scoped.filter((i) => i.status === 'IN_PROGRESS').length;
    const done = scoped.filter((i) => i.status === 'DONE').length;
    const total = scoped.length;
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;
    return {
      totalPlans: meta?.total ?? plans.length,
      total,
      todo,
      inProgress,
      done,
      completionPct,
    };
  }, [pagedPlans?.summary, allLoadedItems, dimFilter, meta?.total, plans.length]);

  return (
    <div className="space-y-5">
      {/* TermTem Hero Header Banner */}
      <div className="tt-hero-gradient tt-card-shadow rounded-2xl border-b-4 border-[#3BA184] p-5 text-white sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-semibold tracking-wide">
              <ClipboardList className="h-3.5 w-3.5" />
              แผนพัฒนาคุณภาพชีวิตรายปี • Journey of Services (JOS)
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">
              ติดตามกิจกรรมช่วยเหลือเด็กและครอบครัว 4 มิติ
            </h1>
            <p className="mt-1 text-sm text-teal-50/95">
              เชื่อมโยงแผนบริการร่วมระหว่างทีมผู้ให้บริการ 4 มิติ อสม. และผู้ปกครอง รองรับการค้นหา กรอง และอัปเดตสถานะได้ทันที
            </p>
          </div>

          <div className="min-w-[230px] rounded-2xl border border-white/20 bg-white/12 px-4 py-3 backdrop-blur-xs">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-xs font-medium text-teal-50">
                ความคืบหน้ากิจกรรม
                {dimFilter ? ` (${DIMENSION_META[dimFilter].shortLabel})` : ''}
              </span>
              <span className="text-xl font-bold text-white">
                {stats.completionPct}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-[#F7CE4A] transition-all duration-500"
                style={{ width: `${stats.completionPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-teal-50/90">
              เสร็จสิ้น {stats.done} จาก {stats.total} กิจกรรม •{' '}
              {stats.totalPlans} แผนรายปี
            </p>
          </div>
        </div>
      </div>

      {/* Interactive KPI Status Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter('')}
          className={`tt-card-shadow flex items-center justify-between rounded-2xl border bg-white px-4 py-3.5 text-left transition ${
            statusFilter === ''
              ? 'border-[#29977B] ring-2 ring-[#29977B]/20'
              : 'border-slate-200/80 hover:border-slate-300'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-slate-500">กิจกรรมทั้งหมด</p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900">
              {stats.total}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3BAB80]/12 text-[#008D59]">
            <ClipboardList className="h-5 w-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'TODO' ? '' : 'TODO'))
          }
          className={`tt-card-shadow flex items-center justify-between rounded-2xl border bg-white px-4 py-3.5 text-left transition ${
            statusFilter === 'TODO'
              ? 'border-sky-500 ring-2 ring-sky-500/20'
              : 'border-slate-200/80 hover:border-slate-300'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-slate-500">รอดำเนินการ</p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900">
              {stats.todo}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Clock3 className="h-5 w-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'IN_PROGRESS' ? '' : 'IN_PROGRESS',
            )
          }
          className={`tt-card-shadow flex items-center justify-between rounded-2xl border bg-white px-4 py-3.5 text-left transition ${
            statusFilter === 'IN_PROGRESS'
              ? 'border-[#E26A00] ring-2 ring-[#E26A00]/20'
              : 'border-slate-200/80 hover:border-slate-300'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-slate-500">กำลังดำเนินการ</p>
            <p className="mt-0.5 text-2xl font-bold text-[#B85200]">
              {stats.inProgress}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#E26A00]">
            <RefreshCw className="h-5 w-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === 'DONE' ? '' : 'DONE'))
          }
          className={`tt-card-shadow flex items-center justify-between rounded-2xl border bg-white px-4 py-3.5 text-left transition ${
            statusFilter === 'DONE'
              ? 'border-emerald-600 ring-2 ring-emerald-500/20'
              : 'border-slate-200/80 hover:border-slate-300'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-slate-500">เสร็จสิ้นแล้ว</p>
            <p className="mt-0.5 text-2xl font-bold text-emerald-700">
              {stats.done}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </span>
        </button>
      </div>

      {/* Main Care Plans Table */}
      {isLoading ? (
        <div className="tt-card-shadow rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500">
          กำลังโหลดรายการแผนพัฒนาคุณภาพชีวิต...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
          <p>ไม่สามารถโหลดรายการแผนพัฒนาคุณภาพชีวิตได้</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : (
        <DataTable<FlatPlanRow>
          compact
          verticalAlign="middle"
          data={flatRows}
          rowKey={(row) => row.id}
          hidePagination
          exportFilename={canExportPii ? 'termtem-care-plans' : undefined}
          searchPlaceholder="ค้นหารหัสเคส ชื่อเด็ก กิจกรรม หรือผู้รับผิดชอบ..."
          searchFilter={(row, q) =>
            [
              row.beneficiary?.caseCode,
              row.beneficiary?.fullName,
              row.beneficiary?.nickname,
              row.goalTitle,
              row.owner?.fullName,
              row.planTitle,
              row.progressNote,
            ]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          toolbarExtra={
            <div className="flex flex-wrap items-center gap-1.5">
              {DIMENSION_OPTIONS.map((opt) => (
                <button
                  key={opt.value || 'ALL'}
                  type="button"
                  onClick={() => setDimFilter(opt.value)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                    dimFilter === opt.value
                      ? 'bg-[#29977B] text-white shadow-2xs'
                      : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700">
                <input
                  type="checkbox"
                  checked={onlyOverdue}
                  onChange={(e) => setOnlyOverdue(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-rose-300 text-rose-600"
                />
                เลยกำหนด ({loadedOverdueCount})
              </label>
            </div>
          }
          emptyMessage="ไม่พบกิจกรรมแผนพัฒนาคุณภาพชีวิตตามเงื่อนไขที่เลือก"
          columns={[
            {
              key: 'case',
              header: 'เคส / เด็ก',
              cellClassName: 'w-[148px] max-w-[156px]',
              sortValue: (row) => row.beneficiary?.caseCode ?? '',
              csvValue: (row) =>
                `${row.beneficiary?.caseCode ?? '-'} ${row.beneficiary?.fullName ?? ''}`,
              render: (row) => (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {row.beneficiary ? (
                      <Link
                        to={`/cases/${row.beneficiary.id}`}
                        state={{ from: '/plans' }}
                        className="whitespace-nowrap font-mono text-xs font-bold text-[#008D59] hover:underline"
                      >
                        {row.beneficiary.caseCode}
                      </Link>
                    ) : (
                      <span className="font-mono text-xs text-slate-400">-</span>
                    )}
                    {row.beneficiary && (
                      <span
                        className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-medium text-slate-500"
                        title={`ระดับความเสี่ยง: ${RISK_LABELS[row.beneficiary.riskLevel]}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${RISK_DOT_COLOR[row.beneficiary.riskLevel]}`}
                        />
                        {RISK_LABELS[row.beneficiary.riskLevel]}
                      </span>
                    )}
                  </div>
                  <div
                    className="mt-0.5 truncate text-xs font-semibold text-slate-800"
                    title={row.beneficiary?.fullName ?? ''}
                  >
                    {row.beneficiary?.fullName ?? '-'}
                  </div>
                </div>
              ),
            },
            {
              key: 'goal',
              header: 'มิติ / กิจกรรมบริการ',
              cellClassName: 'min-w-[180px] max-w-[270px]',
              sortValue: (row) => `${row.dimension}-${row.goalTitle}`,
              csvValue: (row) =>
                `[${DIMENSION_META[row.dimension].label}] ${row.goalTitle}`,
              render: (row) => {
                const activeEscort = row.escorts?.find(
                  (e) => e.status === 'SCHEDULED' || e.status === 'ESCORTING',
                );
                const subline = activeEscort
                  ? `อสม. พาเข้าบริการ: ${activeEscort.volunteer?.fullName ?? 'อาสาสมัคร'} (${activeEscort.servicePlace})`
                  : row.progressNote || `แผนปีงบฯ ${row.fiscalYear}`;

                return (
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DimensionBadge dimension={row.dimension} />
                      <span
                        className="truncate text-[13px] font-semibold text-slate-900"
                        title={row.goalTitle}
                      >
                        {row.goalTitle}
                      </span>
                    </div>
                    <div
                      className={`truncate text-[11px] ${
                        activeEscort ? 'font-medium text-amber-700' : 'text-slate-500'
                      }`}
                      title={subline}
                    >
                      {subline}
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'owner',
              header: 'ผู้รับผิดชอบ',
              cellClassName: 'w-[128px] max-w-[138px]',
              sortValue: (row) => row.owner?.fullName ?? '',
              csvValue: (row) => row.owner?.fullName ?? 'ยังไม่ได้กำหนด',
              render: (row) => (
                <div className="min-w-0">
                  <div
                    className="truncate text-xs font-medium text-slate-800"
                    title={row.owner?.fullName ?? ''}
                  >
                    {row.owner?.fullName ?? 'ยังไม่ได้กำหนด'}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-400">
                    {row.status === 'DONE'
                      ? 'ปิดงานแล้ว'
                      : !row.hasGuardianFeedback
                        ? 'รอผู้ปกครองยืนยัน'
                        : `ปีงบฯ ${row.fiscalYear}`}
                  </div>
                </div>
              ),
            },
            {
              key: 'dueDate',
              header: 'กำหนดส่ง',
              cellClassName: 'w-[92px] whitespace-nowrap text-xs text-slate-600',
              sortValue: (row) => row.dueDate ?? '9999-12-31',
              csvValue: (row) => formatThaiDate(row.dueDate),
              render: (row) => {
                const overdue = getOverdueDays(row.dueDate, row.status);
                return (
                  <div className="space-y-0.5">
                    <div
                      className={
                        overdue > 0
                          ? 'font-bold text-rose-700'
                          : row.dueDate
                            ? 'font-medium text-slate-700'
                            : 'text-slate-400'
                      }
                    >
                      {row.dueDate ? formatThaiDate(row.dueDate) : '–'}
                    </div>
                    {overdue > 0 && (
                      <span className="inline-block rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                        เลย {overdue} วัน
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: 'สถานะ',
              cellClassName: 'w-[118px] whitespace-nowrap',
              sortValue: (row) => row.status,
              csvValue: (row) => PLAN_ITEM_STATUS_LABELS[row.status],
              render: (row) =>
                canUpdateItem(row) ? (
                  <select
                    aria-label="เปลี่ยนสถานะกิจกรรม"
                    value={row.status}
                    disabled={updateMutation.isPending}
                    onChange={(e) =>
                      updateMutation.mutate({
                        itemId: row.id,
                        status: e.target.value as CarePlanItemStatus,
                      })
                    }
                    className={`w-[112px] cursor-pointer rounded-lg border px-2 py-1 text-xs font-semibold transition focus:outline-none ${
                      row.status === 'DONE'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300'
                        : row.status === 'IN_PROGRESS'
                          ? 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <option value="TODO">รอดำเนินการ</option>
                    <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                    <option value="DONE">เสร็จสิ้น</option>
                  </select>
                ) : (
                  <PlanItemStatusBadge status={row.status} />
                ),
            },
            {
              key: 'action',
              header: 'แฟ้ม',
              headerClassName: 'w-[66px] text-right',
              cellClassName: 'w-[66px] text-right whitespace-nowrap',
              render: (row) =>
                row.beneficiary ? (
                  <Link
                    to={`/cases/${row.beneficiary.id}`}
                    state={{ from: '/plans' }}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-[#29977B] hover:bg-[#29977B] hover:text-white"
                  >
                    แฟ้ม
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                ) : null,
            },
          ]}
          footer={
            meta ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    แสดง <strong className="text-slate-900">{flatRows.length}</strong>{' '}
                    กิจกรรม จากแผนรายปีทั้งหมด{' '}
                    <strong className="text-slate-900">{meta.total}</strong> แผน
                  </span>
                  <span className="text-slate-300">|</span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>โหลดแผนต่อหน้า</span>
                    <select
                      aria-label="จำนวนแผนรายปีต่อหน้าจากเซิร์ฟเวอร์"
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={meta.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    ก่อนหน้า
                  </button>
                  <span className="px-2 font-medium text-slate-700">
                    หน้า {meta.page} / {meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={meta.page >= meta.totalPages}
                    onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    ถัดไป
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
