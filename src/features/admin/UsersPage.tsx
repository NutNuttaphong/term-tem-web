import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, X } from 'lucide-react';
import { familyApi, usersApi, ApiError } from '../../api/client';
import { RoleBadge } from '../../components/Badges';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../stores/auth-context';
import { useToast } from '../../stores/toast-context';
import type { User, UserRole, UserStatus } from '../../types/domain';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [tempPassword, setTempPassword] = useState('');

  const { data: users = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-users'],
    queryFn: usersApi.list,
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['public-areas'],
    queryFn: familyApi.publicAreas,
    staleTime: 5 * 60_000,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      role,
      status,
      areaCode,
      district,
    }: {
      id: string;
      role?: UserRole;
      status?: UserStatus;
      areaCode?: string;
      district?: string;
    }) => usersApi.updateAccess(id, { role, status, areaCode, district }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success(
        `อัปเดตสิทธิ์ของ ${updated.fullName} เป็น ${updated.role} (${updated.status} • เขต ${updated.areaCode} อ.${updated.district}) แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสิทธิ์ผู้ใช้ได้');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      usersApi.resetPassword(id, newPassword),
    onSuccess: (res) => {
      toast.success(res.message);
      setResetTarget(null);
      setTempPassword('');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถรีเซ็ตรหัสผ่านได้',
      );
    },
  });

  const handleResetPasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget || tempPassword.length < 8) {
      toast.error('รหัสผ่านชั่วคราวต้องมีอย่างน้อย 8 ตัวอักษร');
      return;
    }
    resetPasswordMutation.mutate({
      id: resetTarget.id,
      newPassword: tempPassword,
    });
  };

  const filteredUsers = useMemo(
    () => (roleFilter ? users.filter((u) => u.role === roleFilter) : users),
    [users, roleFilter],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          จัดการผู้ใช้งานและสิทธิ์การเข้าถึง (IAM / RBAC)
        </h1>
        <p className="text-sm text-slate-500">
          ค้นหา กรองตามบทบาท อนุมัติบัญชี และระงับสิทธิ์ผู้ใช้งานในเครือข่ายเติมเต็ม
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          กำลังโหลดรายชื่อผู้ใช้งาน...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
          <p>ไม่สามารถโหลดรายชื่อผู้ใช้งานได้</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : (
        <DataTable<User>
          data={filteredUsers}
          rowKey={(u) => u.id}
          searchPlaceholder="ค้นหาชื่อ อีเมล หน่วยงาน อำเภอ หรือเขตพื้นที่..."
          searchFilter={(u, q) =>
            [u.fullName, u.email, u.organization, u.areaCode, u.district]
              .filter(Boolean)
              .some((v) => v!.toLowerCase().includes(q))
          }
          toolbarExtra={
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">ทุกบทบาท (5 ระบบ + Admin)</option>
              <option value="GUARDIAN">ระบบ 1: เด็กและผู้ปกครอง</option>
              <option value="VOLUNTEER">ระบบ 2: ข่ายงานสังคม</option>
              <option value="CASE_WORKER">ระบบ 3: ทีมผู้ให้บริการ 4 มิติ</option>
              <option value="LOCAL_EXECUTIVE">ระบบ 4: ผู้บริหารท้องถิ่น/อำเภอ</option>
              <option value="PROVINCIAL_COMMITTEE">ระบบ 5: คณะกรรมการจังหวัด</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          }
          columns={[
            {
              key: 'user',
              header: 'ผู้ใช้งาน',
              render: (u) => (
                <div>
                  <div className="font-semibold text-slate-900">{u.fullName}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
              ),
            },
            {
              key: 'org',
              header: 'หน่วยงาน / เขตพื้นที่',
              render: (u) => {
                const hasKnownArea = areas.some((a) => a.areaCode === u.areaCode);
                return (
                  <div className="space-y-1.5 text-xs">
                    <div className="text-slate-700">{u.organization}</div>
                    <div className="text-[11px] text-slate-500">
                      อำเภอในสังกัด: อ.{u.district} จ.{u.province}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">เขตพื้นที่:</span>
                      <select
                        aria-label={`รหัสพื้นที่ ${u.fullName}`}
                        disabled={updateMutation.isPending}
                        value={u.areaCode}
                        onChange={(e) => {
                          const nextCode = e.target.value;
                          const matched = areas.find((a) => a.areaCode === nextCode);
                          updateMutation.mutate({
                            id: u.id,
                            areaCode: nextCode,
                            district: matched?.district,
                          });
                        }}
                        className="max-w-[220px] rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-xs"
                      >
                        {!hasKnownArea && (
                          <option value={u.areaCode}>
                            {u.areaCode} (อ.{u.district})
                          </option>
                        )}
                        {areas.map((a) => (
                          <option key={a.id} value={a.areaCode}>
                            {a.areaCode} • ต.{a.subdistrict} (อ.{a.district})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'role',
              header: 'บทบาท (Role)',
              render: (u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <div className="flex flex-wrap items-center gap-2">
                    <RoleBadge role={u.role} />
                    <select
                      aria-label={`เปลี่ยนสิทธิ์ ${u.fullName}`}
                      disabled={isSelf}
                      title={isSelf ? 'ไม่สามารถเปลี่ยนบทบาทของบัญชีที่กำลังใช้งานอยู่ได้' : undefined}
                      value={u.role}
                      onChange={(e) =>
                        updateMutation.mutate({
                          id: u.id,
                          role: e.target.value as UserRole,
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="GUARDIAN">GUARDIAN (ระบบ 1)</option>
                      <option value="VOLUNTEER">VOLUNTEER (ระบบ 2)</option>
                      <option value="CASE_WORKER">CASE_WORKER (ระบบ 3)</option>
                      <option value="LOCAL_EXECUTIVE">LOCAL_EXECUTIVE (ระบบ 4)</option>
                      <option value="PROVINCIAL_COMMITTEE">PROVINCIAL_COMMITTEE (ระบบ 5)</option>
                    </select>
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: 'สถานะบัญชี',
              render: (u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`เปลี่ยนสถานะ ${u.fullName}`}
                      disabled={isSelf}
                      title={isSelf ? 'ไม่สามารถระงับบัญชีของตนเองได้' : undefined}
                      value={u.status}
                      onChange={(e) =>
                        updateMutation.mutate({
                          id: u.id,
                          status: e.target.value as UserStatus,
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    >
                      <option value="ACTIVE">ACTIVE (ใช้งานได้)</option>
                      <option value="PENDING">PENDING (รออนุมัติ)</option>
                      <option value="SUSPENDED">SUSPENDED (ระงับสิทธิ์)</option>
                    </select>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(u);
                          setTempPassword('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                      >
                        <KeyRound className="h-3 w-3" />
                        รีเซ็ตรหัส
                      </button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      )}

      {/* BA-W5: Admin Reset User Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setResetTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="รีเซ็ตรหัสผ่านผู้ใช้"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                รีเซ็ตรหัสผ่านผู้ใช้งาน
              </h2>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-600">
              ตั้งรหัสผ่านชั่วคราวใหม่ให้ <strong>{resetTarget.fullName}</strong> ({resetTarget.email}) และยกเลิกเซสชันเดิมทั้งหมดทันที
            </p>
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3">
              <input
                type="password"
                required
                minLength={8}
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="รหัสผ่านชั่วคราวอย่างน้อย 8 ตัวอักษร..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {resetPasswordMutation.isPending
                    ? 'กำลังรีเซ็ต...'
                    : 'ยืนยันรีเซ็ตรหัสผ่าน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
