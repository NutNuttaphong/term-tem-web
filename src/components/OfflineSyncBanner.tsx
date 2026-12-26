import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CloudOff, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { ApiError, beneficiariesApi } from '../api/client';
import { useAuth } from '../stores/auth-context';
import { useToast } from '../stores/toast-context';
import {
  clearPendingAssessments,
  getPendingAssessments,
  removePendingAssessment,
  type QueuedAssessment,
} from '../utils/offline-queue';

export function OfflineSyncBanner() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const toast = useToast();
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pending, setPending] = useState<QueuedAssessment[]>(() =>
    getPendingAssessments(userId),
  );
  const [syncing, setSyncing] = useState(false);

  const refreshQueue = useCallback(() => {
    setPending(getPendingAssessments(userId));
  }, [userId]);

  useEffect(() => {
    refreshQueue();
  }, [refreshQueue]);

  const syncAll = useCallback(async () => {
    const queue = getPendingAssessments(userId);
    if (queue.length === 0 || !navigator.onLine) return;

    setSyncing(true);
    let syncedCount = 0;
    let failedCount = 0;
    let lastErrorMessage = '';
    for (const item of queue) {
      try {
        await beneficiariesApi.createAssessment(
          item.beneficiaryId,
          item.payload,
        );
        removePendingAssessment(item.id, userId);
        syncedCount += 1;
      } catch (err) {
        failedCount += 1;
        lastErrorMessage =
          err instanceof ApiError
            ? err.message
            : 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้';
      }
    }
    setSyncing(false);
    refreshQueue();

    if (syncedCount > 0) {
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      queryClient.invalidateQueries({ queryKey: ['beneficiary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      toast.success(`ซิงค์แบบประเมินออฟไลน์ขึ้นระบบสำเร็จ ${syncedCount} รายการ`);
    }
    if (failedCount > 0) {
      toast.error(
        `ซิงค์ไม่สำเร็จ ${failedCount} รายการ: ${lastErrorMessage} (สามารถลองใหม่หรือล้างรายการค้างได้)`,
      );
    }
  }, [queryClient, refreshQueue, toast, userId]);

  const discardAll = useCallback(() => {
    clearPendingAssessments(userId);
    refreshQueue();
    toast.info('ล้างรายการแบบประเมินค้างซิงค์ออกจากเครื่องแล้ว');
  }, [refreshQueue, toast, userId]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void syncAll();
    };
    const onOffline = () => setOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('termtem-offline-queue-updated', refreshQueue);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('termtem-offline-queue-updated', refreshQueue);
    };
  }, [refreshQueue, syncAll]);

  if (online && pending.length === 0) {
    return null;
  }

  return (
    <div
      className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
        online
          ? 'border-teal-200 bg-teal-50 text-teal-900'
          : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      <div className="flex items-center gap-2">
        {online ? (
          <Wifi className="h-4 w-4 text-teal-600" />
        ) : (
          <CloudOff className="h-4 w-4 text-amber-600" />
        )}
        <span>
          {!online
            ? 'โหมดออฟไลน์ (ไม่มีสัญญาณอินเทอร์เน็ต): แบบประเมิน 4 มิติที่บันทึกจะเก็บไว้ในเครื่องชั่วคราว'
            : `พบแบบประเมินออฟไลน์รอซิงค์ขึ้นเซิร์ฟเวอร์ ${pending.length} รายการ`}
          {!online && pending.length > 0 && ` • รอซิงค์ ${pending.length} รายการ`}
        </span>
      </div>

      {online && pending.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void syncAll()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'กำลังซิงค์...' : 'ซิงค์ขึ้นระบบทันที'}
          </button>
          <button
            type="button"
            disabled={syncing}
            onClick={discardAll}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" />
            ล้างรายการค้าง
          </button>
        </div>
      )}
    </div>
  );
}
