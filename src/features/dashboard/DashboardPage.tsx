import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  HeartHandshake,
  Search,
  Users,
} from 'lucide-react';
import { dashboardApi } from '../../api/client';
import { RiskBadge, ScoreBar } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { FourDimensionRadar } from '../../components/FourDimensionRadar';
import { useAuth } from '../../stores/auth-context';
import {
  calculateNormalizedPercentages,
  DIMENSION_META,
  formatThaiDate,
  RISK_LABELS,
  type DashboardSummary,
  type RiskLevel,
} from '../../types/domain';

type UrgentCaseRow = DashboardSummary['urgentCases'][number];

export function DashboardPage() {
  const { user } = useAuth();
  const [urgentSearchInput, setUrgentSearchInput] = useState('');
  const canExportPii =
    user?.role === 'ADMIN' || user?.role === 'CASE_WORKER';
  const scopeLabel =
    user?.role === 'VOLUNTEER'
      ? `เขตพื้นที่ ${user.areaCode}`
      : user?.role === 'CASE_WORKER' && user.province
        ? `จ.${user.province}`
        : 'ค่าเฉลี่ยทั้งระบบ';
  const [urgentSearch, setUrgentSearch] = useState('');
  const [urgentRiskFilter, setUrgentRiskFilter] = useState<
    'CRITICAL' | 'HIGH' | ''
  >('');
  const [urgentPage, setUrgentPage] = useState(1);
  const [urgentPageSize, setUrgentPageSize] = useState(10);

  useEffect(() => {
    const timer = setTimeout(() => {
      setUrgentSearch(urgentSearchInput.trim());
      setUrgentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [urgentSearchInput]);

  useEffect(() => {
    setUrgentPage(1);
  }, [urgentRiskFilter, urgentPageSize]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: dashboardApi.summary,
  });

  const { data: urgentPaged, isFetching: urgentFetching } = useQuery({
    queryKey: [
      'dashboard-urgent-cases',
      urgentSearch,
      urgentRiskFilter,
      urgentPage,
      urgentPageSize,
    ],
    queryFn: () =>
      dashboardApi.urgentCases({
        q: urgentSearch || undefined,
        riskLevel: urgentRiskFilter,
        page: urgentPage,
        pageSize: urgentPageSize,
      }),
    placeholderData: (prev) => prev,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        <p>ไม่สามารถโหลดข้อมูล Dashboard ได้ กรุณาลองใหม่อีกครั้ง</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-full bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700"
        >
          ลองโหลดใหม่
        </button>
      </div>
    );
  }

  const unassessedCount = data.totals.unassessedCases ?? 0;
  const monitoringCount = data.totals.monitoringCases ?? 0;
  const closedCount = data.totals.closedCases ?? 0;
  const totalBreakdownParts = [`กำลังช่วยเหลือ ${data.totals.activeCases}`];
  if (monitoringCount > 0) totalBreakdownParts.push(`ติดตาม ${monitoringCount}`);
  if (unassessedCount > 0) totalBreakdownParts.push(`รอประเมิน ${unassessedCount}`);
  if (closedCount > 0) totalBreakdownParts.push(`ปิดเคส ${closedCount}`);

  const kpis = [
    {
      label: 'เคสกลุ่มเปราะบางทั้งหมด',
      value: data.totals.beneficiaries,
      sub: `${totalBreakdownParts.join(' • ')} เคส`,
      icon: Users,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'เคสเร่งด่วน (วิกฤต/เสี่ยงสูง)',
      value: data.totals.criticalAndHigh,
      sub: `วิกฤต ${data.riskCounts.CRITICAL} • เสี่ยงสูง ${data.riskCounts.HIGH}`,
      icon: AlertTriangle,
      tone: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'ความคืบหน้าแผนรายปี',
      value: `${data.totals.planCompletionRate}%`,
      sub: `สำเร็จ ${data.totals.donePlanItems} / ${data.totals.totalPlanItems} กิจกรรม`,
      icon: ClipboardCheck,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'เคสสถานะปกติ / เฝ้าระวัง',
      value: data.riskCounts.LOW + data.riskCounts.MEDIUM,
      sub: `ปกติ ${data.riskCounts.LOW} • เฝ้าระวัง ${data.riskCounts.MEDIUM}`,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-700',
    },
  ];

  const riskOrder: RiskLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const riskShares = calculateNormalizedPercentages([
    ...riskOrder.map((lvl) => data.riskCounts[lvl]),
    unassessedCount,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ภาพรวมคุณภาพชีวิต 4 มิติ
          </h1>
          <p className="text-sm text-slate-500">
            สรุปสถานการณ์กลุ่มเปราะบางและการดำเนินงานแผนพัฒนาคุณภาพชีวิตรายปี
          </p>
        </div>
        <Link
          to="/cases"
          className="inline-flex items-center gap-2 rounded-full bg-[#29977B] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#008D59]"
        >
          <HeartHandshake className="h-4 w-4" />
          จัดการทะเบียนเคส
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="tt-card-shadow rounded-2xl border border-[#E5E7EB] bg-white p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {kpi.value}
                  </p>
                </div>
                <div className={`rounded-xl p-2.5 ${kpi.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* 4-Dimension Average & Risk Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="text-base font-bold text-slate-900">
            คะแนนคุณภาพชีวิตเฉลี่ยแยก 4 มิติ
          </h2>
          <p className="mb-5 text-xs text-slate-500">
            คำนวณจากแบบประเมินภาวะคุกคามล่าสุดของแต่ละเคส (0–100 คะแนน)
          </p>

          <div className="grid items-center gap-6 md:grid-cols-12">
            <div className="md:col-span-5">
              <FourDimensionRadar
                current={data.dimensionAverages}
                currentLabel={scopeLabel}
              />
            </div>
            <div className="space-y-4 md:col-span-7">
              <ScoreBar
                label={DIMENSION_META.EDUCATION.label}
                score={data.dimensionAverages.education}
                colorClass={DIMENSION_META.EDUCATION.colorClass}
              />
              <ScoreBar
                label={DIMENSION_META.SOCIAL.label}
                score={data.dimensionAverages.social}
                colorClass={DIMENSION_META.SOCIAL.colorClass}
              />
              <ScoreBar
                label={DIMENSION_META.LIVELIHOOD.label}
                score={data.dimensionAverages.livelihood}
                colorClass={DIMENSION_META.LIVELIHOOD.colorClass}
              />
              <ScoreBar
                label={DIMENSION_META.HEALTH.label}
                score={data.dimensionAverages.health}
                colorClass={DIMENSION_META.HEALTH.colorClass}
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-base font-bold text-slate-900">
            สัดส่วนระดับความเสี่ยงในพื้นที่
          </h2>
          <p className="mb-5 text-xs text-slate-500">
            จัดลำดับความเร่งด่วนในการส่งต่อและคุ้มครองเด็ก
          </p>

          <div className="space-y-3.5">
            {riskOrder.map((level, idx) => {
              const count = data.riskCounts[level];
              const pct = riskShares[idx] ?? 0;
              return (
                <div
                  key={level}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <RiskBadge level={level} />
                    <span className="text-xs text-slate-500">
                      {RISK_LABELS[level]}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-bold text-slate-900">
                      {count} เคส
                    </span>
                    <span className="ml-2 text-xs text-slate-500">({pct}%)</span>
                  </div>
                </div>
              );
            })}
            {unassessedCount > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-sky-200/70 bg-sky-50/70 px-4 py-3">
                <div className="flex items-center gap-3">
                  <RiskBadge level="MEDIUM" assessed={false} />
                  <span className="text-xs text-sky-800">ยังไม่เคยประเมิน 4 มิติ</span>
                </div>
                <div className="text-right">
                  <span className="text-base font-bold text-sky-900">
                    {unassessedCount} เคส
                  </span>
                  <span className="ml-2 text-xs text-sky-700">
                    ({riskShares[riskOrder.length] ?? 0}%)
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Urgent Cases Table List with Server-side Pagination */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              เคสเร่งด่วนที่ต้องติดตามใกล้ชิด
            </h2>
            <p className="text-xs text-slate-500">
              แสดงเคสระดับวิกฤตและเสี่ยงสูงที่ยังเปิดการช่วยเหลืออยู่ (รองรับการค้นหา กรอง และแบ่งหน้าฝั่งเซิร์ฟเวอร์)
            </p>
          </div>
          <Link
            to="/cases"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#008D59] hover:underline"
          >
            ดูทะเบียนเคสทั้งหมด
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <DataTable<UrgentCaseRow>
          compact
          verticalAlign="middle"
          hidePagination
          data={urgentPaged?.items ?? data.urgentCases}
          rowKey={(item) => item.id}
          exportFilename={canExportPii ? 'termtem-urgent-cases' : undefined}
          emptyMessage="ไม่มีเคสระดับวิกฤตหรือเสี่ยงสูงตามเงื่อนไขที่เลือก"
          toolbarExtra={
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={urgentSearchInput}
                  onChange={(e) => setUrgentSearchInput(e.target.value)}
                  placeholder="ค้นหารหัสเคส ชื่อเด็ก ชื่อเล่น หรือพื้นที่..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-[#29977B] focus:outline-none"
                />
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setUrgentRiskFilter('')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    urgentRiskFilter === ''
                      ? 'bg-[#29977B] text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  ทั้งหมด ({data.totals.criticalAndHigh})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentRiskFilter('CRITICAL')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    urgentRiskFilter === 'CRITICAL'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  วิกฤต ({data.riskCounts.CRITICAL})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentRiskFilter('HIGH')}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    urgentRiskFilter === 'HIGH'
                      ? 'bg-[#E26A00] text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  เสี่ยงสูง ({data.riskCounts.HIGH})
                </button>
              </div>
              {urgentFetching && (
                <span className="text-[11px] text-slate-400">กำลังโหลด...</span>
              )}
            </div>
          }
          columns={[
            {
              key: 'code',
              header: 'รหัสเคส',
              cellClassName:
                'w-[130px] whitespace-nowrap font-mono text-xs font-bold text-[#008D59]',
              sortValue: (item) => item.caseCode,
              csvValue: (item) => item.caseCode,
              render: (item) => (
                <Link
                  to={`/cases/${item.id}`}
                  state={{ from: '/dashboard' }}
                  className="hover:underline"
                >
                  {item.caseCode}
                </Link>
              ),
            },
            {
              key: 'name',
              header: 'เด็ก / เยาวชน',
              cellClassName: 'min-w-[180px]',
              sortValue: (item) => item.fullName,
              csvValue: (item) =>
                item.nickname ? `${item.fullName} (${item.nickname})` : item.fullName,
              render: (item) => (
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    {item.fullName}
                  </div>
                  {item.nickname && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      ชื่อเล่น: {item.nickname}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'area',
              header: 'พื้นที่',
              cellClassName: 'min-w-[150px] text-xs whitespace-nowrap',
              sortValue: (item) => item.district,
              csvValue: (item) => `อ.${item.district} จ.${item.province}`,
              render: (item) => (
                <div>
                  <div className="font-medium text-slate-700">
                    อ.{item.district}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    จ.{item.province}
                  </div>
                </div>
              ),
            },
            {
              key: 'assessedAt',
              header: 'ประเมินล่าสุด',
              cellClassName: 'w-[120px] text-xs whitespace-nowrap text-slate-600',
              sortValue: (item) => item.latestAssessment?.assessedAt ?? '',
              csvValue: (item) => formatThaiDate(item.latestAssessment?.assessedAt),
              render: (item) => (
                <span>{formatThaiDate(item.latestAssessment?.assessedAt)}</span>
              ),
            },
            {
              key: 'risk',
              header: 'ระดับความเสี่ยง',
              cellClassName: 'w-[130px] whitespace-nowrap',
              sortValue: (item) => item.riskLevel,
              csvValue: (item) => RISK_LABELS[item.riskLevel],
              render: (item) => <RiskBadge level={item.riskLevel} />,
            },
            {
              key: 'action',
              header: 'จัดการ',
              headerClassName: 'w-[115px] text-right',
              cellClassName: 'w-[115px] text-right whitespace-nowrap',
              render: (item) => (
                <Link
                  to={`/cases/${item.id}`}
                  state={{ from: '/dashboard' }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#29977B] hover:bg-[#29977B] hover:text-white"
                >
                  เปิดแฟ้ม 360°
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              ),
            },
          ]}
          footer={
            urgentPaged?.meta ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    แสดง{' '}
                    <strong className="text-slate-900">
                      {urgentPaged.items.length === 0
                        ? 0
                        : (urgentPaged.meta.page - 1) *
                            urgentPaged.meta.pageSize +
                          1}
                      –
                      {(urgentPaged.meta.page - 1) * urgentPaged.meta.pageSize +
                        urgentPaged.items.length}
                    </strong>{' '}
                    จาก{' '}
                    <strong className="text-slate-900">
                      {urgentPaged.meta.total}
                    </strong>{' '}
                    เคสเร่งด่วน
                  </span>
                  <span className="text-slate-300">|</span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>แสดงต่อหน้า</span>
                    <select
                      aria-label="จำนวนเคสเร่งด่วนต่อหน้า"
                      value={urgentPageSize}
                      onChange={(e) =>
                        setUrgentPageSize(Number(e.target.value))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={urgentPaged.meta.page <= 1}
                    onClick={() => setUrgentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    ก่อนหน้า
                  </button>
                  <span className="px-2 font-medium text-slate-700">
                    หน้า {urgentPaged.meta.page} / {urgentPaged.meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={
                      urgentPaged.meta.page >= urgentPaged.meta.totalPages
                    }
                    onClick={() =>
                      setUrgentPage((p) =>
                        Math.min(urgentPaged.meta.totalPages, p + 1),
                      )
                    }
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
      </div>
    </div>
  );
}
