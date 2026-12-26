import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi, ApiError } from '../../api/client';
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
  const [areaDrafts, setAreaDrafts] = useState<Record<string, string>>({});

  const { data: users = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-users'],
    queryFn: usersApi.list,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      role,
      status,
      areaCode,
    }: {
      id: string;
      role?: UserRole;
      status?: UserStatus;
      areaCode?: string;
    }) => usersApi.updateAccess(id, { role, status, areaCode }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      setAreaDrafts((prev) => {
        const next = { ...prev };
        delete next[updated.id];
        return next;
      });
      toast.success(
        `อัปเดตสิทธิ์ของ ${updated.fullName} เป็น ${updated.role} (${updated.status} • เขต ${updated.areaCode}) แล้ว`,
      );
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'ไม่สามารถอัปเดตสิทธิ์ผู้ใช้ได้');
    },
  });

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
          searchPlaceholder="ค้นหาชื่อ อีเมล หน่วยงาน หรือเขตพื้นที่..."
          searchFilter={(u, q) =>
            [u.fullName, u.email, u.organization, u.areaCode].some((v) =>
              v.toLowerCase().includes(q),
            )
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
                const draftArea = areaDrafts[u.id] ?? u.areaCode;
                const isDirty = draftArea.trim() !== '' && draftArea.trim() !== u.areaCode;
                return (
                  <div className="space-y-1.5 text-xs">
                    <div className="text-slate-700">{u.organization}</div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">เขตพื้นที่:</span>
                      <input
                        type="text"
                        aria-label={`รหัสพื้นที่ ${u.fullName}`}
                        value={draftArea}
                        onChange={(e) =>
                          setAreaDrafts((prev) => ({
                            ...prev,
                            [u.id]: e.target.value,
                          }))
                        }
                        className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs"
                      />
                      {isDirty && (
                        <button
                          type="button"
                          disabled={updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({
                              id: u.id,
                              areaCode: draftArea.trim(),
                            })
                          }
                          className="rounded-lg bg-teal-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-teal-700"
                        >
                          บันทึก
                        </button>
                      )}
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
                );
              },
            },
          ]}
        />
      )}
    </div>
  );
}
