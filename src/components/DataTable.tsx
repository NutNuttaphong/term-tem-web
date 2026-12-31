import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';

export interface ColumnDef<T> {
  key: string;
  header: string;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  csvValue?: (row: T) => string | number;
}

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  toolbarExtra?: ReactNode;
  emptyMessage?: string;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  compact?: boolean;
  exportFilename?: string;
  hidePagination?: boolean;
  footer?: ReactNode;
  verticalAlign?: 'top' | 'middle';
}

export function paginateRows<T>(
  rows: T[],
  page: number,
  pageSize: number,
): {
  items: T[];
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
} {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(rows.length / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * safePageSize;
  const items = rows.slice(start, start + safePageSize);
  return {
    items,
    currentPage,
    totalPages,
    startIndex: rows.length === 0 ? 0 : start + 1,
    endIndex: start + items.length,
  };
}

export function sortRows<T>(
  rows: T[],
  extractor: ((row: T) => string | number) | undefined,
  direction: 'asc' | 'desc',
): T[] {
  if (!extractor) return rows;
  const copy = [...rows];
  copy.sort((a, b) => {
    const va = extractor(a);
    const vb = extractor(b);
    let cmp = 0;
    if (typeof va === 'number' && typeof vb === 'number') {
      cmp = va - vb;
    } else {
      cmp = String(va).localeCompare(String(vb), 'th');
    }
    return direction === 'asc' ? cmp : -cmp;
  });
  return copy;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  // Neutralize CSV formula injection (Excel/Sheets)
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent<T>(rows: T[], columns: ColumnDef<T>[]): string {
  const exportCols = columns.filter((col) => col.csvValue);
  const headers = exportCols.map((c) => escapeCsvCell(c.header)).join(',');
  const lines = rows.map((row) =>
    exportCols.map((c) => escapeCsvCell(c.csvValue!(row))).join(','),
  );
  // UTF-8 BOM for proper Thai rendering in Excel
  return `\uFEFF${[headers, ...lines].join('\r\n')}`;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  searchPlaceholder,
  searchFilter,
  toolbarExtra,
  emptyMessage = 'ไม่พบข้อมูล',
  defaultPageSize = 10,
  pageSizeOptions = [10, 25, 50],
  compact = false,
  exportFilename,
  hidePagination = false,
  footer,
  verticalAlign = 'top',
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed || !searchFilter) return data;
    return data.filter((row) => searchFilter(row, trimmed));
  }, [data, query, searchFilter]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    return sortRows(filtered, col?.sortValue, sortDir);
  }, [filtered, columns, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [query, pageSize, data.length, sortKey, sortDir]);

  const { items, currentPage, totalPages, startIndex, endIndex } = useMemo(
    () =>
      hidePagination
        ? {
            items: sorted,
            currentPage: 1,
            totalPages: 1,
            startIndex: sorted.length === 0 ? 0 : 1,
            endIndex: sorted.length,
          }
        : paginateRows(sorted, page, pageSize),
    [sorted, page, pageSize, hidePagination],
  );

  const canExport = Boolean(exportFilename && columns.some((c) => c.csvValue));
  const showToolbar = Boolean(searchFilter || toolbarExtra || canExport);
  const cellPad = compact ? 'px-3.5 py-2.5' : 'px-4 py-3';

  const handleToggleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
    }
  };

  const handleExportCsv = () => {
    if (!exportFilename) return;
    const csv = buildCsvContent(sorted, columns);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    // BUG-V2-010: Prevent duplicate .csv.csv extension if caller already includes .csv
    link.download = exportFilename.toLowerCase().endsWith('.csv')
      ? exportFilename
      : `${exportFilename}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/50 px-4 py-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {searchFilter && (
              <div className="relative min-w-52 flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder || 'ค้นหาในตาราง...'}
                  className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs focus:border-teal-600 focus:outline-none"
                />
              </div>
            )}
            {toolbarExtra}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500">
              ทั้งหมด <strong className="text-slate-800">{sorted.length}</strong> รายการ
            </span>
            {canExport && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={sorted.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5 text-teal-600" />
                Export CSV
              </button>
            )}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          {emptyMessage}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs text-slate-500">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`${cellPad} font-semibold whitespace-nowrap ${col.headerClassName || ''}`}
                  >
                    {col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => handleToggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-teal-700"
                      >
                        <span>{col.header}</span>
                        {sortKey === col.key ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-teal-600" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-teal-600" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((row) => (
                <tr
                  key={rowKey(row)}
                  className="transition-colors hover:bg-teal-50/30"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`${cellPad} ${
                        verticalAlign === 'middle' ? 'align-middle' : 'align-top'
                      } ${col.cellClassName || ''}`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!hidePagination && sorted.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-4 py-2.5 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span>
              แสดง <strong>{startIndex}–{endIndex}</strong> จาก{' '}
              <strong>{sorted.length}</strong> รายการ
            </span>
            <span className="text-slate-300">|</span>
            <label className="inline-flex items-center gap-1.5">
              <span>แสดงต่อหน้า</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              ก่อนหน้า
            </button>
            <span className="px-2 font-medium text-slate-700">
              หน้า {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              ถัดไป
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {footer}
    </div>
  );
}
