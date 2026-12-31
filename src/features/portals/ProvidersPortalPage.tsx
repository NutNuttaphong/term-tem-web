import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
} from 'lucide-react';
import {
  ApiError,
  beneficiariesApi,
  carePlansApi,
  districtApi,
} from '../../api/client';
import {
  DimensionBadge,
  PlanItemStatusBadge,
  RiskBadge,
} from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  CASE_STATUS_LABELS,
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_SEVERITY_LABELS,
  CONSTRAINT_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  getNextActionSummary,
  getOverdueDays,
  type CarePlanItem,
  type CaseStatus,
  type ConstraintSeverity,
  type Dimension,
  type PolicyConstraint,
  type RiskLevel,
} from '../../types/domain';

const RISK_PRIORITY: Record<RiskLevel, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

interface ProviderJosRow extends CarePlanItem {
  hasGuardianFeedback: boolean;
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

export function ProvidersPortalPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [activeDim, setActiveDim] = useState<Dimension | 'ALL'>('ALL');
  const [onlyMine, setOnlyMine] = useState(
    () => user?.role === 'CASE_WORKER',
  );
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const hasAutoFallbackRun = useRef(false);
  const userTouchedFilters = useRef(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dimension, setDimension] = useState<Dimension>('HEALTH');
  const [severity, setSeverity] = useState<ConstraintSeverity>('HIGH');
  const [district, setDistrict] = useState(user?.district || 'เมืองอุบลราชธานี');
  const [reportedOk, setReportedOk] = useState(false);

  const {
    data: plans = [],
    isSuccess: plansLoaded,
    isError: plansError,
    refetch: refetchPlans,
  } = useQuery({
    queryKey: ['care-plans'],
    queryFn: carePlansApi.list,
  });

  const { data: openCases = [] } = useQuery({
    queryKey: ['beneficiaries-awaiting-jos'],
    queryFn: () => beneficiariesApi.list(),
  });

  const { data: constraints = [] } = useQuery({
    queryKey: ['constraints'],
    queryFn: () => districtApi.constraints(),
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      districtApi.createConstraint({
        areaCode: user?.areaCode || 'UBN-01',
        district: district.trim(),
        dimension,
        severity,
        title: title.trim(),
        description: description.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['constraints'] });
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      setTitle('');
      setDescription('');
      setReportedOk(true);
      toast.success('ส่งรายงานข้อจำกัดบริการขึ้นสู่ระดับผู้บริหารเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถส่งรายงานข้อจำกัดบริการได้',
      );
    },
  });

  const casesAwaitingPlan = useMemo(
    () =>
      openCases
        .filter(
          (c) =>
            c.status !== 'CLOSED' &&
            (c._count?.assessments ?? c.assessments?.length ?? 0) > 0 &&
            (c._count?.carePlans ?? 0) === 0,
        )
        .sort(
          (a, b) =>
            (RISK_PRIORITY[a.riskLevel] ?? 9) -
              (RISK_PRIORITY[b.riskLevel] ?? 9) ||
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
    [openCases],
  );

  const allItems = useMemo<ProviderJosRow[]>(
    () =>
      plans
        .filter((p) => p.beneficiary?.status !== 'CLOSED')
        .flatMap((p) =>
          p.items
            .filter((item) => item.status !== 'DONE')
            .map((item) => ({
              ...item,
              hasGuardianFeedback: Boolean(p.feedbacks && p.feedbacks.length > 0),
              beneficiary: p.beneficiary,
            })),
        ),
    [plans],
  );

  const myAssignedCount = useMemo(
    () =>
      allItems.filter(
        (i) => i.owner?.id === user?.id && i.status !== 'DONE',
      ).length,
    [allItems, user?.id],
  );

  // BA Rule 2.1: If CASE_WORKER has 0 personal assignments on initial load, fallback to team specialty queue
  useEffect(() => {
    if (
      plansLoaded &&
      !hasAutoFallbackRun.current &&
      !userTouchedFilters.current &&
      user?.role === 'CASE_WORKER' &&
      myAssignedCount === 0
    ) {
      hasAutoFallbackRun.current = true;
      setOnlyMine(false);
      if (user.specialtyDimension) {
        setActiveDim(user.specialtyDimension);
      }
    }
  }, [plansLoaded, myAssignedCount, user?.role, user?.specialtyDimension]);

  const overdueCount = useMemo(
    () => allItems.filter((i) => getOverdueDays(i.dueDate, i.status) > 0).length,
    [allItems],
  );

  const filteredItems = useMemo(() => {
    let list =
      activeDim === 'ALL'
        ? allItems
        : allItems.filter((i) => i.dimension === activeDim);
    if (onlyMine) {
      list = list.filter((i) => i.owner?.id === user?.id);
    }
    if (onlyOverdue) {
      list = list.filter((i) => getOverdueDays(i.dueDate, i.status) > 0);
    }
    return list;
  }, [allItems, activeDim, onlyMine, onlyOverdue, user?.id]);

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    setReportedOk(false);
    if (title.trim().length < 3 || description.trim().length < 3) {
      toast.error('กรุณากรอกหัวข้อและรายละเอียดอย่างน้อย 3 ตัวอักษร');
      return;
    }
    reportMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {plansError && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>ไม่สามารถโหลดรายการงานจัดบริการร่วม (JOS) ได้</span>
          <button
            type="button"
            onClick={() => void refetchPlans()}
            className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white"
          >
            ลองใหม่
          </button>
        </div>
      )}
      <div className="tt-hero-gradient rounded-2xl border-b-4 border-[#3CA4EE] p-6 text-white tt-card-shadow">
        <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
          ระบบที่ 3 • ทีมผู้ให้บริการ 4 มิติ (ครู, พยาบาล, ฝ่ายพัฒนาฯ)
        </span>
        <h1 className="mt-2 text-2xl font-bold">
          ศูนย์ประสานงานสหวิชาชีพและจัดบริการร่วม (JOS)
        </h1>
        <p className="mt-1 text-sm text-sky-50">
          ประเมินภาวะคุกคามเชิงลึก • ออกแบบแผนและจัดบริการร่วม 4 มิติ • ติดตามผลและส่งต่อข้อจำกัดสู่ผู้บริหารพื้นที่
        </p>
      </div>

      {/* 0. Cases Assessed (ACTIVE & MONITORING) but Awaiting First JOS Plan */}
      <div className="tt-card-shadow rounded-2xl border border-sky-200/80 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {casesAwaitingPlan.length > 0 ? (
              <FilePlus2 className="h-5 w-5 text-sky-600" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            )}
            <div>
              <h2 className="text-base font-bold text-slate-900">
                เคสที่ประเมิน 4 มิติแล้ว — รอจัดทำแผนพัฒนาคุณภาพชีวิต (JOS) (
                {casesAwaitingPlan.length} เคส)
              </h2>
              <p className="text-xs text-slate-500">
                {casesAwaitingPlan.length > 0
                  ? 'เคสเปิด (กำลังช่วยเหลือ / ติดตามต่อเนื่อง) ที่ผ่านการประเมินภาวะคุกคามแล้วแต่ยังไม่มีแผนบริการรายปี เรียงตามความเร่งด่วน'
                  : 'เคสที่ประเมิน 4 มิติแล้วทั้งหมดในพื้นที่ มีแผนพัฒนาคุณภาพชีวิต (JOS) ครบถ้วนแล้ว'}
              </p>
            </div>
          </div>
          {casesAwaitingPlan.length > 6 && (
            <Link
              to="/cases"
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
            >
              ดูทั้งหมดในทะเบียนเคส
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
        {casesAwaitingPlan.length > 0 && (
          <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {casesAwaitingPlan.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono font-bold text-teal-700">
                      {c.caseCode}
                    </span>
                    <div className="flex items-center gap-1">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {CASE_STATUS_LABELS[c.status]}
                      </span>
                      <RiskBadge level={c.riskLevel} assessed />
                    </div>
                  </div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {c.fullName}
                  </div>
                  <div className="text-slate-500">
                    อ.{c.district} ({c.areaCode})
                  </div>
                </div>
                <Link
                  to={`/cases/${c.id}`}
                  state={{ from: '/portal/providers' }}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700"
                >
                  เปิดแฟ้มสร้างแผน JOS
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1. Personal Open Action Queue (Separate from full /plans catalog) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-sky-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. คิวงานบริการที่กำลังค้างดำเนินการ (Action Queue)
              </h2>
              <p className="text-xs text-slate-500">
                โฟกัสเฉพาะกิจกรรมที่ยังไม่เสร็จสิ้น — สำหรับตารางแผนรายปีทั้งหมดไปที่หน้าแผน JOS
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/plans"
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              ตารางแผน JOS ทั้งระบบ
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
              <input
                type="checkbox"
                checked={onlyMine}
                onChange={(e) => {
                  userTouchedFilters.current = true;
                  setOnlyMine(e.target.checked);
                }}
                className="h-3.5 w-3.5 rounded border-amber-400 text-amber-600"
              />
              งานที่มอบหมายให้ฉัน ({myAssignedCount})
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800">
              <input
                type="checkbox"
                checked={onlyOverdue}
                onChange={(e) => {
                  userTouchedFilters.current = true;
                  setOnlyOverdue(e.target.checked);
                }}
                className="h-3.5 w-3.5 rounded border-rose-300 text-rose-600"
              />
              เลยกำหนด SLA ({overdueCount})
            </label>
            {(onlyMine || onlyOverdue || activeDim !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  userTouchedFilters.current = true;
                  setActiveDim('ALL');
                  setOnlyMine(false);
                  setOnlyOverdue(false);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {user?.specialtyDimension && (
            <button
              type="button"
              onClick={() => {
                userTouchedFilters.current = true;
                const targetDim = user.specialtyDimension!;
                if (activeDim === targetDim) {
                  setActiveDim('ALL');
                  return;
                }
                setActiveDim(targetDim);
                // BA Rule 2.2: Avoid empty intersection if user has 0 personal tasks in specialty dim
                const myInDim = allItems.filter(
                  (i) => i.dimension === targetDim && i.owner?.id === user.id,
                ).length;
                const totalInDim = allItems.filter(
                  (i) => i.dimension === targetDim,
                ).length;
                if (onlyMine && myInDim === 0 && totalInDim > 0) {
                  setOnlyMine(false);
                }
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeDim === user.specialtyDimension
                  ? 'bg-sky-600 text-white'
                  : 'border border-sky-300 bg-sky-50 text-sky-800'
              }`}
            >
              มิติวิชาชีพของฉัน:{' '}
              {DIMENSION_META[user.specialtyDimension].shortLabel} (
              {
                allItems.filter(
                  (i) => i.dimension === user.specialtyDimension,
                ).length
              }
              )
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              userTouchedFilters.current = true;
              setActiveDim('ALL');
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              activeDim === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            ทุกมิติ ({allItems.length})
          </button>
          {(Object.keys(DIMENSION_META) as Dimension[]).map((dim) => (
            <button
              key={dim}
              type="button"
              onClick={() => {
                userTouchedFilters.current = true;
                setActiveDim(dim);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeDim === dim
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {DIMENSION_META[dim].shortLabel} (
              {allItems.filter((i) => i.dimension === dim).length})
            </button>
          ))}
        </div>

        {filteredItems.length === 0 && allItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
            <span>
              ไม่พบงานค้างตามตัวกรองที่เลือก — ระบบมีงานค้างทั้งหมด{' '}
              <strong>{allItems.length}</strong> รายการ
              {myAssignedCount > 0 && (
                <>
                  {' '}
                  (มอบหมายให้ฉัน <strong>{myAssignedCount}</strong> รายการ)
                </>
              )}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {myAssignedCount > 0 && (activeDim !== 'ALL' || onlyOverdue || !onlyMine) && (
                <button
                  type="button"
                  onClick={() => {
                    userTouchedFilters.current = true;
                    setActiveDim('ALL');
                    setOnlyOverdue(false);
                    setOnlyMine(true);
                  }}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                >
                  แสดงงานของฉันทุกมิติ ({myAssignedCount})
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  userTouchedFilters.current = true;
                  setActiveDim('ALL');
                  setOnlyMine(false);
                  setOnlyOverdue(false);
                }}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
              >
                แสดงงานค้างทั้งหมด ({allItems.length})
              </button>
            </div>
          </div>
        )}

        <DataTable<ProviderJosRow>
          compact
          data={filteredItems}
          rowKey={(item) => item.id}
          searchPlaceholder="ค้นหารหัสเคส ชื่อเด็ก หรือรายการบริการ..."
          searchFilter={(item, q) =>
            [
              item.beneficiary?.caseCode,
              item.beneficiary?.fullName,
              item.goalTitle,
              item.owner?.fullName,
            ]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          columns={[
            {
              key: 'case',
              header: 'รหัสเคส / ชื่อเด็ก',
              render: (item) => (
                <div className="text-xs">
                  <div className="font-mono font-semibold text-teal-700">
                    {item.beneficiary?.caseCode ?? '-'}
                  </div>
                  <div className="font-medium text-slate-900">
                    {item.beneficiary?.fullName ?? '-'}
                  </div>
                </div>
              ),
            },
            {
              key: 'dim',
              header: 'มิติ',
              render: (item) => <DimensionBadge dimension={item.dimension} />,
            },
            {
              key: 'goal',
              header: 'เป้าหมาย / กิจกรรมบริการ',
              render: (item) => (
                <div className="text-xs">
                  <div className="font-semibold text-slate-900">{item.goalTitle}</div>
                  {item.actionDetail && (
                    <div className="text-slate-500">{item.actionDetail}</div>
                  )}
                </div>
              ),
            },
            {
              key: 'due',
              header: 'ผู้ดำเนินการขั้นถัดไป / กำหนดส่ง',
              cellClassName: 'min-w-[200px] max-w-[260px] text-xs',
              render: (item) => {
                const next = getNextActionSummary(item, item.hasGuardianFeedback);
                const overdueDays = getOverdueDays(item.dueDate, item.status);
                return (
                  <div className="space-y-1.5">
                    <div
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium leading-snug ring-1 ring-inset ${next.toneClass}`}
                    >
                      {next.label}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <span>กำหนดส่ง: {formatThaiDate(item.dueDate)}</span>
                      {overdueDays > 0 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          เลยกำหนด {overdueDays} วัน
                        </span>
                      )}
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: 'สถานะ',
              render: (item) => <PlanItemStatusBadge status={item.status} />,
            },
            {
              key: 'actions',
              header: 'ดำเนินการ',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (item) =>
                item.beneficiary ? (
                  <div className="inline-flex gap-1.5">
                    <Link
                      to={`/cases/${item.beneficiary.id}`}
                      state={{ from: '/portal/providers' }}
                      className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800"
                    >
                      แฟ้ม 360°
                    </Link>
                    <Link
                      to={`/cases/${item.beneficiary.id}/assess`}
                      state={{ from: '/portal/providers' }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      ประเมินซ้ำ
                    </Link>
                  </div>
                ) : null,
            },
          ]}
        />
      </div>

      {/* 2. Report Constraint Form + Constraints Table List */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertOctagon className="h-5 w-5 text-rose-600" />
          <h2 className="text-base font-bold text-slate-900">
            2. รายงานข้อจำกัดการจัดบริการ (ส่งต่อระดับอำเภอ / จังหวัด)
          </h2>
        </div>

        {reportedOk && (
          <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            ส่งรายงานข้อจำกัดบริการขึ้นสู่ระดับผู้บริหารเรียบร้อยแล้ว
          </div>
        )}

        <form
          onSubmit={handleReportSubmit}
          className="grid gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-12"
        >
          <select
            value={dimension}
            onChange={(e) => setDimension(e.target.value as Dimension)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          >
            <option value="EDUCATION">การเรียนรู้</option>
            <option value="SOCIAL">สังคมสงเคราะห์</option>
            <option value="LIVELIHOOD">อาชีพ/ความเป็นอยู่</option>
            <option value="HEALTH">สุขภาพ</option>
          </select>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as ConstraintSeverity)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          >
            <option value="MEDIUM">อำเภอ (ปกติ)</option>
            <option value="HIGH">อำเภอ (เร่งด่วน)</option>
            <option value="EMERGENCY">จังหวัด (ฉุกเฉิน)</option>
          </select>
          <input
            required
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="อำเภอ"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="หัวข้อข้อจำกัดบริการ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-4"
          />
          <button
            type="submit"
            disabled={reportMutation.isPending}
            className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 sm:col-span-2"
          >
            + แจ้งข้อจำกัด
          </button>
          <input
            required
            minLength={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="รายละเอียดผลกระทบและข้อเสนอการสนับสนุนเชิงนโยบาย *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-12"
          />
        </form>

        <DataTable<PolicyConstraint>
          compact
          data={constraints}
          rowKey={(c) => c.id}
          searchPlaceholder="ค้นหาข้อจำกัดบริการ อำเภอ หรือสถานะ..."
          searchFilter={(c, q) =>
            [c.title, c.description, c.district, c.level, c.status].some((v) =>
              v.toLowerCase().includes(q),
            )
          }
          columns={[
            {
              key: 'dim',
              header: 'มิติ / ระดับ',
              render: (c) => (
                <div className="space-y-1">
                  <DimensionBadge dimension={c.dimension} />
                  <div className="text-[11px] font-semibold text-slate-500">
                    {CONSTRAINT_LEVEL_LABELS[c.level]} •{' '}
                    {CONSTRAINT_SEVERITY_LABELS[c.severity]}
                  </div>
                </div>
              ),
            },
            {
              key: 'title',
              header: 'ข้อจำกัดการจัดบริการ',
              cellClassName: 'text-xs',
              render: (c) => (
                <div>
                  <div className="font-semibold text-slate-900">{c.title}</div>
                  <div className="text-slate-600">{c.description}</div>
                </div>
              ),
            },
            {
              key: 'district',
              header: 'อำเภอ / วันที่',
              cellClassName: 'whitespace-nowrap text-xs text-slate-500',
              render: (c) => (
                <div>
                  <div className="font-medium text-slate-800">อ.{c.district}</div>
                  <div>{formatThaiDate(c.createdAt)}</div>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'สถานะ',
              cellClassName: 'whitespace-nowrap text-xs font-semibold',
              render: (c) => (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                  {CONSTRAINT_STATUS_LABELS[c.status]}
                </span>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
