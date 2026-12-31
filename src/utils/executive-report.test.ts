import { describe, expect, it } from 'vitest';
import {
  buildDistrictExecutiveCsv,
  buildProvinceExecutiveCsv,
  escapeExcelCsvCell,
} from './executive-report';
import type { DistrictOverview, ProvinceOverview } from '../types/domain';

describe('executive-report', () => {
  it('neutralizes Excel formula injection prefixes safely', () => {
    expect(escapeExcelCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeExcelCsvCell('+1234')).toBe("'+1234");
    expect(escapeExcelCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeExcelCsvCell('ปกติ,มีจุลภาค')).toBe('"ปกติ,มีจุลภาค"');
  });

  it('builds UTF-8 BOM District Executive CSV with active volunteers and Pre-Post metrics', () => {
    const sample: DistrictOverview = {
      totals: {
        totalCases: 5,
        unassessedCases: 1,
        urgentCases: 2,
        totalAreas: 2,
        activeOrExpandedAreas: 1,
        totalVolunteers: 47,
        activeVolunteerAccounts: 3,
        openConstraints: 1,
        allocatedBudget: 850000,
        disbursedBudget: 420000,
      },
      riskCounts: { CRITICAL: 1, HIGH: 1, MEDIUM: 2, LOW: 0 },
      dimensionProgress: [],
      areaBreakdown: [
        {
          id: 'a1',
          areaCode: 'UBN-01',
          subdistrict: 'ในเมือง',
          district: 'เมืองอุบลราชธานี',
          province: 'อุบลราชธานี',
          status: 'ACTIVE',
          targetChildren: 420,
          volunteerCount: 38,
          activeVolunteers: 3,
          caseCount: 5,
          urgentCount: 2,
          dimensionAverages: { education: 55, social: 60, livelihood: 45, health: 61 },
        },
      ],
      constraints: [],
      news: [],
      outcomeComparison: {
        evaluatedCasesCount: 4,
        multiAssessmentCount: 2,
        graduatedClosedCount: 1,
        improvedCasesCount: 2,
        riskReducedCount: 1,
        baselineAverages: { education: 40, social: 50, livelihood: 45, health: 55 },
        currentAverages: { education: 65, social: 70, livelihood: 60, health: 75 },
      },
    };

    const csv = buildDistrictExecutiveCsv(sample, 'อ.เมืองอุบลราชธานี');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('อสม. ใช้งานจริงในระบบ (คน),3');
    expect(csv).toContain('UBN-01,ในเมือง,เมืองอุบลราชธานี');
    expect(csv).toContain('40 → 65');
  });

  it('builds UTF-8 BOM Province Executive CSV with district comparison and budgets', () => {
    const sample: ProvinceOverview = {
      totals: {
        districtsCount: 2,
        areaCoverageRate: 75,
        escalatedConstraints: 2,
        totalAllocated: 1900000,
        totalDisbursed: 1050000,
        emergencyAllocated: 1450000,
      },
      districtComparison: [
        {
          district: 'เมืองอุบลราชธานี',
          totalCases: 5,
          urgentCases: 1,
          areasCovered: 1,
          totalAreas: 2,
          dimensionAverages: { education: 55, social: 60, livelihood: 45, health: 61 },
        },
      ],
      constraints: [],
      policies: [
        {
          id: 'p1',
          fiscalYear: 2569,
          title: 'ยุทธศาสตร์คุ้มครองเด็ก 4 มิติ',
          dimension: 'ALL',
          objective: 'ลดความเสี่ยงเด็กเปราะบาง',
          status: 'ACTIVE',
        },
      ],
      budgets: [
        {
          id: 'b1',
          policyId: 'p1',
          district: 'เมืองอุบลราชธานี',
          title: 'งบฉุกเฉินช่วยเหลือครอบครัว',
          allocatedAmount: 850000,
          disbursedAmount: 420000,
          targetBeneficiaries: 120,
          isEmergency: true,
          status: 'APPROVED',
        },
      ],
    };

    const csv = buildProvinceExecutiveCsv(sample, 'อุบลราชธานี');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('ความครอบคลุมพื้นที่คุ้มครอง (%),75%');
    expect(csv).toContain('เมืองอุบลราชธานี,1 / 2,5,1,55,60,45,61');
    expect(csv).toContain('งบฉุกเฉินช่วยเหลือครอบครัว,เมืองอุบลราชธานี,งบฉุกเฉิน,850000,420000,120,อนุมัติแล้ว');
  });
});
