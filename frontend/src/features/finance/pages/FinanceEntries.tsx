import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import ConfirmationModal from '@/components/ConfirmationModal';
import {
    ListPageLayout,
    ListToolbar,
    ListStats,
    ListError,
    ListLoading,
    ListEmpty,
    ListContainer,
    ListCard,
    ListAvatar,
    ListBadge,
    ListAmount,
    ListCardButton,
    ListAddButton,
    ListStatItem,
} from '@/components/list/ListPage';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import { getRelativeTime } from '@/utils/relativeTime';
import {
    deleteFinanceEntry,
    fetchFinanceEntries,
    FinanceEntry,
    FinanceKind,
    PAYMENT_MODES,
    paymentModeLabel,
} from '@/features/services/financeService';
import { FINANCE_CONFIG } from '../financeConfig';

type Period = 'all' | 'today' | 'week' | 'month' | 'year';

const startOfPeriod = (period: Period): number | null => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    switch (period) {
        case 'today':
            return start.getTime();
        case 'week':
            start.setDate(start.getDate() - 6);
            return start.getTime();
        case 'month':
            return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        case 'year':
            return new Date(now.getFullYear(), 0, 1).getTime();
        default:
            return null;
    }
};

/** entryDate is a yyyy-mm-dd string; parse it as a local date. */
const entryTime = (e: FinanceEntry): number => {
    const [y, m, d] = (e.entryDate || '').split('-').map(Number);
    return y ? new Date(y, (m || 1) - 1, d || 1).getTime() : 0;
};

const FinanceEntries: React.FC<{ kind: FinanceKind }> = ({ kind }) => {
    const config = FINANCE_CONFIG[kind];
    const navigate = useNavigate();
    const location = useLocation();
    const initialSearch = (location.state as { search?: string } | null)?.search ?? '';
    const { formatCurrency, formatDate } = useAppSettings();
    const { hasPermission } = usePermission();
    const canCreate = hasPermission(`${config.module}:create`);
    const canUpdate = hasPermission(`${config.module}:update`);
    const canDelete = hasPermission(`${config.module}:delete`);
    const isCashbook = kind === 'cashbook';

    const [entries, setEntries] = useState<FinanceEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState(initialSearch);
    const [period, setPeriod] = useState<Period>('all');
    const [modeFilter, setModeFilter] = useState('');
    const [directionFilter, setDirectionFilter] = useState('');
    const [sourceFilter, setSourceFilter] = useState('');
    const [sortBy, setSortBy] = useState('newest');
    const [pendingDelete, setPendingDelete] = useState<FinanceEntry | null>(null);
    const [deleting, setDeleting] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setEntries(await fetchFinanceEntries(kind));
        } catch (err) {
            setError(err instanceof Error ? err.message : `Failed to load ${config.title.toLowerCase()}`);
        } finally {
            setLoading(false);
        }
    }, [kind, config.title]);

    useEffect(() => {
        void load();
    }, [load]);

    // Reset filters when switching between Income / Expenses / Cashbook (keep a search handed over via navigation).
    useEffect(() => {
        setSearchQuery(initialSearch);
        setSourceFilter('');
        setPeriod('all');
        setModeFilter('');
        setDirectionFilter('');
        setSortBy('newest');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kind]);

    /** Running cash balance per cashbook entry, oldest first. */
    const runningBalance = useMemo(() => {
        const map = new Map<number, number>();
        if (!isCashbook) return map;
        let balance = 0;
        [...entries]
            .sort((a, b) => entryTime(a) - entryTime(b) || a.id - b.id)
            .forEach((e) => {
                balance += e.direction === 'IN' ? e.amount : -e.amount;
                map.set(e.id, balance);
            });
        return map;
    }, [entries, isCashbook]);

    const periodEntries = useMemo(() => {
        const from = startOfPeriod(period);
        return from === null ? entries : entries.filter((e) => entryTime(e) >= from);
    }, [entries, period]);

    const totals = useMemo(() => {
        let totalIn = 0;
        let totalOut = 0;
        let inCount = 0;
        let outCount = 0;
        periodEntries.forEach((e) => {
            if (e.direction === 'IN') {
                totalIn += e.amount;
                inCount++;
            } else {
                totalOut += e.amount;
                outCount++;
            }
        });
        const monthStart = startOfPeriod('month') ?? 0;
        const thisMonth = entries
            .filter((e) => entryTime(e) >= monthStart)
            .reduce((sum, e) => sum + e.amount, 0);
        const total = totalIn + totalOut;
        return { totalIn, totalOut, inCount, outCount, total, thisMonth };
    }, [periodEntries, entries]);

    const visibleEntries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return periodEntries
            .filter((e) => {
                if (modeFilter && e.paymentMode !== modeFilter) return false;
                if (directionFilter && e.direction !== directionFilter) return false;
                if (sourceFilter === 'MANUAL' && e.sourceType) return false;
                if ((sourceFilter === 'INCOME' || sourceFilter === 'EXPENSE') && e.sourceType !== sourceFilter) return false;
                if (!q) return true;
                return [e.entryNo, e.sourceEntryNo, e.categoryName, e.partyName, e.remarks, paymentModeLabel(e.paymentMode)]
                    .some((v) => (v || '').toLowerCase().includes(q));
            })
            .sort((a, b) => {
                switch (sortBy) {
                    case 'oldest':
                        return entryTime(a) - entryTime(b) || a.id - b.id;
                    case 'amount_desc':
                        return b.amount - a.amount;
                    case 'amount_asc':
                        return a.amount - b.amount;
                    default:
                        return entryTime(b) - entryTime(a) || b.id - a.id;
                }
            });
    }, [periodEntries, searchQuery, modeFilter, directionFilter, sourceFilter, sortBy]);

    const editEntry = (entry: FinanceEntry) => navigate(config.addPath, { state: { entry } });

    /** Linked cashbook rows are managed from their Income / Expenses entry. */
    const openSource = (entry: FinanceEntry) => {
        const source = entry.sourceType === 'EXPENSE' ? FINANCE_CONFIG.expense : FINANCE_CONFIG.income;
        navigate(source.listPath, { state: { search: entry.sourceEntryNo || '' } });
    };

    const confirmDelete = async () => {
        if (!pendingDelete) return;
        setDeleting(true);
        try {
            await deleteFinanceEntry(kind, pendingDelete.id);
            toast.success(`${config.singular} ${pendingDelete.entryNo} deleted`);
            setEntries((prev) => prev.filter((e) => e.id !== pendingDelete.id));
            setPendingDelete(null);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Delete failed');
        } finally {
            setDeleting(false);
        }
    };

    const toggleDirection = (dir: 'IN' | 'OUT') => setDirectionFilter((prev) => (prev === dir ? '' : dir));
    const resetFilters = () => {
        setSearchQuery('');
        setPeriod('all');
        setModeFilter('');
        setDirectionFilter('');
        setSourceFilter('');
    };

    const periodLabel: Record<Period, string> = {
        all: 'All time',
        today: 'Today',
        week: 'Last 7 days',
        month: 'This month',
        year: 'This year',
    };

    const stats: ListStatItem[] = isCashbook
        ? [
              {
                  label: 'Cash In',
                  value: formatCurrency(totals.totalIn),
                  icon: 'bi-arrow-down-circle',
                  tone: 'green',
                  sub: `${totals.inCount} entr${totals.inCount === 1 ? 'y' : 'ies'} · ${periodLabel[period]}`,
                  onClick: () => toggleDirection('IN'),
                  active: directionFilter === 'IN',
                  title: 'Click to show only cash in',
              },
              {
                  label: 'Cash Out',
                  value: formatCurrency(totals.totalOut),
                  icon: 'bi-arrow-up-circle',
                  tone: 'red',
                  sub: `${totals.outCount} entr${totals.outCount === 1 ? 'y' : 'ies'} · ${periodLabel[period]}`,
                  onClick: () => toggleDirection('OUT'),
                  active: directionFilter === 'OUT',
                  title: 'Click to show only cash out',
              },
              {
                  label: 'Net Balance',
                  value: formatCurrency(totals.totalIn - totals.totalOut),
                  icon: 'bi-wallet2',
                  tone: totals.totalIn - totals.totalOut < 0 ? 'red' : 'blue',
                  sub: periodLabel[period],
                  onClick: resetFilters,
                  title: 'Click to clear filters',
              },
          ]
        : [
              {
                  label: `Total ${config.title}`,
                  value: formatCurrency(totals.total),
                  icon: config.icon,
                  tone: kind === 'income' ? 'green' : 'red',
                  sub: periodLabel[period],
                  onClick: resetFilters,
                  title: 'Click to clear filters',
              },
              {
                  label: 'This Month',
                  value: formatCurrency(totals.thisMonth),
                  icon: 'bi-calendar-month',
                  tone: 'blue',
                  onClick: () => setPeriod((prev) => (prev === 'month' ? 'all' : 'month')),
                  active: period === 'month',
                  title: 'Click to show this month only',
              },
              {
                  label: 'Entries',
                  value: String(periodEntries.length),
                  icon: 'bi-receipt',
                  tone: 'slate',
                  sub: periodEntries.length
                      ? `Avg ${formatCurrency(totals.total / periodEntries.length)}`
                      : periodLabel[period],
              },
          ];

    const hasFilters = Boolean(searchQuery || modeFilter || directionFilter || sourceFilter || period !== 'all');

    return (
        <ListPageLayout>
            <ListToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder={`Search ${config.title.toLowerCase()} by no., category, ${config.partyLabel.toLowerCase()}...`}
                selects={[
                    {
                        kind: 'filter',
                        value: period,
                        onChange: (v) => setPeriod(v as Period),
                        title: 'Period',
                        options: (Object.keys(periodLabel) as Period[]).map((p) => ({ value: p, label: periodLabel[p] })),
                    },
                    ...(isCashbook
                        ? [
                              {
                                  kind: 'filter' as const,
                                  value: directionFilter,
                                  onChange: setDirectionFilter,
                                  title: 'Direction',
                                  options: [
                                      { value: '', label: 'In & Out' },
                                      { value: 'IN', label: 'Cash In' },
                                      { value: 'OUT', label: 'Cash Out' },
                                  ],
                              },
                              {
                                  kind: 'filter' as const,
                                  value: sourceFilter,
                                  onChange: setSourceFilter,
                                  title: 'Source',
                                  options: [
                                      { value: '', label: 'All Sources' },
                                      { value: 'MANUAL', label: 'Manual Entries' },
                                      { value: 'INCOME', label: 'From Income' },
                                      { value: 'EXPENSE', label: 'From Expenses' },
                                  ],
                              },
                          ]
                        : []),
                    {
                        kind: 'filter',
                        value: modeFilter,
                        onChange: setModeFilter,
                        title: 'Payment mode',
                        options: [{ value: '', label: 'All Modes' }, ...PAYMENT_MODES],
                    },
                    {
                        kind: 'sort',
                        value: sortBy,
                        onChange: setSortBy,
                        title: 'Sort',
                        options: [
                            { value: 'newest', label: 'Newest' },
                            { value: 'oldest', label: 'Oldest' },
                            { value: 'amount_desc', label: 'Amount: High' },
                            { value: 'amount_asc', label: 'Amount: Low' },
                        ],
                    },
                ]}
            />

            <ListStats items={stats} />

            <ListError message={error} onDismiss={() => setError(null)} />

            {loading ? (
                <ListLoading label={`Loading ${config.title.toLowerCase()}...`} />
            ) : visibleEntries.length === 0 ? (
                <ListEmpty
                    icon={config.emptyIcon}
                    title={`No ${config.title} Found`}
                    message={
                        hasFilters
                            ? 'Try adjusting your search or filters.'
                            : canCreate
                            ? `Click "Add ${config.singular}" to record your first entry.`
                            : `No ${config.title.toLowerCase()} has been recorded yet.`
                    }
                />
            ) : (
                <ListContainer>
                    {visibleEntries.map((entry) => {
                        const isIn = entry.direction === 'IN';
                        const linked = isCashbook && Boolean(entry.sourceType);
                        const editable = canUpdate && !linked;
                        const sourceLabel = entry.sourceType === 'EXPENSE' ? 'Expenses' : 'Income';
                        const meta = [
                            { icon: 'bi-calendar-event', text: formatDate(entry.entryDate) },
                            ...(entry.partyName ? [{ icon: 'bi-person', text: `${config.partyLabel}: ${entry.partyName}` }] : []),
                            ...(entry.remarks ? [{ icon: 'bi-chat-left-text', text: entry.remarks }] : []),
                            {
                                icon: 'bi-clock',
                                text: `${getRelativeTime(entry.updatedAt || entry.createdAt || entry.entryDate, 'Recently')}${
                                    entry.updatedBy || entry.createdBy ? ` · by ${entry.updatedBy || entry.createdBy}` : ''
                                }`,
                            },
                        ];
                        const balance = runningBalance.get(entry.id);
                        return (
                            <ListCard
                                key={entry.id}
                                onClick={linked ? () => openSource(entry) : editable ? () => editEntry(entry) : undefined}
                                tooltip={
                                    linked
                                        ? `Recorded from ${sourceLabel} ${entry.sourceEntryNo ?? ''} — click to open it there`
                                        : editable
                                        ? 'Click to edit'
                                        : undefined
                                }
                                avatar={<ListAvatar icon={isIn ? 'bi-arrow-down-left' : 'bi-arrow-up-right'} />}
                                title={entry.categoryName || entry.partyName || config.singular}
                                idBadge={entry.entryNo}
                                badges={
                                    <>
                                        {isCashbook && (
                                            <ListBadge tone={isIn ? 'green' : 'red'}>{isIn ? 'Cash In' : 'Cash Out'}</ListBadge>
                                        )}
                                        {linked && (
                                            <ListBadge tone="purple" title="Kept in sync automatically">
                                                <i className="bi bi-link-45deg me-1" />
                                                {sourceLabel} {entry.sourceEntryNo}
                                            </ListBadge>
                                        )}
                                        <ListBadge tone="slate">{paymentModeLabel(entry.paymentMode)}</ListBadge>
                                    </>
                                }
                                meta={meta}
                                right={
                                    <>
                                        <ListAmount
                                            label="Amount"
                                            value={`${isIn ? '+ ' : '- '}${formatCurrency(entry.amount)}`}
                                            tone={isIn ? 'positive' : 'negative'}
                                        />
                                        {isCashbook && balance !== undefined && (
                                            <ListAmount
                                                label="Balance"
                                                value={formatCurrency(balance)}
                                                tone={balance < 0 ? 'negative' : 'info'}
                                            />
                                        )}
                                    </>
                                }
                                actions={
                                    linked ? (
                                        <ListCardButton
                                            label={`Open in ${sourceLabel}`}
                                            icon="bi-box-arrow-up-right"
                                            variant="view"
                                            onClick={() => openSource(entry)}
                                        />
                                    ) : canUpdate || canDelete ? (
                                        <>
                                            {canUpdate && (
                                                <ListCardButton label="Edit" icon="bi-pencil" variant="edit" onClick={() => editEntry(entry)} />
                                            )}
                                            {canDelete && (
                                                <ListCardButton
                                                    label="Delete"
                                                    icon="bi-trash"
                                                    variant="delete"
                                                    onClick={() => setPendingDelete(entry)}
                                                />
                                            )}
                                        </>
                                    ) : undefined
                                }
                            />
                        );
                    })}
                </ListContainer>
            )}

            {canCreate && <ListAddButton label={`Add ${config.singular}`} onClick={() => navigate(config.addPath)} />}

            <ConfirmationModal
                isOpen={pendingDelete !== null}
                onClose={() => (deleting ? undefined : setPendingDelete(null))}
                onConfirm={() => void confirmDelete()}
                title={`Delete ${config.singular}`}
                message={
                    pendingDelete
                        ? `Delete ${pendingDelete.entryNo} (${formatCurrency(pendingDelete.amount)})?${
                              isCashbook ? '' : ' Its Cashbook entry is removed too.'
                          } This cannot be undone.`
                        : ''
                }
                confirmText={deleting ? 'Deleting...' : 'Delete'}
                cancelText="Cancel"
                type="danger"
            />
        </ListPageLayout>
    );
};

export const IncomeList: React.FC = () => <FinanceEntries kind="income" />;
export const ExpensesList: React.FC = () => <FinanceEntries kind="expense" />;
export const CashbookList: React.FC = () => <FinanceEntries kind="cashbook" />;

export default FinanceEntries;
