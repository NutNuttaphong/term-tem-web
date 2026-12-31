import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Car,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  HandHeart,
  MessageCircleHeart,
  Reply,
  Search,
} from 'lucide-react';
import { ApiError, networkApi } from '../../api/client';
import { DimensionBadge, RiskBadge } from '../../components/Badges';
import { CaseChatThread } from '../../components/CaseChatThread';
import { DataTable } from '../../components/DataTable';
import { useToast } from '../../stores/toast-context';
import {
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_STATUS_LABELS,
  ESCORT_STATUS_LABELS,
  formatThaiDate,
  getHoursElapsed,
  getLocalTodayIso,
  type Beneficiary,
  type ConversationFilter,
  type EscortStatus,
  type RiskLevel,
  type ServiceEscort,
} from '../../types/domain';

export function NetworkPortalPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [riskFilter, setRiskFilter] = useState<RiskLevel | ''>('');
  const [queueTab, setQueueTab] = useState<'ASSESSED' | 'UNASSESSED' | 'ALL'>('ASSESSED');

  // Server-side paginated Incoming Unassessed Guardian Requests
  const [intakeSearchInput, setIntakeSearchInput] = useState('');
  const [intakeSearch, setIntakeSearch] = useState('');
  const [intakePage, setIntakePage] = useState(1);
  const [intakePageSize, setIntakePageSize] = useState(4);

  // Scalable 2-pane Inbox state
  const [convSearchInput, setConvSearchInput] = useState('');
  const [convSearch, setConvSearch] = useState('');
  const [convFilter, setConvFilter] = useState<ConversationFilter>('ALL');
  const [convPage, setConvPage] = useState(1);
  const [selectedConvId, setSelectedConvId] = useState<string>('');

  // Slide-over quick chat drawer (keeps scroll position in large tables)
  const [drawerCaseId, setDrawerCaseId] = useState<string | null>(null);

  const [escortItemId, setEscortItemId] = useState('');
  const [escortPlace, setEscortPlace] = useState('');
  const [escortDate, setEscortDate] = useState(() => getLocalTodayIso());
  const [escortBarrier, setEscortBarrier] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setIntakeSearch(intakeSearchInput.trim());
      setIntakePage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [intakeSearchInput]);

  useEffect(() => {
    setIntakePage(1);
  }, [intakePageSize]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setConvSearch(convSearchInput.trim());
      setConvPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [convSearchInput]);

  useEffect(() => {
    if (!drawerCaseId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerCaseId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerCaseId]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['network-tasks'],
    queryFn: () => networkApi.tasks(),
    refetchInterval: 15_000,
  });

  const { data: intakePaged, isFetching: intakeFetching } = useQuery({
    queryKey: [
      'network-pending-intake',
      intakeSearch,
      intakePage,
      intakePageSize,
    ],
    queryFn: () =>
      networkApi.pendingIntake({
        q: intakeSearch || undefined,
        page: intakePage,
        pageSize: intakePageSize,
      }),
    refetchInterval: 15_000,
    placeholderData: (prev) => prev,
  });

  const {
    data: conversationsData,
    isLoading: convLoading,
    isFetching: convFetching,
  } = useQuery({
    queryKey: ['network-conversations', convSearch, convFilter, convPage],
    queryFn: () =>
      networkApi.conversations({
        q: convSearch || undefined,
        filter: convFilter,
        page: convPage,
        pageSize: 12,
      }),
    refetchInterval: 15_000,
  });

  const escortMutation = useMutation({
    mutationFn: (itemId: string) =>
      networkApi.createEscort(itemId, {
        servicePlace: escortPlace.trim(),
        scheduledAt: new Date(escortDate).toISOString(),
        barrierNote: escortBarrier.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      setEscortPlace('');
      setEscortBarrier('');
      toast.success('บันทึกนัดหมายอาสาพาเข้าบริการเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถบันทึกนัดหมายพาเข้าบริการได้',
      );
    },
  });

  const updateEscortMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: EscortStatus }) =>
      networkApi.updateEscort(id, { status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      toast.success(
        `อัปเดตสถานะพาเข้าบริการเป็น "${ESCORT_STATUS_LABELS[updated.status]}" แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถอัปเดตสถานะพาเข้าบริการได้',
      );
    },
  });

  // Sprint 2: 2-way linked escalation of a BLOCKED escort into a System 4/5 PolicyConstraint
  const escalateEscortMutation = useMutation({
    mutationFn: (escortId: string) => networkApi.escalateEscort(escortId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['constraints'] });
      queryClient.invalidateQueries({ queryKey: ['district-overview'] });
      toast.success('ส่งต่อและเชื่อมโยงอุปสรรคพาเข้าบริการสู่ข้อจำกัดระดับอำเภอเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถส่งต่ออุปสรรคบริการได้',
      );
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
        กำลังโหลดงานภาคสนามข่ายงานสังคม...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        <p>ไม่สามารถโหลดงานภาคสนามข่ายงานสังคมได้ กรุณาลองใหม่อีกครั้ง</p>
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

  const isAssessedCase = (c: Beneficiary) =>
    (c.assessments?.length ?? 0) > 0;

  const pendingIntakeCases = data.cases.filter(
    (c) => !isAssessedCase(c) && c.status !== 'CLOSED',
  );
  const assessedCases = data.cases.filter((c) => isAssessedCase(c));

  const tabBaseCases =
    queueTab === 'ASSESSED'
      ? assessedCases
      : queueTab === 'UNASSESSED'
        ? pendingIntakeCases
        : data.cases;

  const filteredCases = riskFilter
    ? tabBaseCases.filter((c) => isAssessedCase(c) && c.riskLevel === riskFilter)
    : tabBaseCases;

  const convItems = conversationsData?.items ?? [];
  const activeInboxCaseId =
    selectedConvId && convItems.some((c) => c.beneficiaryId === selectedConvId)
      ? selectedConvId
      : selectedConvId || convItems[0]?.beneficiaryId || '';

  const openQuickChatDrawer = (beneficiaryId: string) => {
    setSelectedConvId(beneficiaryId);
    setDrawerCaseId(beneficiaryId);
  };

  const handleEscortSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetItem = escortItemId || data.openPlanItems[0]?.id;
    if (!targetItem) {
      toast.error('ยังไม่มีกิจกรรมบริการที่เปิดรอพาเข้าบริการ');
      return;
    }
    if (escortPlace.trim().length < 2) {
      toast.error('กรุณาระบุสถานที่พาเข้ารับบริการอย่างน้อย 2 ตัวอักษร');
      return;
    }
    if (escortDate < getLocalTodayIso()) {
      toast.error('วันนัดหมายพาเข้าบริการต้องไม่เป็นวันที่ย้อนหลัง');
      return;
    }
    escortMutation.mutate(targetItem);
  };

  return (
    <div className="space-y-6">
      <div className="tt-hero-gradient rounded-2xl border-b-4 border-[#3BA184] p-6 text-white tt-card-shadow">
        <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
          ระบบที่ 2 • ข่ายงานสังคม (ผู้นำชุมชน, อสม. และจิตอาสา)
        </span>
        <h1 className="mt-2 text-2xl font-bold">
          ศูนย์ปฏิบัติการภาคสนามข่ายงานสังคม
        </h1>
        <p className="mt-1 text-sm text-teal-50">
          ประเมินภาวะคุกคามคุณภาพชีวิตเด็ก • ประสานความเข้าใจกับผู้ปกครองและเด็ก • ผู้ช่วยพาเข้าบริการ
        </p>
      </div>

      {/* Incoming Unassessed Guardian Requests Inbox (Server-side Paginated) */}
      {(pendingIntakeCases.length > 0 ||
        (intakePaged?.meta.total ?? 0) > 0 ||
        intakeSearch.length > 0) && (
        <div className="tt-card-shadow rounded-2xl border border-[#E26A00]/30 bg-white p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-block rounded-full bg-[#E26A00]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#B85200]">
                คำขอรับเรื่องใหม่ • รอตรวจสอบและประเมินรอบแรก (
                {intakePaged?.meta.total ?? pendingIntakeCases.length} เคส)
              </span>
              <h2 className="mt-1 text-base font-bold text-slate-900">
                เคสเด็กที่ลงทะเบียนใหม่ (ยังไม่เคยประเมิน 4 มิติ)
              </h2>
              <p className="text-xs text-slate-500">
                ติดต่อผู้ปกครองเพื่อยืนยันข้อมูลและบันทึกแบบประเมิน 4 มิติรอบแรก เคสจึงจะถูกจัดระดับความเสี่ยงเข้าสู่คิวติดตามดูแล
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-60 sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={intakeSearchInput}
                  onChange={(e) => setIntakeSearchInput(e.target.value)}
                  placeholder="ค้นหารหัสเคส ชื่อเด็ก ผู้ปกครอง..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-[#E26A00] focus:outline-none"
                />
              </div>
              {intakeFetching && (
                <span className="text-[11px] text-slate-400">กำลังโหลด...</span>
              )}
            </div>
          </div>

          {(intakePaged?.items ?? pendingIntakeCases).length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-6 text-center text-xs text-slate-500">
              ไม่พบเคสรอประเมินรอบแรกที่ตรงกับคำค้นหา "{intakeSearch}"
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(intakePaged?.items ?? pendingIntakeCases).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F3F5FA]/70 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#008D59]">
                        {c.caseCode}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {getHoursElapsed(c.createdAt) >= 48 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            รอประเมินเกิน 48 ชม.
                          </span>
                        )}
                        <RiskBadge level={c.riskLevel} assessed={false} />
                      </div>
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {c.fullName}{' '}
                      {c.nickname && (
                        <span className="font-normal text-slate-500">
                          ({c.nickname})
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      ผู้ปกครอง: <strong>{c.guardianName}</strong> • โทร{' '}
                      {c.guardianPhone}
                    </div>
                    {c.summary && (
                      <p className="mt-2 line-clamp-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-700 ring-1 ring-slate-200/70">
                        {c.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => openQuickChatDrawer(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#3BAB80]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#008D59] hover:bg-[#3BAB80]/10"
                    >
                      <Reply className="h-3.5 w-3.5" />
                      คุย/นัดหมายผู้ปกครอง
                    </button>
                    <Link
                      to={`/cases/${c.id}/assess`}
                      state={{ from: '/portal/network' }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#29977B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008D59]"
                    >
                      รับเรื่องและประเมิน 4 มิติ
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          {intakePaged?.meta && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  แสดง{' '}
                  <strong className="text-slate-900">
                    {intakePaged.items.length === 0
                      ? 0
                      : (intakePaged.meta.page - 1) *
                          intakePaged.meta.pageSize +
                        1}
                    –
                    {(intakePaged.meta.page - 1) * intakePaged.meta.pageSize +
                      intakePaged.items.length}
                  </strong>{' '}
                  จาก{' '}
                  <strong className="text-slate-900">
                    {intakePaged.meta.total}
                  </strong>{' '}
                  เคส
                </span>
                <span className="text-slate-300">|</span>
                <label className="inline-flex items-center gap-1.5">
                  <span>แสดงต่อหน้า</span>
                  <select
                    aria-label="จำนวนคำขอรับเรื่องใหม่ต่อหน้า"
                    value={intakePageSize}
                    onChange={(e) => setIntakePageSize(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value={4}>4</option>
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={intakePaged.meta.page <= 1}
                  onClick={() => setIntakePage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  ก่อนหน้า
                </button>
                <span className="px-2 font-medium text-slate-700">
                  หน้า {intakePaged.meta.page} / {intakePaged.meta.totalPages}
                </span>
                <button
                  type="button"
                  disabled={intakePaged.meta.page >= intakePaged.meta.totalPages}
                  onClick={() =>
                    setIntakePage((p) =>
                      Math.min(intakePaged.meta.totalPages, p + 1),
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  ถัดไป
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 1. Field Assessment Queue Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-[#29977B]" />
            <h2 className="text-base font-bold text-slate-900">
              1. คิวเยี่ยมบ้านและติดตามเคส 4 มิติในพื้นที่
            </h2>
          </div>
          <Link
            to="/cases"
            className="text-xs font-semibold text-[#008D59] hover:underline"
          >
            ขึ้นทะเบียนเคสใหม่ →
          </Link>
        </div>

        <DataTable<Beneficiary>
          compact
          data={filteredCases}
          rowKey={(c) => c.id}
          searchPlaceholder="ค้นหารหัสเคส ชื่อเด็ก หรือผู้ปกครอง..."
          searchFilter={(c, q) =>
            [c.caseCode, c.fullName, c.nickname, c.guardianName, c.district]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          toolbarExtra={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setQueueTab('ASSESSED')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    queueTab === 'ASSESSED'
                      ? 'bg-[#29977B] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ประเมินแล้ว ({assessedCases.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueueTab('UNASSESSED');
                    setRiskFilter('');
                  }}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    queueTab === 'UNASSESSED'
                      ? 'bg-[#E26A00] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  รอประเมินรอบแรก ({pendingIntakeCases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQueueTab('ALL')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    queueTab === 'ALL'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ทั้งหมด ({data.cases.length})
                </button>
              </div>
              {queueTab !== 'UNASSESSED' && (
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value as RiskLevel | '')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">ทุกระดับความเสี่ยง</option>
                  <option value="CRITICAL">วิกฤตเร่งด่วน</option>
                  <option value="HIGH">เสี่ยงสูง</option>
                  <option value="MEDIUM">เฝ้าระวัง</option>
                  <option value="LOW">ปกติ</option>
                </select>
              )}
            </div>
          }
          columns={[
            {
              key: 'code',
              header: 'รหัสเคส',
              cellClassName: 'font-mono text-xs font-semibold text-teal-700 whitespace-nowrap',
              render: (c) => c.caseCode,
            },
            {
              key: 'child',
              header: 'เด็ก / เยาวชน',
              render: (c) => (
                <div>
                  <span className="font-semibold text-slate-900">{c.fullName}</span>
                  {c.nickname && (
                    <span className="ml-1.5 text-xs text-slate-500">({c.nickname})</span>
                  )}
                </div>
              ),
            },
            {
              key: 'guardian',
              header: 'ผู้ปกครอง / ติดต่อ',
              cellClassName: 'text-xs',
              render: (c) => (
                <div>
                  <div className="text-slate-800">{c.guardianName}</div>
                  <div className="text-slate-500">{c.guardianPhone}</div>
                </div>
              ),
            },
            {
              key: 'risk',
              header: 'ระดับความเสี่ยง',
              render: (c) => (
                <RiskBadge level={c.riskLevel} assessed={isAssessedCase(c)} />
              ),
            },
            {
              key: 'action',
              header: 'ประเมิน',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (c) => (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openQuickChatDrawer(c.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#3BAB80]/40 bg-[#3BAB80]/10 px-2.5 py-1.5 text-xs font-semibold text-[#008D59] hover:bg-[#3BAB80]/20"
                  >
                    <Reply className="h-3.5 w-3.5" />
                    คุย/ตอบกลับ
                  </button>
                  <Link
                    to={`/cases/${c.id}/assess`}
                    state={{ from: '/portal/network' }}
                    className="inline-block rounded-lg bg-[#29977B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008D59]"
                  >
                    ประเมิน 4 มิติ
                  </Link>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* 2. Scalable 2-Pane Messaging Inbox (Supports 1,000-10,000+ Cases) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircleHeart className="h-5 w-5 text-[#29977B]" />
            <h2 className="text-base font-bold text-slate-900">
              2. กล่องข้อความตอบกลับผู้ปกครองและประสานความเข้าใจ
            </h2>
            {(conversationsData?.waitingCount ?? 0) > 0 && (
              <span className="rounded-full bg-[#E26A00] px-2.5 py-0.5 text-[11px] font-bold text-white">
                รอตอบกลับ {conversationsData?.waitingCount} เคส
              </span>
            )}
          </div>
          <span className="rounded-full bg-[#3BAB80]/12 px-3 py-0.5 text-[11px] font-medium text-[#008D59]">
            ค้นหาและแบ่งหน้าฝั่งเซิร์ฟเวอร์ • อัปเดตอัตโนมัติทุก 15 วิ
          </span>
        </div>

        <div className="tt-card-shadow grid overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white lg:h-[560px] lg:grid-cols-12">
          {/* Left Pane: Searchable, Filterable, Paginated Conversation List */}
          <div className="flex min-h-0 flex-col border-b border-slate-200/80 lg:col-span-5 lg:h-full lg:border-r lg:border-b-0">
            <div className="shrink-0 space-y-2.5 border-b border-slate-100 bg-slate-50/60 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={convSearchInput}
                  onChange={(e) => setConvSearchInput(e.target.value)}
                  placeholder="ค้นหารหัสเคส ชื่อเด็ก ผู้ปกครอง หรือเบอร์โทร..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-8 text-xs focus:border-[#29977B] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setConvFilter('WAITING_REPLY');
                    setConvPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    convFilter === 'WAITING_REPLY'
                      ? 'bg-[#E26A00] text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  รอตอบกลับ
                  {(conversationsData?.waitingCount ?? 0) > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                        convFilter === 'WAITING_REPLY'
                          ? 'bg-white/25 text-white'
                          : 'bg-[#E26A00]/15 text-[#B85200]'
                      }`}
                    >
                      {conversationsData?.waitingCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConvFilter('ACTIVE');
                    setConvPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    convFilter === 'ACTIVE'
                      ? 'bg-[#29977B] text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  มีประวัติคุย
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConvFilter('ALL');
                    setConvPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    convFilter === 'ALL'
                      ? 'bg-slate-800 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                  }`}
                >
                  ทุกเคส
                </button>
                {convFetching && !convLoading && (
                  <span className="ml-auto text-[10px] text-slate-400">
                    กำลังอัปเดต...
                  </span>
                )}
              </div>
            </div>

            <div className="h-[340px] min-h-0 divide-y divide-slate-100 overflow-y-auto overscroll-contain lg:h-auto lg:flex-1">
              {convLoading ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  กำลังโหลดรายการสนทนา...
                </div>
              ) : convItems.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {convFilter === 'WAITING_REPLY'
                    ? 'ไม่มีข้อความผู้ปกครองที่รอตอบกลับในขณะนี้'
                    : 'ไม่พบเคสที่ตรงกับคำค้นหา'}
                </div>
              ) : (
                convItems.map((item) => {
                  const isSelected = item.beneficiaryId === activeInboxCaseId;
                  return (
                    <button
                      key={item.beneficiaryId}
                      type="button"
                      onClick={() => setSelectedConvId(item.beneficiaryId)}
                      className={`flex w-full flex-col gap-1 px-3.5 py-3 text-left transition ${
                        isSelected
                          ? 'bg-[#3BAB80]/12 ring-1 ring-inset ring-[#29977B]/35'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-[#008D59]">
                            {item.caseCode}
                          </span>
                          {item.waitingForReply && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E26A00]/15 px-2 py-0.5 text-[10px] font-bold text-[#B85200]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#E26A00]" />
                              รอตอบ
                            </span>
                          )}
                          {!item.assessed && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              รอประเมิน
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {formatThaiDate(item.lastActivityAt)}
                        </span>
                      </div>
                      <div className="truncate text-xs font-bold text-slate-900">
                        {item.fullName}
                        {item.nickname && (
                          <span className="ml-1 font-normal text-slate-500">
                            ({item.nickname})
                          </span>
                        )}
                        <span className="ml-1.5 font-normal text-slate-500">
                          • ผู้ปกครอง: {item.guardianName}
                        </span>
                      </div>
                      <p className="line-clamp-1 text-[11px] text-slate-600">
                        {item.lastMessage ? (
                          <>
                            <span
                              className={
                                item.waitingForReply
                                  ? 'font-semibold text-[#B85200]'
                                  : 'font-medium text-slate-500'
                              }
                            >
                              {item.waitingForReply ? 'ผู้ปกครอง: ' : 'เจ้าหน้าที่: '}
                            </span>
                            {item.lastMessage.note}
                          </>
                        ) : (
                          <span className="text-slate-400">
                            ยังไม่มีข้อความสนทนา — คลิกเพื่อเริ่มส่งข้อความ
                          </span>
                        )}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Server-side Pagination Bar */}
            {conversationsData && conversationsData.total > 0 && (
              <div className="flex shrink-0 items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600">
                <span>
                  ทั้งหมด {conversationsData.total.toLocaleString()} เคส
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={conversationsData.page <= 1}
                    onClick={() => setConvPage((p) => Math.max(1, p - 1))}
                    aria-label="หน้าก่อนหน้า"
                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-medium">
                    {conversationsData.page} / {conversationsData.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={conversationsData.page >= conversationsData.totalPages}
                    onClick={() =>
                      setConvPage((p) =>
                        Math.min(conversationsData.totalPages, p + 1),
                      )
                    }
                    aria-label="หน้าถัดไป"
                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Pane: Active Per-Case Chat Thread */}
          <div className="min-h-0 lg:col-span-7 lg:h-full">
            {activeInboxCaseId ? (
              <CaseChatThread
                beneficiaryId={activeInboxCaseId}
                heightClass="h-[380px] lg:h-auto lg:flex-1"
              />
            ) : (
              <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-2 p-8 text-center text-xs text-slate-400">
                <MessageCircleHeart className="h-8 w-8 text-slate-300" />
                <p>เลือกรายการสนทนาทางด้านซ้ายเพื่อดูประวัติและตอบกลับผู้ปกครอง</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Service Escort Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Car className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-slate-900">
            3. ผู้ช่วยพาเข้าบริการ (Service Escort Tracker)
          </h2>
        </div>

        <form
          onSubmit={handleEscortSubmit}
          className="grid gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 sm:grid-cols-12"
        >
          <select
            value={escortItemId || data.openPlanItems[0]?.id || ''}
            onChange={(e) => setEscortItemId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          >
            {data.openPlanItems.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.carePlan?.beneficiary?.caseCode}] {item.goalTitle}
              </option>
            ))}
          </select>
          <input
            required
            minLength={2}
            value={escortPlace}
            onChange={(e) => setEscortPlace(e.target.value)}
            placeholder="สถานที่พาเข้ารับบริการ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          />
          <input
            type="date"
            required
            min={getLocalTodayIso()}
            value={escortDate}
            onChange={(e) => setEscortDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            value={escortBarrier}
            onChange={(e) => setEscortBarrier(e.target.value)}
            placeholder="หมายเหตุ (ถ้ามี)"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <button
            type="submit"
            disabled={escortMutation.isPending}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 sm:col-span-2"
          >
            <HandHeart className="h-3.5 w-3.5" />
            รับอาสาพาไป
          </button>
        </form>

        <DataTable<ServiceEscort>
          compact
          data={data.escorts}
          rowKey={(escort) => escort.id}
          searchPlaceholder="ค้นหาชื่อเด็ก กิจกรรม หรือสถานที่พาเข้าบริการ..."
          searchFilter={(escort, q) =>
            [
              escort.servicePlace,
              escort.carePlanItem?.goalTitle,
              escort.carePlanItem?.carePlan?.beneficiary?.fullName,
              escort.barrierNote,
            ]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          columns={[
            {
              key: 'date',
              header: 'วันนัดหมาย',
              cellClassName: 'whitespace-nowrap text-xs font-medium text-slate-700',
              render: (escort) => formatThaiDate(escort.scheduledAt),
            },
            {
              key: 'case',
              header: 'เคส / มิติ',
              render: (escort) => (
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-slate-900">
                    {escort.carePlanItem?.carePlan?.beneficiary?.nickname ||
                      escort.carePlanItem?.carePlan?.beneficiary?.fullName ||
                      '-'}
                  </div>
                  {escort.carePlanItem && (
                    <DimensionBadge dimension={escort.carePlanItem.dimension} />
                  )}
                </div>
              ),
            },
            {
              key: 'goal',
              header: 'บริการ / สถานที่',
              cellClassName: 'text-xs',
              render: (escort) => (
                <div>
                  <div className="font-semibold text-slate-900">
                    {escort.carePlanItem?.goalTitle}
                  </div>
                  <div className="text-slate-600">สถานที่: {escort.servicePlace}</div>
                  {escort.barrierNote && (
                    <div className="text-amber-800">หมายเหตุ: {escort.barrierNote}</div>
                  )}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'สถานะการพาเข้าบริการ',
              render: (escort) => (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="อัปเดตสถานะพาเข้าบริการ"
                    value={escort.status}
                    onChange={(e) =>
                      updateEscortMutation.mutate({
                        id: escort.id,
                        status: e.target.value as EscortStatus,
                      })
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                  >
                    {(Object.keys(ESCORT_STATUS_LABELS) as EscortStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {ESCORT_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                  {escort.linkedConstraint ? (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        escort.linkedConstraint.status === 'RESOLVED'
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-violet-50 text-violet-800 ring-1 ring-violet-200'
                      }`}
                      title={escort.linkedConstraint.resolutionNote || escort.linkedConstraint.title}
                    >
                      ข้อจำกัด{CONSTRAINT_LEVEL_LABELS[escort.linkedConstraint.level]}:{' '}
                      {CONSTRAINT_STATUS_LABELS[escort.linkedConstraint.status]}
                    </span>
                  ) : (
                    escort.status === 'BLOCKED' && (
                      <button
                        type="button"
                        disabled={escalateEscortMutation.isPending}
                        onClick={() => escalateEscortMutation.mutate(escort.id)}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                      >
                        ส่งต่อข้อจำกัดอำเภอ
                      </button>
                    )
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Quick Slide-over Chat Drawer (opens from table rows without losing scroll position) */}
      {drawerCaseId && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerCaseId(null);
          }}
        >
          <div className="flex h-full min-h-0 w-full max-w-lg flex-col bg-white shadow-2xl">
            <CaseChatThread
              beneficiaryId={drawerCaseId}
              onClose={() => setDrawerCaseId(null)}
              compactHeader
              heightClass="flex-1"
            />
          </div>
        </div>
      )}
    </div>
  );
}
