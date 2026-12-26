import type {
  AreaStatus,
  Assessment,
  AssigneeOption,
  AuditLogEntry,
  Beneficiary,
  BudgetStatus,
  CarePlan,
  CarePlanFeedback,
  CarePlanItem,
  CarePlanItemStatus,
  CaseStatus,
  ConstraintLevel,
  ConstraintSeverity,
  ConstraintStatus,
  CoordinationLog,
  DashboardSummary,
  Dimension,
  DistrictOverview,
  EmergencyBudget,
  EscortStatus,
  GuardianOption,
  NewsCategory,
  PolicyConstraint,
  ProtectionArea,
  ProtectionNews,
  ProvinceOverview,
  RiskLevel,
  ServiceEscort,
  StrategicPolicy,
  User,
  UserRole,
  UserStatus,
} from '../types/domain';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

const TOKEN_KEY = 'termtem_access_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const timeoutSignal =
    !options.signal &&
    typeof AbortSignal !== 'undefined' &&
    typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(15_000)
      : undefined;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    signal: options.signal ?? timeoutSignal,
  });

  if (!response.ok) {
    let message = `เกิดข้อผิดพลาด (${response.status})`;
    try {
      const payload = (await response.json()) as {
        message?: string | string[];
      };
      if (Array.isArray(payload.message)) {
        message = payload.message.join(', ');
      } else if (typeof payload.message === 'string') {
        message = payload.message;
      }
    } catch {
      // Keep default error message
    }
    if (
      response.status === 401 &&
      token &&
      !path.startsWith('/auth/login') &&
      !path.startsWith('/auth/register')
    ) {
      setStoredToken(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('termtem-auth-expired'));
      }
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const authApi = {
  login: (payload: { email: string; password: string }) =>
    request<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    role: Exclude<UserRole, 'ADMIN'>;
    specialtyDimension?: Dimension;
    areaCode?: string;
    district?: string;
    organization?: string;
  }) =>
    request<{ pendingApproval: boolean; accessToken: string | null; user: User }>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  me: () => request<User>('/auth/me'),
};

export const dashboardApi = {
  summary: () => request<DashboardSummary>('/dashboard/summary'),
};

export const beneficiariesApi = {
  list: (params?: {
    search?: string;
    riskLevel?: RiskLevel | '';
    status?: CaseStatus | '';
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.riskLevel) query.set('riskLevel', params.riskLevel);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return request<Beneficiary[]>(`/beneficiaries${qs ? `?${qs}` : ''}`);
  },

  detail: (id: string) => request<Beneficiary>(`/beneficiaries/${id}`),

  create: (payload: {
    fullName: string;
    nickname?: string;
    birthDate: string;
    nationalId: string;
    areaCode: string;
    district: string;
    province: string;
    guardianName: string;
    guardianPhone: string;
    guardianUserId?: string;
    riskLevel?: RiskLevel;
    summary?: string;
  }) =>
    request<Beneficiary>('/beneficiaries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    payload: Partial<{
      riskLevel: RiskLevel;
      status: CaseStatus;
      guardianName: string;
      guardianPhone: string;
      guardianUserId: string;
      summary: string;
    }>,
  ) =>
    request<Beneficiary>(`/beneficiaries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createAssessment: (
    id: string,
    payload: {
      educationScore: number;
      socialScore: number;
      livelihoodScore: number;
      healthScore: number;
      summaryNote?: string;
    },
  ) =>
    request<Assessment>(`/beneficiaries/${id}/assessments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const carePlansApi = {
  list: () => request<CarePlan[]>('/care-plans'),

  create: (
    beneficiaryId: string,
    payload: {
      fiscalYear: number;
      title: string;
      items: Array<{
        dimension: Dimension;
        goalTitle: string;
        actionDetail?: string;
        dueDate?: string;
        ownerId?: string;
      }>;
    },
  ) =>
    request<CarePlan>(`/beneficiaries/${beneficiaryId}/care-plans`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateItem: (
    itemId: string,
    payload: {
      status?: CarePlanItemStatus;
      progressNote?: string;
      ownerId?: string;
      dueDate?: string | null;
    },
  ) =>
    request<CarePlanItem>(`/care-plan-items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

// System 1: Child & Guardian
export const familyApi = {
  myPortal: () =>
    request<{ cases: Beneficiary[]; literacyAndNews: ProtectionNews[] }>(
      '/family/my-cases',
    ),

  submitSelfCheck: (beneficiaryId: string, concernNote: string) =>
    request<CoordinationLog>(`/family/cases/${beneficiaryId}/self-check`, {
      method: 'POST',
      body: JSON.stringify({ concernNote }),
    }),

  submitPlanFeedback: (
    carePlanId: string,
    payload: { acknowledged?: boolean; suggestion: string },
  ) =>
    request<CarePlanFeedback>(`/family/care-plans/${carePlanId}/feedback`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  knowledge: (category?: NewsCategory) =>
    request<ProtectionNews[]>(
      `/knowledge${category ? `?category=${category}` : ''}`,
    ),
};

// System 2: Social Network
export const networkApi = {
  tasks: (areaCode?: string) =>
    request<{
      cases: Beneficiary[];
      coordinations: CoordinationLog[];
      escorts: ServiceEscort[];
      openPlanItems: Array<
        CarePlanItem & {
          carePlan?: {
            beneficiary?: {
              id: string;
              caseCode: string;
              fullName: string;
              nickname?: string | null;
            };
          };
        }
      >;
    }>(`/network/tasks${areaCode ? `?areaCode=${areaCode}` : ''}`),

  createCoordination: (
    beneficiaryId: string,
    payload: { channel?: string; note: string; guardianConsented?: boolean },
  ) =>
    request<CoordinationLog>(`/beneficiaries/${beneficiaryId}/coordinations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createEscort: (
    carePlanItemId: string,
    payload: { servicePlace: string; scheduledAt: string; barrierNote?: string },
  ) =>
    request<ServiceEscort>(`/care-plan-items/${carePlanItemId}/escorts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEscort: (
    id: string,
    payload: { status?: EscortStatus; barrierNote?: string },
  ) =>
    request<ServiceEscort>(`/escorts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

// System 3 -> 4: District Executive, Protection Areas, Constraints, News
export const districtApi = {
  overview: (district?: string) =>
    request<DistrictOverview>(
      `/district/overview${district ? `?district=${encodeURIComponent(district)}` : ''}`,
    ),

  createArea: (payload: {
    areaCode: string;
    subdistrict: string;
    district: string;
    province: string;
    status?: AreaStatus;
    targetChildren?: number;
    volunteerCount?: number;
  }) =>
    request<ProtectionArea>('/district/areas', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateArea: (
    id: string,
    payload: { status?: AreaStatus; targetChildren?: number; volunteerCount?: number },
  ) =>
    request<ProtectionArea>(`/district/areas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  constraints: (level?: ConstraintLevel) =>
    request<PolicyConstraint[]>(
      `/constraints${level ? `?level=${level}` : ''}`,
    ),

  createConstraint: (payload: {
    areaCode: string;
    district: string;
    dimension: Dimension;
    severity?: ConstraintSeverity;
    title: string;
    description: string;
  }) =>
    request<PolicyConstraint>('/constraints', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateConstraint: (
    id: string,
    payload: {
      level?: ConstraintLevel;
      status?: ConstraintStatus;
      resolutionNote?: string;
    },
  ) =>
    request<PolicyConstraint>(`/constraints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createNews: (payload: {
    district?: string;
    category?: NewsCategory;
    dimension?: string;
    title: string;
    content: string;
  }) =>
    request<ProtectionNews>('/news', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

// System 5: Provincial Committee
export const provinceApi = {
  overview: () => request<ProvinceOverview>('/province/overview'),

  createPolicy: (payload: {
    fiscalYear: number;
    title: string;
    dimension?: string;
    objective: string;
  }) =>
    request<StrategicPolicy>('/province/policies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createBudget: (payload: {
    policyId: string;
    district: string;
    title: string;
    allocatedAmount: number;
    isEmergency?: boolean;
  }) =>
    request<EmergencyBudget>('/province/budgets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBudget: (
    id: string,
    payload: { disbursedAmount?: number; status?: BudgetStatus },
  ) =>
    request<EmergencyBudget>(`/province/budgets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const usersApi = {
  list: () => request<User[]>('/users'),

  assignees: () => request<AssigneeOption[]>('/users/assignees'),

  guardians: () => request<GuardianOption[]>('/users/guardians'),

  updateAccess: (
    id: string,
    payload: { role?: UserRole; status?: UserStatus; areaCode?: string },
  ) =>
    request<User>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const auditApi = {
  list: (params?: { action?: string; targetType?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.action) q.set('action', params.action);
    if (params?.targetType) q.set('targetType', params.targetType);
    if (params?.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return request<AuditLogEntry[]>(`/audit-logs${qs ? `?${qs}` : ''}`);
  },
};
