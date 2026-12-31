import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  ClipboardList,
  HandHeart,
  HeartHandshake,
  Home,
  KeyRound,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { ApiError, authApi } from '../api/client';
import { useAuth } from '../stores/auth-context';
import { useToast } from '../stores/toast-context';
import { RoleBadge } from './Badges';
import { NotificationBell } from './NotificationBell';
import { OfflineSyncBanner } from './OfflineSyncBanner';
import { TermTemLogo } from './TermTemLogo';
import { getDefaultRouteForRole, type UserRole } from '../types/domain';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/portal/family',
    label: 'ระบบ 1: เด็กและผู้ปกครอง',
    icon: Home,
    roles: ['GUARDIAN', 'ADMIN'],
  },
  {
    to: '/portal/network',
    label: 'ระบบ 2: ข่ายงานสังคม',
    icon: HandHeart,
    roles: ['VOLUNTEER', 'CASE_WORKER', 'ADMIN'],
  },
  {
    to: '/portal/providers',
    label: 'ระบบ 3: ทีมผู้ให้บริการ 4 มิติ',
    icon: Stethoscope,
    roles: ['CASE_WORKER', 'ADMIN'],
  },
  {
    to: '/portal/district',
    label: 'ระบบ 4: ผู้บริหารท้องถิ่น/อำเภอ',
    icon: Building2,
    roles: ['LOCAL_EXECUTIVE', 'PROVINCIAL_COMMITTEE', 'ADMIN'],
  },
  {
    to: '/portal/province',
    label: 'ระบบ 5: คณะกรรมการจังหวัด',
    icon: Landmark,
    roles: ['PROVINCIAL_COMMITTEE', 'ADMIN'],
  },
  {
    to: '/dashboard',
    label: 'ภาพรวม 4 มิติ',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'CASE_WORKER', 'VOLUNTEER'],
  },
  {
    to: '/cases',
    label: 'ทะเบียนกลุ่มเปราะบาง',
    icon: HeartHandshake,
    roles: ['ADMIN', 'CASE_WORKER', 'VOLUNTEER'],
  },
  {
    to: '/plans',
    label: 'แผนพัฒนาคุณภาพชีวิต (JOS)',
    icon: ClipboardList,
    roles: ['ADMIN', 'CASE_WORKER', 'VOLUNTEER'],
  },
  {
    to: '/admin/users',
    label: 'จัดการผู้ใช้และสิทธิ์ (IAM)',
    icon: Users,
    roles: ['ADMIN'],
  },
  {
    to: '/admin/audit-logs',
    label: 'บันทึกตรวจสอบ (PDPA Audit)',
    icon: ScrollText,
    roles: ['ADMIN'],
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminPortalsOpen, setAdminPortalsOpen] = useState(() =>
    location.pathname.startsWith('/portal/'),
  );
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSubmitting, setPwSubmitting] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setPwSubmitting(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      toast.success('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'ไม่สามารถเปลี่ยนรหัสผ่านได้',
      );
    } finally {
      setPwSubmitting(false);
    }
  };

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    if (location.pathname.startsWith('/portal/')) {
      setAdminPortalsOpen(true);
    }
  }, [location.pathname]);

  const visibleItems = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role),
  );
  // P1-2: Place System 3 (/portal/providers) first for CASE_WORKER so their primary workspace sits at top
  const orderedVisibleItems =
    user?.role === 'CASE_WORKER'
      ? [...visibleItems].sort((a, b) =>
          a.to === '/portal/providers'
            ? -1
            : b.to === '/portal/providers'
              ? 1
              : 0,
        )
      : visibleItems;
  const isAdmin = user?.role === 'ADMIN';
  const primaryNavItems = isAdmin
    ? orderedVisibleItems.filter((item) => !item.to.startsWith('/portal/'))
    : orderedVisibleItems;
  const adminPortalItems = isAdmin
    ? visibleItems.filter((item) => item.to.startsWith('/portal/'))
    : [];

  const handleLogout = () => {
    logout();
    navigate('/iam/landing', { replace: true });
  };

  const homePath = user ? getDefaultRouteForRole(user.role) : '/iam/landing';

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F3F5FA] lg:flex-row print:h-auto print:overflow-visible">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden h-full w-72 shrink-0 flex-col border-r border-slate-200/90 bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <TermTemLogo variant="icon" />
          <div>
            <Link to={homePath} className="text-lg font-bold text-[#E26A00]">
              เติมเต็ม
            </Link>
            <p className="text-xs text-slate-500">TermTem 5-System Ecosystem</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {primaryNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#3BAB80]/12 text-[#008D59] shadow-xs ring-1 ring-[#3BAB80]/30'
                      : 'text-slate-600 hover:bg-[#F3F5FA] hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          {adminPortalItems.length > 0 && (
            <div className="pt-3">
              <button
                type="button"
                onClick={() => setAdminPortalsOpen((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                <span>สลับมุมมองพอร์ทัล 5 ระบบ</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${
                    adminPortalsOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {adminPortalsOpen && (
                <div className="mt-1 space-y-1 pl-1">
                  {adminPortalItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                            isActive
                              ? 'bg-[#3BAB80]/12 text-[#008D59] ring-1 ring-[#3BAB80]/30'
                              : 'text-slate-600 hover:bg-[#F3F5FA] hover:text-slate-900'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 rounded-xl bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold text-slate-900">
              {user?.fullName}
            </p>
            <p className="mb-2 truncate text-xs text-slate-500">
              {user?.organization}
            </p>
            {user && <RoleBadge role={user.role} />}
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
            >
              <KeyRound className="h-3.5 w-3.5" />
              เปลี่ยนรหัสผ่าน
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </aside>

      {/* Right Column: Single Unified Header (1 NotificationBell instance) + Scrollable Main Content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden print:overflow-visible">
        <header className="no-print z-30 flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-8 lg:py-3.5">
          {/* Mobile Brand */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <TermTemLogo variant="icon" className="h-9 w-9" />
            <div>
              <span className="font-bold text-[#E26A00]">เติมเต็ม</span>
              <span className="ml-1.5 text-xs text-slate-500">5 Systems</span>
            </div>
          </div>

          {/* Desktop PDPA Status */}
          <div className="hidden items-center gap-2 text-xs text-slate-600 lg:flex">
            <ShieldCheck className="h-4 w-4 text-[#3BAB80]" />
            <span>
              PDPA Data Boundary Active •{' '}
              {user?.role === 'LOCAL_EXECUTIVE' ||
              user?.role === 'PROVINCIAL_COMMITTEE'
                ? 'โหมดข้อมูลเชิงสถิติรวม (Anonymized Executive View)'
                : `เขตพื้นที่ปฏิบัติงาน: ${user?.areaCode}`}
            </span>
          </div>

          {/* Shared Actions: Single NotificationBell mounted across Mobile & Desktop (BUG-V2-009) */}
          <div className="flex items-center gap-2 lg:gap-4">
            <NotificationBell />
            <Link
              to="/iam/landing"
              className="hidden text-xs font-medium text-[#29977B] hover:text-[#008D59] hover:underline lg:inline"
            >
              หน้าหลักแพลตฟอร์มเติมเต็ม
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle Menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-x-0 top-15 z-20 max-h-[80vh] overflow-y-auto border-b border-slate-200 bg-white p-4 shadow-lg lg:hidden">
            <nav className="space-y-1">
              {isAdmin ? (
                <>
                  {primaryNavItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                            isActive
                              ? 'bg-teal-50 text-teal-800'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`
                        }
                      >
                        <Icon className="h-4.5 w-4.5" />
                        {item.label}
                      </NavLink>
                    );
                  })}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setAdminPortalsOpen((prev) => !prev)}
                      className="flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                    >
                      <span>สลับมุมมองพอร์ทัล 5 ระบบ</span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${
                          adminPortalsOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {adminPortalsOpen && (
                      <div className="mt-1 space-y-1 pl-2">
                        {adminPortalItems.map((item) => {
                          const Icon = item.icon;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setMobileOpen(false)}
                              className={({ isActive }) =>
                                `flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium ${
                                  isActive
                                    ? 'bg-teal-50 text-teal-800'
                                    : 'text-slate-600 hover:bg-slate-100'
                                }`
                              }
                            >
                              <Icon className="h-4 w-4" />
                              {item.label}
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                orderedVisibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                          isActive
                            ? 'bg-teal-50 text-teal-800'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`
                      }
                    >
                      <Icon className="h-4.5 w-4.5" />
                      {item.label}
                    </NavLink>
                  );
                })
              )}
            </nav>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="text-xs text-slate-600">
                <div className="font-semibold text-slate-900">{user?.fullName}</div>
                <div>
                  {user?.role === 'LOCAL_EXECUTIVE' ||
                  user?.role === 'PROVINCIAL_COMMITTEE'
                    ? 'โหมดข้อมูลเชิงสถิติรวม (Anonymized View)'
                    : `พื้นที่: ${user?.areaCode}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setPwModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  เปลี่ยนรหัสผ่าน
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-700"
                >
                  ออกจากระบบ
                </button>
              </div>
            </div>
          </div>
        )}

        <main
          ref={mainRef}
          className="flex-1 overflow-y-auto print:overflow-visible"
        >
          <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
            <OfflineSyncBanner />
            {children}
          </div>
        </main>
      </div>

      {/* BA-W5: Self-Service Change Password Modal */}
      {pwModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setPwModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="เปลี่ยนรหัสผ่านบัญชีผู้ใช้งาน"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                เปลี่ยนรหัสผ่านบัญชีผู้ใช้งาน
              </h2>
              <button
                type="button"
                onClick={() => setPwModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  รหัสผ่านเดิม *
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  ยืนยันรหัสผ่านใหม่ *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={pwSubmitting}
                  className="rounded-xl bg-[#29977B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008D59] disabled:opacity-60"
                >
                  {pwSubmitting ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่านใหม่'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
