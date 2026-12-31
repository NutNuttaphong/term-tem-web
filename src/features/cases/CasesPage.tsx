import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Search, ShieldAlert, X } from 'lucide-react';
import { beneficiariesApi, familyApi, usersApi, ApiError } from '../../api/client';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import { CaseStatusBadge, RiskBadge } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import {
  getLocalTodayIso,
  type Beneficiary,
  type CaseStatus,
  type RiskLevel,
} from '../../types/domain';

export function CasesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [riskLevel, setRiskLevel] = useState<RiskLevel | 'UNASSESSED' | ''>('');
  const [status, setStatus] = useState<CaseStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [search, riskLevel, status, pageSize]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const [form, setForm] = useState({
    fullName: '',
    nickname: '',
    birthDate: '2015-01-15',
    nationalId: '',
    areaCode: user?.areaCode || 'UBN-01',
    district: user?.district || 'เมืองอุบลราชธานี',
    province: user?.province || 'อุบลราชธานี',
    guardianName: '',
    guardianPhone: '',
    guardianUserId: '',
    summary: '',
  });
  const [formError, setFormError] = useState<string | null>(null);

  const canCreate =
    user?.role === 'ADMIN' ||
    user?.role === 'CASE_WORKER' ||
    user?.role === 'VOLUNTEER';

  const { data: pagedCases, isLoading, isError, refetch } = useQuery({
    queryKey: ['beneficiaries', search, riskLevel, status, page, pageSize],
    queryFn: () =>
      beneficiariesApi.listPaginated({ search, riskLevel, status, page, pageSize }),
  });

  const cases = pagedCases?.items ?? [];
  const meta = pagedCases?.meta;

  const { data: guardians = [] } = useQuery({
    queryKey: ['guardians'],
    queryFn: usersApi.guardians,
    enabled: canCreate && modalOpen,
    staleTime: 60_000,
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['public-areas'],
    queryFn: familyApi.publicAreas,
    enabled: canCreate && modalOpen,
    staleTime: 5 * 60_000,
  });

  const createMutation = useMutation({
    mutationFn: beneficiariesApi.create,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['beneficiaries'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['family-portal'] });
      toast.success(`ขึ้นทะเบียนเคสใหม่ ${created.caseCode} เรียบร้อยแล้ว`);
      setModalOpen(false);
      setFormError(null);
      setForm({
        fullName: '',
        nickname: '',
        birthDate: '2015-01-15',
        nationalId: '',
        areaCode: user?.areaCode || 'UBN-01',
        district: user?.district || 'เมืองอุบลราชธานี',
        province: user?.province || 'อุบลราชธานี',
        guardianName: '',
        guardianPhone: '',
        guardianUserId: '',
        summary: '',
      });
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError ? err.message : 'ไม่สามารถบันทึกเคสใหม่ได้';
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({
      ...form,
      nickname: form.nickname || undefined,
      nationalId: form.nationalId.trim() || undefined,
      guardianUserId: form.guardianUserId || undefined,
      summary: form.summary || undefined,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            ทะเบียนเด็ก เยาวชน และครอบครัวกลุ่มเปราะบาง
          </h1>
          <p className="text-sm text-slate-500">
            ค้นหา กรอง และจัดการเคสในรูปแบบตารางพร้อมแบ่งหน้า (PDPA Masked)
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            ขึ้นทะเบียนเคสใหม่
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="grid gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute top-2.5 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="ค้นหาชื่อ ชื่อเล่น รหัสเคส หรืออำเภอ..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-4 pl-10 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={riskLevel}
            onChange={(e) =>
              setRiskLevel(e.target.value as RiskLevel | 'UNASSESSED' | '')
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          >
            <option value="">ทุกระดับความเสี่ยง</option>
            <option value="UNASSESSED">รอประเมินรอบแรก</option>
            <option value="CRITICAL">วิกฤตเร่งด่วน</option>
            <option value="HIGH">เสี่ยงสูง</option>
            <option value="MEDIUM">เฝ้าระวัง</option>
            <option value="LOW">ปกติ</option>
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as CaseStatus | '')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          >
            <option value="">ทุกสถานะเคส</option>
            <option value="ACTIVE">กำลังช่วยเหลือ</option>
            <option value="MONITORING">ติดตามต่อเนื่อง</option>
            <option value="CLOSED">ปิดเคสแล้ว</option>
          </select>
        </div>
      </div>

      {/* Paginated Case Table List */}
      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          กำลังโหลดข้อมูลทะเบียนเคส...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
          <p>ไม่สามารถโหลดข้อมูลทะเบียนเคสได้ กรุณาลองใหม่อีกครั้ง</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : (
        <DataTable<Beneficiary>
          compact
          verticalAlign="middle"
          hidePagination
          data={cases}
          rowKey={(item) => item.id}
          exportFilename={
            user?.role === 'ADMIN' || user?.role === 'CASE_WORKER'
              ? 'termtem-beneficiaries-pdpa-masked'
              : undefined
          }
          emptyMessage="ไม่พบข้อมูลเคสตามเงื่อนไขที่ค้นหา"
          columns={[
            {
              key: 'caseCode',
              header: 'รหัสเคส',
              cellClassName: 'font-mono text-xs font-semibold text-teal-700 whitespace-nowrap',
              sortValue: (item) => item.caseCode,
              csvValue: (item) => item.caseCode,
              render: (item) => item.caseCode,
            },
            {
              key: 'name',
              header: 'เด็ก / เยาวชน (PDPA)',
              sortValue: (item) => item.fullName,
              csvValue: (item) => `${item.fullName} (${item.nationalIdMask})`,
              render: (item) => (
                <div>
                  <div className="font-semibold text-slate-900">
                    {item.fullName}
                    {item.nickname && (
                      <span className="ml-1 text-xs font-normal text-slate-500">
                        ({item.nickname})
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    บัตร: {item.nationalIdMask}
                  </div>
                </div>
              ),
            },
            {
              key: 'area',
              header: 'พื้นที่ / ผู้ปกครอง',
              sortValue: (item) => item.district,
              csvValue: (item) => `อ.${item.district} จ.${item.province}`,
              render: (item) => (
                <div className="text-xs">
                  <div className="font-medium text-slate-800">
                    อ.{item.district} ({item.areaCode})
                  </div>
                  <div className="text-slate-500">{item.guardianName}</div>
                </div>
              ),
            },
            {
              key: 'risk',
              header: 'ความเสี่ยง',
              sortValue: (item) => item.riskLevel,
              csvValue: (item) =>
                (item._count?.assessments ?? item.assessments?.length ?? 0) > 0
                  ? item.riskLevel
                  : 'UNASSESSED',
              render: (item) => (
                <RiskBadge
                  level={item.riskLevel}
                  assessed={
                    (item._count?.assessments ?? item.assessments?.length ?? 0) >
                    0
                  }
                />
              ),
            },
            {
              key: 'status',
              header: 'สถานะ',
              sortValue: (item) => item.status,
              csvValue: (item) => item.status,
              render: (item) => <CaseStatusBadge status={item.status} />,
            },
            {
              key: 'actions',
              header: 'ดำเนินการ',
              headerClassName: 'text-right',
              cellClassName: 'text-right whitespace-nowrap',
              render: (item) => (
                <div className="inline-flex gap-2">
                  <Link
                    to={`/cases/${item.id}`}
                    state={{ from: '/cases' }}
                    className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                  >
                    แฟ้ม 360°
                  </Link>
                  {canCreate && item.status !== 'CLOSED' && (
                    <Link
                      to={`/cases/${item.id}/assess`}
                      state={{ from: '/cases' }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      ประเมิน 4 มิติ
                    </Link>
                  )}
                </div>
              ),
            },
          ]}
          footer={
            meta ? (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    แสดง{' '}
                    <strong className="text-slate-900">
                      {cases.length === 0
                        ? 0
                        : (meta.page - 1) * meta.pageSize + 1}
                      –{(meta.page - 1) * meta.pageSize + cases.length}
                    </strong>{' '}
                    จาก <strong className="text-slate-900">{meta.total}</strong>{' '}
                    เคส
                  </span>
                  <span className="text-slate-300">|</span>
                  <label className="inline-flex items-center gap-1.5">
                    <span>แสดงต่อหน้า</span>
                    <select
                      aria-label="จำนวนเคสต่อหน้าจากเซิร์ฟเวอร์"
                      value={pageSize}
                      onChange={(e) => setPageSize(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </label>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={meta.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    ก่อนหน้า
                  </button>
                  <span className="px-2 font-medium text-slate-700">
                    หน้า {meta.page} / {meta.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={meta.page >= meta.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(meta.totalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    ถัดไป
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : undefined
          }
        />
      )}

      {/* Create Case Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ขึ้นทะเบียนเด็ก/ครอบครัวกลุ่มเปราะบางใหม่"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                ขึ้นทะเบียนเด็ก/ครอบครัวกลุ่มเปราะบางใหม่
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4 flex items-start gap-2 rounded-xl bg-teal-50 p-3 text-xs text-teal-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                เลขบัตรประจำตัวประชาชนจะถูก Mask อัตโนมัติฝั่งเซิร์ฟเวอร์ก่อนจัดเก็บ
                เพื่อคุ้มครองข้อมูลส่วนบุคคลตามหลัก PDPA
              </span>
            </div>

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ชื่อ-นามสกุล *
                  </label>
                  <input
                    required
                    minLength={2}
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="เช่น เด็กหญิงใจดี มีสุข"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ชื่อเล่น
                  </label>
                  <input
                    value={form.nickname}
                    onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="น้องใจดี"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    วันเกิด *
                  </label>
                  <input
                    type="date"
                    required
                    max={getLocalTodayIso()}
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    เลขบัตรประชาชน (ไม่บังคับ — จะถูก Mask อัตโนมัติ)
                  </label>
                  <input
                    minLength={form.nationalId.trim() ? 4 : undefined}
                    value={form.nationalId}
                    onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="กรอกหรือไม่กรอกก็ได้ (เช่น 1349900123456)"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    พื้นที่คุ้มครอง *
                  </label>
                  {areas.length > 0 ? (
                    <select
                      required
                      disabled={user?.role === 'VOLUNTEER'}
                      value={form.areaCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        const found = areas.find((a) => a.areaCode === code);
                        setForm({
                          ...form,
                          areaCode: code,
                          district: found?.district ?? form.district,
                          province: found?.province ?? form.province,
                        });
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                    >
                      {areas.map((a) => (
                        <option key={a.id} value={a.areaCode}>
                          ต.{a.subdistrict} ({a.areaCode})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      disabled={user?.role === 'VOLUNTEER'}
                      value={form.areaCode}
                      onChange={(e) => setForm({ ...form, areaCode: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    อำเภอ *
                  </label>
                  <input
                    required
                    disabled={user?.role === 'VOLUNTEER'}
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    จังหวัด *
                  </label>
                  <input
                    required
                    disabled={user?.role === 'VOLUNTEER'}
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    ชื่อผู้ปกครอง *
                  </label>
                  <input
                    required
                    minLength={2}
                    value={form.guardianName}
                    onChange={(e) =>
                      setForm({ ...form, guardianName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    เบอร์โทรผู้ปกครอง *
                  </label>
                  <input
                    required
                    minLength={4}
                    value={form.guardianPhone}
                    onChange={(e) =>
                      setForm({ ...form, guardianPhone: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="08x-xxx-xxxx"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  เชื่อมโยงบัญชีผู้ปกครองในระบบ (ระบบ 1 — ไม่บังคับ)
                </label>
                <select
                  value={form.guardianUserId}
                  onChange={(e) =>
                    setForm({ ...form, guardianUserId: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">ยังไม่เชื่อมโยงบัญชีผู้ปกครอง</option>
                  {guardians.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullName} ({g.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  ข้อมูลเบื้องต้น / บริบทครอบครัว
                </label>
                <textarea
                  rows={3}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder="สรุปสภาพปัญหาเบื้องต้นและความช่วยเหลือเร่งด่วน..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {createMutation.isPending ? 'กำลังบันทึก...' : 'บันทึกเคสใหม่'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
