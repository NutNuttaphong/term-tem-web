import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ApiError, carePlansApi } from '../../api/client';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import {
  DimensionBadge,
  PlanItemStatusBadge,
  RiskBadge,
} from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import {
  formatThaiDate,
  getNextActionSummary,
  PLAN_ITEM_STATUS_LABELS,
  type CarePlanItem,
  type CarePlanItemStatus,
  type Dimension,
  type RiskLevel,
} from '../../types/domain';

interface FlatPlanRow extends CarePlanItem {
  fiscalYear: number;
  planTitle: string;
  hasGuardianFeedback: boolean;
  beneficiary?: {
    id: string;
    caseCode: string;
    fullName: string;
    nickname?: string | null;
    district: string;
    province: string;
    riskLevel: RiskLevel;
  };
}

export function CarePlansPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [dimFilter, setDimFilter] = useState<Dimension | ''>('');
  const [statusFilter, setStatusFilter] = useState<CarePlanItemStatus | ''>('');

  const canUpdate =
    user?.role === 'ADMIN' ||
    user?.role === 'CASE_WORKER' ||
    user?.role === 'VOLUNTEER';

  const { data: plans = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['care-plans'],
    queryFn: carePlansApi.list,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      itemId,
      status,
    }: {
      itemId: string;
      status: CarePlanItemStatus;
    }) => carePlansApi.updateItem(itemId, { status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['care-plans'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      toast.success(
        `อัปเดตสถานะกิจกรรมเป็น "${PLAN_ITEM_STATUS_LABELS[updated.status]}" แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสถานะกิจกรรมได้',
      );
    },
  });

  const flatRows = useMemo<FlatPlanRow[]>(() => {
    return plans
      .flatMap((plan) =>
        plan.items.map((item) => ({
          ...item,
          fiscalYear: plan.fiscalYear,
          planTitle: plan.title,
          hasGuardianFeedback: Boolean(
            plan.feedbacks && plan.feedbacks.length > 0,
          ),
          beneficiary: plan.beneficiary,
        })),
      )
      .filter((row) => {
        if (dimFilter && row.dimension !== dimFilter) return false;
        if (statusFilter && row.status !== statusFilter) return false;
        return true;
      });
  }, [plans, dimFilter, statusFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          แผนพัฒนาคุณภาพชีวิตรายปี (Journey of Services)
        </h1>
        <p className="text-sm text-slate-500">
          รายการกิจกรรมช่วยเหลือ 4 มิติทั้งหมดในรูปแบบตาราง รองรับการค้นหา กรอง และอัปเดตสถานะทันที
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          กำลังโหลดรายการแผนพัฒนาคุณภาพชีวิต...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
          <p>ไม่สามารถโหลดรายการแผนพัฒนาคุณภาพชีวิตได้</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : (
        <DataTable<FlatPlanRow>
          compact
          data={flatRows}
          rowKey={(row) => row.id}
          searchPlaceholder="ค้นหารหัสเคส ชื่อเด็ก กิจกรรม หรือผู้รับผิดชอบ..."
          searchFilter={(row, q) =>
            [
              row.beneficiary?.caseCode,
              row.beneficiary?.fullName,
              row.beneficiary?.nickname,
              row.goalTitle,
              row.owner?.fullName,
              row.planTitle,
            ]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          toolbarExtra={
            <div className="flex flex-wrap gap-2">
              <select
                value={dimFilter}
                onChange={(e) => setDimFilter(e.target.value as Dimension | '')}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="">ทุกมิติ (4 มิติ)</option>
                <option value="EDUCATION">ด้านการเรียนรู้</option>
                <option value="SOCIAL">ด้านสังคมสงเคราะห์</option>
                <option value="LIVELIHOOD">ด้านอาชีพและความเป็นอยู่</option>
                <option value="HEALTH">ด้านสุขภาพ</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as CarePlanItemStatus | '')
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="">ทุกสถานะ</option>
                <option value="TODO">รอดำเนินการ</option>
                <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                <option value="DONE">เสร็จสิ้น</option>
              </select>
            </div>
          }
          emptyMessage="ไม่พบกิจกรรมแผนพัฒนาคุณภาพชีวิตตามเงื่อนไขที่เลือก"
          columns={[
            {
              key: 'case',
              header: 'เคส / ปีงบฯ',
              cellClassName: 'min-w-[165px]',
              render: (row) => (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="whitespace-nowrap font-mono text-xs font-semibold text-teal-700">
                      {row.beneficiary?.caseCode ?? '-'}
                    </span>
                    {row.beneficiary && <RiskBadge level={row.beneficiary.riskLevel} />}
                  </div>
                  <div className="text-xs font-medium text-slate-900">
                    {row.beneficiary?.fullName ?? '-'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    ปีงบฯ {row.fiscalYear}
                  </div>
                </div>
              ),
            },
            {
              key: 'dimension',
              header: 'มิติ',
              cellClassName: 'whitespace-nowrap',
              render: (row) => <DimensionBadge dimension={row.dimension} />,
            },
            {
              key: 'goal',
              header: 'เป้าหมาย / กิจกรรมบริการ',
              cellClassName: 'min-w-[190px] max-w-[260px]',
              render: (row) => (
                <div className="space-y-1">
                  <div className="text-[13px] font-semibold leading-snug text-slate-900">
                    {row.goalTitle}
                  </div>
                  {row.progressNote && (
                    <div className="text-xs leading-relaxed text-slate-500">
                      หมายเหตุ: {row.progressNote}
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'owner',
              header: 'ผู้รับผิดชอบ / ขั้นตอนถัดไป',
              cellClassName: 'min-w-[200px] max-w-[260px]',
              render: (row) => {
                const next = getNextActionSummary(row, row.hasGuardianFeedback);
                return (
                  <div className="space-y-1.5 text-xs">
                    <div className="font-medium text-slate-800">
                      {row.owner?.fullName ?? 'ยังไม่ได้กำหนด'}
                    </div>
                    <div
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium leading-snug ring-1 ring-inset ${next.toneClass}`}
                    >
                      {next.label}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      กำหนดส่ง: {formatThaiDate(row.dueDate)}
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: 'สถานะ',
              cellClassName: 'whitespace-nowrap',
              render: (row) =>
                canUpdate ? (
                  <select
                    aria-label="เปลี่ยนสถานะกิจกรรม"
                    value={row.status}
                    onChange={(e) =>
                      updateMutation.mutate({
                        itemId: row.id,
                        status: e.target.value as CarePlanItemStatus,
                      })
                    }
                    className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none ${
                      row.status === 'DONE'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : row.status === 'IN_PROGRESS'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <option value="TODO">รอดำเนินการ</option>
                    <option value="IN_PROGRESS">กำลังดำเนินการ</option>
                    <option value="DONE">เสร็จสิ้น</option>
                  </select>
                ) : (
                  <PlanItemStatusBadge status={row.status} />
                ),
            },
            {
              key: 'action',
              header: 'แฟ้มเคส',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (row) =>
                row.beneficiary ? (
                  <Link
                    to={`/cases/${row.beneficiary.id}`}
                    state={{ from: '/plans' }}
                    className="inline-flex items-center rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                  >
                    แฟ้ม 360°
                  </Link>
                ) : null,
            },
          ]}
        />
      )}
    </div>
  );
}
