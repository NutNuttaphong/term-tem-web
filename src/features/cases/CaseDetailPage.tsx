import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightCircle,
  ClipboardPlus,
  FilePlus2,
  Lock,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  beneficiariesApi,
  carePlansApi,
  familyApi,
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
import { CaseAttachmentsSection } from '../../components/CaseAttachmentsSection';
import { CaseChatThread } from '../../components/CaseChatThread';
import { TermTemLogo } from '../../components/TermTemLogo';
import {
  CARE_PLAN_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  getCurrentThaiFiscalYear,
  getNextActionSummary,
  ROLE_LABELS,
  type CarePlanItem,
  type CarePlanItemStatus,
  type CaseStatus,
  type Dimension,
} from '../../types/domain';

interface NewPlanItemDraft {
  dimension: Dimension;
  goalTitle: string;
  actionDetail: string;
  dueDate: string;
  ownerId: string;
}

const createEmptyPlanItem = (): NewPlanItemDraft => ({
  dimension: 'EDUCATION',
  goalTitle: '',
  actionDetail: '',
  dueDate: '',
  ownerId: '',
});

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

  const currentFy = getCurrentThaiFiscalYear();
  const fyOptions = [currentFy - 2, currentFy - 1, currentFy, currentFy + 1, currentFy + 2];
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planFiscalYear, setPlanFiscalYear] = useState(currentFy);
  const [planTitle, setPlanTitle] = useState(`แผนพัฒนาคุณภาพชีวิตรายปี ${currentFy}`);
  const [planItemsDraft, setPlanItemsDraft] = useState<NewPlanItemDraft[]>([
    createEmptyPlanItem(),
  ]);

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
    closeReason: string;
    forceClose: boolean;
    guardianName: string;
    guardianPhone: string;
    guardianUserId: string;
    summary: string;
  }>({
    status: 'ACTIVE',
    closeReason: '',
    forceClose: false,
    guardianName: '',
    guardianPhone: '',
    guardianUserId: '',
    summary: '',
  });
  const [assignMemberId, setAssignMemberId] = useState('');
  const [assignRole, setAssignRole] = useState<'LEAD' | 'SUPPORT'>('SUPPORT');
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transferAreaCode, setTransferAreaCode] = useState('');
  const [transferNote, setTransferNote] = useState('');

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

  const { data: publicAreas = [] } = useQuery({
    queryKey: ['public-areas'],
    queryFn: familyApi.publicAreas,
    enabled: canCreatePlan && showTransferForm,
    staleTime: 5 * 60_000,
  });

  const updateCaseMutation = useMutation({
    mutationFn: () =>
      beneficiariesApi.update(id!, {
        status: caseDraft.status,
        closeReason:
          caseDraft.status === 'CLOSED'
            ? caseDraft.closeReason.trim()
            : undefined,
        forceClose:
          caseDraft.status === 'CLOSED' ? caseDraft.forceClose : undefined,
        guardianName: caseDraft.guardianName,
        guardianPhone: caseDraft.guardianPhone,
        guardianUserId: caseDraft.guardianUserId,
        summary: caseDraft.summary,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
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

  const assignMemberMutation = useMutation({
    mutationFn: () =>
      beneficiariesApi.assignMember(id!, {
        userId: assignMemberId,
        roleInCase: assignRole,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      setAssignMemberId('');
      toast.success('เพิ่มเจ้าหน้าที่เข้าทีมดูแลเคสเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถเพิ่มสมาชิกทีมดูแลเคสได้',
      );
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberUserId: string) =>
      beneficiariesApi.removeMember(id!, memberUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      toast.success('ถอดรายชื่อออกจากทีมดูแลเคสเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถถอดสมาชิกออกจากทีมได้',
      );
    },
  });

  const transferAreaMutation = useMutation({
    mutationFn: () =>
      beneficiariesApi.transferArea(id!, {
        targetAreaCode: transferAreaCode,
        transferNote: transferNote.trim() || undefined,
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      setShowTransferForm(false);
      setTransferAreaCode('');
      setTransferNote('');
      toast.success(
        `โอนย้ายเคสไปยังเขตพื้นที่ ${updated.areaCode} (อ.${updated.district}) เรียบร้อยแล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถโอนย้ายเขตพื้นที่เคสได้',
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
        fiscalYear: planFiscalYear,
        title: planTitle,
        items: planItemsDraft.map((item) => ({
          dimension: item.dimension,
          goalTitle: item.goalTitle.trim(),
          actionDetail: item.actionDetail.trim() || undefined,
          dueDate: item.dueDate || undefined,
          ownerId: item.ownerId || undefined,
        })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['care-plans'] });
      setShowPlanForm(false);
      setPlanItemsDraft([createEmptyPlanItem()]);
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
  const openJosItemsCount = (detail.carePlans ?? []).reduce(
    (acc, plan) =>
      acc + plan.items.filter((it) => it.status !== 'DONE').length,
    0,
  );
  const openEscortsCount = (detail.carePlans ?? []).reduce(
    (acc, plan) =>
      acc +
      plan.items.reduce(
        (itemAcc, it) =>
          itemAcc +
          (it.escorts?.filter(
            (e) => e.status === 'SCHEDULED' || e.status === 'ESCORTING',
          ).length ?? 0),
        0,
      ),
    0,
  );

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
      closeReason: detail.closeReason || '',
      forceClose: false,
      guardianName: detail.guardianName,
      guardianPhone: detail.guardianPhone,
      guardianUserId: detail.guardianUserId || '',
      summary: detail.summary || '',
    });
    setShowCaseEdit(true);
  };

  const handleCaseEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (
      caseDraft.status === 'CLOSED' &&
      detail.status !== 'CLOSED' &&
      caseDraft.closeReason.trim().length < 3
    ) {
      toast.error('กรุณาระบุเหตุผลการปิดเคสอย่างน้อย 3 ตัวอักษร');
      return;
    }
    updateCaseMutation.mutate();
  };

  const handleSaveItem = (e: FormEvent, itemId: string) => {
    e.preventDefault();
    const payload = canCreatePlan
      ? {
          status: itemDraft.status,
          ownerId: itemDraft.ownerId,
          dueDate: itemDraft.dueDate || null,
          progressNote: itemDraft.progressNote,
        }
      : {
          status: itemDraft.status,
          progressNote: itemDraft.progressNote,
        };
    updateItemMutation.mutate({ itemId, payload });
  };

  return (
    <div className="space-y-6">
      {/* Formal Print-Only Letterhead (PDPA Safe) */}
      <div className="print-only border-b-2 border-[#3BAB80] pb-3">
        <div className="flex items-center justify-between">
          <TermTemLogo variant="inline" />
          <div className="text-right text-xs text-slate-600">
            <div className="font-bold text-slate-900">
              รายงานสรุปแฟ้มประวัติเคส 360° (PDPA Masked)
            </div>
            <div>พิมพ์เมื่อ: {new Date().toLocaleString('th-TH')}</div>
            <div>ผู้พิมพ์: {user?.fullName} ({user?.organization})</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="ย้อนกลับหน้าก่อนหน้า"
            className="no-print rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-teal-700">
                {detail.caseCode}
              </span>
              <RiskBadge
                level={detail.riskLevel}
                assessed={Boolean(latestAssessment)}
              />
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

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-[#F3F5FA]"
          >
            <Printer className="h-4 w-4 text-[#29977B]" />
            พิมพ์ / PDF แฟ้ม 360°
          </button>
          {canAssess && detail.status !== 'CLOSED' && (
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
                {showCaseEdit
                  ? 'ปิดหน้าต่างแก้ไขเคส'
                  : detail.status === 'CLOSED'
                    ? 'เปิดเคสอีกครั้ง / แก้ไข'
                    : 'แก้ไข / เปลี่ยนสถานะเคส'}
              </button>
              {detail.status !== 'CLOSED' && (
                <button
                  type="button"
                  onClick={() => setShowPlanForm((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100"
                >
                  <FilePlus2 className="h-4 w-4" />
                  เพิ่มแผนพัฒนาคุณภาพชีวิต
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* BUG-BA-005 & BA-W6: Read-Only Lock Banner when Case is CLOSED */}
      {detail.status === 'CLOSED' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-slate-100/90 px-4 py-3 text-xs text-slate-700">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
            <div className="space-y-0.5">
              <div>
                <strong>เคสนี้ถูกปิดแล้ว (โหมดอ่านอย่างเดียว):</strong> ไม่สามารถบันทึกแบบประเมิน สร้างแผน JOS หรือแก้ไขกิจกรรมได้ หากต้องการดำเนินการต่อกรุณาเปิดสถานะเคสเป็น ACTIVE หรือ MONITORING ก่อน
              </div>
              {detail.closeReason && (
                <div className="text-slate-600">
                  <strong>เหตุผลการปิดเคส:</strong> {detail.closeReason}
                  {detail.closedAt ? ` (เมื่อ ${formatThaiDate(detail.closedAt)})` : ''}
                </div>
              )}
            </div>
          </div>
          {canCreatePlan && (
            <button
              type="button"
              onClick={() => openCaseEditor()}
              className="shrink-0 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
            >
              เปิดเคสอีกครั้ง
            </button>
          )}
        </div>
      )}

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
                ระดับความเสี่ยง (คำนวณจากแบบประเมิน 4 มิติเท่านั้น)
              </label>
              <div className="flex h-[38px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-600">
                <RiskBadge
                  level={detail.riskLevel}
                  assessed={Boolean(latestAssessment)}
                />
                <span>ปรับได้ผ่านการประเมินใหม่</span>
              </div>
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
            {caseDraft.status === 'CLOSED' && detail.status !== 'CLOSED' && (
              <div className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-rose-900">
                  เหตุผลการปิดเคส (จำเป็นตามหลักธรรมาภิบาลเคส) *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'พ้นภาวะวิกฤตและพัฒนาการดีขึ้นตามเกณฑ์',
                    'ย้ายภูมิลำเนาและส่งต่อพื้นที่ปลายทางแล้ว',
                    'อายุพ้นเกณฑ์การคุ้มครองเด็ก',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setCaseDraft({ ...caseDraft, closeReason: preset })
                      }
                      className="rounded-full border border-rose-200 bg-white px-2.5 py-0.5 text-[11px] text-rose-800 hover:bg-rose-100"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                <input
                  required
                  minLength={3}
                  value={caseDraft.closeReason}
                  onChange={(e) =>
                    setCaseDraft({ ...caseDraft, closeReason: e.target.value })
                  }
                  placeholder="ระบุเหตุผลการปิดเคสอย่างน้อย 3 ตัวอักษร..."
                  className="w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-sm"
                />
                {(openJosItemsCount > 0 || openEscortsCount > 0) && (
                  <label className="flex items-start gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 ring-1 ring-amber-200">
                    <input
                      type="checkbox"
                      checked={caseDraft.forceClose}
                      onChange={(e) =>
                        setCaseDraft({ ...caseDraft, forceClose: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-amber-400"
                    />
                    <span>
                      <strong>คำเตือนงานค้าง:</strong> เคสนี้ยังมีกิจกรรม JOS ค้าง{' '}
                      <strong>{openJosItemsCount}</strong> รายการ และนัดหมายพาเข้าบริการ{' '}
                      <strong>{openEscortsCount}</strong> รายการ — ติ๊กเพื่อยืนยันบังคับปิดเคส
                    </span>
                  </label>
                )}
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                สรุปบริบทเคส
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
              <dd className="flex flex-wrap items-center justify-end gap-2 font-medium text-slate-800">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  อ.{detail.district} จ.{detail.province} ({detail.areaCode})
                </span>
                {canCreatePlan && detail.status !== 'CLOSED' && (
                  <button
                    type="button"
                    onClick={() => setShowTransferForm((prev) => !prev)}
                    className="no-print rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                  >
                    โอนย้ายพื้นที่
                  </button>
                )}
              </dd>
            </div>
            {showTransferForm && canCreatePlan && detail.status !== 'CLOSED' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!transferAreaCode) {
                    toast.error('กรุณาเลือกพื้นที่คุ้มครองปลายทาง');
                    return;
                  }
                  transferAreaMutation.mutate();
                }}
                className="no-print space-y-2 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs"
              >
                <div className="font-semibold text-sky-900">
                  โอนย้ายเคสไปยังเขตพื้นที่คุ้มครองอื่น (Case Transfer)
                </div>
                <select
                  required
                  aria-label="พื้นที่คุ้มครองปลายทาง"
                  value={transferAreaCode}
                  onChange={(e) => setTransferAreaCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">-- เลือกพื้นที่ปลายทาง --</option>
                  {publicAreas
                    .filter((a) => a.areaCode !== detail.areaCode)
                    .map((a) => (
                      <option key={a.id} value={a.areaCode}>
                        {a.areaCode} • ต.{a.subdistrict} อ.{a.district} จ.{a.province}
                      </option>
                    ))}
                </select>
                <input
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="เหตุผลการโอนย้าย / ข้อมูลส่งมอบต่อให้ อสม. ปลายทาง"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowTransferForm(false)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={transferAreaMutation.isPending}
                    className="rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                  >
                    {transferAreaMutation.isPending ? 'กำลังโอนย้าย...' : 'ยืนยันโอนย้าย'}
                  </button>
                </div>
              </form>
            )}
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

          {/* BA-W11: Multidisciplinary Case Team (CaseAssignment) */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="mb-2 text-xs font-semibold text-slate-700">
              ทีมสหวิชาชีพผู้ดูแลเคส ({detail.assignments?.length ?? 0} คน)
            </p>
            <div className="space-y-1.5">
              {(detail.assignments ?? []).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {a.user.fullName}
                    </span>{' '}
                    <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                      {a.roleInCase === 'LEAD' ? 'หัวหน้าเคส' : 'ทีมร่วมดูแล'}
                    </span>
                  </div>
                  {canCreatePlan && (
                    <button
                      type="button"
                      disabled={removeMemberMutation.isPending}
                      onClick={() => removeMemberMutation.mutate(a.userId)}
                      className="text-[11px] font-medium text-rose-600 hover:underline"
                    >
                      ถอดชื่อ
                    </button>
                  )}
                </div>
              ))}
            </div>
            {canCreatePlan && detail.status !== 'CLOSED' && assignees.length > 0 && (
              <div className="no-print mt-2.5 flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="เลือกเจ้าหน้าที่เข้าทีมดูแลเคส"
                  value={assignMemberId}
                  onChange={(e) => setAssignMemberId(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">+ เพิ่มเจ้าหน้าที่/อสม. ร่วมทีม...</option>
                  {assignees
                    .filter(
                      (a) =>
                        !(detail.assignments ?? []).some(
                          (assigned) => assigned.userId === a.id,
                        ),
                    )
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fullName} ({ROLE_LABELS[a.role]})
                      </option>
                    ))}
                </select>
                <select
                  aria-label="บทบาทในทีมเคส"
                  value={assignRole}
                  onChange={(e) =>
                    setAssignRole(e.target.value as 'LEAD' | 'SUPPORT')
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="SUPPORT">ทีมร่วมดูแล</option>
                  <option value="LEAD">หัวหน้าเคส</option>
                </select>
                <button
                  type="button"
                  disabled={!assignMemberId || assignMemberMutation.isPending}
                  onClick={() => assignMemberMutation.mutate()}
                  className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  เพิ่มทีม
                </button>
              </div>
            )}
          </div>

          {/* Sprint 3: Case Lifecycle Timeline */}
          {(detail.auditTimeline?.length ?? 0) > 0 && (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                ไทม์ไลน์ประวัติสถานะและการโอนย้ายเคส
              </p>
              <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                {detail.auditTimeline!.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-teal-800">
                        {ev.action}
                      </span>{' '}
                      <span className="text-slate-600">โดย {ev.actor.fullName}</span>
                      {ev.detail && (
                        <div className="truncate text-slate-500" title={ev.detail}>
                          {ev.detail}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 text-slate-400">
                      {formatThaiDate(ev.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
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

      {/* Create Care Plan Form with Fiscal Year Selector & Multi-Item Support (BUG-BA-010) */}
      {showPlanForm && detail.status !== 'CLOSED' && (
        <form
          onSubmit={handlePlanSubmit}
          className="space-y-4 rounded-2xl border border-teal-200 bg-teal-50/40 p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-teal-900">
              สร้างแผนพัฒนาคุณภาพชีวิตรายปี (Journey of Services) และมอบหมายผู้รับผิดชอบ
            </h3>
            <button
              type="button"
              onClick={() =>
                setPlanItemsDraft((prev) => [...prev, createEmptyPlanItem()])
              }
              className="inline-flex items-center gap-1 rounded-xl border border-teal-300 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มกิจกรรมอีก 1 รายการ
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ปีงบประมาณ *
              </label>
              <select
                aria-label="ปีงบประมาณแผนพัฒนาคุณภาพชีวิต"
                value={planFiscalYear}
                onChange={(e) => {
                  const nextFy = Number(e.target.value);
                  setPlanFiscalYear(nextFy);
                  setPlanTitle((prev) =>
                    prev.startsWith('แผนพัฒนาคุณภาพชีวิตรายปี')
                      ? `แผนพัฒนาคุณภาพชีวิตรายปี ${nextFy}`
                      : prev,
                  );
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
              >
                {fyOptions.map((fy) => (
                  <option key={fy} value={fy}>
                    ปีงบฯ {fy}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-9">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ชื่อแผนรายปี *
              </label>
              <input
                required
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            {planItemsDraft.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-teal-200/80 bg-white p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-800">
                    กิจกรรมที่ {idx + 1}
                  </span>
                  {planItemsDraft.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPlanItemsDraft((prev) =>
                          prev.filter((_, i) => i !== idx),
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบกิจกรรมนี้
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      มิติการช่วยเหลือ
                    </label>
                    <select
                      value={item.dimension}
                      onChange={(e) =>
                        setPlanItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, dimension: e.target.value as Dimension }
                              : row,
                          ),
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="EDUCATION">ด้านการเรียนรู้</option>
                      <option value="SOCIAL">ด้านสังคมสงเคราะห์</option>
                      <option value="LIVELIHOOD">ด้านอาชีพและความเป็นอยู่</option>
                      <option value="HEALTH">ด้านสุขภาพ</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      เป้าหมาย / กิจกรรมหลัก *
                    </label>
                    <input
                      required
                      minLength={3}
                      value={item.goalTitle}
                      onChange={(e) =>
                        setPlanItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, goalTitle: e.target.value } : row,
                          ),
                        )
                      }
                      placeholder="เช่น ประสานทุนเสมอภาคและจัดหาอุปกรณ์การเรียน"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      มอบหมายผู้รับผิดชอบดำเนินการต่อ
                    </label>
                    <select
                      value={item.ownerId}
                      onChange={(e) =>
                        setPlanItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, ownerId: e.target.value } : row,
                          ),
                        )
                      }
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
                      value={item.dueDate}
                      onChange={(e) =>
                        setPlanItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, dueDate: e.target.value } : row,
                          ),
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      รายละเอียดการดำเนินการ
                    </label>
                    <input
                      value={item.actionDetail}
                      onChange={(e) =>
                        setPlanItemsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, actionDetail: e.target.value }
                              : row,
                          ),
                        )
                      }
                      placeholder="ระบุหน่วยงานที่ประสานงานและแนวทางติดตาม"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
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
              บันทึกแผน ({planItemsDraft.length} กิจกรรม) และมอบหมายงาน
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

                            {(canCreatePlan ||
                              (user?.role === 'VOLUNTEER' &&
                                item.owner?.id === user.id)) &&
                              detail.status !== 'CLOSED' && (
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
                                    : canCreatePlan
                                      ? 'มอบหมาย / บันทึกผล'
                                      : 'บันทึกผลความคืบหน้า'}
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
                              {canCreatePlan && (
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
                              )}

                              <div className={canCreatePlan ? 'sm:col-span-3' : 'sm:col-span-4'}>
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

                              {canCreatePlan && (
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
                              )}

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

      {/* P1-2: Embedded 2-Way Parent Coordination Chat directly in Case 360° */}
      <div className="no-print overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <CaseChatThread beneficiaryId={detail.id} heightClass="h-[340px]" />
      </div>

      {/* Direction 2: PDPA-Protected Case Evidence & Consent Attachments */}
      <CaseAttachmentsSection
        beneficiaryId={detail.id}
        caseStatus={detail.status}
        attachments={detail.attachments ?? []}
      />
    </div>
  );
}
