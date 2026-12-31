import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, MessageCircleHeart } from 'lucide-react';
import { beneficiariesApi, ApiError } from '../../api/client';
import { RiskBadge } from '../../components/Badges';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  enqueueAssessment,
  isNetworkOfflineError,
} from '../../utils/offline-queue';
import {
  calculatePreviewRisk,
  DIMENSION_META,
} from '../../types/domain';

export function AssessmentFormPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const navState = location.state as {
    from?: string;
    parentFrom?: string;
  } | null;

  const goBackToPrevious = () => {
    if (navState?.from) {
      navigate(
        navState.from,
        navState.parentFrom ? { state: { from: navState.parentFrom } } : undefined,
      );
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/cases');
    }
  };

  const [educationScore, setEducationScore] = useState(60);
  const [socialScore, setSocialScore] = useState(60);
  const [livelihoodScore, setLivelihoodScore] = useState(50);
  const [healthScore, setHealthScore] = useState(70);
  const [summaryNote, setSummaryNote] = useState('');
  const [confirmedAssessment, setConfirmedAssessment] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: beneficiary, error: loadError } = useQuery({
    queryKey: ['beneficiary', id],
    queryFn: () => beneficiariesApi.detail(id!),
    enabled: Boolean(id),
    retry: false,
  });

  const previewRisk = calculatePreviewRisk({
    educationScore,
    socialScore,
    livelihoodScore,
    healthScore,
  });

  const mutation = useMutation({
    mutationFn: () =>
      beneficiariesApi.createAssessment(id!, {
        educationScore,
        socialScore,
        livelihoodScore,
        healthScore,
        summaryNote: summaryNote || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['beneficiary', id] });
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-urgent-cases'] });
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['network-pending-intake'] });
      queryClient.invalidateQueries({ queryKey: ['care-plans'] });
      toast.success('บันทึกแบบประเมิน 4 มิติและปรับระดับความเสี่ยงเรียบร้อยแล้ว');
      goBackToPrevious();
    },
    onError: (err) => {
      if (id && isNetworkOfflineError(err)) {
        enqueueAssessment(
          {
            beneficiaryId: id,
            caseLabel: beneficiary?.caseCode || id,
            payload: {
              educationScore,
              socialScore,
              livelihoodScore,
              healthScore,
              summaryNote: summaryNote || undefined,
            },
          },
          user?.id,
        );
        toast.info(
          'ขณะนี้ออฟไลน์: บันทึกแบบประเมินไว้ในเครื่องแล้ว ระบบจะซิงค์อัตโนมัติเมื่อกลับมามีอินเทอร์เน็ต',
        );
        goBackToPrevious();
        return;
      }
      setError(
        err instanceof ApiError ? err.message : 'ไม่สามารถบันทึกแบบประเมินได้',
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!confirmedAssessment) {
      setError(
        'กรุณาติ๊กยืนยันว่าได้ตรวจสอบหรือลงพื้นที่ประเมินครบ 4 มิติจริงแล้วก่อนบันทึก',
      );
      return;
    }
    mutation.mutate();
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
        <h2 className="text-base font-bold text-rose-900">
          ไม่สามารถเปิดแบบประเมินเคสนี้ได้
        </h2>
        <p className="mt-2 text-sm text-rose-700">
          {loadError instanceof ApiError
            ? loadError.message
            : 'คุณไม่มีสิทธิ์ประเมินเคสนอกเขตพื้นที่รับผิดชอบ'}
        </p>
        <button
          type="button"
          onClick={goBackToPrevious}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้าก่อนหน้า
        </button>
      </div>
    );
  }

  if (beneficiary?.status === 'CLOSED') {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
        <h2 className="text-base font-bold text-slate-900">
          เคสนี้ปิดเคสแล้ว (โหมดอ่านอย่างเดียว)
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          เคส {beneficiary.caseCode} ({beneficiary.fullName}) อยู่ในสถานะปิดเคสแล้ว
          จึงไม่สามารถบันทึกแบบประเมิน 4 มิติเพิ่มเติมได้
          หากต้องการประเมินใหม่กรุณาเปิดสถานะเคสกลับเป็น "กำลังช่วยเหลือ" ในหน้าแฟ้ม 360° ก่อน
        </p>
        <button
          type="button"
          onClick={goBackToPrevious}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้าก่อนหน้า
        </button>
      </div>
    );
  }

  const fields = [
    {
      key: 'EDUCATION' as const,
      value: educationScore,
      setter: setEducationScore,
    },
    {
      key: 'SOCIAL' as const,
      value: socialScore,
      setter: setSocialScore,
    },
    {
      key: 'LIVELIHOOD' as const,
      value: livelihoodScore,
      setter: setLivelihoodScore,
    },
    {
      key: 'HEALTH' as const,
      value: healthScore,
      setter: setHealthScore,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={goBackToPrevious}
          aria-label="ย้อนกลับหน้าก่อนหน้า"
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            แบบประเมินภาวะคุกคามคุณภาพชีวิต 4 มิติ
          </h1>
          <p className="text-sm text-slate-500">
            {beneficiary
              ? `${beneficiary.caseCode} • ${beneficiary.fullName}`
              : 'กรอกคะแนนประเมิน 0–100 (คะแนนสูง = คุณภาพชีวิตดี / ความเสี่ยงต่ำ)'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              หน้านี้ใช้สำหรับบันทึกผลประเมินภาวะคุกคาม 4 มิติหลังลงพื้นที่/สัมภาษณ์จริง
            </p>
            <p className="mt-0.5 text-amber-800">
              หากต้องการเพียงส่งข้อความสอบถามที่อยู่หรือนัดหมายเยี่ยมบ้านกับผู้ปกครอง กรุณาใช้ช่องแชทประสานงานแทน เพื่อไม่ให้ระบบคำนวณระดับความเสี่ยงคลาดเคลื่อน
            </p>
          </div>
        </div>
        <Link
          to="/portal/network"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
        >
          <MessageCircleHeart className="h-3.5 w-3.5 text-[#008D59]" />
          ไปหน้าคุย/นัดหมายผู้ปกครอง
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              ผลคำนวณระดับความเสี่ยงเบื้องต้น (อัตโนมัติ)
            </p>
            <p className="text-sm font-semibold text-slate-800">
              คะแนนเฉลี่ย{' '}
              {Math.round(
                (educationScore + socialScore + livelihoodScore + healthScore) / 4,
              )}{' '}
              / 100
            </p>
          </div>
          <RiskBadge level={previewRisk} />
        </div>

        <div className="space-y-5">
          {fields.map(({ key, value, setter }) => {
            const meta = DIMENSION_META[key];
            return (
              <div
                key={key}
                className="rounded-2xl border border-slate-200/80 p-4"
              >
                <div className="mb-2 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {meta.label}
                    </h2>
                    <p className="text-xs text-slate-500">{meta.description}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-1 text-sm font-bold text-slate-900">
                    {value} คะแนน
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={value}
                  onChange={(e) => setter(Number(e.target.value))}
                  className="w-full accent-teal-600"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>0 (วิกฤต)</span>
                  <span>50 (เฝ้าระวัง)</span>
                  <span>100 (มั่นคง)</span>
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            บันทึกการเยี่ยมบ้านและข้อเสนอแนะเร่งด่วน
          </label>
          <textarea
            rows={4}
            value={summaryNote}
            onChange={(e) => setSummaryNote(e.target.value)}
            placeholder="ระบุสิ่งที่พบจากการลงพื้นที่ ความต้องการเร่งด่วน หรือหน่วยงานที่ควรประสานส่งต่อ..."
            className="w-full rounded-2xl border border-slate-300 p-3.5 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={confirmedAssessment}
            onChange={(e) => setConfirmedAssessment(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-teal-600"
          />
          <span>
            <strong>ยืนยันการประเมินจริง:</strong> ข้าพเจ้าได้ตรวจสอบข้อมูลหรือลงพื้นที่ประเมินภาวะคุกคามของเด็กครบทั้ง 4 มิติแล้ว (ไม่ใช่เพียงการส่งข้อความนัดหมายผู้ปกครอง)
          </span>
        </label>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={goBackToPrevious}
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={mutation.isPending || !confirmedAssessment}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {mutation.isPending ? 'กำลังบันทึก...' : 'บันทึกผลประเมิน 4 มิติ'}
          </button>
        </div>
      </form>
    </div>
  );
}
