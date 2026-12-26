export interface QueuedAssessment {
  id: string;
  beneficiaryId: string;
  caseLabel: string;
  payload: {
    educationScore: number;
    socialScore: number;
    livelihoodScore: number;
    healthScore: number;
    summaryNote?: string;
  };
  queuedAt: string;
}

const STORAGE_KEY_PREFIX = 'termtem_offline_assessments_v1';

function getStorageKey(userId?: string): string {
  return userId ? `${STORAGE_KEY_PREFIX}_${userId}` : STORAGE_KEY_PREFIX;
}

export function getPendingAssessments(userId?: string): QueuedAssessment[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedAssessment[]) : [];
  } catch {
    return [];
  }
}

export function enqueueAssessment(
  entry: Omit<QueuedAssessment, 'id' | 'queuedAt'>,
  userId?: string,
): QueuedAssessment {
  const existing = getPendingAssessments(userId);
  const next: QueuedAssessment = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    queuedAt: new Date().toISOString(),
  };
  localStorage.setItem(
    getStorageKey(userId),
    JSON.stringify([...existing, next]),
  );
  window.dispatchEvent(new Event('termtem-offline-queue-updated'));
  return next;
}

export function removePendingAssessment(id: string, userId?: string): void {
  const remaining = getPendingAssessments(userId).filter(
    (item) => item.id !== id,
  );
  localStorage.setItem(getStorageKey(userId), JSON.stringify(remaining));
  window.dispatchEvent(new Event('termtem-offline-queue-updated'));
}

export function clearPendingAssessments(userId?: string): void {
  localStorage.removeItem(getStorageKey(userId));
  window.dispatchEvent(new Event('termtem-offline-queue-updated'));
}

export function isNetworkOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  return err instanceof TypeError;
}
