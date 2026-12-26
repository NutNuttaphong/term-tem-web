import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearPendingAssessments,
  enqueueAssessment,
  getPendingAssessments,
  removePendingAssessment,
} from './offline-queue';

describe('offline-queue', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { dispatchEvent: () => true },
    });
  });

  it('enqueues, reads, and removes offline 4D assessments', () => {
    expect(getPendingAssessments()).toEqual([]);

    const saved = enqueueAssessment({
      beneficiaryId: 'case-1',
      caseLabel: 'TT-2569-0001',
      payload: {
        educationScore: 60,
        socialScore: 70,
        livelihoodScore: 45,
        healthScore: 80,
      },
    });

    expect(getPendingAssessments()).toHaveLength(1);
    expect(getPendingAssessments()[0].caseLabel).toBe('TT-2569-0001');

    removePendingAssessment(saved.id);
    expect(getPendingAssessments()).toEqual([]);
  });

  it('POT-003: isolates queued offline assessments per userId and clears cleanly', () => {
    enqueueAssessment(
      {
        beneficiaryId: 'case-a',
        caseLabel: 'TT-A',
        payload: {
          educationScore: 50,
          socialScore: 50,
          livelihoodScore: 50,
          healthScore: 50,
        },
      },
      'user-a',
    );

    expect(getPendingAssessments('user-a')).toHaveLength(1);
    expect(getPendingAssessments('user-b')).toHaveLength(0);

    clearPendingAssessments('user-a');
    expect(getPendingAssessments('user-a')).toHaveLength(0);
  });
});
