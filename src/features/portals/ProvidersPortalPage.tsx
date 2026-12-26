import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertOctagon, ClipboardList } from 'lucide-react';
import { ApiError, carePlansApi, districtApi } from '../../api/client';
import {
  DimensionBadge,
  PlanItemStatusBadge,
} from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_SEVERITY_LABELS,
  CONSTRAINT_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  getNextActionSummary,
  type CarePlanItem,
  type ConstraintSeverity,
  type Dimension,
  type PolicyConstraint,
  type RiskLevel,
} from '../../types/domain';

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
  };
}

export function ProvidersPortalPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [activeDim, setActiveDim] = useState<Dimension | 'ALL'>('ALL');
  const [onlyMine, setOnlyMine] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dimension, setDimension] = useState<Dimension>('HEALTH');
  const [severity, setSeverity] = useState<ConstraintSeverity>('HIGH');
  const [district, setDistrict] = useState(user?.district || 'เมืองอุบลราชธานี');
  const [reportedOk, setReportedOk] = useState(false);

  const { data: plans = [], isError: plansError, refetch: refetchPlans } = useQuery({
    queryKey: ['care-plans'],
    queryFn: carePlansApi.list,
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

  const allItems = useMemo<ProviderJosRow[]>(
    () =>
      plans.flatMap((p) =>
        p.items.map((item) => ({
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

  const filteredItems = useMemo(() => {
    let list =
      activeDim === 'ALL'
        ? allItems
        : allItems.filter((i) => i.dimension === activeDim);
    if (onlyMine) {
      list = list.filter((i) => i.owner?.id === user?.id);
    }
    return list;
  }, [allItems, activeDim, onlyMine, user?.id]);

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
      <div className="rounded-3xl bg-gradient-to-r from-sky-700 to-teal-700 p-6 text-white shadow-sm">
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

      {/* 1. Interdisciplinary JOS Table List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-sky-600" />
            <h2 className="text-base font-bold text-slate-900">
              1. รายการงานจัดบริการร่วม (JOS) แยกตามวิชาชีพ 4 มิติ
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOnlyMine((prev) => !prev)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                onlyMine
                  ? 'bg-amber-600 text-white'
                  : 'border border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              งานที่มอบหมายให้ฉัน ({myAssignedCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveDim('ALL')}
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
                onClick={() => setActiveDim(dim)}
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
        </div>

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
                return (
                  <div className="space-y-1.5">
                    <div
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium leading-snug ring-1 ring-inset ${next.toneClass}`}
                    >
                      {next.label}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      กำหนดส่ง: {formatThaiDate(item.dueDate)}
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
