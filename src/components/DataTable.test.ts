import { describe, expect, it } from 'vitest';
import { buildCsvContent, paginateRows, sortRows } from './DataTable';

describe('DataTable helpers', () => {
  const rows = Array.from({ length: 27 }, (_, idx) => ({
    id: idx + 1,
    name: `Case ${idx + 1}`,
    score: (idx * 17) % 100,
  }));

  it('slices rows accurately for middle and last pages', () => {
    const p1 = paginateRows(rows, 1, 10);
    expect(p1.items).toHaveLength(10);
    expect(p1.startIndex).toBe(1);
    expect(p1.endIndex).toBe(10);
    expect(p1.totalPages).toBe(3);

    const p3 = paginateRows(rows, 3, 10);
    expect(p3.items).toHaveLength(7);
    expect(p3.startIndex).toBe(21);
    expect(p3.endIndex).toBe(27);
  });

  it('clamps out-of-range page numbers safely', () => {
    expect(paginateRows(rows, 99, 10).currentPage).toBe(3);
    expect(paginateRows(rows, -2, 10).currentPage).toBe(1);
  });

  it('handles empty datasets cleanly', () => {
    const empty = paginateRows([], 1, 10);
    expect(empty.items).toEqual([]);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);
    expect(empty.totalPages).toBe(1);
  });

  it('sorts numeric values ascending and descending', () => {
    const sample = [
      { id: 1, score: 50 },
      { id: 2, score: 15 },
      { id: 3, score: 90 },
    ];
    expect(sortRows(sample, (r) => r.score, 'asc').map((r) => r.score)).toEqual([
      15, 50, 90,
    ]);
    expect(sortRows(sample, (r) => r.score, 'desc').map((r) => r.score)).toEqual([
      90, 50, 15,
    ]);
  });

  it('builds UTF-8 BOM CSV and escapes commas and quotes', () => {
    const csv = buildCsvContent(
      [{ code: 'TT-01', note: 'สวัสดี, "เติมเต็ม"' }],
      [
        { key: 'code', header: 'รหัส', render: (r) => r.code, csvValue: (r) => r.code },
        { key: 'note', header: 'หมายเหตุ', render: (r) => r.note, csvValue: (r) => r.note },
      ],
    );
    expect(csv.startsWith('\uFEFFรหัส,หมายเหตุ')).toBe(true);
    expect(csv).toContain('TT-01,"สวัสดี, ""เติมเต็ม"""');
  });

  it('POT-002: neutralizes CSV formula injection prefixes', () => {
    const csv = buildCsvContent(
      [
        { cell: '=CMD|calc!A0' },
        { cell: '+1+1' },
        { cell: '-2+2' },
        { cell: '@SUM(A1:A2)' },
      ],
      [{ key: 'cell', header: 'Val', render: (r) => r.cell, csvValue: (r) => r.cell }],
    );
    expect(csv).toContain("'=CMD|calc!A0");
    expect(csv).toContain("'+1+1");
    expect(csv).toContain("'-2+2");
    expect(csv).toContain("'@SUM(A1:A2)");
  });
});
