import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Sidebar } from '@/components/Sidebar';
import { addRental } from '../../services/rentalItemService';
import { addRentalPayment } from '../../services/rentalPaymentService';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import '../../../styles/AddRentalItem.css';

type RentalDirection = 'OUT' | 'IN';
type RentalPeriod = 'Daily' | 'Weekly' | 'Monthly' | 'Hourly';
type RentalPaymentType = 'CASH' | 'CARD' | 'QR' | 'BANK' | 'CHEQUE';

const getTodayISO = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getOffsetDateISO = (days: number): string => {
    const target = new Date();
    target.setDate(target.getDate() + days);
    const year = target.getFullYear();
    const month = String(target.getMonth() + 1).padStart(2, '0');
    const day = String(target.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatDisplayDate = (isoDate: string): string => {
    if (!isoDate) return '—';
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

export const AddRentalItem: React.FC = () => {
    const navigate = useNavigate();
    const { formatCurrency, settings } = useAppSettings();
    const { hasPermission } = usePermission();

    const canAddRental = hasPermission('rental:add') || hasPermission('rental:create');
    const currencyPrefix = settings.currency || 'Rs.';

    // Core form state
    const [rentalDirection, setRentalDirection] = useState<RentalDirection>('OUT');
    const [rentalItemName, setRentalItemName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [address, setAddress] = useState('');
    const [rentalPeriod, setRentalPeriod] = useState<RentalPeriod>('Daily');
    const [startDate, setStartDate] = useState<string>(getTodayISO);
    const [hasEndDate, setHasEndDate] = useState<boolean>(true);
    const [endDate, setEndDate] = useState<string>(() => getOffsetDateISO(7));

    // Amount & advance state
    const [rentalAmount, setRentalAmount] = useState<string>('');
    const [recordAdvance, setRecordAdvance] = useState<boolean>(false);
    const [advanceAmount, setAdvanceAmount] = useState<string>('');
    const [advancePaymentType, setAdvancePaymentType] = useState<RentalPaymentType>('CASH');
    const [remarks, setRemarks] = useState('');

    // UI submission state
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    useEffect(() => {
        if (errorMsg || successMsg) {
            const timer = window.setTimeout(() => {
                setErrorMsg('');
                setSuccessMsg('');
            }, 5000);
            return () => window.clearTimeout(timer);
        }
        return undefined;
    }, [errorMsg, successMsg]);

    // Duration calculation & status derived from startDate and optional endDate
    const durationAnalysis = useMemo(() => {
        if (!startDate) {
            return {
                isValid: false,
                totalDays: 0,
                label: 'Select start date',
                status: 'Draft' as const,
            };
        }

        const start = new Date(`${startDate}T00:00:00`);
        if (Number.isNaN(start.getTime())) {
            return {
                isValid: false,
                totalDays: 0,
                label: 'Invalid start date',
                status: 'Invalid' as const,
            };
        }

        const today = new Date(`${getTodayISO()}T00:00:00`);

        if (!hasEndDate) {
            const status = start > today ? ('Scheduled' as const) : ('Active (Open)' as const);
            return {
                isValid: true,
                totalDays: 0,
                label: 'Open-ended',
                status,
            };
        }

        if (!endDate) {
            return {
                isValid: false,
                totalDays: 0,
                label: 'Select end date',
                status: 'Draft' as const,
            };
        }

        const end = new Date(`${endDate}T00:00:00`);
        if (Number.isNaN(end.getTime()) || end < start) {
            return {
                isValid: false,
                totalDays: 0,
                label: 'Invalid range',
                status: 'Invalid' as const,
            };
        }

        const diffMs = end.getTime() - start.getTime();
        const totalDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);

        let label = `${totalDays} ${totalDays === 1 ? 'Day' : 'Days'}`;
        if (rentalPeriod === 'Weekly') {
            const units = Math.max(1, Math.ceil(totalDays / 7));
            label = `${units} ${units === 1 ? 'Week' : 'Weeks'} (${totalDays}d)`;
        } else if (rentalPeriod === 'Monthly') {
            const units = Math.max(1, Math.ceil(totalDays / 30));
            label = `${units} ${units === 1 ? 'Month' : 'Months'} (${totalDays}d)`;
        } else if (rentalPeriod === 'Hourly') {
            label = `${totalDays * 24} Hrs (${totalDays}d)`;
        }

        let status: 'Active Rental' | 'Scheduled' | 'Completed' = 'Active Rental';
        if (start > today) {
            status = 'Scheduled';
        } else if (end < today) {
            status = 'Completed';
        }

        return {
            isValid: true,
            totalDays,
            label,
            status,
        };
    }, [startDate, endDate, hasEndDate, rentalPeriod]);

    const calculatedTotalAmount = useMemo(() => {
        const val = parseFloat(rentalAmount);
        return Number.isFinite(val) && val > 0 ? Number(val.toFixed(2)) : 0;
    }, [rentalAmount]);

    const parsedAdvanceAmount = useMemo(() => {
        if (!recordAdvance) return 0;
        const val = parseFloat(advanceAmount);
        return Number.isFinite(val) && val > 0 ? Number(val.toFixed(2)) : 0;
    }, [recordAdvance, advanceAmount]);

    const balanceDue = useMemo(() => {
        return Math.max(0, Number((calculatedTotalAmount - parsedAdvanceAmount).toFixed(2)));
    }, [calculatedTotalAmount, parsedAdvanceAmount]);

    const handleEndDateToggle = () => {
        setHasEndDate((prev) => {
            const next = !prev;
            if (next && (!endDate || endDate < startDate)) {
                setEndDate(startDate || getOffsetDateISO(7));
            }
            return next;
        });
    };

    const handleAdvanceToggle = () => {
        setRecordAdvance((prev) => {
            const next = !prev;
            if (!next) {
                setAdvanceAmount('');
            }
            return next;
        });
    };

    const applyQuickDuration = (days: number) => {
        const base = startDate || getTodayISO();
        if (!startDate) setStartDate(base);
        const startObj = new Date(`${base}T00:00:00`);
        startObj.setDate(startObj.getDate() + Math.max(0, days - 1));
        const year = startObj.getFullYear();
        const month = String(startObj.getMonth() + 1).padStart(2, '0');
        const day = String(startObj.getDate()).padStart(2, '0');
        setHasEndDate(true);
        setEndDate(`${year}-${month}-${day}`);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        if (!canAddRental) {
            const msg = 'You do not have permission to create rental items.';
            setErrorMsg(msg);
            toast.error(msg);
            return;
        }

        if (!rentalItemName.trim()) {
            setErrorMsg('Please enter the rental item name.');
            return;
        }

        if (!phoneNumber.trim()) {
            setErrorMsg('Please enter a valid phone number.');
            return;
        }

        if (!durationAnalysis.isValid) {
            setErrorMsg(
                hasEndDate
                    ? 'End date must be on or after the start date.'
                    : 'Please select a valid start date.'
            );
            return;
        }

        if (calculatedTotalAmount <= 0) {
            setErrorMsg('Please enter a valid rental amount greater than 0.');
            return;
        }

        if (recordAdvance && parsedAdvanceAmount > calculatedTotalAmount) {
            setErrorMsg('Advance amount cannot exceed the total rental amount.');
            return;
        }

        const directionTag =
            rentalDirection === 'OUT' ? '[Rental Out: Customer]' : '[Rental In: Vendor]';
        const finalRemarks = remarks.trim() ? `${directionTag} ${remarks.trim()}` : directionTag;

        setIsSubmitting(true);
        try {
            const payload = {
                rentalItemName: rentalItemName.trim(),
                phoneNumber: phoneNumber.trim(),
                address: address.trim() || 'N/A',
                rentalAmount: calculatedTotalAmount,
                rentalPeriod,
                startDate: new Date(`${startDate}T00:00:00`).toISOString(),
                ...(hasEndDate && endDate
                    ? { endDate: new Date(`${endDate}T23:59:59`).toISOString() }
                    : {}),
                remarks: finalRemarks,
            };

            const created = await addRental(payload);

            if (recordAdvance && parsedAdvanceAmount > 0 && created?.id) {
                const paymentCategory = rentalDirection === 'OUT' ? 'RECEIVED' : 'GIVEN';
                await addRentalPayment(created.id, {
                    amount: parsedAdvanceAmount,
                    paymentCategory,
                    paymentType: advancePaymentType,
                    date: new Date().toISOString(),
                    remarks:
                        rentalDirection === 'OUT'
                            ? 'Initial Advance Received from Customer'
                            : 'Initial Advance Paid to Owner/Vendor',
                });
            }

            const okMsg = `Rental "${created?.rentalItemName || rentalItemName.trim()}" saved successfully!`;
            setSuccessMsg(okMsg);
            toast.success(okMsg);
            window.setTimeout(() => {
                navigate('/rental-items');
            }, 650);
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : 'Failed to save rental item. Please verify your inputs.';
            setErrorMsg(message);
            toast.error(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const advanceCategoryLabel = rentalDirection === 'OUT' ? 'Received' : 'Given';

    return (
        <div className="add-rental-layout-root">
            <Sidebar />

            <div className="add-rental-page-wrapper">
                <div className="add-rental-container">
                    {/* Top Header Row matching Sales Bill & sketch */}
                    <header className="add-rental-header">
                        <div className="add-rental-header-left">
                            <div className="add-rental-icon-badge" aria-hidden="true">
                                <i className="bi bi-box-seam" />
                            </div>
                            <div className="add-rental-title-wrap">
                                <h1 className="add-rental-title">Rental Items</h1>
                                <p className="add-rental-subtitle">
                                    Create a structured rental agreement &amp; advance ledger
                                </p>
                            </div>
                        </div>

                        <div
                            className="add-rental-header-center"
                            title={
                                rentalDirection === 'OUT'
                                    ? 'Rental Out (Customer)'
                                    : 'Rental In (Vendor)'
                            }
                        >
                            <button
                                type="button"
                                className={`add-rental-party-badge ${rentalDirection === 'IN' ? 'is-in' : 'is-out'}`}
                                onClick={() =>
                                    setRentalDirection(rentalDirection === 'OUT' ? 'IN' : 'OUT')
                                }
                                title="Switch Rental Direction (In / Out)"
                            >
                                <i className="bi bi-person-plus" />
                            </button>
                        </div>

                        <button
                            type="button"
                            className="add-rental-close-btn"
                            onClick={() => navigate('/rental-items')}
                            aria-label="Close rental form"
                            title="Back to Rental Items"
                        >
                            <i className="bi bi-x-lg" />
                        </button>
                    </header>

                    {/* Alerts */}
                    {errorMsg && (
                        <div className="add-rental-alert is-error" role="alert">
                            <i className="bi bi-exclamation-triangle-fill" />
                            <span>{errorMsg}</span>
                        </div>
                    )}
                    {successMsg && (
                        <div className="add-rental-alert is-success" role="status">
                            <i className="bi bi-check-circle-fill" />
                            <span>{successMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="add-rental-form" noValidate>
                        {/* Main Precise Form Card */}
                        <section className="add-rental-card" aria-label="Rental item details">
                            {/* Row 1: Rental (In | Out) + Rental Items Name */}
                            <div className="add-rental-row add-rental-row-1">
                                <div className="add-rental-field">
                                    <label className="add-rental-label">Rental</label>
                                    <div
                                        className="add-rental-segmented"
                                        role="group"
                                        aria-label="Rental Direction"
                                    >
                                        <button
                                            type="button"
                                            className={`add-rental-seg-btn ${rentalDirection === 'IN' ? 'active is-in' : ''}`}
                                            onClick={() => setRentalDirection('IN')}
                                        >
                                            In
                                        </button>
                                        <button
                                            type="button"
                                            className={`add-rental-seg-btn ${rentalDirection === 'OUT' ? 'active is-out' : ''}`}
                                            onClick={() => setRentalDirection('OUT')}
                                        >
                                            Out
                                        </button>
                                    </div>
                                </div>

                                <div className="add-rental-field">
                                    <label htmlFor="rentalItemName" className="add-rental-label">
                                        Rental Items Name <span className="req-star">*</span>
                                    </label>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-box-seam input-icon" />
                                        <input
                                            id="rentalItemName"
                                            type="text"
                                            className="add-rental-input has-icon"
                                            placeholder="e.g., DSLR Camera Kit, Generator 5kVA, Wedding Tent"
                                            value={rentalItemName}
                                            onChange={(e) => setRentalItemName(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Row 2: Phone Number + Address */}
                            <div className="add-rental-row add-rental-row-2">
                                <div className="add-rental-field">
                                    <label htmlFor="phoneNumber" className="add-rental-label">
                                        Phone Number <span className="req-star">*</span>
                                    </label>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-telephone input-icon" />
                                        <input
                                            id="phoneNumber"
                                            type="tel"
                                            className="add-rental-input has-icon"
                                            placeholder="98XXXXXXXX"
                                            value={phoneNumber}
                                            onChange={(e) => setPhoneNumber(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="add-rental-field">
                                    <label htmlFor="address" className="add-rental-label">
                                        Address
                                    </label>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-geo-alt input-icon" />
                                        <input
                                            id="address"
                                            type="text"
                                            className="add-rental-input has-icon"
                                            placeholder="City, Street, or Site Location"
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Row 3: Rental Period + Start Date + End Date (with End Date enable/disable Slide button) */}
                            <div className="add-rental-row add-rental-row-3">
                                <div className="add-rental-field">
                                    <label htmlFor="rentalPeriod" className="add-rental-label">
                                        Rental Period
                                    </label>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-clock-history input-icon" />
                                        <select
                                            id="rentalPeriod"
                                            className="add-rental-select has-icon"
                                            value={rentalPeriod}
                                            onChange={(e) =>
                                                setRentalPeriod(e.target.value as RentalPeriod)
                                            }
                                        >
                                            <option value="Daily">Daily</option>
                                            <option value="Weekly">Weekly</option>
                                            <option value="Monthly">Monthly</option>
                                            <option value="Hourly">Hourly</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="add-rental-field">
                                    <div className="add-rental-label-row">
                                        <label htmlFor="startDate" className="add-rental-label">
                                            Start Date <span className="req-star">*</span>
                                        </label>
                                        <div
                                            className="add-rental-quick-chips"
                                            aria-label="Quick duration"
                                        >
                                            {[1, 7, 30].map((d) => (
                                                <button
                                                    key={d}
                                                    type="button"
                                                    className="add-rental-chip-btn"
                                                    onClick={() => applyQuickDuration(d)}
                                                    title={`Set ${d} day${d > 1 ? 's' : ''} end date`}
                                                >
                                                    {d}d
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-calendar-event input-icon" />
                                        <input
                                            id="startDate"
                                            type="date"
                                            className="add-rental-input has-icon"
                                            value={startDate}
                                            onChange={(e) => setStartDate(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>

                                <div
                                    className={`add-rental-field ${!hasEndDate ? 'is-muted-field' : ''}`}
                                >
                                    <div className="add-rental-label-row">
                                        <label htmlFor="endDate" className="add-rental-label">
                                            End Date{' '}
                                            {hasEndDate && <span className="req-star">*</span>}
                                        </label>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={hasEndDate}
                                            aria-label="Toggle confirmed end date"
                                            className={`add-rental-slide-btn ${hasEndDate ? 'is-on' : ''}`}
                                            onClick={handleEndDateToggle}
                                            title={
                                                hasEndDate
                                                    ? 'Disable end date (open-ended rental)'
                                                    : 'Enable confirmed end date'
                                            }
                                        >
                                            <span className="slide-label">
                                                {hasEndDate ? 'Confirmed' : 'Open'}
                                            </span>
                                            <span className="slide-track">
                                                <span className="slide-thumb" />
                                            </span>
                                        </button>
                                    </div>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-calendar-check input-icon" />
                                        {hasEndDate ? (
                                            <input
                                                id="endDate"
                                                type="date"
                                                className="add-rental-input has-icon"
                                                value={endDate}
                                                min={startDate}
                                                onChange={(e) => setEndDate(e.target.value)}
                                                required
                                            />
                                        ) : (
                                            <input
                                                id="endDate"
                                                type="text"
                                                className="add-rental-input has-icon"
                                                value="No confirmed end date"
                                                disabled
                                                readOnly
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Row 4: Rental Amount + Advance Amount (with Advance Slide above) + Payment Mode */}
                            <div className="add-rental-row add-rental-row-3">
                                <div className="add-rental-field">
                                    <div className="add-rental-label-row">
                                        <label htmlFor="rentalAmount" className="add-rental-label">
                                            Rental Amount <span className="req-star">*</span>
                                        </label>
                                    </div>
                                    <div className="add-rental-input-wrap">
                                        <span className="input-prefix">{currencyPrefix}</span>
                                        <input
                                            id="rentalAmount"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            className="add-rental-input has-prefix"
                                            placeholder="0.00"
                                            value={rentalAmount}
                                            onChange={(e) => setRentalAmount(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>

                                <div
                                    className={`add-rental-field ${!recordAdvance ? 'is-muted-field' : ''}`}
                                >
                                    <div className="add-rental-label-row">
                                        <label htmlFor="advanceAmount" className="add-rental-label">
                                            Advance Amount
                                        </label>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={recordAdvance}
                                            aria-label="Toggle advance payment"
                                            className={`add-rental-slide-btn ${recordAdvance ? 'is-on' : ''}`}
                                            onClick={handleAdvanceToggle}
                                            title="Slide to enable Advance Amount & Payment Mode"
                                        >
                                            <span className="slide-label">
                                                {recordAdvance ? 'On' : 'Off'}
                                            </span>
                                            <span className="slide-track">
                                                <span className="slide-thumb" />
                                            </span>
                                        </button>
                                    </div>
                                    <div className="add-rental-input-wrap">
                                        <span className="input-prefix">{currencyPrefix}</span>
                                        <input
                                            id="advanceAmount"
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            className="add-rental-input has-prefix"
                                            placeholder={
                                                recordAdvance ? '0.00' : 'Slide On to enter advance'
                                            }
                                            value={advanceAmount}
                                            disabled={!recordAdvance}
                                            onChange={(e) => setAdvanceAmount(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div
                                    className={`add-rental-field ${!recordAdvance ? 'is-muted-field' : ''}`}
                                >
                                    <div className="add-rental-label-row">
                                        <label htmlFor="paymentMode" className="add-rental-label">
                                            Payment Mode
                                        </label>
                                        <span className="add-rental-meta-tag">
                                            {recordAdvance ? advanceCategoryLabel : 'Disabled'}
                                        </span>
                                    </div>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-credit-card input-icon" />
                                        <select
                                            id="paymentMode"
                                            className="add-rental-select has-icon"
                                            value={advancePaymentType}
                                            disabled={!recordAdvance}
                                            onChange={(e) =>
                                                setAdvancePaymentType(
                                                    e.target.value as RentalPaymentType
                                                )
                                            }
                                        >
                                            <option value="CASH">Cash</option>
                                            <option value="QR">QR / eSewa / Khalti</option>
                                            <option value="CARD">Card</option>
                                            <option value="BANK">Bank Transfer</option>
                                            <option value="CHEQUE">Cheque</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Row 5: Remarks & Terms */}
                            <div className="add-rental-row add-rental-row-full">
                                <div className="add-rental-field">
                                    <label htmlFor="remarks" className="add-rental-label">
                                        Remarks &amp; Terms
                                    </label>
                                    <div className="add-rental-input-wrap">
                                        <i className="bi bi-card-text input-icon" />
                                        <input
                                            id="remarks"
                                            type="text"
                                            className="add-rental-input has-icon"
                                            placeholder="Optional condition notes, ID verification, or return terms..."
                                            value={remarks}
                                            onChange={(e) => setRemarks(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Bottom Live Summary Preview matching AddSalesBill large-summary-card */}
                        <section
                            className="add-rental-summary-card"
                            aria-label="Live summary preview"
                        >
                            <div className="add-rental-summary-inner">
                                <div className="add-rental-summary-left">
                                    <div className="add-rental-summary-header">
                                        <div className="add-rental-summary-title-group">
                                            <span className="summary-live-dot" />
                                            <h3>Live Summary Preview</h3>
                                        </div>
                                        <div className="add-rental-summary-pills">
                                            <span
                                                className={`summary-dir-pill ${rentalDirection === 'IN' ? 'is-in' : 'is-out'}`}
                                            >
                                                {rentalDirection === 'OUT'
                                                    ? 'Rental Out · Customer'
                                                    : 'Rental In · Vendor'}
                                            </span>
                                            <span className="summary-status-pill">
                                                {durationAnalysis.status}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="add-rental-summary-grid">
                                        <div className="summary-stat-item">
                                            <span className="summary-stat-label">
                                                Item &amp; Contact
                                            </span>
                                            <strong className="summary-stat-value text-truncate">
                                                {rentalItemName.trim() || 'Untitled Rental Item'}
                                            </strong>
                                            <span className="summary-stat-sub text-truncate">
                                                {phoneNumber.trim() || 'No phone'}
                                                {address.trim() ? ` · ${address.trim()}` : ''}
                                            </span>
                                        </div>

                                        <div className="summary-stat-item">
                                            <span className="summary-stat-label">
                                                Schedule &amp; Period
                                            </span>
                                            <strong className="summary-stat-value">
                                                {durationAnalysis.label} ({rentalPeriod})
                                            </strong>
                                            <span className="summary-stat-sub">
                                                {formatDisplayDate(startDate)} →{' '}
                                                {hasEndDate
                                                    ? formatDisplayDate(endDate)
                                                    : 'Open-ended'}
                                            </span>
                                        </div>

                                        <div className="summary-stat-item">
                                            <span className="summary-stat-label">
                                                Rental Amount
                                            </span>
                                            <strong className="summary-stat-value">
                                                {formatCurrency(calculatedTotalAmount)}
                                            </strong>
                                            <span className="summary-stat-sub">
                                                {rentalPeriod} schedule
                                            </span>
                                        </div>

                                        <div className="summary-stat-item">
                                            <span className="summary-stat-label">
                                                Advance ({advanceCategoryLabel})
                                            </span>
                                            <strong className="summary-stat-value text-sky">
                                                {formatCurrency(parsedAdvanceAmount)}
                                            </strong>
                                            <span className="summary-stat-sub">
                                                {recordAdvance
                                                    ? `Mode: ${advancePaymentType}`
                                                    : 'No advance recorded'}
                                            </span>
                                        </div>
                                    </div>

                                    {remarks.trim() && (
                                        <div className="add-rental-summary-remarks">
                                            <i className="bi bi-chat-left-quote" />
                                            <span>{remarks.trim()}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="add-rental-summary-right">
                                    <div className="add-rental-payable-box">
                                        <span className="payable-label">Balance Due</span>
                                        <div className="payable-value">
                                            {formatCurrency(balanceDue)}
                                        </div>
                                        <div className="payable-breakdown">
                                            Total {formatCurrency(calculatedTotalAmount)} − Adv{' '}
                                            {formatCurrency(parsedAdvanceAmount)}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Action Footer */}
                        <footer className="add-rental-footer">
                            <button
                                type="button"
                                className="add-rental-btn-cancel"
                                onClick={() => navigate('/rental-items')}
                                disabled={isSubmitting}
                            >
                                <i className="bi bi-arrow-left" /> Cancel
                            </button>
                            <button
                                type="submit"
                                className="add-rental-btn-submit"
                                disabled={isSubmitting || !canAddRental}
                            >
                                {isSubmitting ? (
                                    <>
                                        <span
                                            className="spinner-border spinner-border-sm"
                                            role="status"
                                            aria-hidden="true"
                                        />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-check2-circle" />
                                        <span>Save</span>
                                    </>
                                )}
                            </button>
                        </footer>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AddRentalItem;
