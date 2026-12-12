import { apiService } from '@/infrastructure/utils/ApiService';
import { invalidateSelectedKhataBookCache } from './khataBookService';
import { invalidateOrganizationCache } from './organizationService';

export type RecycleBinEntityType =
  | 'KHATABOOK'
  | 'ORGANIZATION'
  | 'USER'
  | 'CUSTOMER'
  | 'SUPPLIER'
  | 'PRODUCT'
  | 'SALES'
  | 'INCOME'
  | 'EXPENSES';

export type RecycleBinFilterType = RecycleBinEntityType | 'ALL';

export const RECYCLE_BIN_OPTIONS: { value: RecycleBinFilterType; label: string; icon: string }[] = [
  { value: 'KHATABOOK', label: 'KhataBook', icon: 'bi-journal-bookmark' },
  { value: 'ORGANIZATION', label: 'Organization', icon: 'bi-building-gear' },
  { value: 'USER', label: 'User', icon: 'bi-person-badge' },
  { value: 'CUSTOMER', label: 'Customer', icon: 'bi-people' },
  { value: 'SUPPLIER', label: 'Supplier', icon: 'bi-truck' },
  { value: 'PRODUCT', label: 'Product', icon: 'bi-box-seam' },
  { value: 'SALES', label: 'Sales', icon: 'bi-receipt' },
  { value: 'INCOME', label: 'Income', icon: 'bi-cash-stack' },
  { value: 'EXPENSES', label: 'Expenses', icon: 'bi-wallet2' },
  { value: 'ALL', label: 'All Types', icon: 'bi-trash3' },
];

export interface RecycleBinItem {
  id: number;
  memberId?: number | null;
  entityType: RecycleBinEntityType | string;
  entityTypeLabel?: string | null;
  entityId: number;
  title: string;
  subtitle?: string | null;
  branch?: string | null;
  contactNumber?: string | null;
  address?: string | null;
  snapshot?: string | null;
  deletedBy?: string | null;
  deletedAt?: string | null;
  restorable: boolean;
}

export interface RestoreRecycleBinResponse {
  id: number;
  entityId: number;
  entityType: string;
  message: string;
}

interface RestResponse<T> {
  code: number;
  message: string;
  data: T;
  error?: string;
}

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function getRecycleBinItems(
  entityType: RecycleBinFilterType = 'KHATABOOK'
): Promise<RecycleBinItem[]> {
  const res = await apiService.get<RestResponse<RecycleBinItem[]>>('api/v1/recycle-bin', {
    headers: {
      ...getAuthHeaders(),
    },
    params: {
      entityType,
    },
  });

  if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    throw new Error(res?.response?.message || res.error || 'Failed to fetch Recycle Bin items');
  }

  return Array.isArray(res.response.data) ? res.response.data : [];
}

export async function restoreRecycleBinItem(id: number): Promise<RestoreRecycleBinResponse> {
  const res = await apiService.post<RestResponse<RestoreRecycleBinResponse>>(
    `api/v1/recycle-bin/${id}/restore`,
    {},
    {
      headers: {
        ...getAuthHeaders(),
      },
    }
  );

  if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    throw new Error(res?.response?.message || res.error || 'Failed to restore item from Recycle Bin');
  }

  invalidateSelectedKhataBookCache();
  invalidateOrganizationCache();
  return res.response.data;
}
