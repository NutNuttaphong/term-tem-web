import { describe, expect, it } from 'vitest';
import {
  calculatePreviewRisk,
  DIMENSION_META,
  formatThaiDate,
  getDefaultRouteForRole,
  getNextActionSummary,
  RISK_LABELS,
} from './domain';

describe('term-tem-web domain helpers', () => {
  it('classifies CRITICAL when any dimension is below 30', () => {
    expect(
      calculatePreviewRisk({
        educationScore: 70,
        socialScore: 75,
        livelihoodScore: 20,
        healthScore: 80,
      }),
    ).toBe('CRITICAL');
  });

  it('classifies LOW when all dimensions are strong', () => {
    expect(
      calculatePreviewRisk({
        educationScore: 82,
        socialScore: 78,
        livelihoodScore: 76,
        healthScore: 85,
      }),
    ).toBe('LOW');
  });

  it('provides Thai metadata for all 4 dimensions and risk levels', () => {
    expect(Object.keys(DIMENSION_META)).toHaveLength(4);
    expect(RISK_LABELS.CRITICAL).toBeTruthy();
  });

  it('maps each of the 5 system roles to its dedicated portal route', () => {
    expect(getDefaultRouteForRole('GUARDIAN')).toBe('/portal/family');
    expect(getDefaultRouteForRole('VOLUNTEER')).toBe('/portal/network');
    expect(getDefaultRouteForRole('CASE_WORKER')).toBe('/portal/providers');
    expect(getDefaultRouteForRole('LOCAL_EXECUTIVE')).toBe('/portal/district');
    expect(getDefaultRouteForRole('PROVINCIAL_COMMITTEE')).toBe('/portal/province');
    expect(getDefaultRouteForRole('ADMIN')).toBe('/dashboard');
  });

  it('handles empty or invalid date strings gracefully', () => {
    expect(formatThaiDate(null)).toBe('-');
    expect(formatThaiDate('invalid')).toBe('-');
  });

  it('resolves next actor summary accurately for DONE, escorting, and assigned items', () => {
    const done = getNextActionSummary(
      {
        id: '1',
        carePlanId: 'p1',
        dimension: 'EDUCATION',
        goalTitle: 'ทุนการศึกษา',
        status: 'DONE',
      },
      true,
    );
    expect(done.label).toContain('เสร็จสิ้น');

    const withEscort = getNextActionSummary(
      {
        id: '2',
        carePlanId: 'p1',
        dimension: 'HEALTH',
        goalTitle: 'ตรวจสุขภาพ',
        status: 'IN_PROGRESS',
        escorts: [
          {
            id: 'e1',
            carePlanItemId: '2',
            servicePlace: 'รพ.สต.',
            scheduledAt: '2026-12-22T09:00:00Z',
            status: 'SCHEDULED',
            volunteer: { id: 'v1', fullName: 'นางประนอม' },
          },
        ],
      },
      true,
    );
    expect(withEscort.label).toContain('อสม. พาเข้าบริการ');
    expect(withEscort.label).toContain('นางประนอม');

    const assigned = getNextActionSummary(
      {
        id: '3',
        carePlanId: 'p1',
        dimension: 'EDUCATION',
        goalTitle: 'ประสานทุนการศึกษา',
        status: 'IN_PROGRESS',
        owner: { id: 'w1', fullName: 'น.ส.กมลวรรณ', role: 'CASE_WORKER' },
      },
      true,
    );
    expect(assigned.label).toContain('น.ส.กมลวรรณ');
  });
});
