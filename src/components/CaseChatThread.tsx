import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  ExternalLink,
  MessageCircleHeart,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { ApiError, networkApi } from '../api/client';
import { RiskBadge } from './Badges';
import { useToast } from '../stores/toast-context';
import { COORDINATION_CHANNEL_LABELS, formatThaiDate } from '../types/domain';

interface CaseChatThreadProps {
  beneficiaryId: string;
  onClose?: () => void;
  compactHeader?: boolean;
  heightClass?: string;
}

export function CaseChatThread({
  beneficiaryId,
  onClose,
  compactHeader = false,
  heightClass = 'h-[420px]',
}: CaseChatThreadProps) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [channel, setChannel] = useState('PHONE');
  const [note, setNote] = useState('');
  const [limit, setLimit] = useState(50);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLimit(50);
    setNote('');
  }, [beneficiaryId]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['case-coordinations', beneficiaryId, limit],
    queryFn: () => networkApi.caseCoordinations(beneficiaryId, limit),
    enabled: Boolean(beneficiaryId),
    refetchInterval: 15_000,
  });

  const messageCount = data?.messages.length ?? 0;

  useEffect(() => {
    const el = feedRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [beneficiaryId, messageCount]);

  const sendMutation = useMutation({
    mutationFn: () =>
      networkApi.createCoordination(beneficiaryId, {
        channel,
        note: note.trim(),
        guardianConsented: true,
      }),
    onSuccess: () => {
      setNote('');
      queryClient.invalidateQueries({
        queryKey: ['case-coordinations', beneficiaryId],
      });
      queryClient.invalidateQueries({ queryKey: ['network-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      toast.success('ส่งข้อความตอบกลับถึงผู้ปกครองแล้ว');
      inputRef.current?.focus();
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถส่งข้อความตอบกลับได้',
      );
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) {
      toast.error('กรุณากรอกข้อความอย่างน้อย 3 ตัวอักษร');
      return;
    }
    sendMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[340px] items-center justify-center rounded-2xl bg-white p-6 text-xs text-slate-400">
        กำลังโหลดประวัติสนทนากับผู้ปกครอง...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex h-full min-h-[340px] flex-col items-center justify-center gap-3 rounded-2xl bg-white p-6 text-center text-xs text-rose-600">
        <p>ไม่สามารถโหลดประวัติสนทนาของเคสนี้ได้</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
        >
          ลองโหลดใหม่
        </button>
      </div>
    );
  }

  const { beneficiary, messages, totalMessages } = data;
  const hasOlder = totalMessages > messages.length;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-white">
      {/* Header */}
      <div
        className={`flex shrink-0 flex-wrap items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/70 ${
          compactHeader ? 'px-4 py-3' : 'px-5 py-3.5'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-[#008D59]">
              {beneficiary.caseCode}
            </span>
            <RiskBadge level={beneficiary.riskLevel} assessed={beneficiary.assessed} />
          </div>
          <h3 className="mt-1 truncate text-sm font-bold text-slate-900">
            {beneficiary.fullName}{' '}
            {beneficiary.nickname && (
              <span className="font-normal text-slate-500">
                ({beneficiary.nickname})
              </span>
            )}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600">
            <span>ผู้ปกครอง: {beneficiary.guardianName}</span>
            {beneficiary.guardianPhone && (
              <a
                href={`tel:${beneficiary.guardianPhone}`}
                className="inline-flex items-center gap-1 font-medium text-[#008D59] hover:underline"
              >
                <Phone className="h-3 w-3" />
                {beneficiary.guardianPhone}
              </a>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            to={`/cases/${beneficiary.id}`}
            state={{ from: '/portal/network' }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3 w-3" />
            แฟ้มเคส
          </Link>
          <Link
            to={`/cases/${beneficiary.id}/assess`}
            state={{ from: '/portal/network' }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#29977B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#008D59]"
          >
            <ClipboardCheck className="h-3 w-3" />
            ประเมิน 4 มิติ
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างแชท"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Chat Feed (Fixed / Constrained Height — never stretches layout) */}
      <div
        ref={feedRef}
        className={`min-h-0 space-y-3 overflow-y-auto overscroll-contain bg-[#F3F5FA] p-4 ${heightClass}`}
      >
        {hasOlder && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setLimit((prev) => Math.min(prev + 50, 200))}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              โหลดข้อความเก่ากว่านี้ ({totalMessages - messages.length} ข้อความ)
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center text-xs text-slate-400">
            <MessageCircleHeart className="h-7 w-7 text-slate-300" />
            <p>ยังไม่มีประวัติการสนทนากับครอบครัวนี้</p>
            <p className="text-[11px]">
              พิมพ์ข้อความด้านล่างเพื่อเริ่มติดต่อและนัดหมายกับผู้ปกครองได้เลย
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isFromGuardian =
              msg.channel === 'FAMILY_SELF_CHECK' ||
              msg.volunteer?.role === 'GUARDIAN';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isFromGuardian ? 'items-start' : 'items-end'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                    isFromGuardian
                      ? 'rounded-bl-sm border border-[#E26A00]/25 bg-white text-slate-800'
                      : 'rounded-br-sm bg-[#29977B] text-white'
                  }`}
                >
                  <div
                    className={`mb-0.5 text-[10px] font-semibold ${
                      isFromGuardian ? 'text-[#E26A00]' : 'text-white/85'
                    }`}
                  >
                    {isFromGuardian
                      ? `ผู้ปกครอง (${msg.volunteer?.fullName || beneficiary.guardianName})`
                      : `${msg.volunteer?.fullName || 'อาสาสมัคร'} • ${
                          COORDINATION_CHANNEL_LABELS[msg.channel] ?? msg.channel
                        }`}
                  </div>
                  <p className="whitespace-pre-line">{msg.note}</p>
                </div>
                <span className="mt-1 px-1 text-[10px] text-slate-400">
                  {formatThaiDate(msg.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 bg-white p-3"
      >
        <select
          aria-label="ช่องทางการประสานงาน"
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 focus:border-[#29977B] focus:outline-none"
        >
          <option value="PHONE">โทรประสาน</option>
          <option value="HOME_VISIT">เยี่ยมบ้าน</option>
          <option value="COMMUNITY">พบในชุมชน</option>
        </select>
        <input
          ref={inputRef}
          required
          minLength={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="พิมพ์ข้อความตอบกลับผู้ปกครอง หรือบันทึกการนัดหมาย..."
          className="min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-[#29977B] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sendMutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#29977B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#008D59] disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          {sendMutation.isPending ? 'กำลังส่ง...' : 'ส่งตอบกลับ'}
        </button>
      </form>
    </div>
  );
}
