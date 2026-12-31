import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './stores/auth-context';
import { ToastProvider } from './stores/toast-context';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { LandingPage } from './features/iam/LandingPage';
import { LoginPage } from './features/iam/LoginPage';
import { RegisterPage } from './features/iam/RegisterPage';
import { getDefaultRouteForRole, type UserRole } from './types/domain';

// Route-level code splitting for authenticated workspaces (IAM pages stay eager for instant navigation)
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  })),
);
const CasesPage = lazy(() =>
  import('./features/cases/CasesPage').then((m) => ({ default: m.CasesPage })),
);
const CaseDetailPage = lazy(() =>
  import('./features/cases/CaseDetailPage').then((m) => ({
    default: m.CaseDetailPage,
  })),
);
const AssessmentFormPage = lazy(() =>
  import('./features/cases/AssessmentFormPage').then((m) => ({
    default: m.AssessmentFormPage,
  })),
);
const CarePlansPage = lazy(() =>
  import('./features/care-plans/CarePlansPage').then((m) => ({
    default: m.CarePlansPage,
  })),
);
const UsersPage = lazy(() =>
  import('./features/admin/UsersPage').then((m) => ({ default: m.UsersPage })),
);
const AuditLogsPage = lazy(() =>
  import('./features/admin/AuditLogsPage').then((m) => ({
    default: m.AuditLogsPage,
  })),
);
const FamilyPortalPage = lazy(() =>
  import('./features/portals/FamilyPortalPage').then((m) => ({
    default: m.FamilyPortalPage,
  })),
);
const NetworkPortalPage = lazy(() =>
  import('./features/portals/NetworkPortalPage').then((m) => ({
    default: m.NetworkPortalPage,
  })),
);
const ProvidersPortalPage = lazy(() =>
  import('./features/portals/ProvidersPortalPage').then((m) => ({
    default: m.ProvidersPortalPage,
  })),
);
const DistrictPortalPage = lazy(() =>
  import('./features/portals/DistrictPortalPage').then((m) => ({
    default: m.DistrictPortalPage,
  })),
);
const ProvincePortalPage = lazy(() =>
  import('./features/portals/ProvincePortalPage').then((m) => ({
    default: m.ProvincePortalPage,
  })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
      กำลังโหลดหน้าจอ...
    </div>
  );
}

function LogoutFlagResetter() {
  const { pathname } = useLocation();
  const { loggedOutExplicitly, clearLogoutFlag } = useAuth();
  useEffect(() => {
    if (loggedOutExplicitly && pathname === '/iam/landing') {
      clearLogoutFlag();
    }
  }, [loggedOutExplicitly, pathname, clearLogoutFlag]);
  return null;
}

function ProtectedRoute({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: UserRole[];
}) {
  const { user, loading, loggedOutExplicitly } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={loggedOutExplicitly ? '/iam/landing' : '/iam/login'}
        replace
      />
    );
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  return <AppShell>{children}</AppShell>;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <LogoutFlagResetter />
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<Navigate to="/iam/landing" replace />} />
                  <Route path="/iam/landing" element={<LandingPage />} />
                  <Route path="/iam/login" element={<LoginPage />} />
                  <Route path="/iam/register" element={<RegisterPage />} />

                  {/* 5 Dedicated TermTem System Portals */}
                  <Route
                    path="/portal/family"
                    element={
                      <ProtectedRoute roles={['GUARDIAN', 'ADMIN']}>
                        <FamilyPortalPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/network"
                    element={
                      <ProtectedRoute roles={['VOLUNTEER', 'CASE_WORKER', 'ADMIN']}>
                        <NetworkPortalPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/providers"
                    element={
                      <ProtectedRoute roles={['CASE_WORKER', 'ADMIN']}>
                        <ProvidersPortalPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/district"
                    element={
                      <ProtectedRoute
                        roles={['LOCAL_EXECUTIVE', 'PROVINCIAL_COMMITTEE', 'ADMIN']}
                      >
                        <DistrictPortalPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/portal/province"
                    element={
                      <ProtectedRoute roles={['PROVINCIAL_COMMITTEE', 'ADMIN']}>
                        <ProvincePortalPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Operational Workspaces (Systems 2-3 & Admin) */}
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'CASE_WORKER', 'VOLUNTEER']}>
                        <DashboardPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/cases"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'CASE_WORKER', 'VOLUNTEER']}>
                        <CasesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/cases/:id"
                    element={
                      <ProtectedRoute
                        roles={['ADMIN', 'CASE_WORKER', 'VOLUNTEER']}
                      >
                        <CaseDetailPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/cases/:id/assess"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'CASE_WORKER', 'VOLUNTEER']}>
                        <AssessmentFormPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans"
                    element={
                      <ProtectedRoute roles={['ADMIN', 'CASE_WORKER', 'VOLUNTEER']}>
                        <CarePlansPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users"
                    element={
                      <ProtectedRoute roles={['ADMIN']}>
                        <UsersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/audit-logs"
                    element={
                      <ProtectedRoute roles={['ADMIN']}>
                        <AuditLogsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<Navigate to="/iam/landing" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
