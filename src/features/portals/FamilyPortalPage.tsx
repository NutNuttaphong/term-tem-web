import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  BookOpen,
  Calendar,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  HeartPulse,
  MessageCircleHeart,
  MessageSquareHeart,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ApiError,
  beneficiariesApi,
  familyApi,
  notificationsApi,
} from '../../api/client';
import {
  CaseStatusBadge,
  DimensionBadge,
  PlanItemStatusBadge,
  RiskBadge,
  ScoreBar,
} from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  ATTACHMENT_CATEGORY_LABELS,
  CARE_PLAN_STATUS_LABELS,
  COORDINATION_CHANNEL_LABELS,
  DIMENSION_META,
  ESCORT_STATUS_LABELS,
  formatFileSize,
  formatThaiDate,
  getLocalTodayIso,
  RISK_LABELS,
  ROLE_LABELS,
  type CarePlanItem,
  type NewsCategory,
  type ProtectionNews,
  type RiskLevel,
} from '../../types/domain';

const RISK_DOT: Record<RiskLevel, string> = {
  CRITICAL: 'bg-rose-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-amber-400',
  LOW: 'bg-emerald-500',
};

export function FamilyPortalPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [caseSearch, setCaseSearch] = useState('');
  const [caseMsgFilter, setCaseMsgFilter] = useState<
    'ALL' | 'VOLUNTEER_REPLIED' | 'WITH_CHAT'
  >('ALL');
  const [caseListPage, setCaseListPage] = useState(1);
  const [concernText, setConcernText] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [editingContact, setEditingContact] = useState(false);
  const [contactPhone, setContactPhone] = useState('');
  const [contactNickname, setContactNickname] = useState('');

  const updateContactMutation = useMutation({
    mutationFn: ({
      id,
      guardianPhone,
      nickname,
    }: {
      id: string;
      guardianPhone: string;
      nickname: string;
    }) =>
      familyApi.updateContact(id, {
        guardianPhone: guardianPhone.trim(),
        nickname: nickname.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      setEditingContact(false);
      toast.success('อัปเดตเบอร์โทรติดต่อและข้อมูลบุตรหลานเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตข้อมูลติดต่อได้',
      );
    },
  });
  const [newsCategory, setNewsCategory] = useState<NewsCategory | ''>('');
  const [notice, setNotice] = useState<string | null>(null);
  const [childModalOpen, setChildModalOpen] = useState(false);
  const chatBoxRef = useRef<HTMLDivElement | null>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const [childForm, setChildForm] = useState({
    fullName: '',
    nickname: '',
    birthDate: '2016-01-15',
    nationalId: '',
    guardianPhone: '',
    areaCode: user?.areaCode || 'UBN-01',
    district: user?.district || 'เมืองอุบลราชธานี',
    province: user?.province || 'อุบลราชธานี',
    concernNote: '',
  });

  useEffect(() => {
    if (!childModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChildModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [childModalOpen]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['family-portal'],
    queryFn: familyApi.myPortal,
    refetchInterval: 10_000,
  });

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(20),
    refetchInterval: 10_000,
    staleTime: 5_000,
  });

  const unreadVolunteerReplies = useMemo(
    () =>
      (notifData?.items ?? []).filter(
        (n) => !n.isRead && n.linkPath === '/portal/family',
      ),
    [notifData?.items],
  );

  const markReadMutation = useMutation({
    mutationFn: (ids: string[]) =>
      Promise.all(ids.map((id) => notificationsApi.markRead(id))),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['public-areas'],
    queryFn: familyApi.publicAreas,
    staleTime: 5 * 60_000,
  });

  const registerChildMutation = useMutation({
    mutationFn: () =>
      familyApi.registerChild({
        fullName: childForm.fullName.trim(),
        nickname: childForm.nickname.trim() || undefined,
        birthDate: childForm.birthDate,
        nationalId: childForm.nationalId.trim() || undefined,
        guardianPhone: childForm.guardianPhone.trim(),
        areaCode: childForm.areaCode.trim() || undefined,
        district: childForm.district.trim() || undefined,
        province: childForm.province.trim() || undefined,
        concernNote: childForm.concernNote.trim() || undefined,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      setSelectedCaseId(created.id);
      setChildModalOpen(false);
      setChildForm({
        fullName: '',
        nickname: '',
        birthDate: '2016-01-15',
        nationalId: '',
        guardianPhone: childForm.guardianPhone,
        areaCode: user?.areaCode || 'UBN-01',
        district: user?.district || 'เมืองอุบลราชธานี',
        province: user?.province || 'อุบลราชธานี',
        concernNote: '',
      });
      const msg = `เพิ่มข้อมูลบุตรหลาน (${created.caseCode}) และส่งแจ้งเตือนให้อาสาสมัครเขต ${created.areaCode} รับเรื่องประสานงานต่อแล้ว`;
      setNotice(msg);
      toast.success(msg);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถลงทะเบียนข้อมูลบุตรหลานได้ กรุณาตรวจสอบข้อมูลอีกครั้ง',
      );
    },
  });

  const selfCheckMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      familyApi.submitSelfCheck(id, note),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      const targetCase = data?.cases.find((c) => c.id === vars.id);
      if (targetCase) {
        const matchingIds = unreadVolunteerReplies
          .filter((n) => n.title.includes(targetCase.caseCode))
          .map((n) => n.id);
        if (matchingIds.length > 0) {
          markReadMutation.mutate(matchingIds);
        }
      }
      setConcernText('');
      const msg = 'ส่งข้อความแจ้งความกังวลถึงเครือข่าย อสม. ในพื้นที่เรียบร้อยแล้ว';
      setNotice(msg);
      toast.success(msg);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถส่งข้อความแจ้งความกังวลได้ กรุณาลองใหม่อีกครั้ง',
      );
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({ planId, suggestion }: { planId: string; suggestion: string }) =>
      familyApi.submitPlanFeedback(planId, { acknowledged: true, suggestion }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      setFeedbackDrafts((prev) => ({ ...prev, [vars.planId]: '' }));
      const msg = 'บันทึกการยืนยันและข้อเสนอแนะร่วมจัดวางแผนบริการเรียบร้อยแล้ว';
      setNotice(msg);
      toast.success(msg);
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถบันทึกข้อเสนอแนะร่วมแผนได้ กรุณาลองใหม่อีกครั้ง',
      );
    },
  });

  const filteredNews = useMemo(() => {
    const all = data?.literacyAndNews ?? [];
    return newsCategory ? all.filter((n) => n.category === newsCategory) : all;
  }, [data?.literacyAndNews, newsCategory]);

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
        กำลังโหลดข้อมูลครอบครัวและแผนบริการของคุณ...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        <p>ไม่สามารถโหลดข้อมูลพอร์ทัลครอบครัวได้ กรุณาลองใหม่อีกครั้ง</p>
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

  const cases = data.cases ?? [];

  const isVolunteerMsg = (
    msg?: { channel: string; volunteer?: { role: string } | null } | null,
  ) =>
    Boolean(
      msg &&
        msg.channel !== 'FAMILY_SELF_CHECK' &&
        msg.volunteer?.role !== 'GUARDIAN',
    );

  const hasUnreadForCase = (caseCode: string) =>
    unreadVolunteerReplies.some((n) => n.title.includes(caseCode));

  // Sort cases so unread & volunteer-replied conversations always surface first
  const sortedCases = [...cases].sort((a, b) => {
    const unreadA = hasUnreadForCase(a.caseCode) ? 1 : 0;
    const unreadB = hasUnreadForCase(b.caseCode) ? 1 : 0;
    if (unreadA !== unreadB) return unreadB - unreadA;

    const latestA = a.coordinations?.[0];
    const latestB = b.coordinations?.[0];
    const volA = isVolunteerMsg(latestA) ? 1 : 0;
    const volB = isVolunteerMsg(latestB) ? 1 : 0;
    if (volA !== volB) return volB - volA;

    const timeA = latestA
      ? new Date(latestA.createdAt).getTime()
      : new Date(a.updatedAt).getTime();
    const timeB = latestB
      ? new Date(latestB.createdAt).getTime()
      : new Date(b.updatedAt).getTime();
    return timeB - timeA;
  });

  const volunteerRepliedCount = sortedCases.filter(
    (c) =>
      hasUnreadForCase(c.caseCode) ||
      (c.coordinations ?? []).some((m) => isVolunteerMsg(m)),
  ).length;

  const withChatCount = sortedCases.filter(
    (c) => (c.coordinations?.length ?? 0) > 0,
  ).length;

  const filteredCaseList = sortedCases.filter((c) => {
    if (caseMsgFilter === 'VOLUNTEER_REPLIED') {
      const hasVolReply =
        hasUnreadForCase(c.caseCode) ||
        (c.coordinations ?? []).some((m) => isVolunteerMsg(m));
      if (!hasVolReply) return false;
    } else if (caseMsgFilter === 'WITH_CHAT') {
      if ((c.coordinations?.length ?? 0) === 0) return false;
    }

    const q = caseSearch.trim().toLowerCase();
    if (!q) return true;
    const latestMsg = c.coordinations?.[0];
    return [
      c.caseCode,
      c.fullName,
      c.nickname,
      c.guardianName,
      c.areaCode,
      latestMsg?.note,
      latestMsg?.volunteer?.fullName,
    ]
      .filter(Boolean)
      .some((v) => v!.toLowerCase().includes(q));
  });

  const CASE_PAGE_SIZE = 5;
  const totalCasePages = Math.max(
    1,
    Math.ceil(filteredCaseList.length / CASE_PAGE_SIZE),
  );
  const safeCasePage = Math.min(caseListPage, totalCasePages);
  const pagedCaseList = filteredCaseList.slice(
    (safeCasePage - 1) * CASE_PAGE_SIZE,
    safeCasePage * CASE_PAGE_SIZE,
  );

  const primaryCase =
    cases.find((c) => c.id === selectedCaseId) ??
    filteredCaseList[0] ??
    sortedCases[0];
  const latestAssessment = primaryCase?.assessments?.[0];
  const avgScore = latestAssessment
    ? Math.round(
        (latestAssessment.educationScore +
          latestAssessment.socialScore +
          latestAssessment.livelihoodScore +
          latestAssessment.healthScore) /
          4,
      )
    : null;

  const selectCaseAndOpenChat = (caseId: string, caseCode: string, scrollToChat = false) => {
    setSelectedCaseId(caseId);
    const matchingNotifIds = unreadVolunteerReplies
      .filter((n) => n.title.includes(caseCode))
      .map((n) => n.id);
    if (matchingNotifIds.length > 0) {
      markReadMutation.mutate(matchingNotifIds);
    }
    if (scrollToChat) {
      setTimeout(() => {
        chatBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        replyTextareaRef.current?.focus();
      }, 100);
    }
  };

  const handleOpenUnreadNotification = (notifId: string, title: string) => {
    const matched = cases.find((c) => title.includes(c.caseCode));
    if (matched) {
      selectCaseAndOpenChat(matched.id, matched.caseCode, true);
    } else {
      markReadMutation.mutate([notifId]);
      setTimeout(() => {
        chatBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        replyTextareaRef.current?.focus();
      }, 100);
    }
  };

  const handleSelfCheck = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = concernText.trim();
    if (!primaryCase) return;
    if (trimmed.length < 3) {
      toast.error('กรุณากรอกรายละเอียดความกังวลอย่างน้อย 3 ตัวอักษร');
      return;
    }
    selfCheckMutation.mutate({ id: primaryCase.id, note: trimmed });
  };

  return (
    <div className="space-y-6">
      <div className="tt-hero-gradient rounded-2xl border-b-4 border-[#F7CE4A] p-6 text-white tt-card-shadow">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
              ระบบที่ 1 • เด็กและผู้ปกครอง
            </span>
            <h1 className="mt-2 text-2xl font-bold">
              พอร์ทัลครอบครัวและบุตรหลาน (Family Empowerment)
            </h1>
            <p className="mt-1 text-sm text-emerald-50">
              เพิ่มข้อมูลบุตรหลานเพื่อให้อาสาสมัครรับเรื่องประสานงาน • ร่วมจัดวางแผนบริการ (JOS) • ติดตามผลบริการและเสริมความรอบรู้
            </p>
          </div>
          {user?.role === 'GUARDIAN' && (
            <button
              type="button"
              onClick={() => setChildModalOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#008D59] shadow-xs transition hover:bg-white/95"
            >
              <Plus className="h-4 w-4" />
              เพิ่มข้อมูลบุตรหลาน
            </button>
          )}
        </div>
      </div>

      {user?.role === 'ADMIN' && (
        <div className="rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <strong>โหมดดูตัวอย่างสำหรับผู้ดูแลระบบ (Read-Only Preview):</strong>{' '}
          ฟอร์มส่งข้อความ แก้ไขข้อมูลติดต่อ และยืนยันแผนในนามผู้ปกครองถูกปิดไว้เพื่อป้องกันการบันทึกข้อมูลแทนครอบครัว หากต้องการจัดการเคสกรุณาไปที่หน้าทะเบียนกลุ่มเปราะบาง
        </div>
      )}

      {unreadVolunteerReplies.length > 0 && (
        <div
          role="alert"
          className="tt-card-shadow space-y-3 rounded-2xl border-2 border-[#E26A00]/45 bg-amber-50/95 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E26A00] text-white shadow-xs">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-xl bg-[#E26A00] opacity-30" />
                <BellRing className="relative h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  มีข้อความใหม่จากอาสาสมัคร / เจ้าหน้าที่ ({unreadVolunteerReplies.length} ข้อความ)
                </p>
                <p className="text-[11px] text-amber-900/80">
                  คลิก "เปิดอ่านและตอบกลับ" ในแต่ละรายการเพื่อสลับไปยังเคสนั้นทันที
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={markReadMutation.isPending}
              onClick={() =>
                markReadMutation.mutate(unreadVolunteerReplies.map((n) => n.id))
              }
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/70"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              รับทราบทั้งหมด
            </button>
          </div>

          <div className="space-y-2">
            {unreadVolunteerReplies.slice(0, 3).map((notif) => (
              <div
                key={notif.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-amber-200/90 bg-white px-3.5 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {notif.title}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatThaiDate(notif.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-700">
                    {notif.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleOpenUnreadNotification(notif.id, notif.title)
                  }
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#29977B] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#008D59]"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5" />
                  เปิดอ่านและตอบกลับ
                </button>
              </div>
            ))}
            {unreadVolunteerReplies.length > 3 && (
              <p className="text-right text-[11px] font-medium text-amber-900/80">
                และอีก {unreadVolunteerReplies.length - 3} ข้อความในศูนย์แจ้งเตือนด้านบน
              </p>
            )}
          </div>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline"
          >
            ปิด
          </button>
        </div>
      )}

      {!primaryCase ? (
        <div className="tt-card-shadow rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center">
          <p className="text-base font-bold text-slate-900">
            ยังไม่มีข้อมูลบุตรหลานในบัญชีของคุณ
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
            คุณสามารถเพิ่มข้อมูลบุตรหลานและแจ้งความกังวลเบื้องต้นได้ทันที
            ระบบจะส่งเรื่องไปยังอาสาสมัคร (อสม./ข่ายงานสังคม) ในเขตพื้นที่ของคุณเพื่อประสานงานต่อ
          </p>
          {user?.role === 'GUARDIAN' && (
            <button
              type="button"
              onClick={() => setChildModalOpen(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#29977B] px-6 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#008D59]"
            >
              <Plus className="h-4 w-4" />
              เพิ่มข้อมูลบุตรหลานเพื่อแจ้งอาสาสมัครรับเรื่อง
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Scannable Case & Message Overview (always shows WHO sent messages + preview) */}
          {cases.length > 1 && (
            cases.length <= 4 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {sortedCases.map((c) => {
                  const isActive = c.id === primaryCase.id;
                  const isAssessed = (c.assessments?.length ?? 0) > 0;
                  const unread = hasUnreadForCase(c.caseCode);
                  const latestMsg = c.coordinations?.[0];
                  const fromVolunteer = isVolunteerMsg(latestMsg);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectCaseAndOpenChat(c.id, c.caseCode)}
                      className={`tt-card-shadow flex flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                        isActive
                          ? 'border-[#29977B] bg-[#3BAB80]/8 ring-2 ring-[#29977B]/20'
                          : unread
                            ? 'border-[#E26A00]/50 bg-amber-50/40 hover:bg-amber-50/70'
                            : 'border-slate-200/80 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="w-full">
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#008D59]">
                            {c.caseCode}
                          </span>
                          {unread ? (
                            <span className="rounded-full bg-[#E26A00] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              ข้อความใหม่
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isAssessed ? RISK_DOT[c.riskLevel] : 'bg-sky-400'
                                }`}
                              />
                              {isAssessed ? RISK_LABELS[c.riskLevel] : 'รอประเมิน'}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 w-full truncate text-xs font-bold text-slate-900">
                          {c.fullName}
                          {c.nickname && (
                            <span className="ml-1 font-normal text-slate-500">
                              ({c.nickname})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 w-full rounded-lg bg-[#F3F5FA] px-2.5 py-1.5 text-[11px]">
                        {latestMsg ? (
                          <p className="line-clamp-1 text-slate-700">
                            <span
                              className={
                                fromVolunteer
                                  ? 'font-bold text-[#008D59]'
                                  : 'font-semibold text-slate-500'
                              }
                            >
                              {fromVolunteer
                                ? `${latestMsg.volunteer?.fullName || 'อสม.'}: `
                                : 'คุณ: '}
                            </span>
                            {latestMsg.note}
                          </p>
                        ) : (
                          <p className="text-slate-400">ยังไม่มีข้อความสนทนา</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="tt-card-shadow overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
                {/* Filter & Search Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative w-60 sm:w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        value={caseSearch}
                        onChange={(e) => {
                          setCaseSearch(e.target.value);
                          setCaseListPage(1);
                        }}
                        placeholder="ค้นหารหัสเคส ชื่อเด็ก ผู้ปกครอง หรือข้อความ..."
                        className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-[#29977B] focus:outline-none"
                      />
                    </div>
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setCaseMsgFilter('ALL');
                          setCaseListPage(1);
                        }}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          caseMsgFilter === 'ALL'
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        ทั้งหมด ({cases.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCaseMsgFilter('VOLUNTEER_REPLIED');
                          setCaseListPage(1);
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                          caseMsgFilter === 'VOLUNTEER_REPLIED'
                            ? 'bg-[#E26A00] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        มีข้อความจาก อสม. ({volunteerRepliedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCaseMsgFilter('WITH_CHAT');
                          setCaseListPage(1);
                        }}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          caseMsgFilter === 'WITH_CHAT'
                            ? 'bg-[#29977B] text-white'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        มีประวัติคุย ({withChatCount})
                      </button>
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    เรียงเคสที่มีข้อความใหม่และข้อความล่าสุดไว้ด้านบน
                  </span>
                </div>

                {/* Compact Scannable Table Showing WHO Sent Messages */}
                {pagedCaseList.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    ไม่พบเคสที่ตรงกับเงื่อนไขที่เลือก
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-white text-[11px] font-semibold text-slate-500">
                          <th className="px-4 py-2.5 whitespace-nowrap">เคส / บุตรหลาน</th>
                          <th className="px-3 py-2.5 whitespace-nowrap">พื้นที่ / ผู้ปกครอง</th>
                          <th className="px-3 py-2.5">ข้อความล่าสุด / ผู้ส่ง</th>
                          <th className="px-3 py-2.5 whitespace-nowrap">ระดับความเสี่ยง</th>
                          <th className="px-4 py-2.5 text-right whitespace-nowrap">เลือกดู</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {pagedCaseList.map((c) => {
                          const isActive = c.id === primaryCase.id;
                          const isAssessed = (c.assessments?.length ?? 0) > 0;
                          const unread = hasUnreadForCase(c.caseCode);
                          const latestMsg = c.coordinations?.[0];
                          const fromVolunteer = isVolunteerMsg(latestMsg);
                          return (
                            <tr
                              key={c.id}
                              onClick={() => selectCaseAndOpenChat(c.id, c.caseCode)}
                              className={`cursor-pointer transition ${
                                isActive
                                  ? 'bg-[#3BAB80]/10'
                                  : unread
                                    ? 'bg-amber-50/45 hover:bg-amber-50/80'
                                    : 'hover:bg-slate-50/80'
                              }`}
                            >
                              <td className="px-4 py-2.5 align-middle whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-bold text-[#008D59]">
                                    {c.caseCode}
                                  </span>
                                  {unread && (
                                    <span className="rounded-full bg-[#E26A00] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                      ใหม่
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 font-semibold text-slate-900">
                                  {c.fullName}
                                  {c.nickname && (
                                    <span className="ml-1 font-normal text-slate-500">
                                      ({c.nickname})
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                                <div className="font-medium text-slate-700">
                                  {c.areaCode} • อ.{c.district}
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  ผู้ปกครอง: {c.guardianName}
                                </div>
                              </td>
                              <td className="max-w-[320px] px-3 py-2.5 align-middle">
                                {latestMsg ? (
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                          fromVolunteer
                                            ? 'bg-[#3BAB80]/15 text-[#008D59]'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {fromVolunteer ? 'อสม./เจ้าหน้าที่' : 'ผู้ปกครอง'}
                                      </span>
                                      <span className="truncate font-semibold text-slate-800">
                                        {latestMsg.volunteer?.fullName ||
                                          (fromVolunteer ? 'อาสาสมัคร' : c.guardianName)}
                                      </span>
                                      <span className="shrink-0 text-[10px] text-slate-400">
                                        • {formatThaiDate(latestMsg.createdAt)}
                                      </span>
                                    </div>
                                    <p
                                      className="mt-0.5 truncate text-[11px] text-slate-600"
                                      title={latestMsg.note}
                                    >
                                      {latestMsg.note}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-slate-400">
                                    ยังไม่มีประวัติสนทนา
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                                <RiskBadge
                                  level={c.riskLevel}
                                  assessed={isAssessed}
                                />
                              </td>
                              <td className="px-4 py-2.5 text-right align-middle whitespace-nowrap">
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#29977B] px-2.5 py-1 text-[11px] font-semibold text-white">
                                    กำลังดู
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      selectCaseAndOpenChat(c.id, c.caseCode, true);
                                    }}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#29977B] hover:text-[#008D59]"
                                  >
                                    เปิดดู / คุย
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Pagination Footer */}
                {filteredCaseList.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-2 text-[11px] text-slate-600">
                    <span>
                      แสดง{' '}
                      <strong className="text-slate-900">
                        {(safeCasePage - 1) * CASE_PAGE_SIZE + 1}–
                        {(safeCasePage - 1) * CASE_PAGE_SIZE +
                          pagedCaseList.length}
                      </strong>{' '}
                      จาก{' '}
                      <strong className="text-slate-900">
                        {filteredCaseList.length}
                      </strong>{' '}
                      เคส
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeCasePage <= 1}
                        onClick={() => setCaseListPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        ก่อนหน้า
                      </button>
                      <span className="px-1.5 font-semibold text-slate-700">
                        หน้า {safeCasePage} / {totalCasePages}
                      </span>
                      <button
                        type="button"
                        disabled={safeCasePage >= totalCasePages}
                        onClick={() =>
                          setCaseListPage((p) => Math.min(totalCasePages, p + 1))
                        }
                        className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        ถัดไป
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          )}

          {/* 1. 4D Quality of Life + 2. Volunteer Chat */}
          <div className="grid items-stretch gap-5 lg:grid-cols-12">
            {/* Left Card: 4D Assessment Summary */}
            <div className="tt-card-shadow flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 lg:col-span-7">
              <div>
                <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <HeartPulse className="h-4.5 w-4.5 text-[#29977B]" />
                      <h2 className="text-base font-bold text-slate-900">
                        1. ผลประเมินคุณภาพชีวิต 4 มิติ —{' '}
                        {primaryCase.nickname || primaryCase.fullName}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#008D59]">
                        {primaryCase.caseCode}
                      </span>{' '}
                      • {primaryCase.fullName} • พื้นที่ อ.{primaryCase.district} จ.
                      {primaryCase.province}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <RiskBadge
                      level={primaryCase.riskLevel}
                      assessed={Boolean(latestAssessment)}
                    />
                    <CaseStatusBadge status={primaryCase.status} />
                  </div>
                </div>

                {primaryCase.status === 'CLOSED' && (
                  <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    <strong>เคสนี้ปิดการดูแลแล้ว:</strong>{' '}
                    {primaryCase.closeReason || 'ดำเนินการช่วยเหลือครบถ้วนตามแผน'}
                    {primaryCase.closedAt
                      ? ` (เมื่อ ${formatThaiDate(primaryCase.closedAt)})`
                      : ''}
                  </div>
                )}

                {/* Sprint 2: Family Care Team Card + Self-Service Contact Update */}
                <div className="mb-4 rounded-xl border border-teal-100 bg-teal-50/40 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-teal-900">
                        ทีมผู้ดูแลประจำตัวบุตรหลาน:
                      </span>{' '}
                      {(primaryCase.assignments?.length ?? 0) > 0 ? (
                        <span className="text-slate-700">
                          {primaryCase.assignments!
                            .map(
                              (a) =>
                                `${a.user.fullName} (${ROLE_LABELS[a.user.role]})`,
                            )
                            .join(' • ')}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          เครือข่าย อสม. เขต {primaryCase.areaCode} (อ.{primaryCase.district})
                        </span>
                      )}
                    </div>
                    {user?.role === 'GUARDIAN' &&
                      primaryCase.status !== 'CLOSED' &&
                      !editingContact && (
                      <button
                        type="button"
                        onClick={() => {
                          setContactPhone(primaryCase.guardianPhone);
                          setContactNickname(primaryCase.nickname || '');
                          setEditingContact(true);
                        }}
                        className="rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                      >
                        แก้ไขเบอร์โทร / ชื่อเล่น
                      </button>
                    )}
                  </div>
                  {editingContact && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        updateContactMutation.mutate({
                          id: primaryCase.id,
                          guardianPhone: contactPhone,
                          nickname: contactNickname,
                        });
                      }}
                      className="mt-2.5 grid gap-2 border-t border-teal-100 pt-2.5 sm:grid-cols-12"
                    >
                      <input
                        required
                        minLength={4}
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="เบอร์โทรติดต่อผู้ปกครอง *"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-5"
                      />
                      <input
                        value={contactNickname}
                        onChange={(e) => setContactNickname(e.target.value)}
                        placeholder="ชื่อเล่นบุตรหลาน"
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                      />
                      <div className="flex gap-1.5 sm:col-span-3">
                        <button
                          type="submit"
                          disabled={updateContactMutation.isPending}
                          className="flex-1 rounded-lg bg-[#29977B] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#008D59]"
                        >
                          บันทึก
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingContact(false)}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-600"
                        >
                          ยกเลิก
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {latestAssessment ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>คะแนนแต่ละด้าน (0–100)</span>
                      <span>คะแนนต่ำกว่า 50 = ควรดูแลใกล้ชิด</span>
                    </div>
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
                  </div>
                ) : (
                  <div className="rounded-2xl border border-sky-200/70 bg-sky-50/60 p-5">
                    <p className="text-sm font-bold text-sky-900">
                      ส่งเรื่องให้อาสาสมัครในเขต {primaryCase.areaCode} แล้ว — กำลังรอประเมินรอบแรก
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-sky-800/90">
                      อาสาสมัคร (อสม.) จะติดต่อกลับเพื่อนัดหมายเยี่ยมบ้านและบันทึกคะแนนคุณภาพชีวิต 4 มิติ ระหว่างนี้คุณสามารถส่งข้อความนัดหมายหรือแจ้งรายละเอียดเพิ่มเติมได้ทางกล่องแชทด้านขวา
                    </p>
                  </div>
                )}

                {(primaryCase.attachments?.length ?? 0) > 0 && (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Paperclip className="h-4 w-4 text-[#29977B]" />
                      <span>
                        เอกสารประกอบของบุตรหลาน ({primaryCase.attachments!.length} ไฟล์)
                      </span>
                    </div>
                    <div className="space-y-2">
                      {primaryCase.attachments!.map((att) => (
                        <div
                          key={att.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-[#29977B]" />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-slate-900">
                                {att.originalName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {ATTACHMENT_CATEGORY_LABELS[att.category]} •{' '}
                                {formatFileSize(att.sizeBytes)} •{' '}
                                {formatThaiDate(att.createdAt)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void beneficiariesApi
                                .downloadAttachment(
                                  primaryCase.id,
                                  att.id,
                                  att.originalName,
                                )
                                .catch((err) =>
                                  toast.error(
                                    err instanceof ApiError
                                      ? err.message
                                      : 'ไม่สามารถดาวน์โหลดเอกสารได้',
                                  ),
                                )
                            }
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            ดาวน์โหลด
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Summary Strip (balances height & gives parents clear meaning) */}
              {latestAssessment && (
                <div className="mt-5 rounded-xl border border-slate-100 bg-[#F3F5FA]/80 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800">
                      คะแนนเฉลี่ยรวม:{' '}
                      <strong className="text-[#008D59]">{avgScore} / 100</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      ประเมินล่าสุด {formatThaiDate(latestAssessment.assessedAt)}
                    </span>
                  </div>
                  {latestAssessment.summaryNote && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      <strong className="text-slate-700">บันทึกการเยี่ยมบ้าน:</strong>{' '}
                      {latestAssessment.summaryNote}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Right Card: 2-Way Volunteer Chat */}
            <div
              ref={chatBoxRef}
              className={`tt-card-shadow flex flex-col rounded-2xl border bg-white p-6 lg:col-span-5 ${
                hasUnreadForCase(primaryCase.caseCode)
                  ? 'border-[#E26A00]/60 ring-2 ring-[#E26A00]/15'
                  : 'border-[#E5E7EB]'
              }`}
            >
              <div className="mb-3 flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-slate-900">
                    <MessageCircleHeart className="h-4.5 w-4.5 shrink-0 text-[#29977B]" />
                    <h2 className="truncate text-base font-bold">
                      2. คุยกับอาสาสมัคร (อสม.)
                    </h2>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    เขตพื้นที่ {primaryCase.areaCode} • เคส {primaryCase.caseCode} (
                    {primaryCase.nickname || primaryCase.fullName})
                  </p>
                </div>
                {hasUnreadForCase(primaryCase.caseCode) ? (
                  <span className="shrink-0 rounded-full bg-[#E26A00] px-2.5 py-0.5 text-[11px] font-bold text-white">
                    มีข้อความใหม่
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-[#3BAB80]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#008D59]">
                    อัปเดตทุก 10 วิ
                  </span>
                )}
              </div>

              {/* Two-way Coordination Message Thread (Fixed Height — scrolls internally) */}
              <div className="mb-3 h-64 shrink-0 space-y-2.5 overflow-y-auto overscroll-contain rounded-xl border border-slate-100 bg-[#F3F5FA] p-3">
                {!primaryCase.coordinations || primaryCase.coordinations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    ยังไม่มีประวัติการสนทนา พิมพ์ข้อความด้านล่างเพื่อเริ่มคุยกับ อสม. ได้เลย
                  </p>
                ) : (
                  [...primaryCase.coordinations].reverse().map((msg) => {
                    const isGuardianMsg =
                      msg.channel === 'FAMILY_SELF_CHECK' ||
                      msg.volunteer?.role === 'GUARDIAN';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isGuardianMsg ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            isGuardianMsg
                              ? 'rounded-br-sm bg-[#29977B] text-white'
                              : 'rounded-bl-sm border border-[#E5E7EB] bg-white text-slate-800'
                          }`}
                        >
                          <div
                            className={`mb-0.5 text-[10px] font-semibold ${
                              isGuardianMsg ? 'text-white/80' : 'text-[#008D59]'
                            }`}
                          >
                            {isGuardianMsg
                              ? `คุณ (${msg.volunteer?.fullName || 'ผู้ปกครอง'})`
                              : `${msg.volunteer?.fullName || 'อาสาสมัคร / เจ้าหน้าที่'} • ${
                                  COORDINATION_CHANNEL_LABELS[msg.channel] ?? msg.channel
                                }`}
                          </div>
                          <p className="whitespace-pre-line">{msg.note}</p>
                        </div>
                        <span className="mt-0.5 px-1 text-[10px] text-slate-400">
                          {formatThaiDate(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {user?.role === 'GUARDIAN' ? (
                <form onSubmit={handleSelfCheck} className="space-y-2.5">
                  <textarea
                    ref={replyTextareaRef}
                    rows={2}
                    required
                    minLength={3}
                    value={concernText}
                    onChange={(e) => setConcernText(e.target.value)}
                    placeholder="พิมพ์ข้อความคุยกับ อสม. หรือแจ้งความต้องการช่วยเหลือ..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm focus:border-[#29977B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={selfCheckMutation.isPending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#29977B] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#008D59] disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                    ส่งข้อความถึงอาสาสมัครในพื้นที่
                  </button>
                </form>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
                  โหมดดูตัวอย่าง — เฉพาะบัญชีผู้ปกครองเท่านั้นที่ส่งข้อความในช่องนี้ได้
                </div>
              )}
            </div>
          </div>

          {/* 3. JOS Table List + Co-design Feedback */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-900">
                3. ร่วมจัดวางแผนบริการ (JOS) และติดตามนัดหมาย
              </h2>
            </div>

            {!primaryCase.carePlans || primaryCase.carePlans.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                ยังไม่มีแผนพัฒนาคุณภาพชีวิตรายปี
              </div>
            ) : (
              primaryCase.carePlans.map((plan) => (
                <div key={plan.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {plan.title} (ปีงบประมาณ {plan.fiscalYear})
                    </h3>
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                      {CARE_PLAN_STATUS_LABELS[plan.status]}
                    </span>
                  </div>

                  <DataTable<CarePlanItem>
                    compact
                    data={plan.items}
                    rowKey={(item) => item.id}
                    columns={[
                      {
                        key: 'dim',
                        header: 'มิติ',
                        render: (item) => <DimensionBadge dimension={item.dimension} />,
                      },
                      {
                        key: 'goal',
                        header: 'รายการบริการ / เป้าหมาย',
                        render: (item) => (
                          <div>
                            <div className="font-semibold text-slate-900">{item.goalTitle}</div>
                            {item.progressNote && (
                              <div className="text-xs text-slate-500">{item.progressNote}</div>
                            )}
                          </div>
                        ),
                      },
                      {
                        key: 'escort',
                        header: 'ผู้ช่วยพาเข้าบริการ / นัดหมาย',
                        render: (item) =>
                          item.escorts && item.escorts.length > 0 ? (
                            <div className="text-xs text-teal-800">
                              <div className="font-semibold">
                                {item.escorts[0].servicePlace} ({formatThaiDate(item.escorts[0].scheduledAt)})
                              </div>
                              <div className="text-slate-500">
                                อสม.: {item.escorts[0].volunteer?.fullName} •{' '}
                                {ESCORT_STATUS_LABELS[item.escorts[0].status]}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              กำหนดส่ง {formatThaiDate(item.dueDate)}
                            </span>
                          ),
                      },
                      {
                        key: 'status',
                        header: 'สถานะ',
                        render: (item) => <PlanItemStatusBadge status={item.status} />,
                      },
                    ]}
                  />

                  {/* Guardian Co-design Feedback */}
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
                    <p className="mb-2 text-xs font-semibold text-slate-700">
                      ความเห็นและการร่วมยืนยันแผนจากผู้ปกครอง:
                    </p>
                    {plan.feedbacks && plan.feedbacks.length > 0 && (
                      <ul className="mb-3 space-y-1.5">
                        {plan.feedbacks.map((fb) => (
                          <li
                            key={fb.id}
                            className="rounded-lg bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900"
                          >
                            <strong>{fb.guardian?.fullName}:</strong> {fb.suggestion}{' '}
                            <span className="text-emerald-700">
                              ({formatThaiDate(fb.createdAt)})
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {user?.role === 'GUARDIAN' ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const suggestion = (feedbackDrafts[plan.id] || '').trim();
                          if (suggestion.length < 2) {
                            toast.error('กรุณากรอกข้อเสนอแนะอย่างน้อย 2 ตัวอักษร');
                            return;
                          }
                          feedbackMutation.mutate({ planId: plan.id, suggestion });
                        }}
                        className="flex flex-col gap-2 sm:flex-row"
                      >
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={feedbackDrafts[plan.id] || ''}
                          onChange={(e) =>
                            setFeedbackDrafts((prev) => ({
                              ...prev,
                              [plan.id]: e.target.value,
                            }))
                          }
                          placeholder="ยืนยันแผน หรือเสนอวันเวลา/ความต้องการเพิ่มเติมของครอบครัว..."
                          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={feedbackMutation.isPending}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          ยืนยันและส่งความเห็นร่วมแผน
                        </button>
                      </form>
                    ) : (
                      <p className="text-xs text-slate-500">
                        โหมดดูตัวอย่าง — เฉพาะผู้ปกครองเท่านั้นที่ยืนยันและส่งความเห็นร่วมแผนได้
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* 3. Literacy Hub & Protection News Table List */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-slate-900">
            4. คลังความรอบรู้ครอบครัวและข่าวสารการคุ้มครองเด็ก
          </h2>
        </div>

        <DataTable<ProtectionNews>
          compact
          data={filteredNews}
          rowKey={(item) => item.id}
          searchPlaceholder="ค้นหาหัวข้อข่าวหรือสื่อความรอบรู้..."
          searchFilter={(item, q) =>
            item.title.toLowerCase().includes(q) ||
            item.content.toLowerCase().includes(q) ||
            item.district.toLowerCase().includes(q)
          }
          toolbarExtra={
            <select
              value={newsCategory}
              onChange={(e) => setNewsCategory(e.target.value as NewsCategory | '')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">ทุกหมวดหมู่</option>
              <option value="LITERACY">คลังความรอบรู้</option>
              <option value="NEWS">ข่าวคุ้มครองเด็ก</option>
              <option value="ALERT">แจ้งเตือนเฝ้าระวัง</option>
            </select>
          }
          columns={[
            {
              key: 'cat',
              header: 'หมวดหมู่',
              cellClassName: 'whitespace-nowrap',
              render: (item) => (
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
                  {item.category === 'LITERACY'
                    ? 'คลังความรอบรู้'
                    : item.category === 'ALERT'
                      ? 'แจ้งเตือน'
                      : 'ข่าวคุ้มครองเด็ก'}
                </span>
              ),
            },
            {
              key: 'title',
              header: 'หัวข้อ / รายละเอียด',
              render: (item) => (
                <div>
                  <div className="font-semibold text-slate-900">{item.title}</div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                    {item.content}
                  </div>
                </div>
              ),
            },
            {
              key: 'district',
              header: 'พื้นที่ / วันที่',
              cellClassName: 'whitespace-nowrap text-xs text-slate-500',
              render: (item) => (
                <div>
                  <div className="font-medium text-slate-700">{item.district}</div>
                  <div>{formatThaiDate(item.publishedAt)}</div>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Guardian Child Registration Modal */}
      {childModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setChildModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="เพิ่มข้อมูลบุตรหลานเพื่อแจ้งอาสาสมัครรับเรื่อง"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  เพิ่มข้อมูลบุตรหลานและส่งเรื่องให้อาสาสมัคร
                </h2>
                <p className="text-xs text-slate-500">
                  เมื่อบันทึกแล้ว อาสาสมัคร (อสม./ข่ายงานสังคม) ในเขตพื้นที่ของคุณจะได้รับการแจ้งเตือนทันที
                </p>
              </div>
              <button
                type="button"
                aria-label="ปิดหน้าต่าง"
                onClick={() => setChildModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 flex items-start gap-2 rounded-xl bg-[#3BAB80]/10 p-3 text-xs text-[#008D59]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                เลขบัตรประจำตัวประชาชนของบุตรหลานจะถูกปกปิด (Mask) อัตโนมัติฝั่งเซิร์ฟเวอร์ตามหลัก PDPA
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                registerChildMutation.mutate();
              }}
              className="space-y-3.5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ชื่อ-นามสกุลเด็ก *
                  </label>
                  <input
                    required
                    minLength={2}
                    value={childForm.fullName}
                    onChange={(e) =>
                      setChildForm({ ...childForm, fullName: e.target.value })
                    }
                    placeholder="เช่น เด็กหญิงใจดี มีสุข"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ชื่อเล่น
                  </label>
                  <input
                    value={childForm.nickname}
                    onChange={(e) =>
                      setChildForm({ ...childForm, nickname: e.target.value })
                    }
                    placeholder="เช่น น้องใจดี"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    วันเกิด *
                  </label>
                  <input
                    type="date"
                    required
                    max={getLocalTodayIso()}
                    value={childForm.birthDate}
                    onChange={(e) =>
                      setChildForm({ ...childForm, birthDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    เลขบัตรประชาชนเด็ก (ไม่บังคับ — จะถูก Mask อัตโนมัติ)
                  </label>
                  <input
                    minLength={childForm.nationalId.trim() ? 4 : undefined}
                    value={childForm.nationalId}
                    onChange={(e) =>
                      setChildForm({ ...childForm, nationalId: e.target.value })
                    }
                    placeholder="กรอกหรือไม่กรอกก็ได้ (เช่น 1349900123456)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  เบอร์โทรติดต่อผู้ปกครอง (เพื่อให้อาสาสมัครติดต่อกลับ) *
                </label>
                <input
                  required
                  minLength={4}
                  value={childForm.guardianPhone}
                  onChange={(e) =>
                    setChildForm({ ...childForm, guardianPhone: e.target.value })
                  }
                  placeholder="08x-xxx-xxxx"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    เลือกพื้นที่คุ้มครอง (ตำบล / อำเภอ) เพื่อให้ตรงกับอาสาสมัครในพื้นที่ *
                  </label>
                  {areas.length > 0 ? (
                    <select
                      value={childForm.areaCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        const found = areas.find((a) => a.areaCode === code);
                        setChildForm({
                          ...childForm,
                          areaCode: code,
                          district: found?.district ?? childForm.district,
                          province: found?.province ?? childForm.province,
                        });
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {areas.map((a) => (
                        <option key={a.id} value={a.areaCode}>
                          ต.{a.subdistrict} อ.{a.district} จ.{a.province} ({a.areaCode})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={childForm.areaCode}
                      onChange={(e) =>
                        setChildForm({ ...childForm, areaCode: e.target.value })
                      }
                      placeholder="UBN-01"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    อำเภอ (รหัสเขต {childForm.areaCode})
                  </label>
                  <input
                    readOnly={areas.length > 0}
                    value={childForm.district}
                    onChange={(e) =>
                      setChildForm({ ...childForm, district: e.target.value })
                    }
                    className={
                      areas.length > 0
                        ? 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600'
                        : 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm'
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    จังหวัด
                  </label>
                  <input
                    readOnly={areas.length > 0}
                    value={childForm.province}
                    onChange={(e) =>
                      setChildForm({ ...childForm, province: e.target.value })
                    }
                    className={
                      areas.length > 0
                        ? 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600'
                        : 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm'
                    }
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  เรื่องที่ต้องการให้อาสาสมัครช่วยประสานงาน / ความกังวลเบื้องต้น
                </label>
                <textarea
                  rows={3}
                  value={childForm.concernNote}
                  onChange={(e) =>
                    setChildForm({ ...childForm, concernNote: e.target.value })
                  }
                  placeholder="เช่น ต้องการปรึกษาเรื่องทุนการศึกษา ค่าเดินทางไปโรงเรียน หรือตรวจสุขภาพพัฒนาการเด็ก..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChildModalOpen(false)}
                  className="rounded-full border border-slate-300 bg-white px-5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={registerChildMutation.isPending}
                  className="rounded-full bg-[#29977B] px-6 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#008D59] disabled:opacity-60"
                >
                  {registerChildMutation.isPending
                    ? 'กำลังส่งข้อมูล...'
                    : 'บันทึกและส่งเรื่องให้อาสาสมัคร'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
