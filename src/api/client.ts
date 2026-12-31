import type {
  AreaStatus,
  Assessment,
  AssigneeOption,
  AttachmentCategory,
  AuditLogEntry,
  Beneficiary,
  BudgetStatus,
  CarePlan,
  CarePlanFeedback,
  CarePlanItem,
  CarePlanItemStatus,
  CaseAttachment,
  CaseCoordinationsResponse,
  CaseStatus,
  ConstraintLevel,
  ConstraintSeverity,
  ConstraintStatus,
  ConversationFilter,
  ConversationsResponse,
  CoordinationLog,
  DashboardSummary,
  Dimension,
  DistrictOverview,
  EmergencyBudget,
  EscortStatus,
  GuardianOption,
  NewsCategory,
  NotificationItem,
  PaginatedCarePlansResponse,
  PaginatedResponse,
  PolicyConstraint,
  ProtectionArea,
  ProtectionNews,
  ProvinceOverview,
  PublicAreaOption,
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

let inflightRefresh: Promise<string | null> | null = null;

async function performSingleRefresh(
  staleToken: string | null,
): Promise<string | null> {
  // BUG-V2-002: If another tab already refreshed while we waited for the lock, reuse its new token
  const current = getStoredToken();
  if (current && current !== staleToken) {
    return current;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      signal:
        typeof AbortSignal !== 'undefined' &&
        typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(10_000)
          : undefined,
    });
    if (!res.ok) {
      // One more check in case another tab completed rotation concurrently
      const fallback = getStoredToken();
      if (fallback && fallback !== staleToken) {
        return fallback;
      }
      return null;
    }
    const data = (await res.json()) as { accessToken?: string };
    if (!data.accessToken) return null;
    setStoredToken(data.accessToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

async function trySilentRefresh(
  staleToken: string | null,
): Promise<string | null> {
  if (!inflightRefresh) {
    inflightRefresh = (async () => {
      try {
        const locks =
          typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks
            ? navigator.locks
            : null;
        if (locks) {
          return await locks.request('termtem-auth-refresh', () =>
            performSingleRefresh(staleToken),
          );
        }
        return await performSingleRefresh(staleToken);
      } finally {
        inflightRefresh = null;
      }
    })();
  }
  return inflightRefresh;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  allowRetryRefresh = true,
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (
    !headers.has('Content-Type') &&
    options.body &&
    !(options.body instanceof FormData)
  ) {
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
    credentials: 'include',
    headers,
    signal: options.signal ?? timeoutSignal,
  });

  if (!response.ok) {
    const isAuthRoute =
      path.startsWith('/auth/login') ||
      path.startsWith('/auth/register') ||
      path.startsWith('/auth/refresh') ||
      path.startsWith('/auth/logout');

    if (response.status === 401 && allowRetryRefresh && !isAuthRoute) {
      const nextToken = await trySilentRefresh(token);
      if (nextToken) {
        return request<T>(path, options, false);
      }
    }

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
    if (response.status === 401 && !isAuthRoute) {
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
    province?: string;
    organization?: string;
    pdpaAccepted?: boolean;
  }) =>
    request<{ pendingApproval: boolean; accessToken: string | null; user: User }>(
      '/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  me: () => request<User>('/auth/me'),

  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ ok: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  refresh: () =>
    request<{ accessToken: string; user: User }>('/auth/refresh', {
      method: 'POST',
    }),

  logout: () =>
    request<{ ok: boolean }>('/auth/logout', {
      method: 'POST',
    }),
};

export const dashboardApi = {
  summary: () => request<DashboardSummary>('/dashboard/summary'),

  urgentCases: (params?: {
    q?: string;
    riskLevel?: 'CRITICAL' | 'HIGH' | '';
    page?: number;
    pageSize?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.riskLevel) query.set('riskLevel', params.riskLevel);
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));
    const qs = query.toString();
    return request<PaginatedResponse<DashboardSummary['urgentCases'][number]>>(
      `/dashboard/urgent-cases${qs ? `?${qs}` : ''}`,
    );
  },
};

export const beneficiariesApi = {
  list: (params?: {
    search?: string;
    riskLevel?: RiskLevel | 'UNASSESSED' | '';
    status?: CaseStatus | '';
  }) => {
    const query = new URLSearchParams();
    if (params?.search) query.set('search', params.search);
    if (params?.riskLevel) query.set('riskLevel', params.riskLevel);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return request<Beneficiary[]>(`/beneficiaries${qs ? `?${qs}` : ''}`);
  },

  listPaginated: (params: {
    search?: string;
    riskLevel?: RiskLevel | 'UNASSESSED' | '';
    status?: CaseStatus | '';
    page: number;
    pageSize: number;
  }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.riskLevel) query.set('riskLevel', params.riskLevel);
    if (params.status) query.set('status', params.status);
    query.set('page', String(params.page));
    query.set('pageSize', String(params.pageSize));
    return request<PaginatedResponse<Beneficiary>>(
      `/beneficiaries?${query.toString()}`,
    );
  },

  detail: (id: string) => request<Beneficiary>(`/beneficiaries/${id}`),

  create: (payload: {
    fullName: string;
    nickname?: string;
    birthDate: string;
    nationalId?: string;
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
      closeReason: string;
      forceClose: boolean;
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

  assignMember: (
    id: string,
    payload: { userId: string; roleInCase?: 'LEAD' | 'SUPPORT' },
  ) =>
    request<{
      id: string;
      roleInCase: string;
      user: {
        id: string;
        fullName: string;
        role: UserRole;
        organization: string;
        specialtyDimension?: Dimension | null;
      };
    }>(`/beneficiaries/${id}/assignments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeMember: (id: string, userId: string) =>
    request<{ ok: boolean }>(`/beneficiaries/${id}/assignments/${userId}`, {
      method: 'DELETE',
    }),

  transferArea: (
    id: string,
    payload: { targetAreaCode: string; transferNote?: string },
  ) =>
    request<Beneficiary>(`/beneficiaries/${id}/transfer`, {
      method: 'POST',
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

  listAttachments: (id: string) =>
    request<CaseAttachment[]>(`/beneficiaries/${id}/attachments`),

  uploadAttachment: (
    id: string,
    payload: { file: File; category: AttachmentCategory; note?: string },
  ) => {
    const form = new FormData();
    form.append('file', payload.file);
    form.append('category', payload.category);
    if (payload.note?.trim()) {
      form.append('note', payload.note.trim());
    }
    return request<CaseAttachment>(`/beneficiaries/${id}/attachments`, {
      method: 'POST',
      body: form,
    });
  },

  downloadAttachment: async (
    id: string,
    attachmentId: string,
    originalName: string,
  ) => {
    const doFetch = async (allowRetry: boolean): Promise<Blob> => {
      const token = getStoredToken();
      const headers = new Headers();
      if (token) headers.set('Authorization', `Bearer ${token}`);
      const res = await fetch(
        `${API_BASE_URL}/beneficiaries/${id}/attachments/${attachmentId}/download`,
        {
          method: 'GET',
          credentials: 'include',
          headers,
        },
      );
      if (!res.ok) {
        if (res.status === 401 && allowRetry) {
          const next = await trySilentRefresh(token);
          if (next) return doFetch(false);
        }
        throw new ApiError(`ไม่สามารถดาวน์โหลดไฟล์ได้ (${res.status})`, res.status);
      }
      return res.blob();
    };

    const blob = await doFetch(true);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = originalName || 'document';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  deleteAttachment: (id: string, attachmentId: string) =>
    request<{ ok: boolean }>(`/beneficiaries/${id}/attachments/${attachmentId}`, {
      method: 'DELETE',
    }),
};

export const carePlansApi = {
  list: () => request<CarePlan[]>('/care-plans'),

  listPaginated: (params: {
    search?: string;
    dimension?: Dimension | '';
    status?: CarePlanItemStatus | '';
    page: number;
    pageSize: number;
  }) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.dimension) query.set('dimension', params.dimension);
    if (params.status) query.set('status', params.status);
    query.set('page', String(params.page));
    query.set('pageSize', String(params.pageSize));
    return request<PaginatedCarePlansResponse>(
      `/care-plans?${query.toString()}`,
    );
  },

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

  registerChild: (payload: {
    fullName: string;
    nickname?: string;
    birthDate: string;
    nationalId?: string;
    areaCode?: string;
    district?: string;
    province?: string;
    guardianPhone: string;
    concernNote?: string;
  }) =>
    request<Beneficiary>('/family/cases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitSelfCheck: (beneficiaryId: string, concernNote: string) =>
    request<CoordinationLog>(`/family/cases/${beneficiaryId}/self-check`, {
      method: 'POST',
      body: JSON.stringify({ concernNote }),
    }),

  updateContact: (
    beneficiaryId: string,
    payload: { guardianPhone?: string; nickname?: string },
  ) =>
    request<Beneficiary>(`/family/cases/${beneficiaryId}/contact`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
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

  publicAreas: () => request<PublicAreaOption[]>('/areas/public'),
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

  conversations: (params?: {
    areaCode?: string;
    q?: string;
    filter?: ConversationFilter;
    page?: number;
    pageSize?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.areaCode) query.set('areaCode', params.areaCode);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.filter) query.set('filter', params.filter);
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));
    const qs = query.toString();
    return request<ConversationsResponse>(
      `/network/conversations${qs ? `?${qs}` : ''}`,
    );
  },

  pendingIntake: (params?: {
    areaCode?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.areaCode) query.set('areaCode', params.areaCode);
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));
    const qs = query.toString();
    return request<PaginatedResponse<Beneficiary>>(
      `/network/pending-intake${qs ? `?${qs}` : ''}`,
    );
  },

  caseCoordinations: (beneficiaryId: string, limit = 50) =>
    request<CaseCoordinationsResponse>(
      `/beneficiaries/${beneficiaryId}/coordinations?limit=${limit}`,
    ),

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

  escalateEscort: (id: string) =>
    request<PolicyConstraint>(`/escorts/${id}/escalate`, {
      method: 'POST',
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

  updateNews: (
    id: string,
    payload: {
      title?: string;
      content?: string;
      category?: NewsCategory;
      published?: boolean;
    },
  ) =>
    request<ProtectionNews>(`/news/${id}`, {
      method: 'PATCH',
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

  updatePolicy: (
    id: string,
    payload: {
      title?: string;
      dimension?: string;
      objective?: string;
      status?: 'DRAFT' | 'ACTIVE' | 'COMPLETED';
    },
  ) =>
    request<StrategicPolicy>(`/province/policies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createBudget: (payload: {
    policyId: string;
    constraintId?: string;
    district: string;
    title: string;
    allocatedAmount: number;
    targetBeneficiaries?: number;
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
    payload: {
      role?: UserRole;
      status?: UserStatus;
      areaCode?: string;
      district?: string;
    },
  ) =>
    request<User>(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  resetPassword: (id: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>(`/users/${id}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify({ newPassword }),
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

export const notificationsApi = {
  list: (limit = 20) =>
    request<{ items: NotificationItem[]; unreadCount: number }>(
      `/notifications?limit=${limit}`,
    ),

  markRead: (id: string) =>
    request<NotificationItem>(`/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllRead: () =>
    request<{ updatedCount: number }>('/notifications/read-all', {
      method: 'PATCH',
    }),
};
