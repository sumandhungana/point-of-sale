export interface SubscriptionModule {
  id: string;
  name: string;
  category: 'Core POS' | 'Parties & Ledger' | 'Billing & Inventory' | 'HR & Workforce' | 'Finance & Banking' | 'Reports & Analytics' | 'System & Admin';
  description: string;
  icon: string;
  defaultMonthlyCharge: number;
  defaultYearlyCharge: number;
  isEnabled: boolean;
  isCore?: boolean;
}

export interface MultiModuleBundle {
  id: string;
  name: string;
  description: string;
  moduleIds: string[];
  sharedChargeMonthly: number;
  sharedChargeYearly: number;
  badge?: string;
  isCustom?: boolean;
}

export interface OrganizationSubscription {
  id: string;
  organizationId: number;
  organizationName: string;
  planTier: 'Custom' | 'Starter' | 'Professional' | 'Enterprise';
  billingCycle: 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly';
  status: 'ACTIVE' | 'TRIAL' | 'EXPIRED' | 'GRACE_PERIOD' | 'SUSPENDED';
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  subscribedModuleIds: string[];
  subscribedBundleIds: string[];
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  taxPercent: number;
  totalAmount: number;
  paymentMode: 'Cash' | 'Bank Transfer' | 'Cheque' | 'Online / QR' | 'eSewa' | 'Khalti';
  paymentStatus: 'PAID' | 'PENDING' | 'OVERDUE' | 'PARTIAL';
  paidAmount: number;
  dueAmount: number;
  notes?: string;
  lastUpdated: string;
}

export interface SubscriptionCalculationResult {
  bundleCharges: {
    bundleId: string;
    bundleName: string;
    moduleIds: string[];
    sharedCharge: number;
    originalCostSum: number;
    savings: number;
  }[];
  individualModuleCharges: {
    moduleId: string;
    moduleName: string;
    charge: number;
  }[];
  coveredByBundleModuleIds: string[];
  totalBundleCharge: number;
  totalIndividualCharge: number;
  grossAmount: number;
  totalSavings: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  netPayableAmount: number;
}

// Default system modules with individual charges
export const DEFAULT_SUBSCRIPTION_MODULES: SubscriptionModule[] = [
  {
    id: 'customer',
    name: 'Customer Management',
    category: 'Parties & Ledger',
    description: 'Customer directory, statements, khata balance, credit limits & transaction ledger',
    icon: 'bi-person-badge',
    defaultMonthlyCharge: 350,
    defaultYearlyCharge: 3500,
    isEnabled: true,
  },
  {
    id: 'supplier',
    name: 'Supplier Management',
    category: 'Parties & Ledger',
    description: 'Supplier profiles, bills payable, purchase history & statement tracking',
    icon: 'bi-truck',
    defaultMonthlyCharge: 350,
    defaultYearlyCharge: 3500,
    isEnabled: true,
  },
  {
    id: 'inventory',
    name: 'Inventory & Stock Tracking',
    category: 'Billing & Inventory',
    description: 'Real-time stock management, low stock alerts, categories & barcode tracking',
    icon: 'bi-box-seam',
    defaultMonthlyCharge: 500,
    defaultYearlyCharge: 5000,
    isEnabled: true,
    isCore: true,
  },
  {
    id: 'salesBill',
    name: 'Sales & POS Billing',
    category: 'Billing & Inventory',
    description: 'Fast POS checkout, invoice printing, thermal receipt, discount & tax calculation',
    icon: 'bi-receipt',
    defaultMonthlyCharge: 500,
    defaultYearlyCharge: 5000,
    isEnabled: true,
    isCore: true,
  },
  {
    id: 'purchaseBill',
    name: 'Purchase Bill & Orders',
    category: 'Billing & Inventory',
    description: 'Record vendor purchase bills, stock replenishment, tax invoices & expense logging',
    icon: 'bi-cart-check',
    defaultMonthlyCharge: 500,
    defaultYearlyCharge: 5000,
    isEnabled: true,
  },
  {
    id: 'staff',
    name: 'Staff & Attendance Management',
    category: 'HR & Workforce',
    description: 'Employee profiles, daily attendance tracking, leave deductions & salary calculation',
    icon: 'bi-people',
    defaultMonthlyCharge: 450,
    defaultYearlyCharge: 4500,
    isEnabled: true,
  },
  {
    id: 'rental',
    name: 'Rental Items Management',
    category: 'Core POS',
    description: 'Rental inventory booking, security deposit tracking, return dates & penalties',
    icon: 'bi-arrow-repeat',
    defaultMonthlyCharge: 400,
    defaultYearlyCharge: 4000,
    isEnabled: true,
  },
  {
    id: 'loan',
    name: 'Loan & EMI Tracker',
    category: 'Finance & Banking',
    description: 'Borrower & lender loans, installment schedule, interest calculations & overdue alerts',
    icon: 'bi-bank',
    defaultMonthlyCharge: 400,
    defaultYearlyCharge: 4000,
    isEnabled: true,
  },
  {
    id: 'deposit',
    name: 'Cash & Bank Deposits',
    category: 'Finance & Banking',
    description: 'Cash-in-hand logs, bank deposit reconciliation & cash counter balancing',
    icon: 'bi-cash-coin',
    defaultMonthlyCharge: 350,
    defaultYearlyCharge: 3500,
    isEnabled: true,
  },
  {
    id: 'reports',
    name: 'Reports & Business Analytics',
    category: 'Reports & Analytics',
    description: 'Comprehensive sales, purchase, profit/loss, tax statements & daybook PDF/Excel exports',
    icon: 'bi-graph-up-arrow',
    defaultMonthlyCharge: 450,
    defaultYearlyCharge: 4500,
    isEnabled: true,
  },
  {
    id: 'organization',
    name: 'Multi-Branch & Organization',
    category: 'System & Admin',
    description: 'Multi-branch switching, company profiles, VAT/PAN registration & store hierarchy',
    icon: 'bi-building',
    defaultMonthlyCharge: 300,
    defaultYearlyCharge: 3000,
    isEnabled: true,
  },
  {
    id: 'userManagement',
    name: 'User & Role Permissions',
    category: 'System & Admin',
    description: 'Multi-user access control, custom RBAC permissions, role ordering & audit logs',
    icon: 'bi-shield-lock',
    defaultMonthlyCharge: 300,
    defaultYearlyCharge: 3000,
    isEnabled: true,
  },
];

// Multi-Module Shared Charge Bundles ("Some Multi Module contains same charge")
export const DEFAULT_MULTI_MODULE_BUNDLES: MultiModuleBundle[] = [
  {
    id: 'parties_pack',
    name: 'Parties & Ledger Suite',
    description: 'Customer & Supplier ledger combined under one unified shared price.',
    moduleIds: ['customer', 'supplier'],
    sharedChargeMonthly: 500, // Individual sum: 350 + 350 = 700 -> Save 200
    sharedChargeYearly: 5000,
    badge: 'Popular',
  },
  {
    id: 'retail_pos_suite',
    name: 'Complete Retail POS Suite',
    description: 'Inventory, Sales Billing & Purchase Bills combined under a single shared charge.',
    moduleIds: ['inventory', 'salesBill', 'purchaseBill'],
    sharedChargeMonthly: 1100, // Individual sum: 500 + 500 + 500 = 1500 -> Save 400
    sharedChargeYearly: 11000,
    badge: 'Best Value',
  },
  {
    id: 'hr_staff_pack',
    name: 'HR & Staffing Pack',
    description: 'Staff attendance and user role permission management under one shared rate.',
    moduleIds: ['staff', 'userManagement'],
    sharedChargeMonthly: 550, // Individual sum: 450 + 300 = 750 -> Save 200
    sharedChargeYearly: 5500,
  },
  {
    id: 'finance_banking_pack',
    name: 'Finance & Banking Pack',
    description: 'Bank deposits and loan EMI management combined under a single charge.',
    moduleIds: ['deposit', 'loan'],
    sharedChargeMonthly: 550, // Individual sum: 350 + 400 = 750 -> Save 200
    sharedChargeYearly: 5500,
  },
  {
    id: 'enterprise_all_in_one',
    name: 'All-in-One Enterprise Suite',
    description: 'Access to all 12 modules across POS, HR, Finance, Inventory & Reports with maximum savings.',
    moduleIds: [
      'customer',
      'supplier',
      'inventory',
      'salesBill',
      'purchaseBill',
      'staff',
      'rental',
      'loan',
      'deposit',
      'reports',
      'organization',
      'userManagement',
    ],
    sharedChargeMonthly: 3200, // Individual sum: 4,900 -> Save 1,700/mo
    sharedChargeYearly: 32000,
    badge: 'Ultimate',
  },
];

const MODULES_STORAGE_KEY = 'khatabook_subscription_modules';
const BUNDLES_STORAGE_KEY = 'khatabook_subscription_bundles';
const ORG_SUBS_STORAGE_KEY = 'khatabook_organization_subscriptions';

// --- Modules Management ---
export const getSubscriptionModules = (): SubscriptionModule[] => {
  try {
    const raw = localStorage.getItem(MODULES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(DEFAULT_SUBSCRIPTION_MODULES));
      return DEFAULT_SUBSCRIPTION_MODULES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SUBSCRIPTION_MODULES;
  } catch {
    return DEFAULT_SUBSCRIPTION_MODULES;
  }
};

export const saveSubscriptionModules = (modules: SubscriptionModule[]): void => {
  localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(modules));
};

// --- Multi-Module Shared Charge Bundles Management ---
export const getMultiModuleBundles = (): MultiModuleBundle[] => {
  try {
    const raw = localStorage.getItem(BUNDLES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(BUNDLES_STORAGE_KEY, JSON.stringify(DEFAULT_MULTI_MODULE_BUNDLES));
      return DEFAULT_MULTI_MODULE_BUNDLES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MULTI_MODULE_BUNDLES;
  } catch {
    return DEFAULT_MULTI_MODULE_BUNDLES;
  }
};

export const saveMultiModuleBundles = (bundles: MultiModuleBundle[]): void => {
  localStorage.setItem(BUNDLES_STORAGE_KEY, JSON.stringify(bundles));
};

// --- Organization Subscriptions Management ---
export const getAllOrganizationSubscriptions = (): Record<string, OrganizationSubscription> => {
  try {
    const raw = localStorage.getItem(ORG_SUBS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveAllOrganizationSubscriptions = (data: Record<string, OrganizationSubscription>): void => {
  localStorage.setItem(ORG_SUBS_STORAGE_KEY, JSON.stringify(data));
};

export const getSubscriptionForOrganization = (
  orgId: number,
  orgName?: string
): OrganizationSubscription => {
  const allSubs = getAllOrganizationSubscriptions();
  const key = String(orgId);

  if (allSubs[key]) {
    return allSubs[key];
  }

  // Create default active subscription for new organization
  const today = new Date();
  const nextMonth = new Date(today);
  nextMonth.setDate(today.getDate() + 30);

  const defaultSub: OrganizationSubscription = {
    id: `sub-${orgId}-${Date.now()}`,
    organizationId: orgId,
    organizationName: orgName || `Organization #${orgId}`,
    planTier: 'Professional',
    billingCycle: 'Monthly',
    status: 'ACTIVE',
    startDate: today.toISOString().split('T')[0],
    endDate: nextMonth.toISOString().split('T')[0],
    autoRenew: true,
    subscribedModuleIds: ['customer', 'supplier', 'inventory', 'salesBill', 'purchaseBill'],
    subscribedBundleIds: ['retail_pos_suite', 'parties_pack'],
    discountType: 'PERCENT',
    discountValue: 0,
    taxPercent: 13, // 13% VAT
    totalAmount: 1808, // (1100 + 500) * 1.13 = 1808
    paymentMode: 'Bank Transfer',
    paymentStatus: 'PAID',
    paidAmount: 1808,
    dueAmount: 0,
    notes: 'Standard POS & Parties subscription plan',
    lastUpdated: new Date().toISOString(),
  };

  allSubs[key] = defaultSub;
  saveAllOrganizationSubscriptions(allSubs);
  return defaultSub;
};

export const saveOrganizationSubscription = (sub: OrganizationSubscription): void => {
  const allSubs = getAllOrganizationSubscriptions();
  allSubs[String(sub.organizationId)] = {
    ...sub,
    lastUpdated: new Date().toISOString(),
  };
  saveAllOrganizationSubscriptions(allSubs);
};

/**
 * Smart Calculation Engine:
 * Calculates total subscription cost respecting:
 * 1. Multi-module shared charges for modules covered by active bundles.
 * 2. Individual module charges for modules outside of active bundles.
 * 3. Billing cycle multipliers (Monthly, Quarterly, Half-Yearly, Yearly).
 * 4. Discounts and Tax/VAT.
 */
export const calculateSubscriptionFees = (
  selectedModuleIds: string[],
  selectedBundleIds: string[],
  billingCycle: OrganizationSubscription['billingCycle'],
  discountType: 'PERCENT' | 'FLAT',
  discountValue: number,
  taxPercent: number,
  modules: SubscriptionModule[],
  bundles: MultiModuleBundle[]
): SubscriptionCalculationResult => {
  const isYearly = billingCycle === 'Yearly';
  const cycleMultiplier =
    billingCycle === 'Quarterly'
      ? 3
      : billingCycle === 'Half-Yearly'
      ? 6
      : billingCycle === 'Yearly'
      ? 12
      : 1;

  const moduleMap = new Map<string, SubscriptionModule>();
  modules.forEach((m) => moduleMap.set(m.id, m));

  const bundleMap = new Map<string, MultiModuleBundle>();
  bundles.forEach((b) => bundleMap.set(b.id, b));

  const coveredByBundleModuleIdsSet = new Set<string>();
  const bundleCharges: SubscriptionCalculationResult['bundleCharges'] = [];

  // 1. Process active multi-module shared charge bundles
  selectedBundleIds.forEach((bId) => {
    const bundle = bundleMap.get(bId);
    if (!bundle) return;

    // Record modules covered by this shared charge bundle
    bundle.moduleIds.forEach((mId) => coveredByBundleModuleIdsSet.add(mId));

    const sharedBaseCharge = isYearly
      ? bundle.sharedChargeYearly
      : bundle.sharedChargeMonthly * cycleMultiplier;

    // Calculate sum of individual module prices if charged separately
    const originalCostSum = bundle.moduleIds.reduce((sum, mId) => {
      const mod = moduleMap.get(mId);
      if (!mod) return sum;
      return (
        sum + (isYearly ? mod.defaultYearlyCharge : mod.defaultMonthlyCharge * cycleMultiplier)
      );
    }, 0);

    const savings = Math.max(0, originalCostSum - sharedBaseCharge);

    bundleCharges.push({
      bundleId: bundle.id,
      bundleName: bundle.name,
      moduleIds: bundle.moduleIds,
      sharedCharge: sharedBaseCharge,
      originalCostSum,
      savings,
    });
  });

  const totalBundleCharge = bundleCharges.reduce((acc, b) => acc + b.sharedCharge, 0);

  // 2. Process remaining individual modules that are NOT part of an active shared charge bundle
  const individualModuleCharges: SubscriptionCalculationResult['individualModuleCharges'] = [];

  selectedModuleIds.forEach((mId) => {
    // If this module is already covered by an active multi-module bundle, skip individual fee
    if (coveredByBundleModuleIdsSet.has(mId)) return;

    const mod = moduleMap.get(mId);
    if (!mod) return;

    const charge = isYearly ? mod.defaultYearlyCharge : mod.defaultMonthlyCharge * cycleMultiplier;
    individualModuleCharges.push({
      moduleId: mod.id,
      moduleName: mod.name,
      charge,
    });
  });

  const totalIndividualCharge = individualModuleCharges.reduce((acc, m) => acc + m.charge, 0);
  const grossAmount = totalBundleCharge + totalIndividualCharge;
  const totalSavings = bundleCharges.reduce((acc, b) => acc + b.savings, 0);

  // 3. Discount
  let discountAmount = 0;
  if (discountType === 'PERCENT') {
    discountAmount = (grossAmount * Math.min(100, Math.max(0, discountValue))) / 100;
  } else {
    discountAmount = Math.min(grossAmount, Math.max(0, discountValue));
  }

  const taxableAmount = Math.max(0, grossAmount - discountAmount);

  // 4. Tax / VAT
  const taxAmount = (taxableAmount * Math.max(0, taxPercent)) / 100;
  const netPayableAmount = Math.round((taxableAmount + taxAmount) * 100) / 100;

  return {
    bundleCharges,
    individualModuleCharges,
    coveredByBundleModuleIds: Array.from(coveredByBundleModuleIdsSet),
    totalBundleCharge,
    totalIndividualCharge,
    grossAmount,
    totalSavings,
    discountAmount,
    taxableAmount,
    taxAmount,
    netPayableAmount,
  };
};

/**
 * Resets modules and bundles to original system defaults
 */
export const resetSubscriptionSystemDefaults = (): void => {
  localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(DEFAULT_SUBSCRIPTION_MODULES));
  localStorage.setItem(BUNDLES_STORAGE_KEY, JSON.stringify(DEFAULT_MULTI_MODULE_BUNDLES));
};
