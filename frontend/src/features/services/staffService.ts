// Service for staff-related API calls
// import axios from 'axios';
import {apiService} from "@/infrastructure/utils/ApiService";

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
export interface CreateStaffResponse {
  message: string;
  id: bigint;
}
// Interfaces matching your backend Entities / Response DTOs
export interface StaffSalaryEntity {
  id: number;
  memberId?: number;
  staffId?: number;
  month: number;
  year: number;
  selectedDate: string;
  isSlideOn: boolean;
  calculationDate: string;
  salaryType: string;
  amount: number;
  permission: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAttendanceEntity {
  id: number;
  memberId?: number;
  staffId?: number;
  status: string; // 'PRESENT' | 'ABSENT' | 'LEAVE' | 'HALF_DAY'
  date: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GetStaffResponse {
  id: number;
  name: string;
  phone: string;
  address: string;
  email: string;
  remarks: string;
  profileImageUrl: string;
  createdAt: string;
  updatedAt: string;
  salaryResponses?: StaffSalaryEntity[];
  staffAttendanceEntities?: StaffAttendanceEntity[];
}

export interface CreateStaffResponse {
  message: string;
}

interface RestResponse<T> {
  code: number;
  message: string;
  data: T;
  error?: string;
}

// In-memory cache for staff list with 30s TTL
let staffCache: { data: GetStaffResponse[]; timestamp: number } | null = null;
const STAFF_CACHE_TTL_MS = 30000;

export const invalidateStaffCache = (): void => {
  staffCache = null;
};

// 1. Fetch all staff members
export async function fetchStaff(forceRefresh: boolean = false): Promise<GetStaffResponse[]> {
  const now = Date.now();
  if (!forceRefresh && staffCache && now - staffCache.timestamp < STAFF_CACHE_TTL_MS) {
    return staffCache.data;
  }

  const res = await apiService.get<RestResponse<GetStaffResponse[]>>(
      'api/v1/staff/all-staffs',
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );

  if (res.error) {
    throw new Error('Failed to fetch staff');
  }

  // Handle both res.response?.data and direct res.data structure safely
  const staffList = res?.response?.data || [];
  const result = Array.isArray(staffList) ? staffList : [];
  staffCache = { data: result, timestamp: Date.now() };
  return result;
}

export async function createStaff(formData: any) {
  const res = await apiService.post<RestResponse<CreateStaffResponse>>(
      'api/v1/staff',
      formData,
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );
  if(res.error) throw new Error('Failed to create staff');
  invalidateStaffCache();
  return res?.response?.data;
}

export async function createStaffSalary(salaryData: any) {
  const res = await apiService.post<RestResponse<CreateStaffResponse>>(
      'api/v1/staff-salary',
      salaryData,
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );
  if(res.error) throw new Error('Failed to create staff salaries');
  invalidateStaffCache();
  return res?.response?.data;
}

// Fetch single staff by id
export async function fetchStaffById(id: number): Promise<GetStaffResponse | null> {
  const res = await apiService.get<RestResponse<GetStaffResponse>>(
      `api/v1/staff/${id}`,
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );

  if (res.error || (res.response && res.response.code !== 0) || !res?.response?.data) {
    // Fallback to fresh fetchStaff list search if single endpoint is restricted
    try {
      const list = await fetchStaff(true);
      return list.find((s) => s.id === id) || null;
    } catch {
      return null;
    }
  }

  return res.response.data;
}

export interface UpdateStaffPayload {
  id?: number;
  name: string;
  phone: string;
  address?: string;
  email?: string;
  remarks?: string;
  profileImageUrl?: string;
}

// Update staff details
export async function updateStaff(id: number, staffData: UpdateStaffPayload): Promise<{ message: string } | undefined> {
  const res = await apiService.put<RestResponse<{ message: string }>>(
      `api/v1/staff/${id}`,
      { ...staffData, id: Number(id) },
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );

  if (res.failure || res.error) {
    throw new Error(res.error || 'Failed to update staff details');
  }
  if (res.response && res.response.code !== 0) {
    throw new Error(res.response.message || 'Server returned an error updating staff');
  }

  invalidateStaffCache();
  return res?.response?.data;
}

// Update staff salary configuration
export async function updateStaffSalary(salaryData: {
  id: number;
  staffId?: number;
  month?: number;
  year?: number;
  selectedDate?: string;
  isSlideOn?: boolean;
  calculationDate?: string;
  salaryType: string;
  amount: number;
  permission?: string;
}): Promise<{ message: string } | undefined> {
  const res = await apiService.put<RestResponse<{ message: string }>>(
      'api/v1/staff-salary/staff-salary',
      salaryData,
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );

  if (res.failure || res.error) {
    throw new Error(res.error || 'Failed to update staff salary');
  }
  if (res.response && res.response.code !== 0) {
    throw new Error(res.response.message || 'Server returned an error updating staff salary');
  }

  invalidateStaffCache();
  return res?.response?.data;
}

// Delete staff member
export async function deleteStaff(id: number): Promise<{ message: string } | undefined> {
  const res = await apiService.delete<RestResponse<{ message: string }>>(
      `api/v1/staff/${id}`,
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );

  if (res.failure || res.error) {
    throw new Error(res.error || 'Failed to delete staff');
  }
  if (res.response && res.response.code !== 0) {
    throw new Error(res.response.message || 'Server returned an error deleting staff');
  }

  invalidateStaffCache();
  return res?.response?.data;
}