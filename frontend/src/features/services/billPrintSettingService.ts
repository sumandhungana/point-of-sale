import { apiService } from '@/infrastructure/utils/ApiService';

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

interface RestResponse<T> {
  code: number;
  message: string;
  data: T;
  error?: string;
}

export type BillTemplateType = 'PREMIUM' | 'THERMAL' | 'BASIC';
export type PrinterModeType = 'REGULAR' | 'THERMAL';
export type PaperSizeType = 'a4' | 'a5' | 'letter' | '80mm' | '58mm';
export type OrientationType = 'portrait' | 'landscape';
export type FontScaleType = 'small' | 'medium' | 'large';

export interface BillPrintSettings {
  id?: number;
  memberId?: number;
  activeTemplate: BillTemplateType;
  printerType: PrinterModeType;
  premiumBill: string;
  thermalBill: string;
  basicBill: string;
  regularPrinterField1: string;
  regularPrinterField2: string;
  regularPrinterField3: string;
  thermalPrinterField1: string;
  thermalPrinterField2: string;
  thermalPrinterField3: string;
  showCompanyName: boolean;
  showCompanyLogo: boolean;
  showAddress: boolean;
  showEmail: boolean;
  showPhone: boolean;
  showPanVat: boolean;
  companyName: string;
  companyLogo: string;
  address: string;
  email: string;
  phone: string;
  panVat: string;
  showAuthorizedSignature: boolean;
  authorizedSignatureText: string;
  changeSignature: string;
  showTermsAndConditions: boolean;
  termsAndConditions: string;
  footerDisclaimer: string;
  paperSize: PaperSizeType;
  orientation: OrientationType;
  companyTextSize: FontScaleType;
  invoiceTextSize: FontScaleType;
  showTaxBreakdown: boolean;
  showPaymentMode: boolean;
  showCustomerDetails: boolean;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const defaultBillPrintSettings: BillPrintSettings = {
  activeTemplate: 'PREMIUM',
  printerType: 'REGULAR',
  premiumBill: 'Tax Invoice',
  thermalBill: 'Thermal Receipt',
  basicBill: 'Standard Bill',
  regularPrinterField1: '',
  regularPrinterField2: '',
  regularPrinterField3: '',
  thermalPrinterField1: '80mm Thermal Roll',
  thermalPrinterField2: 'Thank you! Visit Again',
  thermalPrinterField3: '',
  showCompanyName: true,
  showCompanyLogo: true,
  showAddress: true,
  showEmail: true,
  showPhone: true,
  showPanVat: true,
  companyName: '',
  companyLogo: '',
  address: '',
  email: '',
  phone: '',
  panVat: '',
  showAuthorizedSignature: true,
  authorizedSignatureText: 'Authorized Signatory',
  changeSignature: 'Customer Signature',
  showTermsAndConditions: true,
  termsAndConditions:
    '1. Computer-generated invoice, valid without signature.\n2. Goods received/sold as per standards.\n3. Thank you for your business!',
  footerDisclaimer: 'System Generated Document | KhataBook POS',
  paperSize: 'a4',
  orientation: 'portrait',
  companyTextSize: 'medium',
  invoiceTextSize: 'medium',
  showTaxBreakdown: true,
  showPaymentMode: true,
  showCustomerDetails: true,
};

const getCacheKey = (): string => {
  const memberId =
    typeof window !== 'undefined' ? localStorage.getItem('selectedKhataBookId') || 'default' : 'default';
  return `billPrintSettings_${memberId}`;
};

export const normalizeBillPrintSettings = (
  raw?: Partial<BillPrintSettings> | null
): BillPrintSettings => {
  const base = { ...defaultBillPrintSettings };
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    activeTemplate: ((raw.activeTemplate || base.activeTemplate).toUpperCase() as BillTemplateType),
    printerType: ((raw.printerType || base.printerType).toUpperCase() as PrinterModeType),
    premiumBill: raw.premiumBill ?? base.premiumBill,
    thermalBill: raw.thermalBill ?? base.thermalBill,
    basicBill: raw.basicBill ?? base.basicBill,
    regularPrinterField1: raw.regularPrinterField1 ?? '',
    regularPrinterField2: raw.regularPrinterField2 ?? '',
    regularPrinterField3: raw.regularPrinterField3 ?? '',
    thermalPrinterField1: raw.thermalPrinterField1 ?? base.thermalPrinterField1,
    thermalPrinterField2: raw.thermalPrinterField2 ?? base.thermalPrinterField2,
    thermalPrinterField3: raw.thermalPrinterField3 ?? '',
    showCompanyName: raw.showCompanyName ?? base.showCompanyName,
    showCompanyLogo: raw.showCompanyLogo ?? base.showCompanyLogo,
    showAddress: raw.showAddress ?? base.showAddress,
    showEmail: raw.showEmail ?? base.showEmail,
    showPhone: raw.showPhone ?? base.showPhone,
    showPanVat: raw.showPanVat ?? base.showPanVat,
    companyName: raw.companyName ?? '',
    companyLogo: raw.companyLogo ?? '',
    address: raw.address ?? '',
    email: raw.email ?? '',
    phone: raw.phone ?? '',
    panVat: raw.panVat ?? '',
    showAuthorizedSignature: raw.showAuthorizedSignature ?? base.showAuthorizedSignature,
    authorizedSignatureText: raw.authorizedSignatureText ?? base.authorizedSignatureText,
    changeSignature: raw.changeSignature ?? base.changeSignature,
    showTermsAndConditions: raw.showTermsAndConditions ?? base.showTermsAndConditions,
    termsAndConditions: raw.termsAndConditions ?? base.termsAndConditions,
    footerDisclaimer: raw.footerDisclaimer ?? base.footerDisclaimer,
    paperSize: ((raw.paperSize || base.paperSize).toLowerCase() as PaperSizeType),
    orientation: ((raw.orientation || base.orientation).toLowerCase() as OrientationType),
    companyTextSize: ((raw.companyTextSize || base.companyTextSize).toLowerCase() as FontScaleType),
    invoiceTextSize: ((raw.invoiceTextSize || base.invoiceTextSize).toLowerCase() as FontScaleType),
    showTaxBreakdown: raw.showTaxBreakdown ?? base.showTaxBreakdown,
    showPaymentMode: raw.showPaymentMode ?? base.showPaymentMode,
    showCustomerDetails: raw.showCustomerDetails ?? base.showCustomerDetails,
  };
};

export const getCachedBillPrintSettings = (): BillPrintSettings => {
  try {
    const raw = localStorage.getItem(getCacheKey());
    if (raw) {
      return normalizeBillPrintSettings(JSON.parse(raw));
    }
  } catch {
    // Fallback to defaults
  }
  return { ...defaultBillPrintSettings };
};

export const cacheBillPrintSettings = (settings: BillPrintSettings): void => {
  try {
    localStorage.setItem(getCacheKey(), JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
};

function unwrap<T>(res: { error?: string; response?: RestResponse<T> }, fallback: string): T {
  if (res?.error) throw new Error(res.error);
  const body = res?.response;
  if (!body || body.code !== 0) {
    throw new Error(body?.message || fallback);
  }
  return body.data;
}

export async function fetchBillPrintSettings(): Promise<BillPrintSettings> {
  const res = await apiService.get<RestResponse<BillPrintSettings>>('api/v1/bill-print-settings', {
    headers: getAuthHeaders(),
  });
  const normalized = normalizeBillPrintSettings(
    unwrap(res, 'Failed to fetch bills & print settings')
  );
  cacheBillPrintSettings(normalized);
  return normalized;
}

export async function saveBillPrintSettings(
  payload: Partial<BillPrintSettings>
): Promise<BillPrintSettings> {
  const res = await apiService.put<RestResponse<BillPrintSettings>>(
    'api/v1/bill-print-settings',
    payload,
    { headers: getAuthHeaders() }
  );
  const normalized = normalizeBillPrintSettings(
    unwrap(res, 'Failed to save bills & print settings')
  );
  cacheBillPrintSettings(normalized);
  return normalized;
}

export async function resetBillPrintSettings(): Promise<BillPrintSettings> {
  const res = await apiService.post<RestResponse<BillPrintSettings>>(
    'api/v1/bill-print-settings/reset',
    {},
    { headers: getAuthHeaders() }
  );
  const normalized = normalizeBillPrintSettings(
    unwrap(res, 'Failed to reset bills & print settings')
  );
  cacheBillPrintSettings(normalized);
  return normalized;
}
