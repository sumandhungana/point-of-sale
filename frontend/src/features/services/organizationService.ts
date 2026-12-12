import { apiService } from "@/infrastructure/utils/ApiService";

export interface CreateOrganization {
    userName: string;
    phoneNumber: string;
    gmail: string;
    password: string;
    organizationEmail?: string | '';
    organizationContactNumber?: string | '';
    organizationName: string;
    organizationAddress: string;
    panVatNumber: string;
    branch: string;
    organizationType: string;
    notes: string;
    role: string;
}

export interface GetAllMember {
    id: number;
    referenceMemberId: number;
    organizationName: string;
    panVatNumber: string;
    organizationType: string;
    branch: string;
    organizationAddress: string;
    organizationEmail: string;
    organizationContactNumber: string;
    notes: string;
    createdAt: string;
    createdBy: string;
    updatedAt: string;
    updatedBy: string;
    isActive?: boolean;
    userId?: number;
    userName?: string;
    userEmail?: string;
    roleId?: string;
    roleName?: string;
}


interface RestResponse<T> {
    code: number;
    message: string;
    data: T
}

export interface CreateOrganizationResponse {
    userId?: number;
    gmail?: string;
    userName?: string;
    organizationName?: string;
    message?: string;
    success?: boolean;
    errorMessage?: string;
}

export async function createOrganization(formData: CreateOrganization): Promise<CreateOrganizationResponse | undefined> {
    const res = await apiService.post<RestResponse<CreateOrganizationResponse>>(
        'api/v1/member/organization-register',
        formData,
        {
            headers: {
                ...getAuthHeaders()
            },
        }
    );

    if (res?.response?.code === 0 && res?.response?.message === 'SUCCESS') {
        invalidateOrganizationCache();
        return res.response.data;
    }
    throw new Error("Unable to Register Organization")
};




let orgListCache: { data: GetAllMember[]; timestamp: number } | null = null;
const ORG_CACHE_TTL = 15000; // 15 seconds

export const invalidateOrganizationCache = (): void => {
    orgListCache = null;
};

export async function getAllOrganization(forceRefresh = false): Promise<GetAllMember[]> {
    const token = localStorage.getItem('authToken');
    if (!token) {
        console.warn('getAllOrganization skipped: no auth token found');
        return [];
    }

    // Prevent duplicate requests: Return cached data if fresh and forceRefresh is false
    const now = Date.now();
    if (!forceRefresh && orgListCache && now - orgListCache.timestamp < ORG_CACHE_TTL) {
        return orgListCache.data;
    }

    try {
        const res = await apiService.get<RestResponse<GetAllMember[]> | GetAllMember[]>(
            'api/v1/member/organization-list',
            {
                headers: {
                    ...getAuthHeaders(),
                },
            }
        );

        if (res.failure) {
            console.error('Failed to fetch organizations:', res.error);
            throw new Error(res.error || 'Failed to fetch organization');
        }

        const resp: any = res.response;
        if (resp && typeof resp === 'object' && 'code' in resp && resp.code === -1) {
            console.error('Failed to fetch organizations:', resp.message);
            throw new Error(resp.message || 'Failed to fetch organization');
        }

        let data: GetAllMember[] = [];
        if (Array.isArray(resp)) {
            data = resp;
        } else if (resp && typeof resp === 'object' && Array.isArray(resp.data)) {
            data = resp.data;
        }

        orgListCache = { data, timestamp: now };
        return data;
    } catch (error) {
        console.error('Error fetching organizations:', error);
        return [];
    }
}

export interface ApproveOrganizationRequest {
    memberId: number;
    userId?: number;
    roleId?: string;
}

export interface ApproveOrganizationResponse {
    memberId: number;
    userId: number;
    status: string;
    message: string;
}

export async function approveOrganization(data: ApproveOrganizationRequest): Promise<ApproveOrganizationResponse> {
    const res = await apiService.post<RestResponse<ApproveOrganizationResponse>>(
        'api/v1/member/approve',
        data,
        {
            headers: {
                ...getAuthHeaders(),
            },
        }
    );

    if (res?.response?.code === 0 && res?.response?.message === 'SUCCESS') {
        invalidateOrganizationCache();
        return res.response.data;
    }
    throw new Error(res?.response?.message || 'Failed to approve organization');
}

export interface UpdateOrganizationRequest {
    organizationName: string;
    panVatNumber?: string;
    organizationType?: string;
    branch?: string;
    organizationAddress?: string;
    organizationEmail?: string;
    organizationContactNumber?: string;
    notes?: string;
    userId?: number;
    roleId?: string;
    isActive?: boolean;
}

export interface UpdateOrganizationResponse {
    id: number;
    organizationName: string;
    panVatNumber: string;
    organizationType: string;
    branch: string;
    organizationAddress: string;
    organizationEmail: string;
    organizationContactNumber: string;
    notes: string;
    roleId?: string;
    roleName?: string;
    isActive?: boolean;
    message: string;
}

export async function updateOrganization(
    id: number,
    data: UpdateOrganizationRequest
): Promise<UpdateOrganizationResponse> {
    const res = await apiService.put<RestResponse<UpdateOrganizationResponse>>(
        `api/v1/member/${id}`,
        data,
        {
            headers: {
                ...getAuthHeaders(),
            },
        }
    );

    if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
        throw new Error(res?.response?.message || res.error || 'Failed to update organization');
    }

    invalidateOrganizationCache();
    return res.response.data;
}

export interface DeleteOrganizationResponse {
    id: number;
    message: string;
}

export async function deleteOrganization(id: number): Promise<DeleteOrganizationResponse> {
    const res = await apiService.delete<RestResponse<DeleteOrganizationResponse>>(
        `api/v1/member/${id}`,
        {
            headers: {
                ...getAuthHeaders(),
            },
        }
    );

    if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
        throw new Error(res?.response?.message || res.error || 'Failed to delete organization');
    }

    invalidateOrganizationCache();
    return res.response.data;
}

function getAuthHeaders(): Record<string, string> {
    const token = localStorage.getItem('authToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
}