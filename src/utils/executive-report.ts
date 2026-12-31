import {
  AREA_STATUS_LABELS,
  CONSTRAINT_LEVEL_LABELS,
  CONSTRAINT_STATUS_LABELS,
  DIMENSION_META,
  formatThaiDate,
  type Dimension,
  type DistrictOverview,
  type ProvinceOverview,
} from '../types/domain';

/**
 * Escapes a CSV cell and neutralizes Excel formula injection (=, +, -, @, tab, CR).
 */
export function escapeExcelCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t]/.test(str) ? `'${str}` : str;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvLine(cells: Array<string | number | null | undefined>): string {
  return cells.map(escapeExcelCsvCell).join(',');
}

/**
 * Builds a multi-section UTF-8 BOM Executive Report CSV for System 4 (District).
 * Strictly anonymized (PDPA Safe — zero child PII).
 */
export function buildDistrictExecutiveCsv(
  data: DistrictOverview,
  scopeLabel: string,
): string {
  const generatedAt = formatThaiDate(new Date().toISOString());
  const lines: string[] = [
    toCsvLine(['รายงานสรุปผู้บริหารระดับท้องถิ่นและอำเภอ (ระบบ 4 — เติมเต็ม TermTem)']),
    toCsvLine(['ขอบเขตข้อมูล', scopeLabel, 'วันที่ส่งออก', generatedAt, 'สถานะข้อมูล', 'Anonymized PDPA Safe']),
    '',
    toCsvLine(['=== 1. ตัวชี้วัดภาพรวมระดับอำเภอ (KPI Summary) ===']),
    toCsvLine(['ตัวชี้วัด', 'ค่า']),
    toCsvLine(['พื้นที่คุ้มครองที่เปิดใช้งาน / ทั้งหมด', `${data.totals.activeOrExpandedAreas} / ${data.totals.totalAreas} ตำบล`]),
    toCsvLine(['อสม. ใช้งานจริงในระบบ (คน)', data.totals.activeVolunteerAccounts ?? 0]),
    toCsvLine(['เป้าหมาย อสม. รวม (คน)', data.totals.totalVolunteers]),
    toCsvLine(['เคสเด็กเปราะบางทั้งหมด (เคส)', data.totals.totalCases]),
    toCsvLine(['เคสวิกฤตและเสี่ยงสูงที่ยังดูแลอยู่ (เคส)', data.totals.urgentCases]),
    toCsvLine(['เคสรอประเมิน 4 มิติรอบแรก (เคส)', data.totals.unassessedCases ?? 0]),
    toCsvLine(['ข้อจำกัดบริการที่ยังไม่ปิด (เรื่อง)', data.totals.openConstraints]),
    toCsvLine(['งบประมาณจัดสรรรวม (บาท)', data.totals.allocatedBudget ?? 0]),
    toCsvLine(['งบประมาณเบิกจ่ายแล้ว (บาท)', data.totals.disbursedBudget ?? 0]),
    '',
    toCsvLine(['=== 2. ความครอบคลุมรายพื้นที่คุ้มครอง (Protection Areas) ===']),
    toCsvLine([
      'รหัสพื้นที่',
      'ตำบล',
      'อำเภอ',
      'สถานะ',
      'เด็กเป้าหมาย (คน)',
      'อสม. ใช้งานจริง (คน)',
      'เป้าหมาย อสม. (คน)',
      'จำนวนเคส',
      'เคสเร่งด่วน',
      'คะแนนเรียนรู้',
      'คะแนนสังคม',
      'คะแนนอาชีพ',
      'คะแนนสุขภาพ',
    ]),
    ...data.areaBreakdown.map((a) =>
      toCsvLine([
        a.areaCode,
        a.subdistrict,
        a.district,
        AREA_STATUS_LABELS[a.status],
        a.targetChildren,
        a.activeVolunteers ?? 0,
        a.volunteerCount,
        a.caseCount ?? 0,
        a.urgentCount ?? 0,
        a.dimensionAverages?.education ?? 0,
        a.dimensionAverages?.social ?? 0,
        a.dimensionAverages?.livelihood ?? 0,
        a.dimensionAverages?.health ?? 0,
      ]),
    ),
    '',
    toCsvLine(['=== 3. ผลสัมฤทธิ์ 4 มิติ (Pre-Post เฉพาะกลุ่มประเมินซ้ำ ≥ 2 ครั้ง) ===']),
    toCsvLine([
      'เคสประเมินซ้ำ ≥ 2 ครั้ง',
      'เคสปิดสำเร็จในกลุ่ม',
      'คะแนนดีขึ้น (เคส)',
      'ความเสี่ยงลดลง (เคส)',
      'เรียนรู้ (แรก→ล่าสุด)',
      'สังคม (แรก→ล่าสุด)',
      'อาชีพ (แรก→ล่าสุด)',
      'สุขภาพ (แรก→ล่าสุด)',
    ]),
    ...(data.outcomeComparison
      ? [
          toCsvLine([
            data.outcomeComparison.multiAssessmentCount,
            data.outcomeComparison.graduatedClosedCount ?? 0,
            data.outcomeComparison.improvedCasesCount,
            data.outcomeComparison.riskReducedCount,
            `${data.outcomeComparison.baselineAverages.education} → ${data.outcomeComparison.currentAverages.education}`,
            `${data.outcomeComparison.baselineAverages.social} → ${data.outcomeComparison.currentAverages.social}`,
            `${data.outcomeComparison.baselineAverages.livelihood} → ${data.outcomeComparison.currentAverages.livelihood}`,
            `${data.outcomeComparison.baselineAverages.health} → ${data.outcomeComparison.currentAverages.health}`,
          ]),
        ]
      : []),
    '',
    toCsvLine(['=== 4. ข้อจำกัดการจัดบริการ (Policy Constraints) ===']),
    toCsvLine(['มิติ', 'อำเภอ', 'หัวข้อ', 'ระดับ', 'สถานะ', 'แนวทางแก้ไข']),
    ...data.constraints.map((c) =>
      toCsvLine([
        DIMENSION_META[c.dimension].shortLabel,
        c.district,
        c.title,
        CONSTRAINT_LEVEL_LABELS[c.level],
        CONSTRAINT_STATUS_LABELS[c.status],
        c.resolutionNote || '-',
      ]),
    ),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}

/**
 * Builds a multi-section UTF-8 BOM Executive Report CSV for System 5 (Province).
 * Strictly anonymized (PDPA Safe — zero child PII).
 */
export function buildProvinceExecutiveCsv(
  data: ProvinceOverview,
  provinceLabel: string,
): string {
  const generatedAt = formatThaiDate(new Date().toISOString());
  const lines: string[] = [
    toCsvLine(['รายงานสรุปยุทธศาสตร์และงบประมาณระดับจังหวัด (ระบบ 5 — เติมเต็ม TermTem)']),
    toCsvLine(['จังหวัด', provinceLabel, 'วันที่ส่งออก', generatedAt, 'สถานะข้อมูล', 'Anonymized PDPA Safe']),
    '',
    toCsvLine(['=== 1. ตัวชี้วัดภาพรวมระดับจังหวัด ===']),
    toCsvLine(['ตัวชี้วัด', 'ค่า']),
    toCsvLine(['จำนวนอำเภอในเครือข่าย (อำเภอ)', data.totals.districtsCount]),
    toCsvLine(['ความครอบคลุมพื้นที่คุ้มครอง (%)', `${data.totals.areaCoverageRate}%`]),
    toCsvLine(['ข้อจำกัดเชิงนโยบายระดับจังหวัดที่ค้างพิจารณา (เรื่อง)', data.totals.escalatedConstraints]),
    toCsvLine(['งบประมาณจัดสรรรวม (บาท)', data.totals.totalAllocated]),
    toCsvLine(['งบประมาณเบิกจ่ายแล้ว (บาท)', data.totals.totalDisbursed]),
    toCsvLine(['งบตอบโต้ฉุกเฉิน (บาท)', data.totals.emergencyAllocated]),
    '',
    toCsvLine(['=== 2. เปรียบเทียบตัวชี้วัด 4 มิติรายอำเภอ ===']),
    toCsvLine([
      'อำเภอ',
      'ตำบลครอบคลุม / ทั้งหมด',
      'เคสทั้งหมด',
      'เคสเร่งด่วน',
      'เรียนรู้',
      'สังคมสงเคราะห์',
      'อาชีพ/ความเป็นอยู่',
      'สุขภาพ',
    ]),
    ...data.districtComparison.map((d) =>
      toCsvLine([
        d.district,
        `${d.areasCovered} / ${d.totalAreas}`,
        d.totalCases,
        d.urgentCases,
        d.dimensionAverages.education,
        d.dimensionAverages.social,
        d.dimensionAverages.livelihood,
        d.dimensionAverages.health,
      ]),
    ),
    '',
    toCsvLine(['=== 3. ผลสัมฤทธิ์ 4 มิติระดับจังหวัด (Pre-Post เฉพาะกลุ่มประเมินซ้ำ ≥ 2 ครั้ง) ===']),
    toCsvLine([
      'เคสประเมินซ้ำ ≥ 2 ครั้ง',
      'เคสปิดสำเร็จในกลุ่ม',
      'คะแนนเฉลี่ยดีขึ้น (เคส)',
      'ความเสี่ยงลดลง (เคส)',
      'เรียนรู้ (แรก→ล่าสุด)',
      'สังคม (แรก→ล่าสุด)',
      'อาชีพ (แรก→ล่าสุด)',
      'สุขภาพ (แรก→ล่าสุด)',
    ]),
    ...(data.outcomeComparison
      ? [
          toCsvLine([
            data.outcomeComparison.multiAssessmentCount,
            data.outcomeComparison.graduatedClosedCount ?? 0,
            data.outcomeComparison.improvedCasesCount,
            data.outcomeComparison.riskReducedCount,
            `${data.outcomeComparison.baselineAverages.education} → ${data.outcomeComparison.currentAverages.education}`,
            `${data.outcomeComparison.baselineAverages.social} → ${data.outcomeComparison.currentAverages.social}`,
            `${data.outcomeComparison.baselineAverages.livelihood} → ${data.outcomeComparison.currentAverages.livelihood}`,
            `${data.outcomeComparison.baselineAverages.health} → ${data.outcomeComparison.currentAverages.health}`,
          ]),
        ]
      : []),
    '',
    toCsvLine(['=== 4. นโยบายยุทธศาสตร์ระดับจังหวัด ===']),
    toCsvLine(['ปีงบประมาณ', 'ชื่อนโยบาย', 'มิติ', 'สถานะ', 'วัตถุประสงค์']),
    ...data.policies.map((p) =>
      toCsvLine([
        p.fiscalYear,
        p.title,
        p.dimension === 'ALL'
          ? 'ทุกมิติ'
          : DIMENSION_META[p.dimension as Dimension]?.shortLabel ?? p.dimension,
        p.status,
        p.objective,
      ]),
    ),
    '',
    toCsvLine(['=== 5. การจัดสรรและเบิกจ่ายงบประมาณ ===']),
    toCsvLine(['รายการงบประมาณ', 'อำเภอ', 'ประเภท', 'จัดสรร (บาท)', 'เบิกจ่าย (บาท)', 'เด็กเป้าหมาย (คน)', 'สถานะ']),
    ...data.budgets.map((b) =>
      toCsvLine([
        b.title,
        b.district,
        b.isEmergency ? 'งบฉุกเฉิน' : 'งบปกติ',
        b.allocatedAmount,
        b.disbursedAmount,
        b.targetBeneficiaries ?? 0,
        b.status === 'DISBURSED' ? 'เบิกจ่ายแล้ว' : 'อนุมัติแล้ว',
      ]),
    ),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
