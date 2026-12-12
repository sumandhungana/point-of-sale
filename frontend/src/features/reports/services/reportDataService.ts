import { getAllSalesBill, GetAllSalesBillResponse } from '@/features/services/salesBillService';
import { fetchPurchases, GetAllPurchaseBillResponse } from '@/features/services/purchaseBillService';
import { fetchFinanceEntries, FinanceEntry } from '@/features/services/financeService';
import { getProduct, Item } from '@/features/services/productService';
import { getCustomers, Customer } from '@/features/services/customerService';
import { getSuppliers, GetSupplierResponse } from '@/features/services/supplierService';
import { getPaymentList, GetPaymentResponse } from '@/features/services/paymentService';
import { fetchAllLoans, Loan } from '@/features/services/loanService';
import { fetchRental, RentalItemDto } from '@/features/services/rentalItemService';
import {
  syncAllRentalPayments,
  getRentalSummary,
  getRentalDirection,
  RentalPaymentTransaction,
} from '@/features/services/rentalPaymentService';
import { fetchStaff, GetStaffResponse } from '@/features/services/staffService';
import { printHtmlContent } from '@/features/inventoryManagement/utils/printInvoice';

export type ReportTabKey =
  | 'overview'
  | 'sales'
  | 'purchase'
  | 'total-sale'
  | 'inventory'
  | 'parties'
  | 'operations';

export type DatePreset =
  | 'ALL'
  | 'TODAY'
  | 'LAST_7'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_YEAR'
  | 'CUSTOM';

export interface ReportCapabilities {
  sales: boolean;
  purchase: boolean;
  income: boolean;
  expense: boolean;
  cashbook: boolean;
  inventory: boolean;
  customer: boolean;
  customerPayment: boolean;
  supplier: boolean;
  supplierPayment: boolean;
  loan: boolean;
  rental: boolean;
  rentalPayment: boolean;
  staff: boolean;
}

export interface PartyBalanceRow {
  id: number;
  name: string;
  phone: string;
  company: string;
  type: 'CUSTOMER' | 'SUPPLIER';
  givenTotal: number;
  receivedTotal: number;
  netBalance: number;
  transactionCount: number;
  lastActivity: string;
}

export interface RentalReportRow {
  id: number;
  itemName: string;
  phone: string;
  address: string;
  direction: 'IN' | 'OUT';
  period: string;
  startDate: string;
  endDate: string;
  rentalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  isFullyPaid: boolean;
}

export interface ReportsDataset {
  salesBills: GetAllSalesBillResponse[];
  purchases: GetAllPurchaseBillResponse[];
  incomes: FinanceEntry[];
  expenses: FinanceEntry[];
  cashbook: FinanceEntry[];
  inventory: Item[];
  customers: PartyBalanceRow[];
  suppliers: PartyBalanceRow[];
  loans: Loan[];
  rentals: RentalReportRow[];
  staff: GetStaffResponse[];
  fetchedAt: string;
  errors: string[];
}

export const toIsoDateOnly = (raw?: string | null): string => {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getPresetDateRange = (
  preset: DatePreset
): { startDate: string; endDate: string } => {
  const now = new Date();
  const fmt = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const today = fmt(now);

  switch (preset) {
    case 'TODAY':
      return { startDate: today, endDate: today };
    case 'LAST_7': {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return { startDate: fmt(start), endDate: today };
    }
    case 'THIS_MONTH': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: fmt(start), endDate: today };
    }
    case 'LAST_MONTH': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { startDate: fmt(start), endDate: fmt(end) };
    }
    case 'THIS_YEAR': {
      const start = new Date(now.getFullYear(), 0, 1);
      return { startDate: fmt(start), endDate: today };
    }
    case 'ALL':
    case 'CUSTOM':
    default:
      return { startDate: '', endDate: '' };
  }
};

export const isInDateRange = (
  rawDate: string | undefined | null,
  startDate: string,
  endDate: string
): boolean => {
  if (!startDate && !endDate) return true;
  const iso = toIsoDateOnly(rawDate);
  if (!iso) return false;
  if (startDate && iso < startDate) return false;
  if (endDate && iso > endDate) return false;
  return true;
};

const buildCustomerBalanceRow = async (
  customer: Customer,
  canReadPayments: boolean
): Promise<PartyBalanceRow> => {
  const resolvedId = Number(customer.id || customer.customerId || 0);
  let givenTotal = 0;
  let receivedTotal = 0;
  let transactionCount = 0;
  let lastActivity = customer.updatedAt || customer.createdAt || '';

  if (canReadPayments && resolvedId > 0) {
    try {
      const history: GetPaymentResponse[] = await getPaymentList({
        paymentParty: 'CUSTOMER',
        partyId: resolvedId,
      });
      const list = Array.isArray(history) ? history : [];
      transactionCount = list.length;
      list.forEach((p) => {
        const amt = Number(p.amount) || 0;
        if (p.paymentCategory === 'GIVEN') givenTotal += amt;
        else if (p.paymentCategory === 'RECEIVED') receivedTotal += amt;
      });
      if (list[0]?.createdAt) lastActivity = list[0].createdAt;
    } catch {
      // Fallback gracefully when payment history is unavailable for a row
    }
  }

  return {
    id: resolvedId,
    name: customer.name || 'Unnamed Customer',
    phone: customer.phone || '',
    company: customer.company || '',
    type: 'CUSTOMER',
    givenTotal,
    receivedTotal,
    netBalance: givenTotal - receivedTotal,
    transactionCount,
    lastActivity,
  };
};

const buildSupplierBalanceRow = async (
  supplier: GetSupplierResponse,
  canReadPayments: boolean
): Promise<PartyBalanceRow> => {
  const resolvedId = Number(supplier.id || 0);
  let givenTotal = 0;
  let receivedTotal = 0;
  let transactionCount = 0;
  let lastActivity = supplier.updatedAt || supplier.createdAt || '';

  if (canReadPayments && resolvedId > 0) {
    try {
      const history: GetPaymentResponse[] = await getPaymentList({
        paymentParty: 'SUPPLIER',
        partyId: resolvedId,
      });
      const list = Array.isArray(history) ? history : [];
      transactionCount = list.length;
      list.forEach((p) => {
        const amt = Number(p.amount) || 0;
        if (p.paymentCategory === 'RECEIVED') receivedTotal += amt;
        else if (p.paymentCategory === 'GIVEN') givenTotal += amt;
      });
      if (list[0]?.createdAt) lastActivity = list[0].createdAt;
    } catch {
      // Fallback gracefully
    }
  }

  return {
    id: resolvedId,
    name: supplier.name || 'Unnamed Supplier',
    phone: supplier.phone || '',
    company: supplier.company || '',
    type: 'SUPPLIER',
    givenTotal,
    receivedTotal,
    netBalance: receivedTotal - givenTotal,
    transactionCount,
    lastActivity,
  };
};

const REPORTS_CACHE_TTL_MS = 60_000;
let reportsCache: {
  key: string;
  data: ReportsDataset;
  timestamp: number;
} | null = null;
let inFlightReportFetch: {
  key: string;
  promise: Promise<ReportsDataset>;
} | null = null;

const getCapabilitiesCacheKey = (caps: ReportCapabilities): string => {
  const memberScope =
    typeof window !== 'undefined' ? localStorage.getItem('selectedKhataBookId') || '' : '';
  return `${memberScope}:${JSON.stringify(caps)}`;
};

export const invalidateReportsCache = (): void => {
  reportsCache = null;
};

export const getCachedReportsDataset = (
  caps: ReportCapabilities
): ReportsDataset | null => {
  if (!reportsCache) return null;
  const key = getCapabilitiesCacheKey(caps);
  if (reportsCache.key !== key) return null;
  if (Date.now() - reportsCache.timestamp > REPORTS_CACHE_TTL_MS) return null;
  return reportsCache.data;
};

export const fetchReportsDataset = async (
  caps: ReportCapabilities,
  forceRefresh: boolean = false
): Promise<ReportsDataset> => {
  const key = getCapabilitiesCacheKey(caps);
  if (!forceRefresh) {
    const cached = getCachedReportsDataset(caps);
    if (cached) return cached;
    if (inFlightReportFetch && inFlightReportFetch.key === key) {
      return inFlightReportFetch.promise;
    }
  } else {
    invalidateReportsCache();
  }

  const runFetch = async (): Promise<ReportsDataset> => {
    const errors: string[] = [];

  const [
    salesRes,
    purchasesRes,
    incomeRes,
    expenseRes,
    cashbookRes,
    productRes,
    customerRes,
    supplierRes,
    loanRes,
    rentalRes,
    staffRes,
  ] = await Promise.allSettled([
    caps.sales ? getAllSalesBill() : Promise.resolve<GetAllSalesBillResponse[]>([]),
    caps.purchase ? fetchPurchases() : Promise.resolve<GetAllPurchaseBillResponse[]>([]),
    caps.income ? fetchFinanceEntries('income') : Promise.resolve<FinanceEntry[]>([]),
    caps.expense ? fetchFinanceEntries('expense') : Promise.resolve<FinanceEntry[]>([]),
    caps.cashbook ? fetchFinanceEntries('cashbook') : Promise.resolve<FinanceEntry[]>([]),
    caps.inventory ? getProduct(forceRefresh) : Promise.resolve(undefined),
    caps.customer ? getCustomers() : Promise.resolve<Customer[]>([]),
    caps.supplier ? getSuppliers() : Promise.resolve<GetSupplierResponse[]>([]),
    caps.loan ? fetchAllLoans(forceRefresh) : Promise.resolve<Loan[]>([]),
    caps.rental ? fetchRental(forceRefresh) : Promise.resolve<RentalItemDto[]>([]),
    caps.staff ? fetchStaff(forceRefresh) : Promise.resolve<GetStaffResponse[]>([]),
  ]);

  const takeArray = <T,>(result: PromiseSettledResult<T[]>, label: string): T[] => {
    if (result.status === 'fulfilled') {
      return Array.isArray(result.value) ? result.value : [];
    }
    errors.push(`Unable to load ${label}`);
    return [];
  };

  const salesBills = takeArray(salesRes, 'sales bills');
  const purchases = takeArray(purchasesRes, 'purchase bills');
  const incomes = takeArray(incomeRes, 'income entries');
  const expenses = takeArray(expenseRes, 'expense entries');
  const cashbook = takeArray(cashbookRes, 'cashbook entries');
  const loans = takeArray(loanRes, 'loans');
  const staff = takeArray(staffRes, 'staff');

  let inventory: Item[] = [];
  if (productRes.status === 'fulfilled') {
    const val = productRes.value;
    inventory = Array.isArray(val) ? val : val?.items || [];
  } else {
    errors.push('Unable to load inventory products');
  }

  const rawCustomers = takeArray(customerRes, 'customers');
  const rawSuppliers = takeArray(supplierRes, 'suppliers');
  const rawRentals = takeArray(rentalRes, 'rental items');

  const [customers, suppliers, rentalPaymentsMap] = await Promise.all([
    caps.customer
      ? Promise.all(
          rawCustomers.map((c) => buildCustomerBalanceRow(c, caps.customerPayment))
        )
      : Promise.resolve<PartyBalanceRow[]>([]),
    caps.supplier
      ? Promise.all(
          rawSuppliers.map((s) => buildSupplierBalanceRow(s, caps.supplierPayment))
        )
      : Promise.resolve<PartyBalanceRow[]>([]),
    caps.rental && caps.rentalPayment && rawRentals.length > 0
      ? syncAllRentalPayments(
          rawRentals.map((r) => r.id).filter((id) => Number(id) > 0),
          forceRefresh
        )
      : Promise.resolve<Record<number, RentalPaymentTransaction[]>>({}),
  ]);

  const rentals: RentalReportRow[] = rawRentals.map((r) => {
    const txs = rentalPaymentsMap[r.id];
    const amt = Number(r.rentalAmount) || 0;
    const summary = getRentalSummary(r.id, amt, txs);
    const direction = getRentalDirection(r.remarks, txs);
    return {
      id: r.id,
      itemName: r.rentalItemName || 'Unnamed Rental',
      phone: r.phoneNumber || '',
      address: r.address || '',
      direction,
      period: r.rentalPeriod || 'Daily',
      startDate: r.startDate || '',
      endDate: r.endDate || '',
      rentalAmount: amt,
      paidAmount: summary.netPaid,
      remainingBalance: summary.remainingBalance,
      isFullyPaid: summary.isFullyPaid,
    };
  });

    const dataset: ReportsDataset = {
      salesBills,
      purchases,
      incomes,
      expenses,
      cashbook,
      inventory,
      customers,
      suppliers,
      loans,
      rentals,
      staff,
      fetchedAt: new Date().toISOString(),
      errors,
    };

    reportsCache = {
      key,
      data: dataset,
      timestamp: Date.now(),
    };

    return dataset;
  };

  const promise = runFetch().finally(() => {
    if (inFlightReportFetch?.promise === promise) {
      inFlightReportFetch = null;
    }
  });

  inFlightReportFetch = { key, promise };
  return promise;
};

const escapeCsvCell = (value: unknown): string => {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const downloadCsvFile = (
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void => {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export interface PrintableKpi {
  label: string;
  value: string;
  color?: string;
}

export interface PrintableTable {
  title?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  numericCols?: number[];
}

export const printReportTable = (options: {
  title: string;
  subtitle: string;
  kpis: PrintableKpi[];
  tables: PrintableTable[];
}): void => {
  const companyName =
    localStorage.getItem('organizationName') ||
    localStorage.getItem('companyName') ||
    'KhataBook POS';

  const kpiHtml = options.kpis
    .map(
      (k) => `
      <div class="report-kpi">
        <span>${k.label}</span>
        <span style="color:${k.color || '#0f172a'}">${k.value}</span>
      </div>`
    )
    .join('');

  const tablesHtml = options.tables
    .map((table) => {
      const numericSet = new Set(table.numericCols || []);
      const head = table.headers
        .map((h, i) => `<th class="${numericSet.has(i) ? 'text-end' : ''}">${h}</th>`)
        .join('');
      const body = table.rows.length
        ? table.rows
            .map(
              (r) =>
                `<tr>${r
                  .map(
                    (cell, i) =>
                      `<td class="${numericSet.has(i) ? 'text-end' : ''}">${cell}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('')
        : `<tr><td colspan="${table.headers.length}" class="text-center" style="padding:18px;color:#64748b;">No records found for selected filters.</td></tr>`;

      return `
        ${table.title ? `<h4 style="margin:20px 0 8px;font-size:13px;text-transform:uppercase;color:#334155;">${table.title}</h4>` : ''}
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      `;
    })
    .join('');

  const html = `
    <div style="font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:#0f172a;">
      <div class="invoice-company-header" style="margin-bottom:14px;">
        <h1>${companyName}</h1>
        <p>${options.title} — ${options.subtitle}</p>
      </div>
      <div class="invoice-type-banner" style="margin-bottom:14px;">
        <span>${options.title}</span>
        <span style="font-size:12px;font-weight:500;">Generated: ${new Date().toLocaleString()}</span>
      </div>
      <div class="report-kpis">${kpiHtml}</div>
      ${tablesHtml}
    </div>
  `;

  printHtmlContent(html, options.title);
};
