import { apiService } from "@/infrastructure/utils/ApiService";

export interface User {
    id: number;
    phoneNumber?: string;
    userId: number;
    userName: string;
    role: string;
    email: string;
    isActive: boolean;
    createdBy?: string;
    createdAt?: string;
    updatedBy?: string;
    updatedAt?: string;
    memberId?: number | null;
    mainUser?: boolean;
    ownKhataBookOnly?: boolean;
    editable?: boolean;
    deletable?: boolean;
    lockReason?: string | null;
}

export interface RestResponse<T> {
    code: number;
    message: string;
    data: T;
    error?: string;
}

export interface AddUserRequest {
    userName: string;
    email: string;
    password?: string;
    phoneNumber?: string;
    role: string;
    enable?: boolean;
    memberId?: number;
}

export interface AddUserResponse {
    id: number;
    userId: number;
    userName: string;
    email: string;
    phoneNumber?: string;
    role: string;
    isActive: boolean;
    memberId?: number;
    memberName?: string;
    createdBy?: string;
    createdAt?: string;
}

export interface UserPayload {
    fullName?: string;
    userName?: string;
    email: string;
    phoneNumber?: string;
    password?: string;
    roleId?: number | string;
    role?: string;
    status?: 'ACTIVE' | 'INACTIVE';
    isActive?: boolean;
    memberId?: number;
}

function getAuthHeaders(): Record<string, string> {
    const token = localStorage.getItem('authToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
}

export const fetchUsers = async (memberId?: number): Promise<User[]> => {
    const query = memberId ? `?memberId=${memberId}` : '';
    const res = await apiService.get<RestResponse<User[]>>(
        `api/v1/user/list${query}`,
        {
            headers: {
                ...getAuthHeaders()
            },
        }
    );
    if (res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
        throw new Error(res.error || res?.response?.error || "Failed to Fetch User");
    }
    return res?.response?.data ?? [];
};

export const addUser = async (payload: AddUserRequest): Promise<AddUserResponse> => {
    const res = await apiService.post<RestResponse<AddUserResponse>>(
        'api/v1/user/add',
        payload,
        {
            headers: {
                ...getAuthHeaders()
            }
        }
    );
    if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
        throw new Error(res?.response?.message || res?.error || res?.response?.error || 'Failed to add user');
    }
    return res.response.data;
};

export interface UpdateUserRequest {
    userName: string;
    email: string;
    phoneNumber?: string;
    role: string;
    enable?: boolean;
    password?: string;
}

export interface UpdateUserResponse {
    id: number;
    userId: number;
    userName: string;
    email: string;
    phoneNumber?: string;
    role: string;
    isActive: boolean;
    memberId?: number;
    updatedBy?: string;
    updatedAt?: string;
    message: string;
}

export const updateUser = async (id: number, payload: UpdateUserRequest): Promise<UpdateUserResponse> => {
    const res = await apiService.put<RestResponse<UpdateUserResponse>>(
        `api/v1/user/${id}`,
        payload,
        {
            headers: {
                ...getAuthHeaders()
            }
        }
    );
    if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
        throw new Error(res?.response?.message || res?.error || res?.response?.error || 'Failed to update user');
    }
    return res.response.data;
};

export interface DeleteUserResponse {
    id: number;
    message: string;
}

export const deleteUser = async (id: number): Promise<DeleteUserResponse> => {
    const res = await apiService.delete<RestResponse<DeleteUserResponse>>(
        `api/v1/user/${id}`,
        {
            headers: {
                ...getAuthHeaders()
            }
        }
    );
    if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
        throw new Error(res?.response?.message || res?.error || res?.response?.error || 'Failed to move user to Recycle Bin');
    }
    return res.response.data;
};