import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CheckCheck, ClipboardCheck } from 'lucide-react';
import { notificationsApi } from '../api/client';
import { useToast } from '../stores/toast-context';
import { formatThaiDate, type NotificationItem } from '../types/domain';

export function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'ALL' | 'UNREAD'>('ALL');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(20),
    refetchInterval: 10_000,
    staleTime: 5_000,
  });

  useEffect(() => {
    const list = data?.items;
    if (!list) return;

    if (!initializedRef.current) {
      list.forEach((n) => seenIdsRef.current.add(n.id));
      initializedRef.current = true;
      return;
    }

    const newlyArrivedUnread = list.filter(
      (n) => !n.isRead && !seenIdsRef.current.has(n.id),
    );
    list.forEach((n) => seenIdsRef.current.add(n.id));

    if (newlyArrivedUnread.length > 0) {
      const newest = newlyArrivedUnread[0];
      const preview =
        newest.message.length > 90
          ? `${newest.message.slice(0, 90)}…`
          : newest.message;
      toast.info(`${newest.title} — ${preview}`);

      if (newlyArrivedUnread.some((n) => n.linkPath === '/portal/family')) {
        queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      }
      if (newlyArrivedUnread.some((n) => n.linkPath === '/portal/network')) {
        queryClient.invalidateQueries({ queryKey: ['network-conversations'] });
        queryClient.invalidateQueries({ queryKey: ['network-pending-intake'] });
        queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      }
    }
  }, [data?.items, queryClient, toast]);

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => {
      toast.error('ไม่สามารถอัปเดตสถานะการอ่านแจ้งเตือนได้ กรุณาลองใหม่');
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: () => {
      toast.error('ไม่สามารถทำเครื่องหมายอ่านทั้งหมดได้ กรุณาลองใหม่');
    },
  });

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const visibleItems =
    filterMode === 'UNREAD' ? items.filter((n) => !n.isRead) : items;

  const handleOpenItem = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    setOpen(false);
    if (item.linkPath) {
      navigate(item.linkPath);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="การแจ้งเตือน"
        onClick={() => setOpen((prev) => !prev)}
        className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-[#F3F5FA] hover:text-[#008D59]"
      >
        <Bell className="h-4.5 w-4.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#E26A00] px-1 text-[10px] font-bold text-white">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E26A00] opacity-50" />
            <span className="relative">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="ศูนย์แจ้งเตือน"
          className="tt-card-shadow absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F3F5FA] px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">ศูนย์แจ้งเตือน</h3>
              <p className="text-[11px] text-slate-500">
                ยังไม่ได้อ่าน {unreadCount} รายการ
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#29977B] ring-1 ring-[#3BAB80]/30 hover:bg-[#3BAB80]/10"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                อ่านทั้งหมด
              </button>
            )}
          </div>

          <div className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-2 text-[11px]">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  filterMode === 'ALL'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                ทั้งหมด ({items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('UNREAD')}
                className={`rounded-md px-2.5 py-1 font-semibold transition ${
                  filterMode === 'UNREAD'
                    ? 'bg-white text-[#E26A00] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                ยังไม่อ่าน ({unreadCount})
              </button>
            </div>
          </div>

          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {visibleItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {filterMode === 'UNREAD'
                  ? 'ไม่มีการแจ้งเตือนที่ยังไม่ได้อ่าน'
                  : 'ยังไม่มีการแจ้งเตือนในขณะนี้'}
              </div>
            ) : (
              visibleItems.map((item) => {
                const isUrgent =
                  item.type === 'CRITICAL_CASE' ||
                  item.type === 'EMERGENCY_CONSTRAINT';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[#F3F5FA] ${
                      item.isRead ? 'bg-white' : 'bg-[#3BAB80]/6'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isUrgent
                          ? 'bg-[#E26A00]/15 text-[#E26A00]'
                          : 'bg-[#3BAB80]/15 text-[#008D59]'
                      }`}
                    >
                      {isUrgent ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : (
                        <ClipboardCheck className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {item.title}
                        </p>
                        {!item.isRead && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#E26A00]" />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600">
                        {item.message}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {formatThaiDate(item.createdAt)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
