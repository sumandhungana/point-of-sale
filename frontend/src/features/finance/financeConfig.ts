import type { FinanceKind } from '@/features/services/financeService';

export interface FinanceConfig {
    kind: FinanceKind;
    title: string;
    singular: string;
    icon: string;
    emptyIcon: string;
    listPath: string;
    addPath: string;
    /** Permission module code, e.g. "income" -> income:list / income:create ... */
    module: string;
    /** Category types (as the backend may spell them) offered in the form. */
    categoryTypes: string[];
    partyLabel: string;
}

export const FINANCE_CONFIG: Record<FinanceKind, FinanceConfig> = {
    income: {
        kind: 'income',
        title: 'Income',
        singular: 'Income',
        icon: 'bi-arrow-down-circle',
        emptyIcon: '💰',
        listPath: '/bills/income',
        addPath: '/bills/income/add',
        module: 'income',
        categoryTypes: ['INCOME'],
        partyLabel: 'Received From',
    },
    expense: {
        kind: 'expense',
        title: 'Expenses',
        singular: 'Expense',
        icon: 'bi-arrow-up-circle',
        emptyIcon: '🧾',
        listPath: '/bills/expenses',
        addPath: '/bills/expenses/add',
        module: 'expense',
        categoryTypes: ['EXPENSE', 'EXPENSES'],
        partyLabel: 'Paid To',
    },
    cashbook: {
        kind: 'cashbook',
        title: 'Cashbook',
        singular: 'Cashbook Entry',
        icon: 'bi-journal-text',
        emptyIcon: '📒',
        listPath: '/bills/cashbook',
        addPath: '/bills/cashbook/add',
        module: 'cashbook',
        categoryTypes: ['CASHBOOK'],
        partyLabel: 'Party',
    },
};

/** yyyy-mm-dd in local time (what <input type="date"> expects). */
export const todayIso = (): string => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
