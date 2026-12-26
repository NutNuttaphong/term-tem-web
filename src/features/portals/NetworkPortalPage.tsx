import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Car,
  ClipboardCheck,
  HandHeart,
  MessageCircleHeart,
} from 'lucide-react';
import { ApiError, networkApi } from '../../api/client';
import { DimensionBadge, RiskBadge } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useToast } from '../../stores/toast-context';
import {
  COORDINATION_CHANNEL_LABELS,
  ESCORT_STATUS_LABELS,
  formatThaiDate,
  type Beneficiary,
  type CoordinationLog,
  type EscortStatus,
  type RiskLevel,
  type ServiceEscort,
} from '../../types/domain';

export function NetworkPortalPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [riskFilter, setRiskFilter] = useState<RiskLevel | ''>('');
  const [coordBeneficiaryId, setCoordBeneficiaryId] = useState('');
  const [coordChannel, setCoordChannel] = useState('HOME_VISIT');
  const [coordNote, setCoordNote] = useState('');

  const [escortItemId, setEscortItemId] = useState('');
  const [escortPlace, setEscortPlace] = useState('');
  const [escortDate, setEscortDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [escortBarrier, setEscortBarrier] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['network-tasks'],
    queryFn: () => networkApi.tasks(),
  });

  const coordMutation = useMutation({
    mutationFn: (beneficiaryId: string) =>
      networkApi.createCoordination(beneficiaryId, {
        channel: coordChannel,
        note: coordNote.trim(),
        guardianConsented: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      setCoordNote('');
      toast.success('บันทึกการประสานความเข้าใจกับครอบครัวเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถบันทึกการประสานงานได้',
      );
    },
  });

  const escortMutation = useMutation({
    mutationFn: (itemId: string) =>
      networkApi.createEscort(itemId, {
        servicePlace: escortPlace.trim(),
        scheduledAt: new Date(escortDate).toISOString(),
        barrierNote: escortBarrier.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      setEscortPlace('');
      setEscortBarrier('');
      toast.success('บันทึกนัดหมายอาสาพาเข้าบริการเรียบร้อยแล้ว');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถบันทึกนัดหมายพาเข้าบริการได้',
      );
    },
  });

  const updateEscortMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: EscortStatus }) =>
      networkApi.updateEscort(id, { status }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['network-tasks'] });
      toast.success(
        `อัปเดตสถานะพาเข้าบริการเป็น "${ESCORT_STATUS_LABELS[updated.status]}" แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'ไม่สามารถอัปเดตสถานะพาเข้าบริการได้',
      );
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
        กำลังโหลดงานภาคสนามข่ายงานสังคม...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
        <p>ไม่สามารถโหลดงานภาคสนามข่ายงานสังคมได้ กรุณาลองใหม่อีกครั้ง</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          ลองโหลดใหม่
        </button>
      </div>
    );
  }

  const filteredCases = riskFilter
    ? data.cases.filter((c) => c.riskLevel === riskFilter)
    : data.cases;

  const handleCoordSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetId = coordBeneficiaryId || data.cases[0]?.id;
    if (!targetId) {
      toast.error('ยังไม่มีเคสในเขตพื้นที่สำหรับบันทึกประสานงาน');
      return;
    }
    if (coordNote.trim().length < 3) {
      toast.error('กรุณากรอกสรุปการประสานงานอย่างน้อย 3 ตัวอักษร');
      return;
    }
    coordMutation.mutate(targetId);
  };

  const handleEscortSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetItem = escortItemId || data.openPlanItems[0]?.id;
    if (!targetItem) {
      toast.error('ยังไม่มีกิจกรรมบริการที่เปิดรอพาเข้าบริการ');
      return;
    }
    if (escortPlace.trim().length < 2) {
      toast.error('กรุณาระบุสถานที่พาเข้ารับบริการอย่างน้อย 2 ตัวอักษร');
      return;
    }
    escortMutation.mutate(targetItem);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-teal-700 to-cyan-700 p-6 text-white shadow-sm">
        <span className="inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
          ระบบที่ 2 • ข่ายงานสังคม (ผู้นำชุมชน, อสม. และจิตอาสา)
        </span>
        <h1 className="mt-2 text-2xl font-bold">
          ศูนย์ปฏิบัติการภาคสนามข่ายงานสังคม
        </h1>
        <p className="mt-1 text-sm text-teal-50">
          ประเมินภาวะคุกคามคุณภาพชีวิตเด็ก • ประสานความเข้าใจกับผู้ปกครองและเด็ก • ผู้ช่วยพาเข้าบริการ
        </p>
      </div>

      {/* 1. Field Assessment Queue Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900">
              1. คิวเยี่ยมบ้านและประเมินภาวะคุกคาม 4 มิติ
            </h2>
          </div>
          <Link
            to="/cases"
            className="text-xs font-semibold text-teal-700 hover:underline"
          >
            ขึ้นทะเบียนเคสใหม่ →
          </Link>
        </div>

        <DataTable<Beneficiary>
          compact
          data={filteredCases}
          rowKey={(c) => c.id}
          searchPlaceholder="ค้นหารหัสเคส ชื่อเด็ก หรือผู้ปกครอง..."
          searchFilter={(c, q) =>
            [c.caseCode, c.fullName, c.nickname, c.guardianName, c.district]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          toolbarExtra={
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as RiskLevel | '')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">ทุกระดับความเสี่ยง</option>
              <option value="CRITICAL">วิกฤตเร่งด่วน</option>
              <option value="HIGH">เสี่ยงสูง</option>
              <option value="MEDIUM">เฝ้าระวัง</option>
              <option value="LOW">ปกติ</option>
            </select>
          }
          columns={[
            {
              key: 'code',
              header: 'รหัสเคส',
              cellClassName: 'font-mono text-xs font-semibold text-teal-700 whitespace-nowrap',
              render: (c) => c.caseCode,
            },
            {
              key: 'child',
              header: 'เด็ก / เยาวชน',
              render: (c) => (
                <div>
                  <span className="font-semibold text-slate-900">{c.fullName}</span>
                  {c.nickname && (
                    <span className="ml-1.5 text-xs text-slate-500">({c.nickname})</span>
                  )}
                </div>
              ),
            },
            {
              key: 'guardian',
              header: 'ผู้ปกครอง / ติดต่อ',
              cellClassName: 'text-xs',
              render: (c) => (
                <div>
                  <div className="text-slate-800">{c.guardianName}</div>
                  <div className="text-slate-500">{c.guardianPhone}</div>
                </div>
              ),
            },
            {
              key: 'risk',
              header: 'ระดับความเสี่ยง',
              render: (c) => <RiskBadge level={c.riskLevel} />,
            },
            {
              key: 'action',
              header: 'ประเมิน',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (c) => (
                <Link
                  to={`/cases/${c.id}/assess`}
                  state={{ from: '/portal/network' }}
                  className="inline-block rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  ประเมิน 4 มิติ
                </Link>
              ),
            },
          ]}
        />
      </div>

      {/* 2. Coordination Log Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <MessageCircleHeart className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-slate-900">
            2. บันทึกประสานความเข้าใจกับผู้ปกครองและเด็ก
          </h2>
        </div>

        <form
          onSubmit={handleCoordSubmit}
          className="grid gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-12"
        >
          <select
            value={coordBeneficiaryId || data.cases[0]?.id || ''}
            onChange={(e) => setCoordBeneficiaryId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          >
            {data.cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseCode} — {c.nickname || c.fullName}
              </option>
            ))}
          </select>
          <select
            value={coordChannel}
            onChange={(e) => setCoordChannel(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          >
            <option value="HOME_VISIT">เยี่ยมบ้าน</option>
            <option value="PHONE">โทรประสาน</option>
            <option value="COMMUNITY">พบในชุมชน</option>
          </select>
          <input
            required
            minLength={3}
            value={coordNote}
            onChange={(e) => setCoordNote(e.target.value)}
            placeholder="สรุปการสร้างความเข้าใจและความยินยอมของผู้ปกครอง..."
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-5"
          />
          <button
            type="submit"
            disabled={coordMutation.isPending}
            className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 sm:col-span-2"
          >
            + บันทึก
          </button>
        </form>

        <DataTable<CoordinationLog>
          compact
          data={data.coordinations}
          rowKey={(log) => log.id}
          searchPlaceholder="ค้นหาประวัติการประสานงาน..."
          searchFilter={(log, q) =>
            [log.beneficiary?.caseCode, log.beneficiary?.fullName, log.note, log.channel]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          columns={[
            {
              key: 'date',
              header: 'วันที่',
              cellClassName: 'whitespace-nowrap text-xs text-slate-500',
              render: (log) => formatThaiDate(log.createdAt),
            },
            {
              key: 'case',
              header: 'เคส',
              cellClassName: 'whitespace-nowrap text-xs',
              render: (log) => (
                <div>
                  <span className="font-mono font-semibold text-teal-700">
                    {log.beneficiary?.caseCode}
                  </span>
                  <div className="text-slate-800">
                    {log.beneficiary?.nickname || log.beneficiary?.fullName}
                  </div>
                </div>
              ),
            },
            {
              key: 'channel',
              header: 'ช่องทาง',
              cellClassName: 'whitespace-nowrap text-xs font-medium text-teal-800',
              render: (log) =>
                COORDINATION_CHANNEL_LABELS[log.channel] ?? log.channel,
            },
            {
              key: 'note',
              header: 'สรุปการประสานความเข้าใจ',
              cellClassName: 'text-xs text-slate-700',
              render: (log) => log.note,
            },
            {
              key: 'actor',
              header: 'ผู้บันทึก',
              cellClassName: 'whitespace-nowrap text-xs text-slate-500',
              render: (log) => log.volunteer?.fullName ?? '-',
            },
          ]}
        />
      </div>

      {/* 3. Service Escort Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Car className="h-5 w-5 text-amber-600" />
          <h2 className="text-base font-bold text-slate-900">
            3. ผู้ช่วยพาเข้าบริการ (Service Escort Tracker)
          </h2>
        </div>

        <form
          onSubmit={handleEscortSubmit}
          className="grid gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 sm:grid-cols-12"
        >
          <select
            value={escortItemId || data.openPlanItems[0]?.id || ''}
            onChange={(e) => setEscortItemId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-4"
          >
            {data.openPlanItems.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.carePlan?.beneficiary?.caseCode}] {item.goalTitle}
              </option>
            ))}
          </select>
          <input
            required
            minLength={2}
            value={escortPlace}
            onChange={(e) => setEscortPlace(e.target.value)}
            placeholder="สถานที่พาเข้ารับบริการ *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
          />
          <input
            type="date"
            required
            value={escortDate}
            onChange={(e) => setEscortDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-2"
          />
          <input
            value={escortBarrier}
            onChange={(e) => setEscortBarrier(e.target.value)}
            placeholder="หมายเหตุ (ถ้ามี)"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-1"
          />
          <button
            type="submit"
            disabled={escortMutation.isPending}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 sm:col-span-2"
          >
            <HandHeart className="h-3.5 w-3.5" />
            รับอาสาพาไป
          </button>
        </form>

        <DataTable<ServiceEscort>
          compact
          data={data.escorts}
          rowKey={(escort) => escort.id}
          searchPlaceholder="ค้นหาชื่อเด็ก กิจกรรม หรือสถานที่พาเข้าบริการ..."
          searchFilter={(escort, q) =>
            [
              escort.servicePlace,
              escort.carePlanItem?.goalTitle,
              escort.carePlanItem?.carePlan?.beneficiary?.fullName,
              escort.barrierNote,
            ]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          columns={[
            {
              key: 'date',
              header: 'วันนัดหมาย',
              cellClassName: 'whitespace-nowrap text-xs font-medium text-slate-700',
              render: (escort) => formatThaiDate(escort.scheduledAt),
            },
            {
              key: 'case',
              header: 'เคส / มิติ',
              render: (escort) => (
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-slate-900">
                    {escort.carePlanItem?.carePlan?.beneficiary?.nickname ||
                      escort.carePlanItem?.carePlan?.beneficiary?.fullName ||
                      '-'}
                  </div>
                  {escort.carePlanItem && (
                    <DimensionBadge dimension={escort.carePlanItem.dimension} />
                  )}
                </div>
              ),
            },
            {
              key: 'goal',
              header: 'บริการ / สถานที่',
              cellClassName: 'text-xs',
              render: (escort) => (
                <div>
                  <div className="font-semibold text-slate-900">
                    {escort.carePlanItem?.goalTitle}
                  </div>
                  <div className="text-slate-600">สถานที่: {escort.servicePlace}</div>
                  {escort.barrierNote && (
                    <div className="text-amber-800">หมายเหตุ: {escort.barrierNote}</div>
                  )}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'สถานะการพาเข้าบริการ',
              render: (escort) => (
                <select
                  aria-label="อัปเดตสถานะพาเข้าบริการ"
                  value={escort.status}
                  onChange={(e) =>
                    updateEscortMutation.mutate({
                      id: escort.id,
                      status: e.target.value as EscortStatus,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                >
                  {(Object.keys(ESCORT_STATUS_LABELS) as EscortStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ESCORT_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}
