import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  ClipboardList,
  HandHeart,
  HeartHandshake,
  Home,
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
import { useAuth } from '../stores/auth-context';
import { RoleBadge } from './Badges';
import { OfflineSyncBanner } from './OfflineSyncBanner';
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
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) => user && item.roles.includes(user.role),
  );

  const handleLogout = () => {
    logout();
    navigate('/iam/landing');
  };

  const homePath = user ? getDefaultRouteForRole(user.role) : '/iam/landing';

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <Link to={homePath} className="text-lg font-bold text-slate-900">
              เติมเต็ม
            </Link>
            <p className="text-xs text-slate-500">TermTem 5-System Ecosystem</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-800 shadow-xs ring-1 ring-teal-200'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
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
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
            <HeartHandshake className="h-5 w-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900">เติมเต็ม</span>
            <span className="ml-1.5 text-xs text-slate-500">5 Systems</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle Menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-x-0 top-15 z-20 max-h-[80vh] overflow-y-auto border-b border-slate-200 bg-white p-4 shadow-lg lg:hidden">
          <nav className="space-y-1">
            {visibleItems.map((item) => {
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
          </nav>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="text-xs text-slate-600">
              <div className="font-semibold text-slate-900">{user?.fullName}</div>
              <div>พื้นที่: {user?.areaCode}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-700"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1">
        <header className="hidden items-center justify-between border-b border-slate-200 bg-white px-8 py-4 lg:flex">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            <span>
              PDPA Data Boundary Active •{' '}
              {user?.role === 'LOCAL_EXECUTIVE' ||
              user?.role === 'PROVINCIAL_COMMITTEE'
                ? 'โหมดข้อมูลเชิงสถิติรวม (Anonymized Executive View)'
                : `เขตพื้นที่ปฏิบัติงาน: ${user?.areaCode}`}
            </span>
          </div>
          <Link
            to="/iam/landing"
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            หน้าหลัก IAM Portal (5 ระบบ)
          </Link>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <OfflineSyncBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
