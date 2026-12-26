import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  MessageSquareHeart,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { ApiError, familyApi } from '../../api/client';
import {
  DimensionBadge,
  PlanItemStatusBadge,
  RiskBadge,
  ScoreBar,
} from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useToast } from '../../stores/toast-context';
import {
  CARE_PLAN_STATUS_LABELS,
  DIMENSION_META,
  ESCORT_STATUS_LABELS,
  formatThaiDate,
  type CarePlanItem,
  type NewsCategory,
  type ProtectionNews,
} from '../../types/domain';

export function FamilyPortalPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [selectedCaseId, setSelectedCaseId] = useState<string>('');
  const [concernText, setConcernText] = useState('');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [newsCategory, setNewsCategory] = useState<NewsCategory | ''>('');
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['family-portal'],
    queryFn: familyApi.myPortal,
  });

  const selfCheckMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      familyApi.submitSelfCheck(id, note),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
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
  const primaryCase =
    cases.find((c) => c.id === selectedCaseId) ?? cases[0];
  const latestAssessment = primaryCase?.assessments?.[0];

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
      <div className="rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white shadow-sm">
        <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
          ระบบที่ 1 • เด็กและผู้ปกครอง
        </span>
        <h1 className="mt-2 text-2xl font-bold">
          พอร์ทัลครอบครัวและบุตรหลาน (Family Empowerment)
        </h1>
        <p className="mt-1 text-sm text-emerald-50">
          ตระหนักภาวะคุกคามคุณภาพชีวิต • ร่วมจัดวางแผนบริการ (JOS) • ติดตามผลบริการและเสริมความรอบรู้
        </p>
      </div>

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
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          ยังไม่มีข้อมูลบุตรหลานเชื่อมโยงกับบัญชีนี้ กรุณาติดต่อ อสม. หรือเจ้าหน้าที่ในพื้นที่เพื่อเชื่อมโยงบัญชีครอบครัว
        </div>
      ) : (
        <>
          {cases.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-3.5">
              <span className="text-xs font-semibold text-slate-600">
                เลือกดูบุตรหลาน / เคส ({cases.length} รายการ):
              </span>
              {cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCaseId(c.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    c.id === primaryCase.id
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-teal-50'
                  }`}
                >
                  {c.caseCode} — {c.nickname || c.fullName}
                </button>
              ))}
            </div>
          )}

          {/* 1. Self-awareness & 4D status */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    1. ตระหนักภาวะคุกคามคุณภาพชีวิต 4 มิติ —{' '}
                    {primaryCase.nickname || primaryCase.fullName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    รหัสเคส {primaryCase.caseCode} • พื้นที่ อ.{primaryCase.district}
                  </p>
                </div>
                <RiskBadge level={primaryCase.riskLevel} />
              </div>

              {latestAssessment ? (
                <div className="space-y-3.5">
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
                <p className="text-sm text-slate-500">รอผลประเมินรอบแรกจากเครือข่ายพื้นที่</p>
              )}
            </div>

            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-6 lg:col-span-5">
              <div className="mb-3 flex items-center gap-2 text-amber-900">
                <ShieldAlert className="h-5 w-5 text-amber-600" />
                <h2 className="text-base font-bold">
                  แจ้งความกังวล / ขอคำปรึกษา อสม.
                </h2>
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-600">
                หากพบภาวะคุกคามหรือความยากลำบากในครอบครัว สามารถส่งข้อความแจ้งเครือข่ายในพื้นที่ได้ทันที
              </p>

              <form onSubmit={handleSelfCheck} className="space-y-3">
                <textarea
                  rows={4}
                  required
                  minLength={3}
                  value={concernText}
                  onChange={(e) => setConcernText(e.target.value)}
                  placeholder="พิมพ์สิ่งที่ครอบครัวกังวลหรือต้องการความช่วยเหลือ (อย่างน้อย 3 ตัวอักษร)..."
                  className="w-full rounded-xl border border-amber-200 bg-white p-3 text-sm focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={selfCheckMutation.isPending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  ส่งเรื่องถึงข่ายงานสังคมในพื้นที่
                </button>
              </form>
            </div>
          </div>

          {/* 2. JOS Table List + Co-design Feedback */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-900">
                2. ร่วมจัดวางแผนบริการ (JOS) และติดตามนัดหมาย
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
            3. คลังความรอบรู้ครอบครัวและข่าวสารการคุ้มครองเด็ก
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
    </div>
  );
}
