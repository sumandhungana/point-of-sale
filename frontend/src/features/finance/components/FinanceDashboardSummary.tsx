import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FinanceEntry, paymentModeLabel } from '@/features/services/financeService';
import { useAppSettings } from '@/context/AppSettingsContext';
import '@/styles/FinanceSummary.css';

type Period = 'month' | 'year' | 'all';

interface Props {
    incomes: FinanceEntry[];
    expenses: FinanceEntry[];
    /** Pass null when the user cannot see the cashbook. */
    cashbook: FinanceEntry[] | null;
    showIncome: boolean;
    showExpense: boolean;
}

/** entryDate is yyyy-mm-dd; parse as a local date. */
const toDate = (e: FinanceEntry): Date => {
    const [y, m, d] = (e.entryDate || '').split('-').map(Number);
    return y ? new Date(y, (m || 1) - 1, d || 1) : new Date(0);
};

const periodStart = (period: Period): Date | null => {
    const now = new Date();
    if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
    if (period === 'year') return new Date(now.getFullYear(), 0, 1);
    return null;
};

const sum = (list: FinanceEntry[]) => list.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);

const pctChange = (current: number, previous: number): number | null => {
    if (previous <= 0) return null;
    return Math.round(((current - previous) / previous) * 100);
};

const PERIOD_LABEL: Record<Period, string> = { month: 'This Month', year: 'This Year', all: 'All Time' };

export const FinanceDashboardSummary: React.FC<Props> = ({ incomes, expenses, cashbook, showIncome, showExpense }) => {
    const { formatCurrency, formatDate, formatNumber } = useAppSettings();
    const navigate = useNavigate();
    const [period, setPeriod] = useState<Period>('month');

    const data = useMemo(() => {
        const start = periodStart(period);
        const inPeriod = (list: FinanceEntry[]) => (start ? list.filter((e) => toDate(e) >= start) : list);
        const inc = inPeriod(incomes);
        const exp = inPeriod(expenses);
        const incomeTotal = sum(inc);
        const expenseTotal = sum(exp);

        // Previous comparable period (last month / last year) for the trend badge.
        let prevIncome = 0;
        let prevExpense = 0;
        if (period !== 'all') {
            const now = new Date();
            const prevStart =
                period === 'month'
                    ? new Date(now.getFullYear(), now.getMonth() - 1, 1)
                    : new Date(now.getFullYear() - 1, 0, 1);
            const prevEnd = start as Date;
            const inPrev = (list: FinanceEntry[]) => list.filter((e) => toDate(e) >= prevStart && toDate(e) < prevEnd);
            prevIncome = sum(inPrev(incomes));
            prevExpense = sum(inPrev(expenses));
        }

        // Last 6 months, oldest first.
        const now = new Date();
        const months = Array.from({ length: 6 }, (_, i) => {
            const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
            const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
            const between = (e: FinanceEntry) => toDate(e) >= d && toDate(e) < next;
            return {
                key: `${d.getFullYear()}-${d.getMonth()}`,
                label: d.toLocaleString(undefined, { month: 'short' }),
                income: sum(incomes.filter(between)),
                expense: sum(expenses.filter(between)),
            };
        });
        const maxMonth = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)));

        // Top expense categories in the period.
        const byCategory = new Map<string, number>();
        exp.forEach((e) => {
            const name = e.categoryName || 'Uncategorized';
            byCategory.set(name, (byCategory.get(name) || 0) + (Number(e.amount) || 0));
        });
        const topCategories = [...byCategory.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, amount]) => ({ name, amount, pct: expenseTotal > 0 ? (amount / expenseTotal) * 100 : 0 }));

        const recent = [...incomes.map((e) => ({ ...e, kind: 'income' as const })), ...expenses.map((e) => ({ ...e, kind: 'expense' as const }))]
            .sort((a, b) => toDate(b).getTime() - toDate(a).getTime() || (b.createdAt || '').localeCompare(a.createdAt || ''))
            .slice(0, 6);

        const cashBalance = cashbook
            ? cashbook.reduce((acc, e) => acc + (e.direction === 'IN' ? 1 : -1) * (Number(e.amount) || 0), 0)
            : null;

        return {
            incomeTotal,
            expenseTotal,
            net: incomeTotal - expenseTotal,
            incomeCount: inc.length,
            expenseCount: exp.length,
            incomeTrend: pctChange(incomeTotal, prevIncome),
            expenseTrend: pctChange(expenseTotal, prevExpense),
            months,
            maxMonth,
            topCategories,
            recent,
            cashBalance,
        };
    }, [incomes, expenses, cashbook, period]);

    const trendBadge = (value: number | null, goodWhenUp: boolean) => {
        if (value === null || period === 'all') return null;
        const up = value >= 0;
        const good = up === goodWhenUp;
        return (
            <span className={`fin-sum-trend ${good ? 'good' : 'bad'}`} title={`vs ${period === 'month' ? 'last month' : 'last year'}`}>
                <i className={`bi ${up ? 'bi-arrow-up-right' : 'bi-arrow-down-right'}`} />
                {Math.abs(value)}%
            </span>
        );
    };

    const margin = data.incomeTotal > 0 ? Math.round((data.net / data.incomeTotal) * 100) : null;

    return (
        <section className="fin-sum">
            <div className="fin-sum-header">
                <div>
                    <h3 className="fin-sum-title">
                        <i className="bi bi-graph-up-arrow" />
                        Income &amp; Expense Summary
                    </h3>
                    <p className="fin-sum-sub">Money in and out, from the Income and Expenses books</p>
                </div>
                <div className="fin-sum-periods" role="tablist">
                    {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
                        <button
                            key={p}
                            type="button"
                            role="tab"
                            aria-selected={period === p}
                            className={`fin-sum-period ${period === p ? 'active' : ''}`}
                            onClick={() => setPeriod(p)}
                        >
                            {PERIOD_LABEL[p]}
                        </button>
                    ))}
                </div>
            </div>

            <div className="fin-sum-cards">
                {showIncome && (
                    <button type="button" className="fin-sum-card income" onClick={() => navigate('/bills/income')}>
                        <div className="fin-sum-card-top">
                            <span className="fin-sum-card-icon"><i className="bi bi-arrow-down-circle" /></span>
                            {trendBadge(data.incomeTrend, true)}
                        </div>
                        <div className="fin-sum-card-label">Income</div>
                        <div className="fin-sum-card-value">{formatCurrency(data.incomeTotal)}</div>
                        <div className="fin-sum-card-foot">{data.incomeCount} entr{data.incomeCount === 1 ? 'y' : 'ies'}</div>
                    </button>
                )}
                {showExpense && (
                    <button type="button" className="fin-sum-card expense" onClick={() => navigate('/bills/expenses')}>
                        <div className="fin-sum-card-top">
                            <span className="fin-sum-card-icon"><i className="bi bi-arrow-up-circle" /></span>
                            {trendBadge(data.expenseTrend, false)}
                        </div>
                        <div className="fin-sum-card-label">Expenses</div>
                        <div className="fin-sum-card-value">{formatCurrency(data.expenseTotal)}</div>
                        <div className="fin-sum-card-foot">{data.expenseCount} entr{data.expenseCount === 1 ? 'y' : 'ies'}</div>
                    </button>
                )}
                {showIncome && showExpense && (
                    <div className={`fin-sum-card net ${data.net < 0 ? 'loss' : ''}`}>
                        <div className="fin-sum-card-top">
                            <span className="fin-sum-card-icon"><i className="bi bi-calculator" /></span>
                            {margin !== null && <span className="fin-sum-trend neutral">{margin}% margin</span>}
                        </div>
                        <div className="fin-sum-card-label">{data.net < 0 ? 'Net Loss' : 'Net Profit'}</div>
                        <div className="fin-sum-card-value">{formatCurrency(Math.abs(data.net))}</div>
                        <div className="fin-sum-card-foot">Income − Expenses · {PERIOD_LABEL[period]}</div>
                    </div>
                )}
                {data.cashBalance !== null && (
                    <button type="button" className="fin-sum-card cash" onClick={() => navigate('/bills/cashbook')}>
                        <div className="fin-sum-card-top">
                            <span className="fin-sum-card-icon"><i className="bi bi-journal-text" /></span>
                        </div>
                        <div className="fin-sum-card-label">Cashbook Balance</div>
                        <div className="fin-sum-card-value">{formatCurrency(data.cashBalance)}</div>
                        <div className="fin-sum-card-foot">All time, incl. manual entries</div>
                    </button>
                )}
            </div>

            <div className="fin-sum-panels">
                <div className="fin-sum-panel">
                    <div className="fin-sum-panel-title">
                        Last 6 Months
                        <span className="fin-sum-legend">
                            {showIncome && <><span className="dot income" /> Income</>}
                            {showExpense && <><span className="dot expense" /> Expenses</>}
                        </span>
                    </div>
                    <div className="fin-sum-chart">
                        {data.months.map((m) => (
                            <div className="fin-sum-chart-col" key={m.key}>
                                <div className="fin-sum-chart-bars">
                                    {showIncome && (
                                        <div
                                            className="fin-sum-bar income"
                                            style={{ height: `${Math.max(2, (m.income / data.maxMonth) * 100)}%` }}
                                            title={`Income ${m.label}: ${formatCurrency(m.income)}`}
                                        />
                                    )}
                                    {showExpense && (
                                        <div
                                            className="fin-sum-bar expense"
                                            style={{ height: `${Math.max(2, (m.expense / data.maxMonth) * 100)}%` }}
                                            title={`Expenses ${m.label}: ${formatCurrency(m.expense)}`}
                                        />
                                    )}
                                </div>
                                <span className="fin-sum-chart-label">{m.label}</span>
                                <span className="fin-sum-chart-net">
                                    {showIncome && showExpense ? formatNumber(m.income - m.expense, 0) : ''}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {showExpense && (
                    <div className="fin-sum-panel">
                        <div className="fin-sum-panel-title">Top Expense Categories · {PERIOD_LABEL[period]}</div>
                        {data.topCategories.length === 0 ? (
                            <div className="fin-sum-empty">No expenses in this period</div>
                        ) : (
                            <ul className="fin-sum-cats">
                                {data.topCategories.map((c) => (
                                    <li key={c.name}>
                                        <div className="fin-sum-cat-row">
                                            <span className="fin-sum-cat-name">{c.name}</span>
                                            <span className="fin-sum-cat-amt">{formatCurrency(c.amount)}</span>
                                        </div>
                                        <div className="fin-sum-cat-track">
                                            <div className="fin-sum-cat-fill" style={{ width: `${Math.max(3, c.pct)}%` }} />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                <div className="fin-sum-panel">
                    <div className="fin-sum-panel-title">Recent Transactions</div>
                    {data.recent.length === 0 ? (
                        <div className="fin-sum-empty">Nothing recorded yet</div>
                    ) : (
                        <ul className="fin-sum-recent">
                            {data.recent.map((e) => (
                                <li key={`${e.kind}-${e.id}`}>
                                    <span className={`fin-sum-recent-icon ${e.kind}`}>
                                        <i className={`bi ${e.kind === 'income' ? 'bi-arrow-down-left' : 'bi-arrow-up-right'}`} />
                                    </span>
                                    <div className="fin-sum-recent-main">
                                        <div className="fin-sum-recent-name">
                                            {e.categoryName || e.partyName || (e.kind === 'income' ? 'Income' : 'Expense')}
                                        </div>
                                        <div className="fin-sum-recent-meta">
                                            {e.entryNo} · {formatDate(e.entryDate)} · {paymentModeLabel(e.paymentMode)}
                                        </div>
                                    </div>
                                    <span className={`fin-sum-recent-amt ${e.kind}`}>
                                        {e.kind === 'income' ? '+' : '−'} {formatCurrency(e.amount)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
};

export default FinanceDashboardSummary;
