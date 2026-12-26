import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { auditApi } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { RoleBadge } from '../../components/Badges';
import { formatThaiDate, type AuditLogEntry } from '../../types/domain';

export function AuditLogsPage() {
  const [actionFilter, setActionFilter] = useState('');

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => auditApi.list({ limit: 300 }),
  });

  const actionTypes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs],
  );

  const filtered = useMemo(
    () => (actionFilter ? logs.filter((l) => l.action === actionFilter) : logs),
    [logs, actionFilter],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-teal-600" />
            <h1 className="text-2xl font-bold text-slate-900">
              บันทึกตรวจสอบการเข้าถึงข้อมูล (PDPA Audit Trail)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            ตรวจสอบประวัติการเข้าถึงข้อมูลเด็ก การแก้ไขแผน JOS การอนุมัติสิทธิ์ และการจัดสรรงบประมาณ
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          กำลังโหลดบันทึก Audit Trail...
        </div>
      ) : (
        <DataTable<AuditLogEntry>
          compact
          data={filtered}
          rowKey={(row) => row.id}
          exportFilename="termtem-pdpa-audit-logs"
          searchPlaceholder="ค้นหาผู้ดำเนินการ อีเมล กิจกรรม หรือรหัสเป้าหมาย..."
          searchFilter={(row, q) =>
            [
              row.actor.fullName,
              row.actor.email,
              row.action,
              row.targetType,
              row.targetId,
              row.detail,
            ]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          toolbarExtra={
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">ทุกประเภทกิจกรรม</option>
              {actionTypes.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          }
          columns={[
            {
              key: 'time',
              header: 'วัน-เวลา',
              cellClassName: 'whitespace-nowrap text-xs text-slate-600',
              sortValue: (row) => new Date(row.createdAt).getTime(),
              csvValue: (row) => row.createdAt,
              render: (row) => (
                <div>
                  <div className="font-medium text-slate-800">
                    {formatThaiDate(row.createdAt)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {new Date(row.createdAt).toLocaleTimeString('th-TH')}
                  </div>
                </div>
              ),
            },
            {
              key: 'actor',
              header: 'ผู้ดำเนินการ',
              sortValue: (row) => row.actor.fullName,
              csvValue: (row) => `${row.actor.fullName} (${row.actor.email})`,
              render: (row) => (
                <div className="text-xs">
                  <div className="font-semibold text-slate-900">
                    {row.actor.fullName}
                  </div>
                  <div className="mb-1 text-slate-500">{row.actor.email}</div>
                  <RoleBadge role={row.actor.role} />
                </div>
              ),
            },
            {
              key: 'action',
              header: 'กิจกรรม (Action)',
              cellClassName: 'whitespace-nowrap',
              sortValue: (row) => row.action,
              csvValue: (row) => row.action,
              render: (row) => (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                  {row.action}
                </span>
              ),
            },
            {
              key: 'target',
              header: 'เป้าหมาย (Target)',
              cellClassName: 'text-xs',
              sortValue: (row) => row.targetType,
              csvValue: (row) => `${row.targetType}:${row.targetId}`,
              render: (row) => (
                <div>
                  <div className="font-semibold text-teal-800">{row.targetType}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {row.targetId.slice(0, 12)}...
                  </div>
                </div>
              ),
            },
            {
              key: 'detail',
              header: 'รายละเอียดเพิ่มเติม',
              cellClassName: 'text-xs text-slate-600',
              csvValue: (row) => row.detail || '',
              render: (row) => row.detail || '-',
            },
          ]}
        />
      )}
    </div>
  );
}
