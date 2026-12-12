import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    FormPageLayout,
    FormSection,
    FormGrid,
    FormField,
    FormSegmented,
    FormAlert,
    FormActions,
    fieldClass,
} from '@/components/form/FormPage';
import { fetchCategories, CategoryItem } from '@/features/services/categoryService';
import {
    CashDirection,
    FinanceEntry,
    FinanceKind,
    PAYMENT_MODES,
    PaymentMode,
    saveFinanceEntry,
} from '@/features/services/financeService';
import { usePermission } from '@/core/rbac/usePermission';
import { FINANCE_CONFIG, todayIso } from '../financeConfig';

interface FormState {
    entryDate: string;
    direction: CashDirection;
    amount: string;
    paymentMode: PaymentMode;
    categoryId: string;
    partyName: string;
    remarks: string;
}

const FinanceEntryForm: React.FC<{ kind: FinanceKind }> = ({ kind }) => {
    const config = FINANCE_CONFIG[kind];
    const navigate = useNavigate();
    const location = useLocation();
    const { hasPermission } = usePermission();
    const editing = (location.state as { entry?: FinanceEntry } | null)?.entry ?? null;
    const isEdit = Boolean(editing?.id);
    const isCashbook = kind === 'cashbook';
    const allowed = hasPermission(`${config.module}:${isEdit ? 'update' : 'create'}`);

    const [form, setForm] = useState<FormState>(() => ({
        entryDate: editing?.entryDate || todayIso(),
        direction: (editing?.direction as CashDirection) || 'IN',
        amount: editing ? String(editing.amount) : '',
        paymentMode: ((editing?.paymentMode as PaymentMode) || 'CASH'),
        categoryId: editing?.categoryId ? String(editing.categoryId) : '',
        partyName: editing?.partyName || '',
        remarks: editing?.remarks || '',
    }));
    const [categories, setCategories] = useState<CategoryItem[]>([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        void fetchCategories().then((all) => {
            if (!active) return;
            const wanted = config.categoryTypes;
            setCategories(
                (all as CategoryItem[]).filter((c) => wanted.includes(String(c.categoryType || '').toUpperCase())),
            );
        });
        return () => {
            active = false;
        };
    }, [config.categoryTypes]);

    // Keep a category that was saved earlier selectable even if it no longer matches the type filter.
    const categoryOptions = useMemo(() => {
        if (editing?.categoryId && !categories.some((c) => c.id === editing.categoryId)) {
            return [
                ...categories,
                { id: editing.categoryId, name: editing.categoryName || `Category #${editing.categoryId}` } as CategoryItem,
            ];
        }
        return categories;
    }, [categories, editing]);

    const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const amount = Number(form.amount);
        if (!form.amount || Number.isNaN(amount) || amount <= 0) {
            setError('Enter an amount greater than zero.');
            return;
        }
        if (!form.entryDate) {
            setError('Choose a date.');
            return;
        }
        const category = categoryOptions.find((c) => String(c.id) === form.categoryId);
        setSaving(true);
        setError(null);
        try {
            const saved = await saveFinanceEntry(
                kind,
                {
                    entryDate: form.entryDate,
                    amount: Math.round(amount * 100) / 100,
                    paymentMode: form.paymentMode,
                    direction: isCashbook ? form.direction : undefined,
                    categoryId: category ? category.id : null,
                    categoryName: category ? category.name : null,
                    partyName: form.partyName.trim() || null,
                    remarks: form.remarks.trim() || null,
                },
                editing?.id,
            );
            toast.success(
                `${config.singular} ${saved.entryNo} ${isEdit ? 'updated' : 'saved'}${
                    isCashbook ? '' : ' and synced to the Cashbook'
                }`,
            );
            navigate(config.listPath);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const headerIcon = isCashbook ? 'bi-journal-text' : config.icon;
    const close = () => navigate(config.listPath);

    return (
        <FormPageLayout
            width="md"
            icon={headerIcon}
            title={isEdit ? `Edit ${config.singular}` : `Add ${config.singular}`}
            subtitle={
                <>
                    {isEdit ? `Update entry ${editing?.entryNo}` : 'The entry number is assigned automatically when you save'}
                    {!isCashbook && (
                        <>
                            {' · '}
                            <i className="bi bi-link-45deg" /> Also recorded in the Cashbook as{' '}
                            {kind === 'income' ? 'Cash In' : 'Cash Out'}
                        </>
                    )}
                </>
            }
            onClose={close}
        >
            {!allowed ? (
                <FormAlert type="warning">
                    You don't have permission to {isEdit ? 'edit' : 'add'} {config.title.toLowerCase()} entries.
                </FormAlert>
            ) : (
                <form onSubmit={handleSubmit} noValidate>
                    <FormAlert type="error" onDismiss={() => setError(null)}>
                        {error}
                    </FormAlert>

                    <FormSection title="Entry Details" icon="bi-cash-stack">
                        <FormGrid>
                            {isCashbook && (
                                <FormField label="Type" icon="bi-arrow-left-right" required span="full">
                                    <FormSegmented<CashDirection>
                                        value={form.direction}
                                        onChange={(dir) => update('direction', dir)}
                                        options={[
                                            { value: 'IN', label: 'Cash In', icon: 'bi-arrow-down-left', tone: 'green' },
                                            { value: 'OUT', label: 'Cash Out', icon: 'bi-arrow-up-right', tone: 'red' },
                                        ]}
                                    />
                                </FormField>
                            )}

                            <FormField label="Amount" icon="bi-currency-exchange" required>
                                <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    inputMode="decimal"
                                    value={form.amount}
                                    onChange={(e) => update('amount', e.target.value)}
                                    className={fieldClass.input}
                                    placeholder="0.00"
                                    autoFocus
                                    required
                                />
                            </FormField>

                            <FormField label="Date" icon="bi-calendar-event" required>
                                <input
                                    type="date"
                                    value={form.entryDate}
                                    max={todayIso()}
                                    onChange={(e) => update('entryDate', e.target.value)}
                                    className={fieldClass.input}
                                    required
                                />
                            </FormField>

                            <FormField label="Payment Mode" icon="bi-credit-card">
                                <select
                                    value={form.paymentMode}
                                    onChange={(e) => update('paymentMode', e.target.value as PaymentMode)}
                                    className={fieldClass.select}
                                >
                                    {PAYMENT_MODES.map((m) => (
                                        <option key={m.value} value={m.value}>
                                            {m.label}
                                        </option>
                                    ))}
                                </select>
                            </FormField>

                            <FormField
                                label="Category"
                                icon="bi-tags"
                                hint={
                                    categoryOptions.length === 0
                                        ? `No ${config.categoryTypes[0].toLowerCase()} categories yet — add them under Inventory → Categories.`
                                        : undefined
                                }
                            >
                                <select
                                    value={form.categoryId}
                                    onChange={(e) => update('categoryId', e.target.value)}
                                    className={fieldClass.select}
                                >
                                    <option value="">— No category —</option>
                                    {categoryOptions.map((c) => (
                                        <option key={c.id} value={String(c.id)}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </FormField>

                            <FormField label={config.partyLabel} icon="bi-person" span="full">
                                <input
                                    type="text"
                                    maxLength={150}
                                    value={form.partyName}
                                    onChange={(e) => update('partyName', e.target.value)}
                                    className={fieldClass.input}
                                    placeholder="Optional"
                                />
                            </FormField>

                            <FormField label="Remarks" icon="bi-journal-text" span="full">
                                <textarea
                                    rows={3}
                                    maxLength={500}
                                    value={form.remarks}
                                    onChange={(e) => update('remarks', e.target.value)}
                                    className={fieldClass.textarea}
                                    placeholder="Optional note"
                                />
                            </FormField>
                        </FormGrid>
                    </FormSection>

                    <FormActions
                        onCancel={close}
                        saving={saving}
                        submitLabel={isEdit ? 'Save Changes' : `Save ${config.singular}`}
                    />
                </form>
            )}
        </FormPageLayout>
    );
};

export const AddIncomeEntry: React.FC = () => <FinanceEntryForm kind="income" />;
export const AddExpenseEntry: React.FC = () => <FinanceEntryForm kind="expense" />;
export const AddCashbookEntry: React.FC = () => <FinanceEntryForm kind="cashbook" />;

export default FinanceEntryForm;
