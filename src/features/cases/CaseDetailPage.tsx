import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  ClipboardPlus,
  FilePlus2,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  beneficiariesApi,
  carePlansApi,
  usersApi,
  ApiError,
} from '../../api/client';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  CaseStatusBadge,
  DimensionBadge,
  PlanItemStatusBadge,
  RiskBadge,
  ScoreBar,
} from '../../components/Badges';
import { FourDimensionRadar } from '../../components/FourDimensionRadar';
import {
  CARE_PLAN_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  getNextActionSummary,
  ROLE_LABELS,
  type CarePlanItem,
  type CarePlanItemStatus,
  type CaseStatus,
  type Dimension,
  type RiskLevel,
} from '../../types/domain';

interface ItemDraft {
  status: CarePlanItemStatus;
  ownerId: string;
  dueDate: string;
  progressNote: string;
}

export function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planTitle, setPlanTitle] = useState('แผนพัฒนาคุณภาพชีวิตรายปี 2569');
  const [goalDimension, setGoalDimension] = useState<Dimension>('EDUCATION');
  const [goalTitle, setGoalTitle] = useState('');
  const [actionDetail, setActionDetail] = useState('');
  const [goalDueDate, setGoalDueDate] = useState('');
  const [goalOwnerId, setGoalOwnerId] = useState('');

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemDraft, setItemDraft] = useState<ItemDraft>({
    status: 'TODO',
    ownerId: '',
    dueDate: '',
    progressNote: '',
  });

  const [showCaseEdit, setShowCaseEdit] = useState(false);
  const [caseDraft, setCaseDraft] = useState<{
    status: CaseStatus;
    riskLevel: RiskLevel;
    guardianName: string;
    guardianPhone: string;
    guardianUserId: string;
    summary: string;
  }>({
    status: 'ACTIVE',
    riskLevel: 'MEDIUM',
    guardianName: '',
    guardianPhone: '',
    guardianUserId: '',
    summary: '',
  });

  const canAssess =
    user?.role === 'ADMIN' ||
    user?.role === 'CASE_WORKER' ||
    user?.role === 'VOLUNTEER';
  const canCreatePlan =
    user?.role === 'ADMIN' || user?.role === 'CASE_WORKER';
  const originFrom = (location.state as { from?: string } | null)?.from;
  const fallbackBackRoute =
    user?.role === 'GUARDIAN' ? '/portal/family' : '/cases';
  const backRoute = originFrom || fallbackBackRoute;

  const handleBack = () => {
    if (originFrom) {
      navigate(originFrom);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackBackRoute);
    }
  };

  const { data: detail, isLoading, error } = useQuery({
    queryKey: ['beneficiary', id],
    queryFn: () => beneficiariesApi.detail(id!),
    enabled: Boolean(id),
    retry: false,
  });

  const { data: assignees = [] } = useQuery({
    queryKey: ['assignees'],
    queryFn: usersApi.assignees,
    enabled: canAssess,
    staleTime: 60_000,
  });

  const { data: guardians = [] } = useQuery({
    queryKey: ['guardians'],
    queryFn: usersApi.guardians,
    enabled: canCreatePlan,
    staleTime: 60_000,
  });

  const updateCaseMutation = useMutation({
    mutationFn: () =>
      beneficiariesApi.update(id!, {
        status: caseDraft.status,
        riskLevel: caseDraft.riskLevel,
        guardianName: caseDraft.guardianName,
        guardianPhone: caseDraft.guardianPhone,
        guardianUserId: caseDraft.guardianUserId,
        summary: caseDraft.summary,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      setShowCaseEdit(false);
      toast.success('บันทึกการแก้ไขข้อมูลและสถานะเคสเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถแก้ไขข้อมูลเคสได้',
      );
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string;
      payload: {
        status?: CarePlanItemStatus;
        progressNote?: string;
        ownerId?: string;
        dueDate?: string | null;
      };
    }) => carePlansApi.updateItem(itemId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['care-plans'] });
      setEditingItemId(null);
      toast.success('บันทึกการมอบหมายและอัปเดตสถานะกิจกรรมเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตกิจกรรมได้',
      );
    },
  });

  const createPlanMutation = useMutation({
    mutationFn: () =>
      carePlansApi.create(id!, {
        fiscalYear: 2569,
        title: planTitle,
        items: [
          {
            dimension: goalDimension,
            goalTitle,
            actionDetail: actionDetail || undefined,
            dueDate: goalDueDate || undefined,
            ownerId: goalOwnerId || undefined,
          },
        ],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['care-plans'] });
      setShowPlanForm(false);
      setGoalTitle('');
      setActionDetail('');
      setGoalDueDate('');
      setGoalOwnerId('');
      toast.success('สร้างแผนพัฒนาคุณภาพชีวิตและมอบหมายผู้รับผิดชอบแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถสร้างแผนพัฒนาได้',
      );
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
        กำลังโหลดแฟ้มประวัติเคส 360°...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <h2 className="text-base font-bold text-rose-900">
          ไม่สามารถเข้าถึงแฟ้มประวัติเคสนี้ได้
        </h2>
        <p className="mt-2 text-sm text-rose-700">
          {error instanceof ApiError
            ? error.message
            : 'ไม่พบข้อมูลเคสหรือคุณไม่มีสิทธิ์เข้าถึงเคสนอกเขตพื้นที่รับผิดชอบ'}
        </p>
        <button
          type="button"
          onClick={handleBack}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้าก่อนหน้า
        </button>
      </div>
    );
  }

  const latestAssessment = detail.assessments?.[0];
  const previousAssessment = detail.assessments?.[1];

  const handlePlanSubmit = (e: FormEvent) => {
    e.preventDefault();
    createPlanMutation.mutate();
  };

  const openEditor = (item: CarePlanItem) => {
    setEditingItemId(item.id);
    setItemDraft({
      status: item.status,
      ownerId: item.owner?.id || '',
      dueDate: item.dueDate ? item.dueDate.slice(0, 10) : '',
      progressNote: item.progressNote || '',
    });
  };

  const openCaseEditor = () => {
    setCaseDraft({
      status: detail.status,
      riskLevel: detail.riskLevel,
      guardianName: detail.guardianName,
      guardianPhone: detail.guardianPhone,
      guardianUserId: detail.guardianUserId || '',
      summary: detail.summary || '',
    });
    setShowCaseEdit(true);
  };

  const handleCaseEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateCaseMutation.mutate();
  };

  const handleSaveItem = (e: FormEvent, itemId: string) => {
    e.preventDefault();
    updateItemMutation.mutate({
      itemId,
      payload: {
        status: itemDraft.status,
        ownerId: itemDraft.ownerId,
        dueDate: itemDraft.dueDate || null,
        progressNote: itemDraft.progressNote,
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="ย้อนกลับหน้าก่อนหน้า"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-teal-700">
                {detail.caseCode}
              </span>
              <RiskBadge level={detail.riskLevel} />
              <CaseStatusBadge status={detail.status} />
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {detail.fullName}{' '}
              {detail.nickname && (
                <span className="text-base font-normal text-slate-500">
                  ({detail.nickname})
                </span>
              )}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canAssess && (
            <Link
              to={`/cases/${detail.id}/assess`}
              state={{ from: `/cases/${detail.id}`, parentFrom: backRoute }}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <ClipboardPlus className="h-4 w-4" />
              บันทึกแบบประเมิน 4 มิติ
            </Link>
          )}
          {canCreatePlan && (
            <>
              <button
                type="button"
                onClick={() =>
                  showCaseEdit ? setShowCaseEdit(false) : openCaseEditor()
                }
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4" />
                {showCaseEdit ? 'ปิดหน้าต่างแก้ไขเคส' : 'แก้ไข / เปลี่ยนสถานะเคส'}
              </button>
              <button
                type="button"
                onClick={() => setShowPlanForm((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100"
              >
                <FilePlus2 className="h-4 w-4" />
                เพิ่มแผนพัฒนาคุณภาพชีวิต
              </button>
            </>
          )}
        </div>
      </div>

      {/* Edit / Close Case Form */}
      {showCaseEdit && canCreatePlan && (
        <form
          onSubmit={handleCaseEditSubmit}
          className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6"
        >
          <h3 className="mb-4 text-base font-bold text-slate-900">
            แก้ไขข้อมูลผู้ปกครอง เชื่อมโยงบัญชีครอบครัว และปรับสถานะเคส
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                สถานะเคส
              </label>
              <select
                value={caseDraft.status}
                onChange={(e) =>
                  setCaseDraft({
                    ...caseDraft,
                    status: e.target.value as CaseStatus,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="ACTIVE">กำลังช่วยเหลือ (ACTIVE)</option>
                <option value="MONITORING">ติดตามต่อเนื่อง (MONITORING)</option>
                <option value="CLOSED">ปิดเคสแล้ว (CLOSED)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ระดับความเสี่ยง
              </label>
              <select
                value={caseDraft.riskLevel}
                onChange={(e) =>
                  setCaseDraft({
                    ...caseDraft,
                    riskLevel: e.target.value as RiskLevel,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="LOW">ปกติ (LOW)</option>
                <option value="MEDIUM">เฝ้าระวัง (MEDIUM)</option>
                <option value="HIGH">เสี่ยงสูง (HIGH)</option>
                <option value="CRITICAL">วิกฤตเร่งด่วน (CRITICAL)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                เชื่อมโยงบัญชีผู้ปกครอง (ระบบ 1)
              </label>
              <select
                value={caseDraft.guardianUserId}
                onChange={(e) =>
                  setCaseDraft({ ...caseDraft, guardianUserId: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">ยังไม่เชื่อมโยงบัญชี</option>
                {guardians.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} ({g.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ชื่อผู้ปกครอง *
              </label>
              <input
                required
                value={caseDraft.guardianName}
                onChange={(e) =>
                  setCaseDraft({ ...caseDraft, guardianName: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                เบอร์โทรผู้ปกครอง *
              </label>
              <input
                required
                value={caseDraft.guardianPhone}
                onChange={(e) =>
                  setCaseDraft({ ...caseDraft, guardianPhone: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                สรุปบริบทเคส / เหตุผลการปิดเคส
              </label>
              <textarea
                rows={2}
                value={caseDraft.summary}
                onChange={(e) =>
                  setCaseDraft({ ...caseDraft, summary: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCaseEdit(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={updateCaseMutation.isPending}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {updateCaseMutation.isPending
                ? 'กำลังบันทึก...'
                : 'บันทึกการแก้ไขเคส'}
            </button>
          </div>
        </form>
      )}

      {/* Top Info Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            ข้อมูลพื้นฐานและผู้ปกครอง
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">เลขบัตรประชาชน</dt>
              <dd className="inline-flex items-center gap-1 font-mono font-medium text-slate-800">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                {detail.nationalIdMask}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">วันเกิด</dt>
              <dd className="font-medium text-slate-800">
                {formatThaiDate(detail.birthDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">พื้นที่</dt>
              <dd className="inline-flex items-center gap-1 font-medium text-slate-800">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                อ.{detail.district} จ.{detail.province} ({detail.areaCode})
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">ผู้ปกครอง</dt>
              <dd className="font-medium text-slate-800">
                {detail.guardianName}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">เบอร์ติดต่อ</dt>
              <dd className="inline-flex items-center gap-1 font-medium text-slate-800">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {detail.guardianPhone}
              </dd>
            </div>
          </dl>

          {detail.summary && (
            <div className="mt-5 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
              <p className="mb-1 text-xs font-semibold text-slate-500">
                สรุปบริบทเคส
              </p>
              {detail.summary}
            </div>
          )}
        </div>

        {/* 4-Dimension Snapshot */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                ผลประเมินคุณภาพชีวิต 4 มิติล่าสุด
              </h2>
              <p className="text-xs text-slate-500">
                {latestAssessment
                  ? `ประเมินเมื่อ ${formatThaiDate(latestAssessment.assessedAt)} โดย ${latestAssessment.assessor?.fullName ?? '-'}`
                  : 'ยังไม่มีประวัติการประเมิน'}
              </p>
            </div>
            {latestAssessment && <RiskBadge level={latestAssessment.overallRisk} />}
          </div>

          {latestAssessment ? (
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <FourDimensionRadar
                  current={{
                    education: latestAssessment.educationScore,
                    social: latestAssessment.socialScore,
                    livelihood: latestAssessment.livelihoodScore,
                    health: latestAssessment.healthScore,
                  }}
                  previous={
                    previousAssessment
                      ? {
                          education: previousAssessment.educationScore,
                          social: previousAssessment.socialScore,
                          livelihood: previousAssessment.livelihoodScore,
                          health: previousAssessment.healthScore,
                        }
                      : null
                  }
                />
              </div>
              <div className="space-y-4 md:col-span-7">
                <ScoreBar
                  label={DIMENSION_META.EDUCATION.label}
                  score={latestAssessment.educationScore}
                  colorClass={DIMENSION_META.EDUCATION.colorClass}
                />
                <ScoreBar
                  label={DIMENSION_META.SOCIAL.label}
                  score={latestAssessment.socialScore}
                  colorClass={DIMENSION_META.SOCIAL.colorClass}
                />
                <ScoreBar
                  label={DIMENSION_META.LIVELIHOOD.label}
                  score={latestAssessment.livelihoodScore}
                  colorClass={DIMENSION_META.LIVELIHOOD.colorClass}
                />
                <ScoreBar
                  label={DIMENSION_META.HEALTH.label}
                  score={latestAssessment.healthScore}
                  colorClass={DIMENSION_META.HEALTH.colorClass}
                />
                {latestAssessment.summaryNote && (
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-sm text-amber-900">
                    <strong>บันทึกผู้ประเมิน:</strong> {latestAssessment.summaryNote}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              กดปุ่ม &ldquo;บันทึกแบบประเมิน 4 มิติ&rdquo; เพื่อเริ่มประเมินภาวะคุกคาม
            </div>
          )}
        </div>
      </div>

      {/* Create Care Plan Form with Assign Owner & Due Date */}
      {showPlanForm && (
        <form
          onSubmit={handlePlanSubmit}
          className="rounded-2xl border border-teal-200 bg-teal-50/40 p-6"
        >
          <h3 className="mb-4 text-base font-bold text-teal-900">
            สร้างแผนพัฒนาคุณภาพชีวิตรายปี (Journey of Services) และมอบหมายผู้รับผิดชอบ
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ชื่อแผนรายปี
              </label>
              <input
                required
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                มิติการช่วยเหลือ
              </label>
              <select
                value={goalDimension}
                onChange={(e) => setGoalDimension(e.target.value as Dimension)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="EDUCATION">ด้านการเรียนรู้</option>
                <option value="SOCIAL">ด้านสังคมสงเคราะห์</option>
                <option value="LIVELIHOOD">ด้านอาชีพและความเป็นอยู่</option>
                <option value="HEALTH">ด้านสุขภาพ</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                เป้าหมาย / กิจกรรมหลัก *
              </label>
              <input
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="เช่น ประสานทุนเสมอภาคและจัดหาอุปกรณ์การเรียน"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                มอบหมายผู้รับผิดชอบดำเนินการต่อ
              </label>
              <select
                value={goalOwnerId}
                onChange={(e) => setGoalOwnerId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">ตัวฉันเอง ({user?.fullName})</option>
                {assignees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fullName} — {ROLE_LABELS[a.role]} ({a.areaCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                กำหนดส่งเป้าหมาย (Due Date)
              </label>
              <input
                type="date"
                value={goalDueDate}
                onChange={(e) => setGoalDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                รายละเอียดการดำเนินการ
              </label>
              <input
                value={actionDetail}
                onChange={(e) => setActionDetail(e.target.value)}
                placeholder="ระบุหน่วยงานที่ประสานงานและแนวทางติดตาม"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPlanForm(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={createPlanMutation.isPending}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              บันทึกแผนและมอบหมายงาน
            </button>
          </div>
        </form>
      )}

      {/* Care Plans (Journey of Services) with Handover & Next Actor Tracking */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              แผนพัฒนาคุณภาพชีวิตรายปี (Journey of Services)
            </h2>
            <p className="text-xs text-slate-500">
              แสดงผู้รับผิดชอบ ผู้ดำเนินการขั้นถัดไป และการส่งต่องานระหว่างทีม 4 มิติ อสม. และผู้ปกครอง
            </p>
          </div>
        </div>

        {!detail.carePlans || detail.carePlans.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            ยังไม่มีแผนพัฒนาคุณภาพชีวิตสำหรับเคสนี้
          </p>
        ) : (
          <div className="space-y-5">
            {detail.carePlans.map((plan) => {
              const hasGuardianFeedback = Boolean(
                plan.feedbacks && plan.feedbacks.length > 0,
              );
              return (
                <div
                  key={plan.id}
                  className="rounded-2xl border border-slate-200 p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {plan.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        ปีงบประมาณ {plan.fiscalYear} • สถานะแผน:{' '}
                        {CARE_PLAN_STATUS_LABELS[plan.status]} •{' '}
                        {hasGuardianFeedback
                          ? `ผู้ปกครองยืนยันร่วมแผนแล้ว (${plan.feedbacks!.length} ความเห็น)`
                          : 'รอผู้ปกครองยืนยันร่วมแผนในระบบ 1'}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {plan.items.map((item) => {
                      const nextAction = getNextActionSummary(
                        item,
                        hasGuardianFeedback,
                      );
                      const isEditing = editingItemId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200/70 bg-slate-50 p-4"
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <DimensionBadge dimension={item.dimension} />
                                <span className="text-sm font-semibold text-slate-900">
                                  {item.goalTitle}
                                </span>
                                <PlanItemStatusBadge status={item.status} />
                              </div>

                              {item.actionDetail && (
                                <p className="text-xs text-slate-600">
                                  {item.actionDetail}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                  <UserCheck className="h-3.5 w-3.5 text-teal-600" />
                                  ผู้รับผิดชอบ:{' '}
                                  <strong className="text-slate-700">
                                    {item.owner?.fullName ?? 'ยังไม่ได้กำหนด'}
                                  </strong>
                                </span>
                                <span>
                                  • กำหนดส่ง:{' '}
                                  <strong className="text-slate-700">
                                    {formatThaiDate(item.dueDate)}
                                  </strong>
                                </span>
                              </div>

                              {item.progressNote && (
                                <p className="rounded-lg bg-white px-3 py-1.5 text-xs text-slate-700 ring-1 ring-slate-200/80">
                                  <strong>บันทึกความคืบหน้า:</strong>{' '}
                                  {item.progressNote}
                                </p>
                              )}

                              {/* Explicit Next Actor / Handover Indicator */}
                              <div className="pt-1">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${nextAction.toneClass}`}
                                >
                                  <ArrowRightCircle className="h-3.5 w-3.5 shrink-0" />
                                  {nextAction.label}
                                </span>
                              </div>
                            </div>

                            {canAssess && (
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isEditing
                                      ? setEditingItemId(null)
                                      : openEditor(item)
                                  }
                                  className="rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                                >
                                  {isEditing
                                    ? 'ปิดตัวแก้ไข'
                                    : 'มอบหมาย / บันทึกผล'}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Inline Handover & Progress Editor */}
                          {isEditing && (
                            <form
                              onSubmit={(e) => handleSaveItem(e, item.id)}
                              className="mt-4 grid gap-3 rounded-xl border border-teal-200 bg-white p-4 sm:grid-cols-12"
                            >
                              <div className="sm:col-span-5">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  ส่งต่อ / มอบหมายผู้รับผิดชอบ
                                </label>
                                <select
                                  value={itemDraft.ownerId}
                                  onChange={(e) =>
                                    setItemDraft({
                                      ...itemDraft,
                                      ownerId: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <option value="">ไม่ระบุ</option>
                                  {assignees.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.fullName} ({ROLE_LABELS[a.role]})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="sm:col-span-3">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  สถานะงาน
                                </label>
                                <select
                                  value={itemDraft.status}
                                  onChange={(e) =>
                                    setItemDraft({
                                      ...itemDraft,
                                      status: e.target
                                        .value as CarePlanItemStatus,
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <option value="TODO">รอดำเนินการ</option>
                                  <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                                  <option value="DONE">เสร็จสิ้น</option>
                                </select>
                              </div>

                              <div className="sm:col-span-4">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  กำหนดส่ง (Due Date)
                                </label>
                                <input
                                  type="date"
                                  value={itemDraft.dueDate}
                                  onChange={(e) =>
                                    setItemDraft({
                                      ...itemDraft,
                                      dueDate: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                                />
                              </div>

                              <div className="sm:col-span-12">
                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                  บันทึกผลการดำเนินงาน / ข้อความส่งต่อ
                                </label>
                                <input
                                  type="text"
                                  value={itemDraft.progressNote}
                                  onChange={(e) =>
                                    setItemDraft({
                                      ...itemDraft,
                                      progressNote: e.target.value,
                                    })
                                  }
                                  placeholder="เช่น ยื่นเอกสารทุนเรียบร้อยแล้ว ส่งต่อให้ อสม. พาไปรายงานตัวสัปดาห์หน้า..."
                                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                                />
                              </div>

                              <div className="flex justify-end gap-2 sm:col-span-12">
                                <button
                                  type="button"
                                  onClick={() => setEditingItemId(null)}
                                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
                                >
                                  ยกเลิก
                                </button>
                                <button
                                  type="submit"
                                  disabled={updateItemMutation.isPending}
                                  className="rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                                >
                                  บันทึกการมอบหมายและผลดำเนินงาน
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
