import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Download,
  Landmark,
  Printer,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { ApiError, districtApi, provinceApi } from '../../api/client';
import { DimensionBadge } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  buildProvinceExecutiveCsv,
  triggerCsvDownload,
} from '../../utils/executive-report';
import {
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_SEVERITY_LABELS,
  CONSTRAINT_STATUS_LABELS,
  DIMENSION_META,
  formatThb,
  getCurrentThaiFiscalYear,
  type BudgetStatus,
  type Dimension,
  type EmergencyBudget,
  type PolicyConstraint,
  type ProvinceOverview,
  type StrategicPolicy,
} from '../../types/domain';

type DistrictComparisonRow = ProvinceOverview['districtComparison'][number];

export function ProvincePortalPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const currentFy = getCurrentThaiFiscalYear();
  const fyOptions = [currentFy - 2, currentFy - 1, currentFy, currentFy + 1, currentFy + 2];
  const [policyFiscalYear, setPolicyFiscalYear] = useState(currentFy);
  const [policyTitle, setPolicyTitle] = useState('');
  const [policyObjective, setPolicyObjective] = useState('');

  const [budgetPolicyId, setBudgetPolicyId] = useState('');
  const [budgetConstraintId, setBudgetConstraintId] = useState('');
  const [budgetDistrict, setBudgetDistrict] = useState('เมืองอุบลราชธานี');
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetAmount, setBudgetAmount] = useState(250000);
  const [budgetTargetChildren, setBudgetTargetChildren] = useState(0);
  const [isEmergency, setIsEmergency] = useState(true);
  const [constraintScope, setConstraintScope] = useState<'PROVINCE' | 'ALL'>('ALL');
  const [disburseDrafts, setDisburseDrafts] = useState<Record<string, string>>({});

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['province-overview'],
    queryFn: provinceApi.overview,
  });

  const policyMutation = useMutation({
    mutationFn: () =>
      provinceApi.createPolicy({
        fiscalYear: policyFiscalYear,
        title: policyTitle,
        dimension: 'ALL',
        objective: policyObjective,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      setPolicyTitle('');
      setPolicyObjective('');
      toast.success('ประกาศนโยบายยุทธศาสตร์ระดับจังหวัดเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถประกาศนโยบายได้',
      );
    },
  });

  const updatePolicyMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'DRAFT' | 'ACTIVE' | 'COMPLETED';
    }) => provinceApi.updatePolicy(id, { status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      toast.success(`อัปเดตสถานะนโยบาย "${updated.title}" แล้ว`);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสถานะนโยบายได้',
      );
    },
  });

  const budgetMutation = useMutation({
    mutationFn: (policyId: string) =>
      provinceApi.createBudget({
        policyId,
        constraintId: budgetConstraintId || undefined,
        district: budgetDistrict,
        title: budgetTitle,
        allocatedAmount: budgetAmount,
        targetBeneficiaries: budgetTargetChildren > 0 ? budgetTargetChildren : undefined,
        isEmergency,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      setBudgetTitle('');
      setBudgetConstraintId('');
      setBudgetTargetChildren(0);
      toast.success('จัดสรรงบประมาณระดับจังหวัดเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถจัดสรรงบประมาณได้',
      );
    },
  });

  const updateBudgetMutation = useMutation({
    mutationFn: ({
      id,
      status,
      disbursedAmount,
    }: {
      id: string;
      status?: BudgetStatus;
      disbursedAmount: number;
    }) => provinceApi.updateBudget(id, { status, disbursedAmount }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      setDisburseDrafts((prev) => {
        const next = { ...prev };
        delete next[vars.id];
        return next;
      });
      toast.success('อัปเดตยอดเบิกจ่ายงบประมาณเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตงบประมาณได้',
      );
    },
  });

  const resolveConstraintMutation = useMutation({
    mutationFn: (id: string) =>
      districtApi.updateConstraint(id, {
        status: 'RESOLVED',
        resolutionNote:
          'คณะกรรมการคุ้มครองเด็กจังหวัดมีมติอนุมัติมาตรการและจัดสรรงบประมาณรองรับแล้ว',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      toast.success('บันทึกมติปลดล็อกข้อจำกัดเชิงนโยบายเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถบันทึกมติปลดล็อกได้',
      );
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
        กำลังโหลดข้อมูลนโยบายและงบประมาณระดับจังหวัด...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        <p>ไม่สามารถโหลดข้อมูลนโยบายและงบประมาณระดับจังหวัดได้</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          ลองโหลดใหม่
        </button>
      </div>
    );
  }

  const handlePolicySubmit = (e: FormEvent) => {
    e.preventDefault();
    policyMutation.mutate();
  };

  const handleBudgetSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetPolicy = budgetPolicyId || data.policies[0]?.id;
    if (!targetPolicy) return;
    budgetMutation.mutate(targetPolicy);
  };

  return (
    <div className="space-y-6">
      <div className="tt-hero-gradient rounded-2xl border-b-4 border-[#E26A00] p-6 text-white tt-card-shadow">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
            ระบบที่ 5 • คณะกรรมการคุ้มครองเด็ก (ผู้จัดวางและกำกับนโยบายระดับจังหวัด)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-3 py-0.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              Provincial Policy &amp; Emergency War Room
            </span>
            <button
              type="button"
              onClick={() => {
                const provinceLabel = user?.province || 'อุบลราชธานี';
                const csv = buildProvinceExecutiveCsv(data, provinceLabel);
                triggerCsvDownload(
                  csv,
                  `termtem-province-report-${new Date().toISOString().slice(0, 10)}.csv`,
                );
                toast.success('ส่งออกรายงานยุทธศาสตร์จังหวัด (Excel CSV) เรียบร้อยแล้ว');
              }}
              className="no-print inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1 text-xs font-medium text-teal-800 shadow-xs transition hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออกรายงาน Excel
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-medium text-[#008D59] shadow-xs transition hover:bg-white/90"
            >
              <Printer className="h-3.5 w-3.5" />
              พิมพ์รายงานประชุมจังหวัด (PDF)
            </button>
          </div>
        </div>
        <h1 className="mt-2 text-2xl font-bold">
          กระดานยุทธศาสตร์ ข้อจำกัดบริการ 4 มิติ และงบประมาณฉุกเฉินระดับจังหวัด
        </h1>
        <p className="mt-1 text-sm text-violet-100">
          กำกับนโยบายความก้าวหน้าและข้อจำกัดการจัดบริการ 4 มิติ • วางนโยบายยุทธศาสตร์ แผนงานและงบประมาณที่เท่าทันภาวะฉุกเฉิน
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">ความครอบคลุมพื้นที่คุ้มครองเด็ก</p>
          <p className="mt-1 text-3xl font-bold text-violet-700">
            {data.totals.areaCoverageRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            ครอบคลุม {data.totals.districtsCount} อำเภอ
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">ข้อจำกัดเชิงระบบระดับจังหวัด</p>
          <p className="mt-1 text-3xl font-bold text-rose-600">
            {data.totals.escalatedConstraints}
          </p>
          <p className="mt-1 text-xs text-slate-500">รอปลดล็อกเชิงนโยบาย</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">งบประมาณจัดสรรทั้งจังหวัด</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatThb(data.totals.totalAllocated)}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            เบิกจ่ายแล้ว {formatThb(data.totals.totalDisbursed)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">วงเงินกองทุนภาวะฉุกเฉิน</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {formatThb(data.totals.emergencyAllocated)}
          </p>
          <p className="mt-1 text-xs text-slate-500">พร้อมตอบสนองเคสวิกฤตทันที</p>
        </div>
      </div>

      {/* 1. Cross-District 4D Comparison Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Landmark className="h-5 w-5 text-violet-600" />
          <h2 className="text-base font-bold text-slate-900">
            1. เปรียบเทียบความก้าวหน้า 4 มิติระดับจังหวัด (แยกตามอำเภอ)
          </h2>
        </div>

        <DataTable<DistrictComparisonRow>
          compact
          data={data.districtComparison}
          rowKey={(row) => row.district}
          searchPlaceholder="ค้นหาชื่ออำเภอ..."
          searchFilter={(row, q) => row.district.toLowerCase().includes(q)}
          columns={[
            {
              key: 'district',
              header: 'อำเภอ',
              cellClassName: 'font-semibold text-slate-900 text-xs',
              render: (row) => `อ.${row.district}`,
            },
            {
              key: 'areas',
              header: 'พื้นที่คุ้มครอง',
              cellClassName: 'text-xs text-slate-600',
              render: (row) => `${row.areasCovered} / ${row.totalAreas} ตำบล`,
            },
            {
              key: 'cases',
              header: 'เคส (เร่งด่วน)',
              cellClassName: 'text-xs',
              render: (row) => (
                <span>
                  {row.totalCases}{' '}
                  <strong className="text-rose-600">({row.urgentCases})</strong>
                </span>
              ),
            },
            {
              key: 'edu',
              header: 'การเรียนรู้',
              cellClassName: 'text-xs font-semibold text-sky-700',
              render: (row) => row.dimensionAverages.education,
            },
            {
              key: 'soc',
              header: 'สังคมสงเคราะห์',
              cellClassName: 'text-xs font-semibold text-violet-700',
              render: (row) => row.dimensionAverages.social,
            },
            {
              key: 'liv',
              header: 'อาชีพ/ความเป็นอยู่',
              cellClassName: 'text-xs font-semibold text-amber-700',
              render: (row) => row.dimensionAverages.livelihood,
            },
            {
              key: 'hlt',
              header: 'สุขภาพ',
              cellClassName: 'text-xs font-semibold text-emerald-700',
              render: (row) => row.dimensionAverages.health,
            },
          ]}
        />
      </div>

      {/* V1.1: Pre-Post Outcome Analytics (Baseline vs Current on >=2 Assessments Cohort) */}
      {data.outcomeComparison &&
        (data.outcomeComparison.evaluatedCasesCount > 0 ||
          data.outcomeComparison.multiAssessmentCount > 0) && (
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ผลสัมฤทธิ์การพัฒนาคุณภาพชีวิต 4 มิติ (ก่อนเข้าโครงการ vs. ปัจจุบัน)
                </h2>
                <p className="text-xs text-slate-500">
                  เปรียบเทียบคะแนนเฉลี่ยรอบประเมินแรก (Baseline) กับรอบล่าสุด เฉพาะกลุ่มเคสที่มีการประเมินซ้ำ ≥ 2 ครั้ง ({data.outcomeComparison.multiAssessmentCount} เคส
                  {(data.outcomeComparison.graduatedClosedCount ?? 0) > 0
                    ? ` • รวมเคสปิดสำเร็จ ${data.outcomeComparison.graduatedClosedCount} เคส`
                    : ''}
                  )
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">
                  ประเมินซ้ำแล้ว: {data.outcomeComparison.multiAssessmentCount} เคส
                </span>
                <span className="rounded-full bg-teal-50 px-3 py-1 font-semibold text-teal-800">
                  คะแนนเฉลี่ยดีขึ้น: {data.outcomeComparison.improvedCasesCount} เคส
                </span>
                <span className="rounded-full bg-sky-50 px-3 py-1 font-semibold text-sky-800">
                  ความเสี่ยงลดลง: {data.outcomeComparison.riskReducedCount} เคส
                </span>
              </div>
            </div>
            {data.outcomeComparison.multiAssessmentCount === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                ยังไม่มีเคสที่ประเมินซ้ำ ≥ 2 รอบขึ้นไปในจังหวัดนี้ (มีเคสประเมินรอบแรกแล้ว {data.outcomeComparison.evaluatedCasesCount} เคส)
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ['EDUCATION', 'education'],
                    ['SOCIAL', 'social'],
                    ['LIVELIHOOD', 'livelihood'],
                    ['HEALTH', 'health'],
                  ] as Array<[Dimension, 'education' | 'social' | 'livelihood' | 'health']>
                ).map(([dimKey, field]) => {
                  const base = data.outcomeComparison!.baselineAverages[field];
                  const curr = data.outcomeComparison!.currentAverages[field];
                  const diff = curr - base;
                  return (
                    <div
                      key={dimKey}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                    >
                      <div className="text-xs font-semibold text-slate-700">
                        {DIMENSION_META[dimKey].shortLabel}
                      </div>
                      <div className="mt-1.5 flex items-baseline gap-2">
                        <span className="text-xs text-slate-400">แรกเข้า {base}</span>
                        <span className="text-slate-300">→</span>
                        <span className="text-lg font-bold text-slate-900">{curr}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            diff > 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : diff < 0
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {diff > 0 ? `+${diff}` : diff}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      {/* 2. Escalated Constraints Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-rose-600" />
            <h2 className="text-base font-bold text-slate-900">
              2. ข้อจำกัดการจัดบริการ 4 มิติและมติปลดล็อกเชิงนโยบาย
            </h2>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setConstraintScope('PROVINCE')}
              className={`rounded-lg px-3 py-1 font-semibold ${
                constraintScope === 'PROVINCE'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              ระดับจังหวัด ({data.constraints.filter((c) => c.level === 'PROVINCE').length})
            </button>
            <button
              type="button"
              onClick={() => setConstraintScope('ALL')}
              className={`rounded-lg px-3 py-1 font-semibold ${
                constraintScope === 'ALL'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              ทั้งหมดทุกอำเภอ ({data.constraints.length})
            </button>
          </div>
        </div>

        <DataTable<PolicyConstraint>
          compact
          data={
            constraintScope === 'PROVINCE'
              ? data.constraints.filter((c) => c.level === 'PROVINCE')
              : data.constraints
          }
          rowKey={(c) => c.id}
          searchPlaceholder="ค้นหาข้อจำกัด อำเภอ หรือสถานะ..."
          searchFilter={(c, q) =>
            [c.title, c.description, c.district, c.severity, c.status, c.level].some((v) =>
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
                  <div className="flex flex-wrap items-center gap-1">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        c.level === 'PROVINCE'
                          ? 'bg-violet-100 text-violet-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {CONSTRAINT_LEVEL_LABELS[c.level]}
                    </span>
                    <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                      {CONSTRAINT_SEVERITY_LABELS[c.severity]}
                    </span>
                  </div>
                </div>
              ),
            },
            {
              key: 'detail',
              header: 'ข้อจำกัด / มติคณะกรรมการ',
              cellClassName: 'text-xs',
              render: (c) => (
                <div>
                  <div className="font-semibold text-slate-900">{c.title}</div>
                  <div className="text-slate-600">{c.description}</div>
                  {c.resolutionNote && (
                    <div className="mt-1 text-emerald-700">มติ: {c.resolutionNote}</div>
                  )}
                </div>
              ),
            },
            {
              key: 'district',
              header: 'อำเภอ / สถานะ',
              cellClassName: 'whitespace-nowrap text-xs',
              render: (c) => (
                <div>
                  <div className="font-medium text-slate-800">อ.{c.district}</div>
                  <div className="text-slate-500">
                    {CONSTRAINT_STATUS_LABELS[c.status]}
                  </div>
                </div>
              ),
            },
            {
              key: 'action',
              header: 'มติ',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (c) =>
                c.status !== 'RESOLVED' ? (
                  <button
                    type="button"
                    onClick={() => resolveConstraintMutation.mutate(c.id)}
                    className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                  >
                    ปลดล็อกเชิงนโยบาย
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-emerald-700">เสร็จสิ้น</span>
                ),
            },
          ]}
        />
      </div>

      {/* 3. Strategic Policies Table */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          3. นโยบายยุทธศาสตร์และแผนงานระดับจังหวัด
        </h2>

        <form
          onSubmit={handlePolicySubmit}
          className="grid gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-12"
        >
          <select
            aria-label="ปีงบประมาณนโยบาย"
            value={policyFiscalYear}
            onChange={(e) => setPolicyFiscalYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold sm:col-span-2"
          >
            {fyOptions.map((fy) => (
              <option key={fy} value={fy}>
                ปีงบฯ {fy}
              </option>
            ))}
          </select>
          <input
            required
            minLength={3}
            value={policyTitle}
            onChange={(e) => setPolicyTitle(e.target.value)}
            placeholder="ชื่อแผนยุทธศาสตร์ / มาตรการเร่งด่วน *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-4"
          />
          <input
            required
            minLength={3}
            value={policyObjective}
            onChange={(e) => setPolicyObjective(e.target.value)}
            placeholder="เป้าหมายและตัวชี้วัดความสำเร็จ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-4"
          />
          <button
            type="submit"
            disabled={policyMutation.isPending}
            className="rounded-xl bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 sm:col-span-2"
          >
            + ประกาศนโยบาย
          </button>
        </form>

        <DataTable<StrategicPolicy>
          compact
          data={data.policies}
          rowKey={(p) => p.id}
          columns={[
            {
              key: 'fy',
              header: 'ปีงบประมาณ',
              cellClassName: 'whitespace-nowrap text-xs font-bold text-violet-700',
              render: (p) => `พ.ศ. ${p.fiscalYear}`,
            },
            {
              key: 'title',
              header: 'แผนยุทธศาสตร์ / วัตถุประสงค์',
              cellClassName: 'text-xs',
              render: (p) => (
                <div>
                  <div className="font-semibold text-slate-900">{p.title}</div>
                  <div className="text-slate-600">{p.objective}</div>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'สถานะนโยบาย',
              cellClassName: 'whitespace-nowrap text-xs',
              render: (p) => (
                <select
                  aria-label={`สถานะนโยบาย ${p.title}`}
                  disabled={updatePolicyMutation.isPending}
                  value={p.status}
                  onChange={(e) =>
                    updatePolicyMutation.mutate({
                      id: p.id,
                      status: e.target.value as 'DRAFT' | 'ACTIVE' | 'COMPLETED',
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  <option value="DRAFT">ฉบับร่าง</option>
                  <option value="ACTIVE">บังคับใช้</option>
                  <option value="COMPLETED">สิ้นสุดแผน</option>
                </select>
              ),
            },
          ]}
        />
      </div>

      {/* 4. Emergency Budget Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-slate-900">
            4. การจัดสรรงบประมาณและกองทุนภาวะฉุกเฉิน
          </h2>
        </div>

        <form
          onSubmit={handleBudgetSubmit}
          className="grid gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 sm:grid-cols-12"
        >
          <select
            value={budgetPolicyId || data.policies[0]?.id || ''}
            onChange={(e) => setBudgetPolicyId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          >
            {data.policies.map((p) => (
              <option key={p.id} value={p.id}>
                ยุทธศาสตร์: {p.title}
              </option>
            ))}
          </select>
          <input
            required
            minLength={3}
            value={budgetTitle}
            onChange={(e) => setBudgetTitle(e.target.value)}
            placeholder="ชื่อรายการงบประมาณ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          />
          <input
            required
            value={budgetDistrict}
            onChange={(e) => setBudgetDistrict(e.target.value)}
            placeholder="อำเภอ"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            type="number"
            required
            min={1000}
            step={1}
            value={budgetAmount}
            onChange={(e) => setBudgetAmount(Number(e.target.value))}
            aria-label="วงเงินจัดสรร (บาท)"
            placeholder="วงเงิน (บาท)"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <label className="flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 sm:col-span-1">
            <input
              type="checkbox"
              checked={isEmergency}
              onChange={(e) => setIsEmergency(e.target.checked)}
            />
            ฉุกเฉิน
          </label>
          <button
            type="submit"
            disabled={budgetMutation.isPending}
            className="rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 sm:col-span-1"
          >
            + จัดสรร
          </button>
          <select
            aria-label="เชื่อมโยงข้อจำกัดเชิงนโยบาย (ไม่บังคับ)"
            value={budgetConstraintId}
            onChange={(e) => setBudgetConstraintId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-8"
          >
            <option value="">-- เชื่อมโยงข้อจำกัดเชิงนโยบายที่จะปลดล็อก (ไม่บังคับ) --</option>
            {data.constraints.map((c) => (
              <option key={c.id} value={c.id}>
                [{CONSTRAINT_LEVEL_LABELS[c.level]} • อ.{c.district}] {c.title}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            step={1}
            value={budgetTargetChildren || ''}
            onChange={(e) => setBudgetTargetChildren(Number(e.target.value) || 0)}
            placeholder="กลุ่มเป้าหมาย (จำนวนเด็ก)"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-4"
          />
        </form>

        <DataTable<EmergencyBudget>
          compact
          data={data.budgets}
          rowKey={(b) => b.id}
          searchPlaceholder="ค้นหารายการงบประมาณ หรืออำเภอ..."
          searchFilter={(b, q) =>
            [b.title, b.district, b.status, b.constraint?.title]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          columns={[
            {
              key: 'title',
              header: 'รายการงบประมาณ / ข้อจำกัดที่ปลดล็อก',
              cellClassName: 'text-xs',
              render: (b) => (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {b.isEmergency && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                        ฉุกเฉิน
                      </span>
                    )}
                    <span className="font-semibold text-slate-900">{b.title}</span>
                  </div>
                  {b.constraint && (
                    <div className="text-[11px] text-violet-700">
                      ปลดล็อกข้อจำกัด: {b.constraint.title}
                    </div>
                  )}
                  {(b.targetBeneficiaries ?? 0) > 0 && (
                    <div className="text-[11px] text-slate-500">
                      กลุ่มเป้าหมาย: {b.targetBeneficiaries} คน
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'district',
              header: 'อำเภอ',
              cellClassName: 'whitespace-nowrap text-xs text-slate-700',
              render: (b) => `อ.${b.district}`,
            },
            {
              key: 'allocated',
              header: 'วงเงินจัดสรร',
              cellClassName: 'whitespace-nowrap text-xs font-semibold text-slate-900',
              render: (b) => formatThb(b.allocatedAmount),
            },
            {
              key: 'disbursed',
              header: 'เบิกจ่ายแล้ว',
              cellClassName: 'whitespace-nowrap text-xs text-emerald-700 font-semibold',
              render: (b) => {
                const pct =
                  b.allocatedAmount > 0
                    ? Math.round((b.disbursedAmount / b.allocatedAmount) * 100)
                    : 0;
                return `${formatThb(b.disbursedAmount)} (${pct}%)`;
              },
            },
            {
              key: 'status',
              header: 'สถานะ / อนุมัติ',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap text-xs',
              render: (b) =>
                b.status !== 'DISBURSED' ? (
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                    <input
                      type="number"
                      min={b.disbursedAmount}
                      max={b.allocatedAmount}
                      step={1}
                      aria-label={`ยอดเบิกจ่าย ${b.title}`}
                      value={disburseDrafts[b.id] ?? String(b.disbursedAmount)}
                      onChange={(e) =>
                        setDisburseDrafts((prev) => ({
                          ...prev,
                          [b.id]: e.target.value,
                        }))
                      }
                      className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right text-[11px]"
                    />
                    <button
                      type="button"
                      disabled={updateBudgetMutation.isPending}
                      onClick={() => {
                        const raw = disburseDrafts[b.id] ?? String(b.disbursedAmount);
                        const amount = Number(raw);
                        if (raw.trim() === '' || Number.isNaN(amount)) {
                          toast.error('กรุณากรอกจำนวนเงินเบิกจ่ายให้ถูกต้อง');
                          return;
                        }
                        if (amount < 0) {
                          toast.error('ยอดเบิกจ่ายต้องไม่ติดลบ');
                          return;
                        }
                        if (amount < b.disbursedAmount) {
                          toast.error(
                            `ไม่สามารถปรับลดยอดเบิกจ่ายสะสมต่ำกว่า ${formatThb(b.disbursedAmount)} ได้`,
                          );
                          return;
                        }
                        if (amount > b.allocatedAmount) {
                          toast.error(
                            `ยอดเบิกจ่ายต้องไม่เกินวงเงินที่จัดสรร (${formatThb(b.allocatedAmount)})`,
                          );
                          return;
                        }
                        updateBudgetMutation.mutate({
                          id: b.id,
                          disbursedAmount: amount,
                          status:
                            amount >= b.allocatedAmount
                              ? 'DISBURSED'
                              : 'APPROVED',
                        });
                      }}
                      className="rounded-lg border border-teal-300 bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      บันทึกยอด
                    </button>
                    <button
                      type="button"
                      disabled={updateBudgetMutation.isPending}
                      onClick={() =>
                        updateBudgetMutation.mutate({
                          id: b.id,
                          status: 'DISBURSED',
                          disbursedAmount: b.allocatedAmount,
                        })
                      }
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      เบิกจ่ายครบ 100%
                    </button>
                  </div>
                ) : (
                  <span className="font-semibold text-emerald-700">เบิกจ่ายครบแล้ว</span>
                ),
            },
          ]}
        />
      </div>
    </div>
  );
}
