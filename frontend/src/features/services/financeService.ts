// Income, Expense and Cashbook books — backend: /api/v1/finance/{income|expense|cashbook}

import { apiService } from '@/infrastructure/utils/ApiService';

function getAuthHeaders(): Record<string, string> {
    const token = localStorage.getItem('authToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
}

interface RestResponse<T> {
    code: number;
    message: string;
    data: T;
}

export type FinanceKind = 'income' | 'expense' | 'cashbook';
export type CashDirection = 'IN' | 'OUT';
export type PaymentMode = 'CASH' | 'BANK' | 'CARD' | 'ONLINE' | 'CHEQUE' | 'OTHER';

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
    { value: 'CASH', label: 'Cash' },
    { value: 'BANK', label: 'Bank Transfer' },
    { value: 'CARD', label: 'Card' },
    { value: 'ONLINE', label: 'Online / Wallet' },
    { value: 'CHEQUE', label: 'Cheque' },
    { value: 'OTHER', label: 'Other' },
];

export const paymentModeLabel = (mode?: string | null): string =>
    PAYMENT_MODES.find((m) => m.value === mode)?.label || mode || 'Cash';

export interface FinanceEntry {
    id: number;
    type: 'INCOME' | 'EXPENSE' | 'CASHBOOK';
    entryNo: string;
    entryDate: string;
    categoryId?: number | null;
    categoryName?: string | null;
    partyName?: string | null;
    paymentMode: PaymentMode | string;
    amount: number;
    direction: CashDirection;
    remarks?: string | null;
    createdBy?: string | null;
    createdAt?: string | null;
    updatedBy?: string | null;
    updatedAt?: string | null;
    /** Cashbook only: set when the row mirrors an income / expense entry (read-only in the cashbook). */
    sourceType?: 'INCOME' | 'EXPENSE' | null;
    sourceId?: number | null;
    sourceEntryNo?: string | null;
}

export interface FinanceEntryRequest {
    entryDate: string;
    categoryId?: number | null;
    categoryName?: string | null;
    partyName?: string | null;
    paymentMode: PaymentMode;
    amount: number;
    /** Cashbook only. */
    direction?: CashDirection;
    remarks?: string | null;
}

const base = (kind: FinanceKind) => `api/v1/finance/${kind}`;

function unwrap<T>(res: { error?: string; response?: RestResponse<T> }, fallback: string): T {
    if (res?.error) throw new Error(res.error);
    const body = res?.response;
    if (!body || body.code !== 0) {
        throw new Error(body?.message || fallback);
    }
    return body.data;
}

export async function fetchFinanceEntries(kind: FinanceKind): Promise<FinanceEntry[]> {
    const res = await apiService.get<RestResponse<FinanceEntry[]>>(base(kind), { headers: getAuthHeaders() });
    const data = unwrap(res, `Failed to load ${kind} entries`);
    return (data ?? []).map((e) => ({ ...e, amount: Number(e.amount) || 0 }));
}

export async function saveFinanceEntry(
    kind: FinanceKind,
    payload: FinanceEntryRequest,
    id?: number | null,
): Promise<FinanceEntry> {
    const res = id
        ? await apiService.put<RestResponse<FinanceEntry>>(`${base(kind)}/${id}`, payload, { headers: getAuthHeaders() })
        : await apiService.post<RestResponse<FinanceEntry>>(base(kind), payload, { headers: getAuthHeaders() });
    return unwrap(res, `Failed to save ${kind} entry`);
}

export async function deleteFinanceEntry(kind: FinanceKind, id: number): Promise<void> {
    const res = await apiService.delete<RestResponse<unknown>>(`${base(kind)}/${id}`, { headers: getAuthHeaders() });
    unwrap(res, `Failed to delete ${kind} entry`);
}
