import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Building2,
  MapPinPlus,
  Megaphone,
  ShieldCheck,
} from 'lucide-react';
import { ApiError, districtApi } from '../../api/client';
import { DimensionBadge, ScoreBar } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  AREA_STATUS_LABELS,
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  NEWS_CATEGORY_LABELS,
  type AreaStatus,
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
      <div className="rounded-3xl bg-gradient-to-r from-amber-600 to-orange-600 p-6 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
            ระบบที่ 4 • ผู้บริหารระดับ ท้องถิ่น อำเภอ (นายกฯ, นายอำเภอ, ผอ.รพ., สสอ.)
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-3 py-0.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            Anonymized Analytics (PDPA Safe)
          </span>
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
            อาสาสมัครในเครือข่าย {data.totals.totalVolunteers} คน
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
          <p className="mt-1 text-3xl font-bold text-slate-900">{data.news.length}</p>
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
          className="grid gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 sm:grid-cols-12"
        >
          <input
            required
            minLength={2}
            value={areaCode}
            onChange={(e) => setAreaCode(e.target.value)}
            placeholder="รหัส เช่น UBN-05"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            required
            minLength={2}
            value={subdistrict}
            onChange={(e) => setSubdistrict(e.target.value)}
            placeholder="ชื่อตำบลใหม่ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          />
          <input
            required
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            placeholder="อำเภอ"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            type="number"
            min={0}
            value={targetChildren}
            onChange={(e) => setTargetChildren(Number(e.target.value))}
            placeholder="เด็กเป้าหมาย"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-1"
          />
          <input
            type="number"
            min={0}
            value={volunteerCount}
            onChange={(e) => setVolunteerCount(Number(e.target.value))}
            placeholder="อสม."
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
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
              header: 'กลุ่มเป้าหมาย / เครือข่าย อสม.',
              cellClassName: 'text-xs text-slate-700 whitespace-nowrap',
              render: (area) =>
                `เด็ก ${area.targetChildren} คน • อสม. ${area.volunteerCount} คน`,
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
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        constraintMutation.mutate({
                          id: c.id,
                          status: 'RESOLVED',
                          resolutionNote: 'ผู้บริหารท้องถิ่นอนุมัติแก้ไขในระดับอำเภอแล้ว',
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
            value={newsDistrict}
            onChange={(e) => setNewsDistrict(e.target.value)}
            placeholder="พื้นที่เป้าหมาย"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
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
          ]}
        />
      </div>
    </div>
  );
}
