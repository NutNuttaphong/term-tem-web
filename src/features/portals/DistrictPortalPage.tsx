import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Building2,
  Download,
  MapPinPlus,
  Megaphone,
  Printer,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { ApiError, districtApi } from '../../api/client';
import { DimensionBadge, ScoreBar } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  buildDistrictExecutiveCsv,
  triggerCsvDownload,
} from '../../utils/executive-report';
import {
  AREA_STATUS_LABELS,
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  formatThb,
  NEWS_CATEGORY_LABELS,
  type AreaStatus,
  type Dimension,
  type EmergencyBudget,
  type NewsCategory,
  type PolicyConstraint,
  type ProtectionArea,
  type ProtectionNews,
} from '../../types/domain';

export function DistrictPortalPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [areaCode, setAreaCode] = useState('');
  const [subdistrict, setSubdistrict] = useState('');
  const [district, setDistrict] = useState(user?.district || 'เมืองอุบลราชธานี');
  const [targetChildren, setTargetChildren] = useState(180);
  const [volunteerCount, setVolunteerCount] = useState(12);

  const [newsTitle, setNewsTitle] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('NEWS');
  const [newsDistrict, setNewsDistrict] = useState(
    user?.district || 'เมืองอุบลราชธานี',
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['district-overview'],
    queryFn: () => districtApi.overview(),
  });

  const createAreaMutation = useMutation({
    mutationFn: () =>
      districtApi.createArea({
        areaCode: areaCode.trim(),
        subdistrict: subdistrict.trim(),
        district: district.trim(),
        province: user?.province || 'อุบลราชธานี',
        status: 'ACTIVE',
        targetChildren,
        volunteerCount,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      queryClient.invalidateQueries({ queryKey: ['public-areas'] });
      setAreaCode('');
      setSubdistrict('');
      toast.success(`เปิดพื้นที่คุ้มครองเด็ก ต.${created.subdistrict} (${created.areaCode}) แล้ว`);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถเปิดพื้นที่คุ้มครองเด็กได้',
      );
    },
  });

  const updateAreaMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AreaStatus }) =>
      districtApi.updateArea(id, { status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      toast.success(
        `อัปเดตสถานะพื้นที่ ต.${updated.subdistrict} เป็น "${AREA_STATUS_LABELS[updated.status]}" แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสถานะพื้นที่ได้',
      );
    },
  });

  const updateNewsMutation = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) =>
      districtApi.updateNews(id, { published }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      queryClient.invalidateQueries({ queryKey: ['public-news'] });
      toast.success(
        updated.published
          ? `เปิดเผยแพร่ข่าว "${updated.title}" แล้ว`
          : `ซ่อนประกาศ "${updated.title}" จากหน้าสาธารณะแล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสถานะข่าวได้',
      );
    },
  });

  const constraintMutation = useMutation({
    mutationFn: ({
      id,
      level,
      status,
      resolutionNote,
    }: {
      id: string;
      level?: 'DISTRICT' | 'PROVINCE';
      status?: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
      resolutionNote?: string;
    }) => districtApi.updateConstraint(id, { level, status, resolutionNote }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      queryClient.invalidateQueries({ queryKey: ['province-overview'] });
      toast.success(
        vars.level === 'PROVINCE'
          ? 'ส่งต่อข้อจำกัดบริการเข้าสู่วาระคณะกรรมการจังหวัดแล้ว'
          : 'อัปเดตสถานะการแก้ไขข้อจำกัดบริการเรียบร้อยแล้ว',
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถอัปเดตสถานะข้อจำกัดบริการได้',
      );
    },
  });

  const createNewsMutation = useMutation({
    mutationFn: () =>
      districtApi.createNews({
        district: newsDistrict.trim(),
        category: newsCategory,
        dimension: 'ALL',
        title: newsTitle.trim(),
        content: newsContent.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      queryClient.invalidateQueries({ queryKey: ['public-news'] });
      setNewsTitle('');
      setNewsContent('');
      toast.success('เผยแพร่ข่าวสารการคุ้มครองเด็กสู่เครือข่ายและผู้ปกครองแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถเผยแพร่ข่าวสารได้',
      );
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
        กำลังโหลดข้อมูลวิเคราะห์ระดับท้องถิ่นและอำเภอ...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        <p>ไม่สามารถโหลดข้อมูลวิเคราะห์ระดับท้องถิ่นและอำเภอได้</p>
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

  const handleAreaSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (areaCode.trim().length < 2 || subdistrict.trim().length < 2) {
      toast.error('กรุณากรอกรหัสพื้นที่และชื่อตำบลอย่างน้อย 2 ตัวอักษร');
      return;
    }
    createAreaMutation.mutate();
  };

  const handleNewsSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (newsTitle.trim().length < 3 || newsContent.trim().length < 5) {
      toast.error('กรุณากรอกหัวข้ออย่างน้อย 3 ตัวอักษร และเนื้อหาอย่างน้อย 5 ตัวอักษร');
      return;
    }
    createNewsMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div className="tt-hero-gradient rounded-2xl border-b-4 border-[#E26A00] p-6 text-white tt-card-shadow">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
            ระบบที่ 4 • ผู้บริหารระดับ ท้องถิ่น อำเภอ (นายกฯ, นายอำเภอ, ผอ.รพ., สสอ.)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-3 py-0.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              Anonymized Analytics (PDPA Safe)
            </span>
            <button
              type="button"
              onClick={() => {
                const scopeLabel = user?.district
                  ? `อ.${user.district}`
                  : 'ทุกอำเภอในเครือข่าย';
                const csv = buildDistrictExecutiveCsv(data, scopeLabel);
                triggerCsvDownload(
                  csv,
                  `termtem-district-report-${new Date().toISOString().slice(0, 10)}.csv`,
                );
                toast.success('ส่งออกรายงานผู้บริหารระดับอำเภอ (Excel CSV) เรียบร้อยแล้ว');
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
              พิมพ์รายงาน (PDF)
            </button>
          </div>
        </div>
        <h1 className="mt-2 text-2xl font-bold">
          ศูนย์อำนวยการคุ้มครองเด็กระดับท้องถิ่นและอำเภอ
        </h1>
        <p className="mt-1 text-sm text-amber-50">
          ขยายพื้นที่คุ้มครองเด็ก • วิเคราะห์ปัญหาความต้องการ 4 มิติ • ประสานกำกับบริการ • นำเสนอข่าวสารคุ้มครองเด็ก
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">พื้นที่คุ้มครองเด็กที่เปิดใช้งาน</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {data.totals.activeOrExpandedAreas} / {data.totals.totalAreas}
          </p>
          <p className="mt-1 text-xs text-teal-700">
            อสม. ใช้งานจริง {data.totals.activeVolunteerAccounts ?? 0} คน (เป้าหมาย{' '}
            {data.totals.totalVolunteers} คน)
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">จำนวนเคสกลุ่มเปราะบาง (รวม)</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {data.totals.totalCases}
          </p>
          <p className="mt-1 text-xs text-rose-600">
            เร่งด่วน (วิกฤต/เสี่ยงสูง) {data.totals.urgentCases} เคส
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">ข้อจำกัดบริการที่รอแก้ไข</p>
          <p className="mt-1 text-3xl font-bold text-amber-600">
            {data.totals.openConstraints}
          </p>
          <p className="mt-1 text-xs text-slate-500">แก้ไขระดับอำเภอหรือส่งต่อจังหวัด</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <p className="text-xs text-slate-500">ข่าวสารและคลังความรู้ที่เผยแพร่</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">
            {data.totals.newsCount ?? data.news.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">ส่งตรงสู่ผู้ปกครองและชุมชน</p>
        </div>
      </div>

      {/* 1. Protection Area Expansion Table + 2. 4D Progress Summary */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <MapPinPlus className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-slate-900">
            1. ขยายพื้นที่คุ้มครองเด็ก และ 2. วิเคราะห์ปัญหาความต้องการรายตำบล
          </h2>
        </div>

        <form
          onSubmit={handleAreaSubmit}
          className="grid items-end gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 sm:grid-cols-12"
        >
          <label className="space-y-1 sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700">
              รหัสพื้นที่ *
            </span>
            <input
              required
              minLength={2}
              value={areaCode}
              onChange={(e) => setAreaCode(e.target.value)}
              placeholder="เช่น UBN-05"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700">
              ชื่อตำบลใหม่ *
            </span>
            <input
              required
              minLength={2}
              value={subdistrict}
              onChange={(e) => setSubdistrict(e.target.value)}
              placeholder="เช่น ต.แจระแม"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700">
              อำเภอ
            </span>
            <input
              required
              disabled={user?.role === 'LOCAL_EXECUTIVE'}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="อำเภอ"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-600"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700">
              เด็กเป้าหมาย (คน)
            </span>
            <input
              type="number"
              min={0}
              value={targetChildren}
              onChange={(e) => setTargetChildren(Number(e.target.value))}
              placeholder="เด็กเป้าหมาย"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-700">
              เป้าหมาย อสม. (คน)
            </span>
            <input
              type="number"
              min={0}
              value={volunteerCount}
              onChange={(e) => setVolunteerCount(Number(e.target.value))}
              placeholder="เป้าหมาย อสม."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <button
            type="submit"
            disabled={createAreaMutation.isPending}
            className="rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 sm:col-span-2"
          >
            + เปิดพื้นที่คุ้มครอง
          </button>
        </form>

        <DataTable<ProtectionArea>
          compact
          data={data.areaBreakdown}
          rowKey={(area) => area.id}
          searchPlaceholder="ค้นหารหัสพื้นที่ ตำบล หรืออำเภอ..."
          searchFilter={(area, q) =>
            [area.areaCode, area.subdistrict, area.district].some((v) =>
              v.toLowerCase().includes(q),
            )
          }
          columns={[
            {
              key: 'area',
              header: 'รหัส / ตำบล / อำเภอ',
              render: (area) => (
                <div className="text-xs">
                  <div className="font-semibold text-slate-900">
                    ต.{area.subdistrict}{' '}
                    <span className="font-mono text-teal-700">({area.areaCode})</span>
                  </div>
                  <div className="text-slate-500">อ.{area.district}</div>
                </div>
              ),
            },
            {
              key: 'coverage',
              header: 'เป้าหมาย / อสม. ใช้งานจริง',
              cellClassName: 'text-xs text-slate-700 whitespace-nowrap',
              render: (area) => (
                <div>
                  <div>เด็กเป้าหมาย {area.targetChildren} คน</div>
                  <div className="text-[11px] text-teal-700">
                    อสม. จริง {area.activeVolunteers ?? 0} / เป้า {area.volunteerCount} คน
                  </div>
                </div>
              ),
            },
            {
              key: 'cases',
              header: 'เคส (เร่งด่วน)',
              cellClassName: 'text-xs whitespace-nowrap',
              render: (area) => (
                <span>
                  <strong className="text-slate-900">{area.caseCount ?? 0}</strong>{' '}
                  <span className="text-rose-600">
                    ({area.urgentCount ?? 0} เร่งด่วน)
                  </span>
                </span>
              ),
            },
            {
              key: 'scores',
              header: 'คะแนนเฉลี่ย 4 มิติ (เรียน/สังคม/อาชีพ/สุขภาพ)',
              cellClassName: 'text-xs font-mono text-slate-600 whitespace-nowrap',
              render: (area) =>
                area.dimensionAverages
                  ? `${area.dimensionAverages.education} / ${area.dimensionAverages.social} / ${area.dimensionAverages.livelihood} / ${area.dimensionAverages.health}`
                  : '-',
            },
            {
              key: 'status',
              header: 'สถานะขยายพื้นที่',
              render: (area) => (
                <select
                  aria-label={`สถานะพื้นที่ ${area.subdistrict}`}
                  value={area.status}
                  onChange={(e) =>
                    updateAreaMutation.mutate({
                      id: area.id,
                      status: e.target.value as AreaStatus,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                >
                  {(Object.keys(AREA_STATUS_LABELS) as AreaStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {AREA_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              ),
            },
          ]}
        />
      </div>

      {/* 3. Service Governance Progress + Constraints Table List */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">
              3. ประสานกำกับความคืบหน้าการจัดบริการ 4 มิติ และข้อจำกัดพื้นที่
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.dimensionProgress.map((dp) => (
              <ScoreBar
                key={dp.dimension}
                label={`${DIMENSION_META[dp.dimension].shortLabel} (${dp.done}/${dp.total})`}
                score={dp.rate}
                colorClass={DIMENSION_META[dp.dimension].colorClass}
              />
            ))}
          </div>

          {data.outcomeComparison &&
            (data.outcomeComparison.evaluatedCasesCount > 0 ||
              data.outcomeComparison.multiAssessmentCount > 0) && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800">
                    ผลสัมฤทธิ์ 4 มิติในพื้นที่ (รอบแรก vs. ล่าสุด — เฉพาะกลุ่มประเมินซ้ำ ≥ 2 ครั้ง)
                  </span>
                  <span className="text-slate-500">
                    ประเมินซ้ำแล้ว {data.outcomeComparison.multiAssessmentCount} เคส
                    {(data.outcomeComparison.graduatedClosedCount ?? 0) > 0 &&
                      ` (รวมเคสปิดสำเร็จ ${data.outcomeComparison.graduatedClosedCount} เคส)`}{' '}
                    • คะแนนดีขึ้น{' '}
                    <strong className="text-emerald-700">
                      {data.outcomeComparison.improvedCasesCount}
                    </strong>{' '}
                    เคส • ความเสี่ยงลดลง{' '}
                    <strong className="text-sky-700">
                      {data.outcomeComparison.riskReducedCount}
                    </strong>{' '}
                    เคส
                  </span>
                </div>
                {data.outcomeComparison.multiAssessmentCount === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">
                    ยังไม่มีเคสที่ได้รับการประเมินซ้ำครบ 2 รอบขึ้นไปในพื้นที่นี้ (มีเคสประเมินรอบแรกแล้ว {data.outcomeComparison.evaluatedCasesCount} เคส)
                  </div>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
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
                          className="rounded-xl bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div className="font-medium text-slate-600">
                            {DIMENSION_META[dimKey].shortLabel}
                          </div>
                          <div className="mt-1 flex items-baseline gap-1.5">
                            <span className="text-slate-400">{base}</span>
                            <span className="text-slate-300">→</span>
                            <span className="text-base font-bold text-slate-900">
                              {curr}
                            </span>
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
        </div>

        <DataTable<PolicyConstraint>
          compact
          data={data.constraints}
          rowKey={(c) => c.id}
          searchPlaceholder="ค้นหาข้อจำกัดบริการ อำเภอ หรือระดับ..."
          searchFilter={(c, q) =>
            [c.title, c.description, c.district, c.level, c.status].some((v) =>
              v.toLowerCase().includes(q),
            )
          }
          columns={[
            {
              key: 'dim',
              header: 'มิติ / อำเภอ',
              render: (c) => (
                <div className="space-y-1 text-xs">
                  <DimensionBadge dimension={c.dimension} />
                  <div className="text-slate-600">อ.{c.district}</div>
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
              key: 'level',
              header: 'ระดับ / สถานะ',
              cellClassName: 'whitespace-nowrap text-xs font-semibold text-slate-700',
              render: (c) =>
                `${CONSTRAINT_LEVEL_LABELS[c.level]} • ${CONSTRAINT_STATUS_LABELS[c.status]}`,
            },
            {
              key: 'actions',
              header: 'สั่งการกำกับ',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (c) =>
                c.status !== 'RESOLVED' ? (
                  c.level === 'PROVINCE' && user?.role === 'LOCAL_EXECUTIVE' ? (
                    <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200">
                      รอระดับจังหวัดพิจารณา
                    </span>
                  ) : (
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          constraintMutation.mutate({
                            id: c.id,
                            status: 'RESOLVED',
                            resolutionNote:
                              'ผู้บริหารท้องถิ่นอนุมัติแก้ไขในระดับอำเภอแล้ว',
                          })
                        }
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        แก้ไขแล้ว
                      </button>
                      {c.level !== 'PROVINCE' && (
                        <button
                          type="button"
                          onClick={() =>
                            constraintMutation.mutate({
                              id: c.id,
                              level: 'PROVINCE',
                              status: 'IN_REVIEW',
                              resolutionNote: 'ส่งต่อคณะกรรมการจังหวัด (ระบบ 5)',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
                        >
                          ส่งต่อจังหวัด
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )
                ) : (
                  <span className="text-xs font-medium text-emerald-700">ดำเนินการแล้ว</span>
                ),
            },
          ]}
        />
      </div>

      {/* 4. Child Protection News Table List */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-slate-900">
            4. นำเสนอข่าวสารการคุ้มครองเด็ก (ส่งตรงถึงชุมชนและระบบผู้ปกครอง)
          </h2>
        </div>

        <form
          onSubmit={handleNewsSubmit}
          className="grid gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-12"
        >
          <select
            value={newsCategory}
            onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          >
            <option value="NEWS">ข่าวประชาสัมพันธ์</option>
            <option value="ALERT">ประกาศเฝ้าระวัง</option>
            <option value="LITERACY">สื่อความรอบรู้</option>
          </select>
          <input
            disabled={user?.role === 'LOCAL_EXECUTIVE'}
            value={newsDistrict}
            onChange={(e) => setNewsDistrict(e.target.value)}
            placeholder="พื้นที่เป้าหมาย"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-600 sm:col-span-2"
          />
          <input
            required
            minLength={3}
            value={newsTitle}
            onChange={(e) => setNewsTitle(e.target.value)}
            placeholder="หัวข้อข่าวสารการคุ้มครองเด็ก *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-6"
          />
          <button
            type="submit"
            disabled={createNewsMutation.isPending}
            className="rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 sm:col-span-2"
          >
            + เผยแพร่ข่าว
          </button>
          <input
            required
            minLength={5}
            value={newsContent}
            onChange={(e) => setNewsContent(e.target.value)}
            placeholder="รายละเอียดสิทธิสวัสดิการ กิจกรรม หรือช่องทางติดต่อ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-12"
          />
        </form>

        <DataTable<ProtectionNews>
          compact
          data={data.news}
          rowKey={(item) => item.id}
          searchPlaceholder="ค้นหาข่าวสารหรือพื้นที่..."
          searchFilter={(item, q) =>
            [item.title, item.content, item.district, item.category].some((v) =>
              v.toLowerCase().includes(q),
            )
          }
          columns={[
            {
              key: 'cat',
              header: 'หมวดหมู่',
              cellClassName: 'whitespace-nowrap',
              render: (item) => (
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                  {NEWS_CATEGORY_LABELS[item.category]}
                </span>
              ),
            },
            {
              key: 'title',
              header: 'หัวข้อ / เนื้อหา',
              cellClassName: 'text-xs',
              render: (item) => (
                <div>
                  <div className="font-semibold text-slate-900">{item.title}</div>
                  <div className="mt-0.5 line-clamp-2 text-slate-600">{item.content}</div>
                </div>
              ),
            },
            {
              key: 'district',
              header: 'พื้นที่ / วันที่เผยแพร่',
              cellClassName: 'whitespace-nowrap text-xs text-slate-500',
              render: (item) => (
                <div>
                  <div className="font-medium text-slate-800">{item.district}</div>
                  <div>{formatThaiDate(item.publishedAt)}</div>
                </div>
              ),
            },
            {
              key: 'published',
              header: 'การเผยแพร่',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (item) => {
                const canToggle =
                  user?.role !== 'LOCAL_EXECUTIVE' ||
                  item.district === user.district;
                return (
                  <div className="inline-flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        item.published
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.published ? 'เผยแพร่อยู่' : 'ซ่อนประกาศ'}
                    </span>
                    {canToggle && (
                      <button
                        type="button"
                        disabled={updateNewsMutation.isPending}
                        onClick={() =>
                          updateNewsMutation.mutate({
                            id: item.id,
                            published: !item.published,
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        {item.published ? 'ซ่อน' : 'เผยแพร่'}
                      </button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </div>

      {/* 5. District Emergency Budgets Allocated from Province (BA-W2) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">
              5. งบประมาณและกองทุนฉุกเฉินที่จังหวัดจัดสรรให้พื้นที่
            </h2>
          </div>
          <div className="text-xs text-slate-600">
            เบิกจ่ายสะสม{' '}
            <strong className="text-emerald-700">
              {formatThb(data.totals.disbursedBudget ?? 0)}
            </strong>{' '}
            / จัดสรร{' '}
            <strong className="text-slate-900">
              {formatThb(data.totals.allocatedBudget ?? 0)}
            </strong>
          </div>
        </div>

        <DataTable<EmergencyBudget>
          compact
          data={data.budgets ?? []}
          rowKey={(b) => b.id}
          emptyMessage="ยังไม่มีรายการงบประมาณที่จัดสรรให้พื้นที่นี้"
          columns={[
            {
              key: 'title',
              header: 'รายการงบประมาณ / ยุทธศาสตร์อ้างอิง',
              cellClassName: 'text-xs',
              render: (b) => (
                <div>
                  <div className="font-semibold text-slate-900">{b.title}</div>
                  {b.policy && (
                    <div className="text-[11px] text-slate-500">
                      พ.ศ. {b.policy.fiscalYear} • {b.policy.title}
                    </div>
                  )}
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
              header: 'อำเภอเป้าหมาย',
              cellClassName: 'whitespace-nowrap text-xs font-medium text-slate-700',
              render: (b) => `อ.${b.district}`,
            },
            {
              key: 'amount',
              header: 'เบิกจ่าย / จัดสรร',
              cellClassName: 'whitespace-nowrap text-xs',
              render: (b) => {
                const pct =
                  b.allocatedAmount > 0
                    ? Math.round((b.disbursedAmount / b.allocatedAmount) * 100)
                    : 0;
                return (
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-800">
                      {formatThb(b.disbursedAmount)} / {formatThb(b.allocatedAmount)} ({pct}%)
                    </div>
                    <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: 'สถานะงบ',
              cellClassName: 'whitespace-nowrap text-xs font-semibold',
              render: (b) => (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                    b.status === 'DISBURSED'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {b.status === 'DISBURSED' ? 'เบิกจ่ายครบแล้ว' : 'อนุมัติแล้ว'}
                </span>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
