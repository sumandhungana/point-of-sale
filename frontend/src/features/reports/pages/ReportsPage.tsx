import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import { AccessDenied } from '@/shared/components/AccessDenied';
import { getInterestTypeLabel, isFlexibleLoanType } from '@/features/services/loanService';
import {
  DatePreset,
  ReportCapabilities,
  ReportsDataset,
  ReportTabKey,
  downloadCsvFile,
  fetchReportsDataset,
  getCachedReportsDataset,
  getPresetDateRange,
  isInDateRange,
  printReportTable,
  toIsoDateOnly,
} from '../services/reportDataService';
import '@/styles/Reports.css';

interface ReportsPageProps {
  initialTab?: ReportTabKey;
}

const EMPTY_DATASET: ReportsDataset = {
  salesBills: [],
  purchases: [],
  incomes: [],
  expenses: [],
  cashbook: [],
  inventory: [],
  customers: [],
  suppliers: [],
  loans: [],
  rentals: [],
  staff: [],
  fetchedAt: '',
  errors: [],
};

const TAB_META: Record<
  ReportTabKey,
  { label: string; route: string; icon: string; description: string }
> = {
  overview: {
    label: 'All Reports',
    route: '/reports/overview',
    icon: 'bi-grid-1x2',
    description: 'Executive business snapshot across sales, purchases, inventory, parties & operations',
  },
  sales: {
    label: 'Sales Report',
    route: '/reports/sales',
    icon: 'bi-graph-up-arrow',
    description: 'Detailed customer billing register, payment modes, tax/VAT & revenue breakdown',
  },
  purchase: {
    label: 'Purchase Report',
    route: '/reports/purchase',
    icon: 'bi-cart-check',
    description: 'Supplier procurement bills, payment statuses & itemized purchase spend',
  },
  'total-sale': {
    label: 'Total Sale & P&L',
    route: '/reports/total-sale',
    icon: 'bi-bar-chart-line',
    description: 'Combined sales, income, purchases, operating expenses & monthly profit summary',
  },
  inventory: {
    label: 'Inventory Stock',
    route: '/reports/inventory',
    icon: 'bi-boxes',
    description: 'Stock quantities, low/out-of-stock alerts, cost valuation & retail margin report',
  },
  parties: {
    label: 'Parties Due',
    route: '/reports/parties',
    icon: 'bi-people',
    description: 'Customer receivables & supplier payables balance ledger summary',
  },
  operations: {
    label: 'Loans, Rentals & Staff',
    route: '/reports/operations',
    icon: 'bi-building-check',
    description: 'Active loans, rental agreements & staff salary/attendance report',
  },
};

const DATE_PRESETS: Array<{ key: DatePreset; label: string }> = [
  { key: 'ALL', label: 'All Time' },
  { key: 'TODAY', label: 'Today' },
  { key: 'LAST_7', label: 'Last 7 Days' },
  { key: 'THIS_MONTH', label: 'This Month' },
  { key: 'LAST_MONTH', label: 'Last Month' },
  { key: 'THIS_YEAR', label: 'This Year' },
];

const resolveTabFromPath = (pathname: string, fallback: ReportTabKey): ReportTabKey => {
  if (pathname.endsWith('/sales')) return 'sales';
  if (pathname.endsWith('/purchase')) return 'purchase';
  if (pathname.endsWith('/total-sale')) return 'total-sale';
  if (pathname.endsWith('/inventory')) return 'inventory';
  if (pathname.endsWith('/parties')) return 'parties';
  if (pathname.endsWith('/operations')) return 'operations';
  if (pathname === '/reports' || pathname.endsWith('/overview')) return 'overview';
  return fallback;
};

export const ReportsPage: React.FC<ReportsPageProps> = ({ initialTab = 'overview' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formatCurrency, formatDate } = useAppSettings();
  const { hasPermission, hasModule, isSuperAdmin } = usePermission();

  const capSales = isSuperAdmin || hasPermission('salesBill:all');
  const capPurchase = isSuperAdmin || hasPermission('purchaseBill:all');
  const capIncome = isSuperAdmin || hasPermission('income:list');
  const capExpense = isSuperAdmin || hasPermission('expense:list');
  const capCashbook = isSuperAdmin || hasPermission('cashbook:list');
  const capInventory = isSuperAdmin || hasPermission('product:all');
  const capCustomer = isSuperAdmin || hasModule('customer') || hasPermission('customer:list');
  const capCustomerPayment =
    isSuperAdmin || hasPermission('customer:payment') || hasPermission('customer:list');
  const capSupplier = isSuperAdmin || hasModule('supplier') || hasPermission('supplier:list');
  const capSupplierPayment =
    isSuperAdmin || hasPermission('supplier:payment') || hasPermission('supplier:list');
  const capLoan = isSuperAdmin || hasModule('loan') || hasPermission('loan:list');
  const capRental =
    isSuperAdmin ||
    hasModule('rental') ||
    hasPermission('rental:list') ||
    hasPermission('rental:all');
  const capRentalPayment =
    isSuperAdmin ||
    hasPermission('rental:payment') ||
    hasPermission('rental:list') ||
    hasPermission('rental:all');
  const capStaff =
    isSuperAdmin || hasModule('staffManagement') || hasPermission('staffManagement:list');

  const capabilities: ReportCapabilities = useMemo(
    () => ({
      sales: capSales,
      purchase: capPurchase,
      income: capIncome,
      expense: capExpense,
      cashbook: capCashbook,
      inventory: capInventory,
      customer: capCustomer,
      customerPayment: capCustomerPayment,
      supplier: capSupplier,
      supplierPayment: capSupplierPayment,
      loan: capLoan,
      rental: capRental,
      rentalPayment: capRentalPayment,
      staff: capStaff,
    }),
    [
      capSales,
      capPurchase,
      capIncome,
      capExpense,
      capCashbook,
      capInventory,
      capCustomer,
      capCustomerPayment,
      capSupplier,
      capSupplierPayment,
      capLoan,
      capRental,
      capRentalPayment,
      capStaff,
    ]
  );

  const visibleTabs = useMemo<ReportTabKey[]>(() => {
    const tabs: ReportTabKey[] = [];
    const hasFinanceOrSales =
      capabilities.sales ||
      capabilities.purchase ||
      capabilities.income ||
      capabilities.expense ||
      capabilities.cashbook;
    const hasParties = capabilities.customer || capabilities.supplier;
    const hasOperations = capabilities.loan || capabilities.rental || capabilities.staff;

    if (
      hasFinanceOrSales ||
      capabilities.inventory ||
      hasParties ||
      hasOperations
    ) {
      tabs.push('overview');
    }
    if (capabilities.sales) tabs.push('sales');
    if (capabilities.purchase) tabs.push('purchase');
    if (hasFinanceOrSales) tabs.push('total-sale');
    if (capabilities.inventory) tabs.push('inventory');
    if (hasParties) tabs.push('parties');
    if (hasOperations) tabs.push('operations');
    return tabs;
  }, [capabilities]);

  const requestedTab = resolveTabFromPath(location.pathname, initialTab);
  const isTabAuthorized = visibleTabs.includes(requestedTab);
  const activeTab: ReportTabKey = isTabAuthorized
    ? requestedTab
    : visibleTabs[0] || 'overview';

  const initialCached = getCachedReportsDataset(capabilities);
  const [dataset, setDataset] = useState<ReportsDataset>(() => initialCached || EMPTY_DATASET);
  const [loading, setLoading] = useState<boolean>(() => !initialCached);
  const hasLoadedOnceRef = useRef<boolean>(Boolean(initialCached));
  const [preset, setPreset] = useState<DatePreset>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Contextual filters
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('ALL');
  const [paymentModeFilter, setPaymentModeFilter] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [partyTypeFilter, setPartyTypeFilter] = useState<'ALL' | 'CUSTOMER' | 'SUPPLIER'>('ALL');
  const [partyBalanceFilter, setPartyBalanceFilter] = useState<'ALL' | 'DUE' | 'SETTLED'>('ALL');
  const [operationsSection, setOperationsSection] = useState<'ALL' | 'LOAN' | 'RENTAL' | 'STAFF'>(
    'ALL'
  );

  const loadReports = useCallback(
    async (forceRefresh: boolean = false) => {
      if (visibleTabs.length === 0) {
        setLoading(false);
        return;
      }
      if (!forceRefresh) {
        const cached = getCachedReportsDataset(capabilities);
        if (cached) {
          setDataset(cached);
          hasLoadedOnceRef.current = true;
          setLoading(false);
          return;
        }
      }
      if (!hasLoadedOnceRef.current) {
        setLoading(true);
      }
      try {
        const res = await fetchReportsDataset(capabilities, forceRefresh);
        setDataset(res);
        hasLoadedOnceRef.current = true;
      } finally {
        setLoading(false);
      }
    },
    [capabilities, visibleTabs.length]
  );

  useEffect(() => {
    void loadReports(false);
  }, [loadReports]);

  const handlePresetClick = (nextPreset: DatePreset) => {
    setPreset(nextPreset);
    if (nextPreset === 'CUSTOM') return;
    const range = getPresetDateRange(nextPreset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setSearchQuery(value);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setPreset('ALL');
    setStartDate('');
    setEndDate('');
    setPaymentStatusFilter('ALL');
    setPaymentModeFilter('ALL');
    setStockFilter('ALL');
    setCategoryFilter('ALL');
    setPartyTypeFilter('ALL');
    setPartyBalanceFilter('ALL');
    setOperationsSection('ALL');
  };

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      searchQuery.trim() ||
      preset !== 'ALL' ||
      startDate ||
      endDate ||
      paymentStatusFilter !== 'ALL' ||
      paymentModeFilter !== 'ALL' ||
      stockFilter !== 'ALL' ||
      categoryFilter !== 'ALL' ||
      partyTypeFilter !== 'ALL' ||
      partyBalanceFilter !== 'ALL' ||
      operationsSection !== 'ALL'
  );

  const query = searchQuery.trim().toLowerCase();

  // Filtered datasets
  const filteredSales = useMemo(() => {
    return dataset.salesBills.filter((bill) => {
      if (!isInDateRange(bill.billDate || bill.createdAt, startDate, endDate)) return false;
      const status = (bill.paymentStatus || 'PAID').toUpperCase();
      const mode = (bill.paymentMode || 'CASH').toUpperCase();
      if (paymentStatusFilter !== 'ALL' && status !== paymentStatusFilter) return false;
      if (paymentModeFilter !== 'ALL' && mode !== paymentModeFilter) return false;
      if (!query) return true;
      return (
        (bill.billNumber || '').toLowerCase().includes(query) ||
        (bill.customerName || '').toLowerCase().includes(query) ||
        (bill.productName || '').toLowerCase().includes(query) ||
        (bill.remarks || '').toLowerCase().includes(query)
      );
    });
  }, [dataset.salesBills, endDate, paymentModeFilter, paymentStatusFilter, query, startDate]);

  const filteredPurchases = useMemo(() => {
    return dataset.purchases.filter((bill) => {
      if (!isInDateRange(bill.date || bill.createdAt, startDate, endDate)) return false;
      const status = (bill.paymentStatus || 'PAID').toUpperCase();
      const mode = (bill.paymentMode || 'CASH').toUpperCase();
      if (paymentStatusFilter !== 'ALL' && status !== paymentStatusFilter) return false;
      if (paymentModeFilter !== 'ALL' && mode !== paymentModeFilter) return false;
      if (!query) return true;
      return (
        (bill.purchaseNo || '').toLowerCase().includes(query) ||
        (bill.supplierName || '').toLowerCase().includes(query) ||
        (bill.item?.name || '').toLowerCase().includes(query) ||
        (bill.remarks || '').toLowerCase().includes(query)
      );
    });
  }, [dataset.purchases, endDate, paymentModeFilter, paymentStatusFilter, query, startDate]);

  const filteredIncomes = useMemo(
    () =>
      dataset.incomes.filter((e) => {
        if (!isInDateRange(e.entryDate || e.createdAt, startDate, endDate)) return false;
        if (!query) return true;
        return (
          (e.entryNo || '').toLowerCase().includes(query) ||
          (e.partyName || '').toLowerCase().includes(query) ||
          (e.categoryName || '').toLowerCase().includes(query) ||
          (e.remarks || '').toLowerCase().includes(query)
        );
      }),
    [dataset.incomes, endDate, query, startDate]
  );

  const filteredExpenses = useMemo(
    () =>
      dataset.expenses.filter((e) => {
        if (!isInDateRange(e.entryDate || e.createdAt, startDate, endDate)) return false;
        if (!query) return true;
        return (
          (e.entryNo || '').toLowerCase().includes(query) ||
          (e.partyName || '').toLowerCase().includes(query) ||
          (e.categoryName || '').toLowerCase().includes(query) ||
          (e.remarks || '').toLowerCase().includes(query)
        );
      }),
    [dataset.expenses, endDate, query, startDate]
  );

  const filteredCashbook = useMemo(
    () =>
      dataset.cashbook.filter((e) =>
        isInDateRange(e.entryDate || e.createdAt, startDate, endDate)
      ),
    [dataset.cashbook, endDate, startDate]
  );

  const inventoryCategories = useMemo(() => {
    const set = new Set<string>();
    dataset.inventory.forEach((item) => {
      if (item.category?.name) set.add(item.category.name);
    });
    return Array.from(set).sort();
  }, [dataset.inventory]);

  const filteredInventory = useMemo(() => {
    return dataset.inventory.filter((item) => {
      const qty = Number(item.itemCount) || 0;
      const alertAt = Number(item.lowStockAlert) || 0;
      const isOut = qty <= 0;
      const isLow = qty > 0 && alertAt > 0 && qty <= alertAt;

      if (stockFilter === 'OUT' && !isOut) return false;
      if (stockFilter === 'LOW' && !isLow) return false;
      if (stockFilter === 'IN_STOCK' && (isOut || isLow)) return false;
      if (categoryFilter !== 'ALL' && (item.category?.name || '') !== categoryFilter) return false;
      if (!query) return true;
      return (
        (item.name || '').toLowerCase().includes(query) ||
        (item.category?.name || '').toLowerCase().includes(query) ||
        (item.unit || '').toLowerCase().includes(query)
      );
    });
  }, [categoryFilter, dataset.inventory, query, stockFilter]);

  const filteredParties = useMemo(() => {
    const combined = [
      ...(partyTypeFilter === 'SUPPLIER' ? [] : dataset.customers),
      ...(partyTypeFilter === 'CUSTOMER' ? [] : dataset.suppliers),
    ];
    return combined.filter((row) => {
      if (partyBalanceFilter === 'DUE' && Math.abs(row.netBalance) <= 0.001) return false;
      if (partyBalanceFilter === 'SETTLED' && Math.abs(row.netBalance) > 0.001) return false;
      if (!query) return true;
      return (
        row.name.toLowerCase().includes(query) ||
        row.phone.toLowerCase().includes(query) ||
        row.company.toLowerCase().includes(query)
      );
    });
  }, [dataset.customers, dataset.suppliers, partyBalanceFilter, partyTypeFilter, query]);

  const filteredLoans = useMemo(
    () =>
      dataset.loans.filter((loan) => {
        if (!isInDateRange(loan.startDate || loan.createdAt, startDate, endDate)) return false;
        if (!query) return true;
        return (
          (loan.lenderName || '').toLowerCase().includes(query) ||
          (loan.loanNumber || '').toLowerCase().includes(query) ||
          (loan.purpose || '').toLowerCase().includes(query)
        );
      }),
    [dataset.loans, endDate, query, startDate]
  );

  const filteredRentals = useMemo(
    () =>
      dataset.rentals.filter((r) => {
        if (!isInDateRange(r.startDate, startDate, endDate)) return false;
        if (!query) return true;
        return (
          r.itemName.toLowerCase().includes(query) ||
          r.phone.toLowerCase().includes(query) ||
          r.address.toLowerCase().includes(query)
        );
      }),
    [dataset.rentals, endDate, query, startDate]
  );

  const filteredStaff = useMemo(
    () =>
      dataset.staff.filter((s) => {
        if (!query) return true;
        return (
          (s.name || '').toLowerCase().includes(query) ||
          (s.phone || '').toLowerCase().includes(query) ||
          (s.address || '').toLowerCase().includes(query)
        );
      }),
    [dataset.staff, query]
  );

  // Aggregate calculations
  const salesMetrics = useMemo(() => {
    let totalAmount = 0;
    let totalTax = 0;
    let totalQty = 0;
    let paidAmount = 0;
    let dueAmount = 0;
    const modeMap: Record<string, number> = {};
    const productMap: Record<string, { qty: number; revenue: number }> = {};

    filteredSales.forEach((bill) => {
      const amt = Number(bill.amount) || 0;
      const tax = (Number(bill.taxAmount) || 0) + (Number(bill.vatAmount) || 0);
      const qty = Number(bill.quantity) || 0;
      const status = (bill.paymentStatus || 'PAID').toUpperCase();
      const mode = (bill.paymentMode || 'CASH').toUpperCase();

      totalAmount += amt;
      totalTax += tax;
      totalQty += qty;
      if (status === 'PAID') paidAmount += amt;
      else dueAmount += amt;

      modeMap[mode] = (modeMap[mode] || 0) + amt;
      const pName = bill.productName || 'General Sale';
      if (!productMap[pName]) productMap[pName] = { qty: 0, revenue: 0 };
      productMap[pName].qty += qty;
      productMap[pName].revenue += amt;
    });

    const byMode = Object.entries(modeMap).sort((a, b) => b[1] - a[1]);
    const topProducts = Object.entries(productMap)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    return {
      count: filteredSales.length,
      totalAmount,
      totalTax,
      totalQty,
      paidAmount,
      dueAmount,
      byMode,
      topProducts,
    };
  }, [filteredSales]);

  const purchaseMetrics = useMemo(() => {
    let totalAmount = 0;
    let paidAmount = 0;
    let unpaidAmount = 0;
    const modeMap: Record<string, number> = {};
    const supplierSet = new Set<string>();

    filteredPurchases.forEach((p) => {
      const amt = Number(p.amount) || 0;
      const status = (p.paymentStatus || 'PAID').toUpperCase();
      const mode = (p.paymentMode || 'CASH').toUpperCase();
      totalAmount += amt;
      if (status === 'PAID') paidAmount += amt;
      else unpaidAmount += amt;
      modeMap[mode] = (modeMap[mode] || 0) + amt;
      if (p.supplierName) supplierSet.add(p.supplierName);
    });

    return {
      count: filteredPurchases.length,
      totalAmount,
      paidAmount,
      unpaidAmount,
      uniqueSuppliers: supplierSet.size,
      byMode: Object.entries(modeMap).sort((a, b) => b[1] - a[1]),
    };
  }, [filteredPurchases]);

  const financeMetrics = useMemo(() => {
    const totalIncome = filteredIncomes.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalExpense = filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    let cashIn = 0;
    let cashOut = 0;
    filteredCashbook.forEach((c) => {
      const amt = Number(c.amount) || 0;
      if (c.direction === 'OUT') cashOut += amt;
      else cashIn += amt;
    });

    const totalRevenue = salesMetrics.totalAmount + totalIncome;
    const totalOutflow = purchaseMetrics.totalAmount + totalExpense;
    const netProfit = totalRevenue - totalOutflow;

    // Monthly P&L buckets
    const monthBuckets: Record<
      string,
      { month: string; sales: number; income: number; purchase: number; expense: number }
    > = {};
    const ensureMonth = (iso: string) => {
      const m = iso ? iso.slice(0, 7) : 'Unknown';
      if (!monthBuckets[m]) {
        monthBuckets[m] = { month: m, sales: 0, income: 0, purchase: 0, expense: 0 };
      }
      return monthBuckets[m];
    };

    filteredSales.forEach((b) => {
      ensureMonth(toIsoDateOnly(b.billDate || b.createdAt)).sales += Number(b.amount) || 0;
    });
    filteredIncomes.forEach((i) => {
      ensureMonth(toIsoDateOnly(i.entryDate || i.createdAt)).income += Number(i.amount) || 0;
    });
    filteredPurchases.forEach((p) => {
      ensureMonth(toIsoDateOnly(p.date || p.createdAt)).purchase += Number(p.amount) || 0;
    });
    filteredExpenses.forEach((e) => {
      ensureMonth(toIsoDateOnly(e.entryDate || e.createdAt)).expense += Number(e.amount) || 0;
    });

    const monthlyRows = Object.values(monthBuckets).sort((a, b) =>
      b.month.localeCompare(a.month)
    );

    // Unified ledger rows
    const ledger = [
      ...filteredSales.map((b) => ({
        id: `sale-${b.id}`,
        date: toIsoDateOnly(b.billDate || b.createdAt),
        type: 'SALES' as const,
        ref: b.billNumber || `SB-${b.id}`,
        party: b.customerName || 'Walk-In Customer',
        detail: b.productName || 'Sales Bill',
        inflow: Number(b.amount) || 0,
        outflow: 0,
      })),
      ...filteredIncomes.map((i) => ({
        id: `inc-${i.id}`,
        date: toIsoDateOnly(i.entryDate || i.createdAt),
        type: 'INCOME' as const,
        ref: i.entryNo || `INC-${i.id}`,
        party: i.partyName || i.categoryName || 'Income',
        detail: i.remarks || i.categoryName || 'Other Income',
        inflow: Number(i.amount) || 0,
        outflow: 0,
      })),
      ...filteredPurchases.map((p) => ({
        id: `pur-${p.id}`,
        date: toIsoDateOnly(p.date || p.createdAt),
        type: 'PURCHASE' as const,
        ref: p.purchaseNo || `PB-${p.id}`,
        party: p.supplierName || 'Walk-In Supplier',
        detail: p.item?.name || 'Purchase Bill',
        inflow: 0,
        outflow: Number(p.amount) || 0,
      })),
      ...filteredExpenses.map((e) => ({
        id: `exp-${e.id}`,
        date: toIsoDateOnly(e.entryDate || e.createdAt),
        type: 'EXPENSE' as const,
        ref: e.entryNo || `EXP-${e.id}`,
        party: e.partyName || e.categoryName || 'Expense',
        detail: e.remarks || e.categoryName || 'Operating Expense',
        inflow: 0,
        outflow: Number(e.amount) || 0,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return {
      totalIncome,
      totalExpense,
      cashIn,
      cashOut,
      cashNet: cashIn - cashOut,
      totalRevenue,
      totalOutflow,
      netProfit,
      monthlyRows,
      ledger,
    };
  }, [
    filteredCashbook,
    filteredExpenses,
    filteredIncomes,
    filteredPurchases,
    filteredSales,
    purchaseMetrics.totalAmount,
    salesMetrics.totalAmount,
  ]);

  const inventoryMetrics = useMemo(() => {
    let totalUnits = 0;
    let costValue = 0;
    let retailValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    filteredInventory.forEach((item) => {
      const qty = Number(item.itemCount) || 0;
      const cost = Number(item.perUnitPurchasePrice) || 0;
      const sell = Number(item.fixedSellingPrice ?? item.salesPrice) || 0;
      const alertAt = Number(item.lowStockAlert) || 0;

      totalUnits += qty;
      costValue += qty * cost;
      retailValue += qty * sell;
      if (qty <= 0) outOfStockCount++;
      else if (alertAt > 0 && qty <= alertAt) lowStockCount++;
    });

    return {
      skuCount: filteredInventory.length,
      totalUnits,
      costValue,
      retailValue,
      potentialMargin: retailValue - costValue,
      lowStockCount,
      outOfStockCount,
    };
  }, [filteredInventory]);

  const partyMetrics = useMemo(() => {
    let customerReceivable = 0;
    let customerAdvance = 0;
    let supplierPayable = 0;
    let supplierAdvance = 0;

    dataset.customers.forEach((c) => {
      if (c.netBalance >= 0) customerReceivable += c.netBalance;
      else customerAdvance += Math.abs(c.netBalance);
    });

    dataset.suppliers.forEach((s) => {
      if (s.netBalance >= 0) supplierPayable += s.netBalance;
      else supplierAdvance += Math.abs(s.netBalance);
    });

    return {
      customerCount: dataset.customers.length,
      supplierCount: dataset.suppliers.length,
      customerReceivable,
      customerAdvance,
      supplierPayable,
      supplierAdvance,
    };
  }, [dataset.customers, dataset.suppliers]);

  const operationsMetrics = useMemo(() => {
    const loanPrincipal = filteredLoans.reduce((s, l) => s + (Number(l.principalAmount) || 0), 0);
    const loanRepaid = filteredLoans.reduce((s, l) => s + (Number(l.totalPaid) || 0), 0);
    const loanOutstanding = filteredLoans.reduce(
      (s, l) => s + (Number(l.remainingBalance) || 0),
      0
    );

    const rentalTotal = filteredRentals.reduce((s, r) => s + r.rentalAmount, 0);
    const rentalPaid = filteredRentals.reduce((s, r) => s + r.paidAmount, 0);
    const rentalDue = filteredRentals.reduce((s, r) => s + r.remainingBalance, 0);

    const staffMonthlyPayroll = filteredStaff.reduce((s, st) => {
      const latest = st.salaryResponses?.[0];
      return s + (Number(latest?.amount) || 0);
    }, 0);

    return {
      loanCount: filteredLoans.length,
      loanPrincipal,
      loanRepaid,
      loanOutstanding,
      rentalCount: filteredRentals.length,
      rentalTotal,
      rentalPaid,
      rentalDue,
      staffCount: filteredStaff.length,
      staffMonthlyPayroll,
    };
  }, [filteredLoans, filteredRentals, filteredStaff]);

  const dateSubtitle = useMemo(() => {
    if (!startDate && !endDate) return 'All Time';
    if (startDate && endDate) return `${formatDate(startDate)} – ${formatDate(endDate)}`;
    if (startDate) return `From ${formatDate(startDate)}`;
    return `Up to ${formatDate(endDate)}`;
  }, [endDate, formatDate, startDate]);

  const handleExportCsv = () => {
    const suffix = toIsoDateOnly(new Date().toISOString()) || 'report';
    switch (activeTab) {
      case 'sales':
        downloadCsvFile(
          `sales-report-${suffix}.csv`,
          ['Bill No', 'Date', 'Customer', 'Product', 'Qty', 'Unit Price', 'Tax/VAT', 'Mode', 'Status', 'Amount'],
          filteredSales.map((b) => [
            b.billNumber || b.id,
            toIsoDateOnly(b.billDate || b.createdAt),
            b.customerName || 'Walk-In Customer',
            b.productName || '',
            b.quantity || 0,
            b.unitPrice || 0,
            (Number(b.taxAmount) || 0) + (Number(b.vatAmount) || 0),
            b.paymentMode || 'CASH',
            b.paymentStatus || 'PAID',
            b.amount || 0,
          ])
        );
        break;
      case 'purchase':
        downloadCsvFile(
          `purchase-report-${suffix}.csv`,
          ['Purchase No', 'Date', 'Supplier', 'Item', 'Mode', 'Status', 'Remarks', 'Amount'],
          filteredPurchases.map((p) => [
            p.purchaseNo || p.id,
            toIsoDateOnly(p.date || p.createdAt),
            p.supplierName || 'Walk-In Supplier',
            p.item?.name || '',
            p.paymentMode || 'CASH',
            p.paymentStatus || 'PAID',
            p.remarks || '',
            p.amount || 0,
          ])
        );
        break;
      case 'total-sale':
        downloadCsvFile(
          `total-sale-pnl-${suffix}.csv`,
          ['Date', 'Type', 'Reference', 'Party / Category', 'Details', 'Inflow', 'Outflow'],
          financeMetrics.ledger.map((row) => [
            row.date,
            row.type,
            row.ref,
            row.party,
            row.detail,
            row.inflow,
            row.outflow,
          ])
        );
        break;
      case 'inventory':
        downloadCsvFile(
          `inventory-report-${suffix}.csv`,
          ['Product', 'Category', 'Qty', 'Unit', 'Cost Price', 'Selling Price', 'Cost Value', 'Retail Value', 'Low Alert'],
          filteredInventory.map((item) => {
            const qty = Number(item.itemCount) || 0;
            const cost = Number(item.perUnitPurchasePrice) || 0;
            const sell = Number(item.fixedSellingPrice ?? item.salesPrice) || 0;
            return [
              item.name,
              item.category?.name || '',
              qty,
              item.unit || '',
              cost,
              sell,
              qty * cost,
              qty * sell,
              item.lowStockAlert ?? 0,
            ];
          })
        );
        break;
      case 'parties':
        downloadCsvFile(
          `parties-report-${suffix}.csv`,
          ['Type', 'Name', 'Phone', 'Company', 'Given Total', 'Received Total', 'Net Balance', 'Transactions'],
          filteredParties.map((p) => [
            p.type,
            p.name,
            p.phone,
            p.company,
            p.givenTotal,
            p.receivedTotal,
            p.netBalance,
            p.transactionCount,
          ])
        );
        break;
      case 'operations':
        downloadCsvFile(
          `operations-loans-report-${suffix}.csv`,
          ['Category', 'Title', 'Reference / Plan', 'Total / Principal', 'Paid / Salary', 'Balance / Status'],
          [
            ...filteredLoans.map((l) => [
              'LOAN',
              l.lenderName,
              `${l.loanNumber} (${getInterestTypeLabel(l.interestType)})`,
              l.principalAmount,
              l.totalPaid,
              l.remainingBalance,
            ]),
            ...filteredRentals.map((r) => [
              `RENTAL ${r.direction}`,
              r.itemName,
              `${r.period} (${r.phone || '—'})`,
              r.rentalAmount,
              r.paidAmount,
              r.remainingBalance,
            ]),
            ...filteredStaff.map((s) => [
              'STAFF',
              s.name,
              s.phone || s.email || '—',
              s.salaryResponses?.[0]?.amount || 0,
              s.salaryResponses?.[0]?.salaryType || 'monthly',
              s.address || 'Active',
            ]),
          ]
        );
        break;
      case 'overview':
      default:
        downloadCsvFile(
          `business-overview-report-${suffix}.csv`,
          ['Metric', 'Count / Info', 'Amount'],
          [
            ['Sales Revenue', salesMetrics.count, salesMetrics.totalAmount],
            ['Purchase Spend', purchaseMetrics.count, purchaseMetrics.totalAmount],
            ['Other Income', filteredIncomes.length, financeMetrics.totalIncome],
            ['Operating Expenses', filteredExpenses.length, financeMetrics.totalExpense],
            ['Net Profit / Surplus', '', financeMetrics.netProfit],
            ['Inventory Cost Valuation', inventoryMetrics.skuCount, inventoryMetrics.costValue],
            ['Customer Receivables', partyMetrics.customerCount, partyMetrics.customerReceivable],
            ['Supplier Payables', partyMetrics.supplierCount, partyMetrics.supplierPayable],
            ['Loan Outstanding', operationsMetrics.loanCount, operationsMetrics.loanOutstanding],
            ['Rental Balance Due', operationsMetrics.rentalCount, operationsMetrics.rentalDue],
          ]
        );
        break;
    }
  };

  const handlePrint = () => {
    const meta = TAB_META[activeTab];
    if (activeTab === 'sales') {
      printReportTable({
        title: meta.label,
        subtitle: dateSubtitle,
        kpis: [
          { label: 'Bills', value: String(salesMetrics.count) },
          { label: 'Total Sales', value: formatCurrency(salesMetrics.totalAmount), color: '#255dce' },
          { label: 'Paid', value: formatCurrency(salesMetrics.paidAmount), color: '#059669' },
          { label: 'Due / Unpaid', value: formatCurrency(salesMetrics.dueAmount), color: '#dc2626' },
        ],
        tables: [
          {
            headers: ['Bill #', 'Date', 'Customer', 'Product', 'Qty', 'Mode', 'Status', 'Amount'],
            numericCols: [4, 7],
            rows: filteredSales.map((b) => [
              b.billNumber || `#${b.id}`,
              toIsoDateOnly(b.billDate || b.createdAt) || '—',
              b.customerName || 'Walk-In Customer',
              b.productName || '—',
              b.quantity || 0,
              b.paymentMode || 'CASH',
              b.paymentStatus || 'PAID',
              formatCurrency(Number(b.amount) || 0),
            ]),
          },
        ],
      });
      return;
    }

    if (activeTab === 'purchase') {
      printReportTable({
        title: meta.label,
        subtitle: dateSubtitle,
        kpis: [
          { label: 'Purchase Bills', value: String(purchaseMetrics.count) },
          { label: 'Total Spend', value: formatCurrency(purchaseMetrics.totalAmount), color: '#255dce' },
          { label: 'Paid', value: formatCurrency(purchaseMetrics.paidAmount), color: '#059669' },
          { label: 'Due / Unpaid', value: formatCurrency(purchaseMetrics.unpaidAmount), color: '#dc2626' },
        ],
        tables: [
          {
            headers: ['Purchase #', 'Date', 'Supplier', 'Item', 'Mode', 'Status', 'Amount'],
            numericCols: [6],
            rows: filteredPurchases.map((p) => [
              p.purchaseNo || `#${p.id}`,
              toIsoDateOnly(p.date || p.createdAt) || '—',
              p.supplierName || 'Walk-In Supplier',
              p.item?.name || '—',
              p.paymentMode || 'CASH',
              p.paymentStatus || 'PAID',
              formatCurrency(Number(p.amount) || 0),
            ]),
          },
        ],
      });
      return;
    }

    if (activeTab === 'total-sale') {
      printReportTable({
        title: meta.label,
        subtitle: dateSubtitle,
        kpis: [
          { label: 'Total Inflow (Sales + Income)', value: formatCurrency(financeMetrics.totalRevenue), color: '#059669' },
          { label: 'Total Outflow (Purchase + Exp)', value: formatCurrency(financeMetrics.totalOutflow), color: '#dc2626' },
          {
            label: 'Net Profit / Surplus',
            value: formatCurrency(financeMetrics.netProfit),
            color: financeMetrics.netProfit >= 0 ? '#255dce' : '#dc2626',
          },
        ],
        tables: [
          {
            title: 'Monthly Financial Summary',
            headers: ['Month', 'Sales', 'Other Income', 'Purchases', 'Expenses', 'Net'],
            numericCols: [1, 2, 3, 4, 5],
            rows: financeMetrics.monthlyRows.map((m) => [
              m.month,
              formatCurrency(m.sales),
              formatCurrency(m.income),
              formatCurrency(m.purchase),
              formatCurrency(m.expense),
              formatCurrency(m.sales + m.income - (m.purchase + m.expense)),
            ]),
          },
        ],
      });
      return;
    }

    if (activeTab === 'inventory') {
      printReportTable({
        title: meta.label,
        subtitle: `${inventoryMetrics.skuCount} SKUs`,
        kpis: [
          { label: 'Total Units', value: String(inventoryMetrics.totalUnits) },
          { label: 'Cost Valuation', value: formatCurrency(inventoryMetrics.costValue), color: '#255dce' },
          { label: 'Retail Value', value: formatCurrency(inventoryMetrics.retailValue), color: '#059669' },
          { label: 'Low / Out Stock', value: `${inventoryMetrics.lowStockCount} / ${inventoryMetrics.outOfStockCount}`, color: '#dc2626' },
        ],
        tables: [
          {
            headers: ['Product', 'Category', 'Qty', 'Cost Price', 'Selling Price', 'Stock Value'],
            numericCols: [2, 3, 4, 5],
            rows: filteredInventory.map((item) => {
              const qty = Number(item.itemCount) || 0;
              const cost = Number(item.perUnitPurchasePrice) || 0;
              const sell = Number(item.fixedSellingPrice ?? item.salesPrice) || 0;
              return [
                item.name,
                item.category?.name || 'Uncategorized',
                `${qty} ${item.unit || ''}`.trim(),
                formatCurrency(cost),
                formatCurrency(sell),
                formatCurrency(qty * cost),
              ];
            }),
          },
        ],
      });
      return;
    }

    if (activeTab === 'parties') {
      printReportTable({
        title: meta.label,
        subtitle: `${filteredParties.length} Parties`,
        kpis: [
          { label: 'Customer Receivable', value: formatCurrency(partyMetrics.customerReceivable), color: '#059669' },
          { label: 'Supplier Payable', value: formatCurrency(partyMetrics.supplierPayable), color: '#dc2626' },
        ],
        tables: [
          {
            headers: ['Type', 'Party Name', 'Phone', 'Given Total', 'Received Total', 'Net Balance'],
            numericCols: [3, 4, 5],
            rows: filteredParties.map((p) => [
              p.type,
              p.name,
              p.phone || '—',
              formatCurrency(p.givenTotal),
              formatCurrency(p.receivedTotal),
              formatCurrency(p.netBalance),
            ]),
          },
        ],
      });
      return;
    }

    printReportTable({
      title: meta.label,
      subtitle: dateSubtitle,
      kpis: [
        ...(capabilities.sales ? [{ label: 'Sales Revenue', value: formatCurrency(salesMetrics.totalAmount), color: '#059669' }] : []),
        ...(capabilities.purchase ? [{ label: 'Purchase Spend', value: formatCurrency(purchaseMetrics.totalAmount), color: '#d97706' }] : []),
        ...(capabilities.inventory ? [{ label: 'Inventory Value', value: formatCurrency(inventoryMetrics.costValue), color: '#255dce' }] : []),
        ...(capabilities.loan ? [{ label: 'Loan Outstanding', value: formatCurrency(operationsMetrics.loanOutstanding), color: '#dc2626' }] : []),
      ],
      tables: [
        {
          title: 'Business Snapshot',
          headers: ['Module', 'Records', 'Primary Metric'],
          numericCols: [1, 2],
          rows: [
            ...(capabilities.sales ? [['Sales Bills', salesMetrics.count, formatCurrency(salesMetrics.totalAmount)]] : []),
            ...(capabilities.purchase ? [['Purchase Bills', purchaseMetrics.count, formatCurrency(purchaseMetrics.totalAmount)]] : []),
            ...(capabilities.income ? [['Other Income', filteredIncomes.length, formatCurrency(financeMetrics.totalIncome)]] : []),
            ...(capabilities.expense ? [['Operating Expenses', filteredExpenses.length, formatCurrency(financeMetrics.totalExpense)]] : []),
            ...(capabilities.inventory ? [['Inventory SKUs', inventoryMetrics.skuCount, formatCurrency(inventoryMetrics.costValue)]] : []),
            ...(capabilities.customer ? [['Customer Receivables', partyMetrics.customerCount, formatCurrency(partyMetrics.customerReceivable)]] : []),
            ...(capabilities.supplier ? [['Supplier Payables', partyMetrics.supplierCount, formatCurrency(partyMetrics.supplierPayable)]] : []),
            ...(capabilities.loan ? [['Loans Outstanding', operationsMetrics.loanCount, formatCurrency(operationsMetrics.loanOutstanding)]] : []),
            ...(capabilities.rental ? [['Rentals Balance', operationsMetrics.rentalCount, formatCurrency(operationsMetrics.rentalDue)]] : []),
          ],
        },
      ],
    });
  };

  return (
    <div className="reports-layout-root">
      <Sidebar />
      <div className="reports-page-wrapper">
        <div className="reports-container">
          {/* Header */}
          <header className="reports-header">
            <div className="reports-header-left">
              <div className="reports-icon-badge" aria-hidden="true">
                <i className={`bi ${TAB_META[activeTab].icon}`} />
              </div>
              <div>
                <h1 className="reports-title">{TAB_META[activeTab].label}</h1>
                <p className="reports-subtitle">
                  {TAB_META[activeTab].description}
                  {dataset.fetchedAt
                    ? ` · Synced ${new Date(dataset.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="reports-header-actions">
              <button
                type="button"
                className="reports-btn"
                onClick={() => void loadReports(true)}
                disabled={loading}
              >
                <i className="bi bi-arrow-clockwise" />
                <span>{loading ? 'Loading...' : 'Refresh'}</span>
              </button>
              <button
                type="button"
                className="reports-btn is-emerald"
                onClick={handleExportCsv}
                disabled={loading}
              >
                <i className="bi bi-filetype-csv" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                className="reports-btn is-primary"
                onClick={handlePrint}
                disabled={loading}
              >
                <i className="bi bi-printer" />
                <span>Print / PDF</span>
              </button>
            </div>
          </header>

          {dataset.errors.length > 0 && (
            <div className="reports-warning-banner" role="status">
              <i className="bi bi-exclamation-circle-fill" />
              <span>Partial report notice: {dataset.errors.join(', ')}.</span>
            </div>
          )}

          {/* Clean Search & Filter Toolbar */}
          <section className="reports-filter-card" aria-label="Search and report filters">
            <form className="reports-toolbar-row" onSubmit={handleSearchSubmit}>
              <div className="reports-search-group">
                <div className="reports-input-wrap reports-search-input-wrap">
                  <i className="bi bi-search" />
                  <input
                    type="text"
                    className="reports-input has-icon"
                    placeholder="Search bill #, customer, supplier, product, remarks..."
                    value={searchInput}
                    onChange={(e) => handleSearchChange(e.target.value)}
                  />
                </div>
                <button type="submit" className="reports-btn is-primary">
                  <i className="bi bi-search" />
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  className="reports-btn"
                  onClick={handleResetFilters}
                  disabled={!hasActiveFilters}
                  title="Reset search and filters"
                >
                  <i className="bi bi-arrow-counterclockwise" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="reports-filter-controls">
                <select
                  className="reports-select"
                  aria-label="Date preset"
                  value={preset}
                  onChange={(e) => handlePresetClick(e.target.value as DatePreset)}
                >
                  {DATE_PRESETS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                  <option value="CUSTOM">Custom Dates</option>
                </select>

                <input
                  type="date"
                  className="reports-input"
                  aria-label="Start date"
                  value={startDate}
                  onChange={(e) => {
                    setPreset('CUSTOM');
                    setStartDate(e.target.value);
                  }}
                />
                <span className="reports-date-sep">to</span>
                <input
                  type="date"
                  className="reports-input"
                  aria-label="End date"
                  value={endDate}
                  onChange={(e) => {
                    setPreset('CUSTOM');
                    setEndDate(e.target.value);
                  }}
                />

                {(activeTab === 'sales' || activeTab === 'purchase') && (
                  <>
                    <select
                      className="reports-select"
                      value={paymentStatusFilter}
                      onChange={(e) => setPaymentStatusFilter(e.target.value)}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PAID">Paid</option>
                      <option value="PARTIAL">Partial</option>
                      <option value="DUE">Due</option>
                      <option value="PENDING">Pending</option>
                    </select>
                    <select
                      className="reports-select"
                      value={paymentModeFilter}
                      onChange={(e) => setPaymentModeFilter(e.target.value)}
                    >
                      <option value="ALL">All Modes</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="QR">QR / Online</option>
                      <option value="BANK">Bank Transfer</option>
                      <option value="CREDIT">Credit</option>
                    </select>
                  </>
                )}

                {activeTab === 'inventory' && (
                  <>
                    <select
                      className="reports-select"
                      value={stockFilter}
                      onChange={(e) => setStockFilter(e.target.value)}
                    >
                      <option value="ALL">All Stock</option>
                      <option value="IN_STOCK">Healthy Stock</option>
                      <option value="LOW">Low Stock Alert</option>
                      <option value="OUT">Out of Stock</option>
                    </select>
                    <select
                      className="reports-select"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="ALL">All Categories</option>
                      {inventoryCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {activeTab === 'parties' && (
                  <>
                    <select
                      className="reports-select"
                      value={partyTypeFilter}
                      onChange={(e) =>
                        setPartyTypeFilter(e.target.value as 'ALL' | 'CUSTOMER' | 'SUPPLIER')
                      }
                    >
                      <option value="ALL">All Parties</option>
                      {capabilities.customer && <option value="CUSTOMER">Customers Only</option>}
                      {capabilities.supplier && <option value="SUPPLIER">Suppliers Only</option>}
                    </select>
                    <select
                      className="reports-select"
                      value={partyBalanceFilter}
                      onChange={(e) =>
                        setPartyBalanceFilter(e.target.value as 'ALL' | 'DUE' | 'SETTLED')
                      }
                    >
                      <option value="ALL">All Balances</option>
                      <option value="DUE">With Balance</option>
                      <option value="SETTLED">Settled (0)</option>
                    </select>
                  </>
                )}

                {activeTab === 'operations' && (
                  <select
                    className="reports-select"
                    value={operationsSection}
                    onChange={(e) =>
                      setOperationsSection(
                        e.target.value as 'ALL' | 'LOAN' | 'RENTAL' | 'STAFF'
                      )
                    }
                  >
                    <option value="ALL">All Operations</option>
                    {capabilities.loan && <option value="LOAN">Loans Only</option>}
                    {capabilities.rental && <option value="RENTAL">Rentals Only</option>}
                    {capabilities.staff && <option value="STAFF">Staff Only</option>}
                  </select>
                )}
              </div>
            </form>
          </section>

          {!isTabAuthorized ? (
            <AccessDenied
              title="Permission Required"
              message="Your role does not have the required permissions to view this report."
            />
          ) : loading && !dataset.fetchedAt ? (
            <div className="reports-card">
              <div className="reports-empty">
                <i className="bi bi-arrow-repeat me-2" />
                Fetching live report data...
              </div>
            </div>
          ) : (
            <>
              {/* OVERVIEW TAB */}
              {activeTab === 'overview' && (
                <>
                  <div className="reports-kpi-grid">
                    {capabilities.sales && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/sales')}
                      >
                        <div className="reports-kpi-icon green">
                          <i className="bi bi-cash-coin" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Total Sales</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(salesMetrics.totalAmount)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {salesMetrics.count} bills · Tax {formatCurrency(salesMetrics.totalTax)}
                          </span>
                        </div>
                      </div>
                    )}

                    {capabilities.purchase && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/purchase')}
                      >
                        <div className="reports-kpi-icon amber">
                          <i className="bi bi-cart3" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Total Purchases</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(purchaseMetrics.totalAmount)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {purchaseMetrics.count} bills · {purchaseMetrics.uniqueSuppliers} suppliers
                          </span>
                        </div>
                      </div>
                    )}

                    {(capabilities.sales || capabilities.purchase || capabilities.income || capabilities.expense) && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/total-sale')}
                      >
                        <div className="reports-kpi-icon blue">
                          <i className="bi bi-bar-chart" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Net Surplus / P&amp;L</span>
                          <strong
                            className="reports-kpi-value"
                            style={{
                              color: financeMetrics.netProfit >= 0 ? '#059669' : '#dc2626',
                            }}
                          >
                            {formatCurrency(financeMetrics.netProfit)}
                          </strong>
                          <span className="reports-kpi-sub">
                            Rev {formatCurrency(financeMetrics.totalRevenue)} − Out{' '}
                            {formatCurrency(financeMetrics.totalOutflow)}
                          </span>
                        </div>
                      </div>
                    )}

                    {capabilities.inventory && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/inventory')}
                      >
                        <div className="reports-kpi-icon indigo">
                          <i className="bi bi-box-seam" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Inventory Valuation</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(inventoryMetrics.costValue)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {inventoryMetrics.skuCount} SKUs · {inventoryMetrics.lowStockCount} low stock
                          </span>
                        </div>
                      </div>
                    )}

                    {capabilities.customer && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/parties')}
                      >
                        <div className="reports-kpi-icon green">
                          <i className="bi bi-person-check" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Customer Receivables</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(partyMetrics.customerReceivable)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {partyMetrics.customerCount} customers
                          </span>
                        </div>
                      </div>
                    )}

                    {capabilities.supplier && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/parties')}
                      >
                        <div className="reports-kpi-icon red">
                          <i className="bi bi-truck" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Supplier Payables</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(partyMetrics.supplierPayable)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {partyMetrics.supplierCount} suppliers
                          </span>
                        </div>
                      </div>
                    )}

                    {capabilities.loan && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/operations')}
                      >
                        <div className="reports-kpi-icon slate">
                          <i className="bi bi-bank" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Loan Outstanding</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(operationsMetrics.loanOutstanding)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {operationsMetrics.loanCount} loan accounts
                          </span>
                        </div>
                      </div>
                    )}

                    {capabilities.rental && (
                      <div
                        className="reports-kpi-card is-clickable"
                        onClick={() => navigate('/reports/operations')}
                      >
                        <div className="reports-kpi-icon amber">
                          <i className="bi bi-calendar2-check" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Rental Balance Due</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(operationsMetrics.rentalDue)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {operationsMetrics.rentalCount} rental items
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="reports-split-grid">
                    {capabilities.sales && (
                      <section className="reports-card">
                        <div className="reports-card-header">
                          <h3 className="reports-card-title">
                            <i className="bi bi-award text-primary" /> Top Selling Products
                          </h3>
                          <span className="reports-card-meta">{dateSubtitle}</span>
                        </div>
                        {salesMetrics.topProducts.length === 0 ? (
                          <div className="reports-empty">No sales data in selected period.</div>
                        ) : (
                          <div className="reports-bar-list">
                            {salesMetrics.topProducts.map((item) => {
                              const pct =
                                salesMetrics.totalAmount > 0
                                  ? Math.min(100, (item.revenue / salesMetrics.totalAmount) * 100)
                                  : 0;
                              return (
                                <div key={item.name} className="reports-bar-item">
                                  <div className="reports-bar-row">
                                    <span>
                                      {item.name}{' '}
                                      <small style={{ color: '#64748b' }}>({item.qty} sold)</small>
                                    </span>
                                    <span>{formatCurrency(item.revenue)}</span>
                                  </div>
                                  <div className="reports-bar-track">
                                    <div
                                      className="reports-bar-fill"
                                      style={{ width: `${Math.max(4, pct)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    )}

                    {(capabilities.sales || capabilities.purchase || capabilities.cashbook) && (
                      <section className="reports-card">
                        <div className="reports-card-header">
                          <h3 className="reports-card-title">
                            <i className="bi bi-credit-card text-primary" /> Finance &amp; Cash Summary
                          </h3>
                          <span className="reports-card-meta">{dateSubtitle}</span>
                        </div>
                        <div className="reports-table-wrap">
                          <table className="reports-table" style={{ minWidth: 0 }}>
                            <tbody>
                              {capabilities.sales && (
                                <tr>
                                  <td>Sales Revenue</td>
                                  <td className="text-end fw-bold" style={{ color: '#059669' }}>
                                    {formatCurrency(salesMetrics.totalAmount)}
                                  </td>
                                </tr>
                              )}
                              {capabilities.income && (
                                <tr>
                                  <td>Other Income ({filteredIncomes.length})</td>
                                  <td className="text-end fw-bold" style={{ color: '#059669' }}>
                                    {formatCurrency(financeMetrics.totalIncome)}
                                  </td>
                                </tr>
                              )}
                              {capabilities.purchase && (
                                <tr>
                                  <td>Purchase Spend ({purchaseMetrics.count})</td>
                                  <td className="text-end fw-bold" style={{ color: '#d97706' }}>
                                    {formatCurrency(purchaseMetrics.totalAmount)}
                                  </td>
                                </tr>
                              )}
                              {capabilities.expense && (
                                <tr>
                                  <td>Operating Expenses ({filteredExpenses.length})</td>
                                  <td className="text-end fw-bold" style={{ color: '#dc2626' }}>
                                    {formatCurrency(financeMetrics.totalExpense)}
                                  </td>
                                </tr>
                              )}
                              {capabilities.cashbook && (
                                <tr>
                                  <td>Cashbook Net Flow ({filteredCashbook.length})</td>
                                  <td className="text-end fw-bold" style={{ color: '#255dce' }}>
                                    {formatCurrency(financeMetrics.cashNet)}
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}
                  </div>
                </>
              )}

              {/* SALES REPORT */}
              {activeTab === 'sales' && (
                <>
                  <div className="reports-kpi-grid">
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon blue">
                        <i className="bi bi-receipt" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Sales Bills</span>
                        <strong className="reports-kpi-value">{salesMetrics.count}</strong>
                        <span className="reports-kpi-sub">{salesMetrics.totalQty} units sold</span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon green">
                        <i className="bi bi-currency-dollar" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Total Sales</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(salesMetrics.totalAmount)}
                        </strong>
                        <span className="reports-kpi-sub">
                          Tax/VAT: {formatCurrency(salesMetrics.totalTax)}
                        </span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon indigo">
                        <i className="bi bi-check2-circle" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Paid Bills</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(salesMetrics.paidAmount)}
                        </strong>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon red">
                        <i className="bi bi-clock-history" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Due / Unpaid</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(salesMetrics.dueAmount)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <section className="reports-card">
                    <div className="reports-card-header">
                      <h3 className="reports-card-title">Sales Bills Register</h3>
                      <span className="reports-card-meta">
                        Showing {filteredSales.length} bills · {dateSubtitle}
                      </span>
                    </div>
                    <div className="reports-table-wrap">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Bill #</th>
                            <th>Date</th>
                            <th>Customer</th>
                            <th>Product</th>
                            <th className="text-end">Qty</th>
                            <th className="text-end">Rate</th>
                            <th className="text-end">Tax/VAT</th>
                            <th>Mode</th>
                            <th>Status</th>
                            <th className="text-end">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredSales.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="reports-empty">
                                No sales bills match your filters.
                              </td>
                            </tr>
                          ) : (
                            filteredSales.map((bill, idx) => {
                              const st = (bill.paymentStatus || 'PAID').toUpperCase();
                              const tax =
                                (Number(bill.taxAmount) || 0) + (Number(bill.vatAmount) || 0);
                              return (
                                <tr key={bill.id || idx}>
                                  <td className="fw-semibold">{bill.billNumber || `#${bill.id}`}</td>
                                  <td>{formatDate(bill.billDate || bill.createdAt || '') || '—'}</td>
                                  <td>{bill.customerName || 'Walk-In Customer'}</td>
                                  <td>{bill.productName || '—'}</td>
                                  <td className="text-end">{bill.quantity || 0}</td>
                                  <td className="text-end">
                                    {formatCurrency(Number(bill.unitPrice) || 0)}
                                  </td>
                                  <td className="text-end">{formatCurrency(tax)}</td>
                                  <td>
                                    <span className="reports-badge blue">
                                      {bill.paymentMode || 'CASH'}
                                    </span>
                                  </td>
                                  <td>
                                    <span
                                      className={`reports-badge ${
                                        st === 'PAID'
                                          ? 'green'
                                          : st === 'PARTIAL'
                                          ? 'amber'
                                          : 'red'
                                      }`}
                                    >
                                      {st}
                                    </span>
                                  </td>
                                  <td className="text-end fw-bold">
                                    {formatCurrency(Number(bill.amount) || 0)}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                        {filteredSales.length > 0 && (
                          <tfoot>
                            <tr>
                              <td colSpan={4}>Total ({filteredSales.length} bills)</td>
                              <td className="text-end">{salesMetrics.totalQty}</td>
                              <td />
                              <td className="text-end">{formatCurrency(salesMetrics.totalTax)}</td>
                              <td colSpan={2} />
                              <td className="text-end">{formatCurrency(salesMetrics.totalAmount)}</td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </section>
                </>
              )}

              {/* PURCHASE REPORT */}
              {activeTab === 'purchase' && (
                <>
                  <div className="reports-kpi-grid">
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon blue">
                        <i className="bi bi-cart-check" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Purchase Bills</span>
                        <strong className="reports-kpi-value">{purchaseMetrics.count}</strong>
                        <span className="reports-kpi-sub">
                          {purchaseMetrics.uniqueSuppliers} unique suppliers
                        </span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon amber">
                        <i className="bi bi-bag-check" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Total Purchase Spend</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(purchaseMetrics.totalAmount)}
                        </strong>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon green">
                        <i className="bi bi-check2-circle" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Paid</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(purchaseMetrics.paidAmount)}
                        </strong>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon red">
                        <i className="bi bi-exclamation-circle" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Unpaid / Credit</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(purchaseMetrics.unpaidAmount)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <section className="reports-card">
                    <div className="reports-card-header">
                      <h3 className="reports-card-title">Purchase Bills Register</h3>
                      <span className="reports-card-meta">
                        Showing {filteredPurchases.length} bills · {dateSubtitle}
                      </span>
                    </div>
                    <div className="reports-table-wrap">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Purchase #</th>
                            <th>Date</th>
                            <th>Supplier</th>
                            <th>Item</th>
                            <th>Mode</th>
                            <th>Status</th>
                            <th>Remarks</th>
                            <th className="text-end">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPurchases.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="reports-empty">
                                No purchase bills match your filters.
                              </td>
                            </tr>
                          ) : (
                            filteredPurchases.map((p, idx) => {
                              const st = (p.paymentStatus || 'PAID').toUpperCase();
                              return (
                                <tr key={p.id || idx}>
                                  <td className="fw-semibold">{p.purchaseNo || `#${p.id}`}</td>
                                  <td>{formatDate(p.date || p.createdAt || '') || '—'}</td>
                                  <td>{p.supplierName || 'Walk-In Supplier'}</td>
                                  <td>{p.item?.name || '—'}</td>
                                  <td>
                                    <span className="reports-badge blue">
                                      {p.paymentMode || 'CASH'}
                                    </span>
                                  </td>
                                  <td>
                                    <span
                                      className={`reports-badge ${
                                        st === 'PAID'
                                          ? 'green'
                                          : st === 'PARTIAL'
                                          ? 'amber'
                                          : 'red'
                                      }`}
                                    >
                                      {st}
                                    </span>
                                  </td>
                                  <td>{p.remarks || '—'}</td>
                                  <td className="text-end fw-bold">
                                    {formatCurrency(Number(p.amount) || 0)}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                        {filteredPurchases.length > 0 && (
                          <tfoot>
                            <tr>
                              <td colSpan={7}>Total ({filteredPurchases.length} bills)</td>
                              <td className="text-end">
                                {formatCurrency(purchaseMetrics.totalAmount)}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </section>
                </>
              )}

              {/* TOTAL SALE & P&L REPORT */}
              {activeTab === 'total-sale' && (
                <>
                  <div className="reports-kpi-grid">
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon green">
                        <i className="bi bi-graph-up-arrow" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Total Inflow</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(financeMetrics.totalRevenue)}
                        </strong>
                        <span className="reports-kpi-sub">
                          Sales {formatCurrency(salesMetrics.totalAmount)} + Income{' '}
                          {formatCurrency(financeMetrics.totalIncome)}
                        </span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon red">
                        <i className="bi bi-graph-down-arrow" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Total Outflow</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(financeMetrics.totalOutflow)}
                        </strong>
                        <span className="reports-kpi-sub">
                          Purchase {formatCurrency(purchaseMetrics.totalAmount)} + Exp{' '}
                          {formatCurrency(financeMetrics.totalExpense)}
                        </span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon blue">
                        <i className="bi bi-wallet2" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Net Surplus / Profit</span>
                        <strong
                          className="reports-kpi-value"
                          style={{
                            color: financeMetrics.netProfit >= 0 ? '#059669' : '#dc2626',
                          }}
                        >
                          {formatCurrency(financeMetrics.netProfit)}
                        </strong>
                      </div>
                    </div>
                    {capabilities.cashbook && (
                      <div className="reports-kpi-card">
                        <div className="reports-kpi-icon indigo">
                          <i className="bi bi-journal-bookmark" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Cashbook Net Flow</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(financeMetrics.cashNet)}
                          </strong>
                          <span className="reports-kpi-sub">
                            In {formatCurrency(financeMetrics.cashIn)} / Out{' '}
                            {formatCurrency(financeMetrics.cashOut)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <section className="reports-card">
                    <div className="reports-card-header">
                      <h3 className="reports-card-title">Monthly Sales, Finance &amp; Net Breakdown</h3>
                      <span className="reports-card-meta">{dateSubtitle}</span>
                    </div>
                    <div className="reports-table-wrap">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Month</th>
                            <th className="text-end">Sales Revenue</th>
                            <th className="text-end">Other Income</th>
                            <th className="text-end">Purchases</th>
                            <th className="text-end">Operating Expenses</th>
                            <th className="text-end">Net Surplus</th>
                          </tr>
                        </thead>
                        <tbody>
                          {financeMetrics.monthlyRows.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="reports-empty">
                                No transactions recorded for this period.
                              </td>
                            </tr>
                          ) : (
                            financeMetrics.monthlyRows.map((m) => {
                              const net = m.sales + m.income - (m.purchase + m.expense);
                              return (
                                <tr key={m.month}>
                                  <td className="fw-semibold">{m.month}</td>
                                  <td className="text-end">{formatCurrency(m.sales)}</td>
                                  <td className="text-end">{formatCurrency(m.income)}</td>
                                  <td className="text-end">{formatCurrency(m.purchase)}</td>
                                  <td className="text-end">{formatCurrency(m.expense)}</td>
                                  <td
                                    className="text-end fw-bold"
                                    style={{ color: net >= 0 ? '#059669' : '#dc2626' }}
                                  >
                                    {formatCurrency(net)}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className="reports-card">
                    <div className="reports-card-header">
                      <h3 className="reports-card-title">Combined Revenue &amp; Expense Ledger</h3>
                      <span className="reports-card-meta">{financeMetrics.ledger.length} entries</span>
                    </div>
                    <div className="reports-table-wrap">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Type</th>
                            <th>Ref #</th>
                            <th>Party / Category</th>
                            <th>Details</th>
                            <th className="text-end">Inflow (+)</th>
                            <th className="text-end">Outflow (−)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {financeMetrics.ledger.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="reports-empty">
                                No ledger entries in this period.
                              </td>
                            </tr>
                          ) : (
                            financeMetrics.ledger.slice(0, 150).map((row) => (
                              <tr key={row.id}>
                                <td>{formatDate(row.date) || row.date || '—'}</td>
                                <td>
                                  <span
                                    className={`reports-badge ${
                                      row.type === 'SALES' || row.type === 'INCOME'
                                        ? 'green'
                                        : 'red'
                                    }`}
                                  >
                                    {row.type}
                                  </span>
                                </td>
                                <td className="fw-semibold">{row.ref}</td>
                                <td>{row.party}</td>
                                <td>{row.detail}</td>
                                <td className="text-end" style={{ color: '#059669' }}>
                                  {row.inflow > 0 ? formatCurrency(row.inflow) : '—'}
                                </td>
                                <td className="text-end" style={{ color: '#dc2626' }}>
                                  {row.outflow > 0 ? formatCurrency(row.outflow) : '—'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}

              {/* INVENTORY REPORT */}
              {activeTab === 'inventory' && (
                <>
                  <div className="reports-kpi-grid">
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon blue">
                        <i className="bi bi-boxes" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Products / SKUs</span>
                        <strong className="reports-kpi-value">{inventoryMetrics.skuCount}</strong>
                        <span className="reports-kpi-sub">
                          {inventoryMetrics.totalUnits} total units
                        </span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon indigo">
                        <i className="bi bi-wallet" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Stock Value (Cost)</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(inventoryMetrics.costValue)}
                        </strong>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon green">
                        <i className="bi bi-tags" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Retail Value</span>
                        <strong className="reports-kpi-value">
                          {formatCurrency(inventoryMetrics.retailValue)}
                        </strong>
                        <span className="reports-kpi-sub">
                          Est. Margin: {formatCurrency(inventoryMetrics.potentialMargin)}
                        </span>
                      </div>
                    </div>
                    <div className="reports-kpi-card">
                      <div className="reports-kpi-icon red">
                        <i className="bi bi-exclamation-triangle" />
                      </div>
                      <div className="reports-kpi-body">
                        <span className="reports-kpi-label">Stock Alerts</span>
                        <strong className="reports-kpi-value">
                          {inventoryMetrics.lowStockCount + inventoryMetrics.outOfStockCount}
                        </strong>
                        <span className="reports-kpi-sub">
                          {inventoryMetrics.lowStockCount} low · {inventoryMetrics.outOfStockCount} out
                        </span>
                      </div>
                    </div>
                  </div>

                  <section className="reports-card">
                    <div className="reports-card-header">
                      <h3 className="reports-card-title">Inventory Valuation &amp; Stock Health</h3>
                      <span className="reports-card-meta">{filteredInventory.length} items</span>
                    </div>
                    <div className="reports-table-wrap">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Category</th>
                            <th className="text-end">Stock Qty</th>
                            <th className="text-end">Cost Price</th>
                            <th className="text-end">Selling Price</th>
                            <th className="text-end">Cost Value</th>
                            <th className="text-end">Retail Value</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredInventory.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="reports-empty">
                                No inventory products match your filters.
                              </td>
                            </tr>
                          ) : (
                            filteredInventory.map((item) => {
                              const qty = Number(item.itemCount) || 0;
                              const cost = Number(item.perUnitPurchasePrice) || 0;
                              const sell = Number(item.fixedSellingPrice ?? item.salesPrice) || 0;
                              const alertAt = Number(item.lowStockAlert) || 0;
                              const isOut = qty <= 0;
                              const isLow = qty > 0 && alertAt > 0 && qty <= alertAt;

                              return (
                                <tr key={item.id}>
                                  <td className="fw-semibold">{item.name}</td>
                                  <td>{item.category?.name || 'Uncategorized'}</td>
                                  <td className="text-end">
                                    {qty} {item.unit || ''}
                                  </td>
                                  <td className="text-end">{formatCurrency(cost)}</td>
                                  <td className="text-end">{formatCurrency(sell)}</td>
                                  <td className="text-end">{formatCurrency(qty * cost)}</td>
                                  <td className="text-end fw-bold">{formatCurrency(qty * sell)}</td>
                                  <td>
                                    <span
                                      className={`reports-badge ${
                                        isOut ? 'red' : isLow ? 'amber' : 'green'
                                      }`}
                                    >
                                      {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                        {filteredInventory.length > 0 && (
                          <tfoot>
                            <tr>
                              <td colSpan={2}>Total ({filteredInventory.length} items)</td>
                              <td className="text-end">{inventoryMetrics.totalUnits}</td>
                              <td colSpan={2} />
                              <td className="text-end">{formatCurrency(inventoryMetrics.costValue)}</td>
                              <td className="text-end">{formatCurrency(inventoryMetrics.retailValue)}</td>
                              <td />
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </section>
                </>
              )}

              {/* PARTIES REPORT */}
              {activeTab === 'parties' && (
                <>
                  <div className="reports-kpi-grid">
                    {capabilities.customer && (
                      <div className="reports-kpi-card">
                        <div className="reports-kpi-icon green">
                          <i className="bi bi-arrow-down-left-circle" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Customer Receivable</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(partyMetrics.customerReceivable)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {partyMetrics.customerCount} customers · Advance{' '}
                            {formatCurrency(partyMetrics.customerAdvance)}
                          </span>
                        </div>
                      </div>
                    )}
                    {capabilities.supplier && (
                      <div className="reports-kpi-card">
                        <div className="reports-kpi-icon red">
                          <i className="bi bi-arrow-up-right-circle" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Supplier Payable</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(partyMetrics.supplierPayable)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {partyMetrics.supplierCount} suppliers · Advance{' '}
                            {formatCurrency(partyMetrics.supplierAdvance)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  <section className="reports-card">
                    <div className="reports-card-header">
                      <h3 className="reports-card-title">Customer &amp; Supplier Balance Sheet</h3>
                      <span className="reports-card-meta">{filteredParties.length} accounts</span>
                    </div>
                    <div className="reports-table-wrap">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>Name</th>
                            <th>Phone</th>
                            <th>Company</th>
                            <th className="text-end">Total Given</th>
                            <th className="text-end">Total Received</th>
                            <th className="text-end">Net Balance</th>
                            <th>Direction</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredParties.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="reports-empty">
                                No parties match your filters.
                              </td>
                            </tr>
                          ) : (
                            filteredParties.map((party) => {
                              const isCust = party.type === 'CUSTOMER';
                              const bal = party.netBalance;
                              const badgeLabel =
                                Math.abs(bal) <= 0.001
                                  ? 'Settled'
                                  : isCust
                                  ? bal > 0
                                    ? 'Receivable'
                                    : 'Advance'
                                  : bal > 0
                                  ? 'Payable'
                                  : 'Advance';
                              const badgeTone =
                                Math.abs(bal) <= 0.001
                                  ? 'slate'
                                  : isCust && bal > 0
                                  ? 'green'
                                  : !isCust && bal > 0
                                  ? 'red'
                                  : 'amber';
                              return (
                                <tr key={`${party.type}-${party.id}`}>
                                  <td>
                                    <span className={`reports-badge ${isCust ? 'blue' : 'indigo'}`}>
                                      {party.type}
                                    </span>
                                  </td>
                                  <td className="fw-semibold">{party.name}</td>
                                  <td>{party.phone || '—'}</td>
                                  <td>{party.company || '—'}</td>
                                  <td className="text-end">{formatCurrency(party.givenTotal)}</td>
                                  <td className="text-end">{formatCurrency(party.receivedTotal)}</td>
                                  <td className="text-end fw-bold">
                                    {formatCurrency(Math.abs(bal))}
                                  </td>
                                  <td>
                                    <span className={`reports-badge ${badgeTone}`}>
                                      {badgeLabel}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}

              {/* OPERATIONS REPORT (LOANS, RENTALS, STAFF) */}
              {activeTab === 'operations' && (
                <>
                  <div className="reports-kpi-grid">
                    {capabilities.loan && (
                      <div className="reports-kpi-card">
                        <div className="reports-kpi-icon blue">
                          <i className="bi bi-bank" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Loans Outstanding</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(operationsMetrics.loanOutstanding)}
                          </strong>
                          <span className="reports-kpi-sub">
                            Borrowed {formatCurrency(operationsMetrics.loanPrincipal)} · Repaid{' '}
                            {formatCurrency(operationsMetrics.loanRepaid)}
                          </span>
                        </div>
                      </div>
                    )}
                    {capabilities.rental && (
                      <div className="reports-kpi-card">
                        <div className="reports-kpi-icon amber">
                          <i className="bi bi-box-seam" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Rental Balance Due</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(operationsMetrics.rentalDue)}
                          </strong>
                          <span className="reports-kpi-sub">
                            Total {formatCurrency(operationsMetrics.rentalTotal)} · Paid{' '}
                            {formatCurrency(operationsMetrics.rentalPaid)}
                          </span>
                        </div>
                      </div>
                    )}
                    {capabilities.staff && (
                      <div className="reports-kpi-card">
                        <div className="reports-kpi-icon green">
                          <i className="bi bi-person-workspace" />
                        </div>
                        <div className="reports-kpi-body">
                          <span className="reports-kpi-label">Active Staff &amp; Payroll</span>
                          <strong className="reports-kpi-value">
                            {formatCurrency(operationsMetrics.staffMonthlyPayroll)}
                          </strong>
                          <span className="reports-kpi-sub">
                            {operationsMetrics.staffCount} staff members
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {capabilities.loan &&
                    (operationsSection === 'ALL' || operationsSection === 'LOAN') && (
                      <section className="reports-card">
                        <div className="reports-card-header">
                          <h3 className="reports-card-title">Loan Portfolio Report</h3>
                          <span className="reports-card-meta">{filteredLoans.length} loans</span>
                        </div>
                        <div className="reports-table-wrap">
                          <table className="reports-table">
                            <thead>
                              <tr>
                                <th>Loan #</th>
                                <th>Lender</th>
                                <th>Repayment Plan</th>
                                <th className="text-end">Principal</th>
                                <th className="text-end">EMI / Terms</th>
                                <th className="text-end">Repaid</th>
                                <th className="text-end">Outstanding</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredLoans.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="reports-empty">
                                    No loan records match your filters.
                                  </td>
                                </tr>
                              ) : (
                                filteredLoans.map((l) => (
                                  <tr key={l.id}>
                                    <td className="fw-semibold">{l.loanNumber}</td>
                                    <td>{l.lenderName}</td>
                                    <td>{getInterestTypeLabel(l.interestType)}</td>
                                    <td className="text-end">
                                      {formatCurrency(Number(l.principalAmount) || 0)}
                                    </td>
                                    <td className="text-end">
                                      {isFlexibleLoanType(l.interestType)
                                        ? 'Pay Anytime'
                                        : formatCurrency(Number(l.monthlyEmi) || 0)}
                                    </td>
                                    <td className="text-end" style={{ color: '#059669' }}>
                                      {formatCurrency(Number(l.totalPaid) || 0)}
                                    </td>
                                    <td className="text-end fw-bold" style={{ color: '#dc2626' }}>
                                      {formatCurrency(Number(l.remainingBalance) || 0)}
                                    </td>
                                    <td>
                                      <span
                                        className={`reports-badge ${
                                          l.status === 'CLOSED' ? 'green' : 'blue'
                                        }`}
                                      >
                                        {l.status}
                                      </span>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}

                  {capabilities.rental &&
                    (operationsSection === 'ALL' || operationsSection === 'RENTAL') && (
                      <section className="reports-card">
                        <div className="reports-card-header">
                          <h3 className="reports-card-title">Rental Agreements Report</h3>
                          <span className="reports-card-meta">{filteredRentals.length} rentals</span>
                        </div>
                        <div className="reports-table-wrap">
                          <table className="reports-table">
                            <thead>
                              <tr>
                                <th>Item</th>
                                <th>Direction</th>
                                <th>Phone</th>
                                <th>Period</th>
                                <th className="text-end">Total Amount</th>
                                <th className="text-end">Paid</th>
                                <th className="text-end">Balance Due</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredRentals.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="reports-empty">
                                    No rental records match your filters.
                                  </td>
                                </tr>
                              ) : (
                                filteredRentals.map((r) => (
                                  <tr key={r.id}>
                                    <td className="fw-semibold">{r.itemName}</td>
                                    <td>
                                      <span
                                        className={`reports-badge ${
                                          r.direction === 'OUT' ? 'blue' : 'amber'
                                        }`}
                                      >
                                        {r.direction === 'OUT' ? 'Rental Out' : 'Rental In'}
                                      </span>
                                    </td>
                                    <td>{r.phone || '—'}</td>
                                    <td>{r.period}</td>
                                    <td className="text-end">{formatCurrency(r.rentalAmount)}</td>
                                    <td className="text-end" style={{ color: '#059669' }}>
                                      {formatCurrency(r.paidAmount)}
                                    </td>
                                    <td className="text-end fw-bold" style={{ color: '#dc2626' }}>
                                      {formatCurrency(r.remainingBalance)}
                                    </td>
                                    <td>
                                      <span
                                        className={`reports-badge ${
                                          r.isFullyPaid ? 'green' : 'amber'
                                        }`}
                                      >
                                        {r.isFullyPaid ? 'Settled' : 'Active'}
                                      </span>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}

                  {capabilities.staff &&
                    (operationsSection === 'ALL' || operationsSection === 'STAFF') && (
                      <section className="reports-card">
                        <div className="reports-card-header">
                          <h3 className="reports-card-title">Staff &amp; Payroll Summary</h3>
                          <span className="reports-card-meta">{filteredStaff.length} staff</span>
                        </div>
                        <div className="reports-table-wrap">
                          <table className="reports-table">
                            <thead>
                              <tr>
                                <th>Name</th>
                                <th>Phone</th>
                                <th>Address</th>
                                <th>Salary Cycle</th>
                                <th className="text-end">Salary Amount</th>
                                <th className="text-end">Attendance Logs</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredStaff.length === 0 ? (
                                <tr>
                                  <td colSpan={6} className="reports-empty">
                                    No staff members found.
                                  </td>
                                </tr>
                              ) : (
                                filteredStaff.map((s) => {
                                  const latestSal = s.salaryResponses?.[0];
                                  return (
                                    <tr key={s.id}>
                                      <td className="fw-semibold">{s.name}</td>
                                      <td>{s.phone || '—'}</td>
                                      <td>{s.address || '—'}</td>
                                      <td>{latestSal?.salaryType || 'Monthly'}</td>
                                      <td className="text-end fw-bold">
                                        {formatCurrency(Number(latestSal?.amount) || 0)}
                                      </td>
                                      <td className="text-end">
                                        {s.staffAttendanceEntities?.length ?? 0}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
