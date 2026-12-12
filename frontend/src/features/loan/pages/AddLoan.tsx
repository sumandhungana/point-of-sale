import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Sidebar } from '@/components/Sidebar';
import {
  calculateEMI,
  createLoan,
  CreateLoanPayload,
  getInterestTypeLabel,
  InterestType,
  isFlexibleLoanType,
  LenderType,
} from '@/features/services/loanService';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import '../../../styles/AddLoan.css';

const getTodayISO = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const addMonthsISO = (startIso: string, months: number): string => {
  if (!startIso || months <= 0) return startIso || getTodayISO();
  const base = new Date(`${startIso}T00:00:00`);
  if (Number.isNaN(base.getTime())) return getTodayISO();
  base.setMonth(base.getMonth() + months);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, '0');
  const d = String(base.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const diffMonthsInclusive = (startIso: string, endIso: string): number => {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 1;
  const months =
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  return Math.max(1, months + (end.getDate() >= start.getDate() ? 0 : -1) || 1);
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

const LENDER_TYPE_LABELS: Record<LenderType, string> = {
  BANK: 'Commercial Bank',
  INSTITUTION: 'Co-operative',
  PERSON: 'Individual',
  OTHER: 'Other',
};

export const AddLoan: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formatCurrency, settings } = useAppSettings();
  const { hasPermission } = usePermission();
  const lenderInputRef = useRef<HTMLInputElement>(null);

  const canCreateLoan = hasPermission('loan:create') || hasPermission('loan:add');
  const currencyPrefix = settings.currency || 'Rs.';
  const initialData = (location.state as { initialData?: Partial<CreateLoanPayload> } | null)
    ?.initialData;

  const defaultStart = initialData?.startDate || getTodayISO();
  const defaultMonths = initialData?.tenureMonths || 12;

  const [lenderType, setLenderType] = useState<LenderType>(initialData?.lenderType || 'BANK');
  const [lenderName, setLenderName] = useState(initialData?.lenderName || '');
  const [tenureMonths, setTenureMonths] = useState<string>(String(defaultMonths));
  const [startDate, setStartDate] = useState<string>(defaultStart);
  const [hasEndDate, setHasEndDate] = useState<boolean>(true);
  const [endDate, setEndDate] = useState<string>(() => addMonthsISO(defaultStart, defaultMonths));
  const [interestType, setInterestType] = useState<InterestType>(
    initialData?.interestType || 'REDUCING'
  );
  const [principalAmount, setPrincipalAmount] = useState<string>(
    initialData?.principalAmount !== undefined ? String(initialData.principalAmount) : ''
  );
  const [interestRate, setInterestRate] = useState<string>(
    initialData?.interestRate !== undefined ? String(initialData.interestRate) : ''
  );
  const [phoneNumber, setPhoneNumber] = useState(initialData?.phoneNumber || '');
  const [purposeOrAccount, setPurposeOrAccount] = useState(
    initialData?.purpose || initialData?.accountNumber || ''
  );
  const [remarks, setRemarks] = useState(initialData?.remarks || '');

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

  const parsedPrincipal = useMemo(() => {
    const val = parseFloat(principalAmount);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [principalAmount]);

  const parsedRate = useMemo(() => {
    const val = parseFloat(interestRate);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  }, [interestRate]);

  const parsedTenure = useMemo(() => {
    const val = parseInt(tenureMonths, 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [tenureMonths]);

  const isFlexible = isFlexibleLoanType(interestType);

  const emiSummary = useMemo(() => {
    const effectiveMonths = parsedTenure > 0 ? parsedTenure : 12;
    return calculateEMI(parsedPrincipal, parsedRate, effectiveMonths, interestType);
  }, [parsedPrincipal, parsedRate, parsedTenure, interestType]);

  const handleTenureChange = (value: string) => {
    setTenureMonths(value);
    const months = parseInt(value, 10);
    if (hasEndDate && Number.isFinite(months) && months > 0 && startDate) {
      setEndDate(addMonthsISO(startDate, months));
    }
  };

  const handleStartDateChange = (value: string) => {
    setStartDate(value);
    if (hasEndDate && parsedTenure > 0 && value) {
      setEndDate(addMonthsISO(value, parsedTenure));
    }
  };

  const handleEndDateChange = (value: string) => {
    setEndDate(value);
    if (startDate && value && value >= startDate) {
      setTenureMonths(String(diffMonthsInclusive(startDate, value)));
    }
  };

  const handleEndDateToggle = () => {
    setHasEndDate((prev) => {
      const next = !prev;
      if (next) {
        const months = parsedTenure > 0 ? parsedTenure : 12;
        if (!parsedTenure) setTenureMonths(String(months));
        setEndDate(addMonthsISO(startDate || getTodayISO(), months));
      }
      return next;
    });
  };

  const applyQuickTenure = (months: number) => {
    setTenureMonths(String(months));
    if (hasEndDate && startDate) {
      setEndDate(addMonthsISO(startDate, months));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!canCreateLoan) {
      const msg = 'You do not have permission to create loan records.';
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (!lenderName.trim()) {
      setErrorMsg('Please enter the lender / to-give name.');
      return;
    }

    if (parsedTenure <= 0) {
      setErrorMsg('Please enter a valid loan period in months.');
      return;
    }

    if (!startDate) {
      setErrorMsg('Please select a valid start date.');
      return;
    }

    if (hasEndDate && (!endDate || endDate < startDate)) {
      setErrorMsg('End date must be on or after the start date.');
      return;
    }

    if (parsedPrincipal <= 0) {
      setErrorMsg('Please enter a valid loan amount greater than 0.');
      return;
    }

    if (!isFlexible && (interestRate === '' || parsedRate < 0)) {
      setErrorMsg('Please enter a valid interest rate percentage.');
      return;
    }

    if (parsedRate < 0) {
      setErrorMsg('Please enter a valid interest rate percentage.');
      return;
    }

    setIsSubmitting(true);
    try {
      await createLoan({
        lenderType,
        lenderName: lenderName.trim(),
        tenureMonths: parsedTenure,
        startDate,
        interestType,
        principalAmount: parsedPrincipal,
        interestRate: parsedRate,
        phoneNumber: phoneNumber.trim() || undefined,
        purpose: purposeOrAccount.trim() || undefined,
        remarks: remarks.trim() || undefined,
      });

      const okMsg = `Loan from "${lenderName.trim()}" saved successfully!`;
      setSuccessMsg(okMsg);
      toast.success(okMsg);
      window.setTimeout(() => {
        navigate('/others/loan');
      }, 650);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save loan record. Please try again.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const heroLabel = isFlexible
    ? 'Flexible Repayment'
    : interestType === 'INTEREST_ONLY'
    ? 'Monthly Interest'
    : interestType === 'FLAT'
    ? 'Monthly Installment + Interest'
    : 'Monthly Installment';

  const close = () => navigate('/others/loan');

  return (
    <div className="add-loan-layout-root">
      <Sidebar />

      <div className="add-loan-page-wrapper">
        <div className="add-loan-container">
          <header className="add-loan-header">
            <div className="add-loan-header-left">
              <div className="add-loan-icon-badge" aria-hidden="true">
                <i className="bi bi-bank" />
              </div>
              <div className="add-loan-title-wrap">
                <h1 className="add-loan-title">Add Loan</h1>
                <p className="add-loan-subtitle">
                  Record borrowing agreement, interest plan &amp; repayment schedule
                </p>
              </div>
            </div>

            <div className="add-loan-header-center">
              <button
                type="button"
                className="add-loan-party-badge"
                onClick={() => lenderInputRef.current?.focus()}
                title="Focus lender / to-give party"
                aria-label="Focus lender name"
              >
                <i className="bi bi-person-plus" />
              </button>
            </div>

            <button
              type="button"
              className="add-loan-close-btn"
              onClick={close}
              aria-label="Close add loan form"
              title="Back to Loan Management"
            >
              <i className="bi bi-x-lg" />
            </button>
          </header>

          {!canCreateLoan && (
            <div className="add-loan-alert is-error" role="alert">
              <i className="bi bi-exclamation-triangle-fill" />
              <span>You do not have permission to create loan records.</span>
            </div>
          )}

          {errorMsg && (
            <div className="add-loan-alert is-error" role="alert">
              <i className="bi bi-exclamation-triangle-fill" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="add-loan-alert is-success" role="status">
              <i className="bi bi-check-circle-fill" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="add-loan-form" noValidate>
            <section className="add-loan-card" aria-label="Loan details">
              {/* Row 1: Loan Type, To Give Name, Loan Period (Months) */}
              <div className="add-loan-row add-loan-row-3">
                <div className="add-loan-field">
                  <label htmlFor="loanType" className="add-loan-label">
                    Loan Type <span className="req-star">*</span>
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-building input-icon" />
                    <select
                      id="loanType"
                      className="add-loan-select has-icon"
                      value={lenderType}
                      onChange={(e) => setLenderType(e.target.value as LenderType)}
                    >
                      <option value="BANK">Commercial Bank</option>
                      <option value="INSTITUTION">Co-operative</option>
                      <option value="PERSON">Individual</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>

                <div className="add-loan-field">
                  <label htmlFor="toGiveName" className="add-loan-label">
                    To Give Name <span className="req-star">*</span>
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-person-badge input-icon" />
                    <input
                      ref={lenderInputRef}
                      id="toGiveName"
                      type="text"
                      className="add-loan-input has-icon"
                      placeholder="Bank, Co-operative, or Person name"
                      value={lenderName}
                      onChange={(e) => setLenderName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="add-loan-field">
                  <div className="add-loan-label-row">
                    <label htmlFor="loanPeriod" className="add-loan-label">
                      Loan Period (Months) <span className="req-star">*</span>
                    </label>
                    <div className="add-loan-quick-chips">
                      {[6, 12, 24].map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`add-loan-chip-btn ${parsedTenure === m ? 'active' : ''}`}
                          onClick={() => applyQuickTenure(m)}
                          title={`Set ${m} months`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-hourglass-split input-icon" />
                    <input
                      id="loanPeriod"
                      type="number"
                      min="1"
                      max="360"
                      className="add-loan-input has-icon"
                      placeholder="e.g., 12"
                      value={tenureMonths}
                      onChange={(e) => handleTenureChange(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Start Date, End Date + Confirmed toggle, EMI Type */}
              <div className="add-loan-row add-loan-row-3">
                <div className="add-loan-field">
                  <label htmlFor="loanStartDate" className="add-loan-label">
                    Start Date <span className="req-star">*</span>
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-calendar-event input-icon" />
                    <input
                      id="loanStartDate"
                      type="date"
                      className="add-loan-input has-icon"
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className={`add-loan-field ${!hasEndDate ? 'is-muted-field' : ''}`}>
                  <div className="add-loan-label-row">
                    <label htmlFor="loanEndDate" className="add-loan-label">
                      End Date {hasEndDate && <span className="req-star">*</span>}
                    </label>
                    <button
                      type="button"
                      className={`add-loan-slide-btn ${hasEndDate ? 'is-on' : ''}`}
                      onClick={handleEndDateToggle}
                      aria-pressed={hasEndDate}
                      title={
                        hasEndDate
                          ? 'Confirmed end date enabled (click for open-ended)'
                          : 'Open-ended loan (click to confirm end date)'
                      }
                    >
                      <span className="slide-label">
                        {hasEndDate ? 'Confirmed' : 'Open-ended'}
                      </span>
                      <span className="slide-track">
                        <span className="slide-thumb" />
                      </span>
                    </button>
                  </div>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-calendar-check input-icon" />
                    {hasEndDate ? (
                      <input
                        id="loanEndDate"
                        type="date"
                        className="add-loan-input has-icon"
                        value={endDate}
                        min={startDate}
                        onChange={(e) => handleEndDateChange(e.target.value)}
                        required
                      />
                    ) : (
                      <input
                        id="loanEndDate"
                        type="text"
                        className="add-loan-input has-icon"
                        value="No fixed end date"
                        disabled
                        readOnly
                      />
                    )}
                  </div>
                </div>

                <div className="add-loan-field">
                  <label htmlFor="emiType" className="add-loan-label">
                    EMI Type <span className="req-star">*</span>
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-percent input-icon" />
                    <select
                      id="emiType"
                      className="add-loan-select has-icon"
                      value={interestType}
                      onChange={(e) => setInterestType(e.target.value as InterestType)}
                    >
                      <option value="REDUCING">Monthly Installment</option>
                      <option value="INTEREST_ONLY">Only Interest</option>
                      <option value="FLAT">Monthly Installment + Interest</option>
                      <option value="OTHER">Other (Flexible / Pay Anytime)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Row 3: Loan Amount, Interest Rate % */}
              <div className="add-loan-row add-loan-row-3">
                <div className="add-loan-field">
                  <label htmlFor="loanAmount" className="add-loan-label">
                    Loan Amount <span className="req-star">*</span>
                  </label>
                  <div className="add-loan-input-wrap">
                    <span className="input-prefix">{currencyPrefix}</span>
                    <input
                      id="loanAmount"
                      type="number"
                      min="1"
                      step="any"
                      className="add-loan-input has-prefix"
                      placeholder="0.00"
                      value={principalAmount}
                      onChange={(e) => setPrincipalAmount(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="add-loan-field">
                  <label htmlFor="interestRate" className="add-loan-label">
                    Interest Rate % {!isFlexible && <span className="req-star">*</span>}
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-graph-up input-icon" />
                    <input
                      id="interestRate"
                      type="number"
                      min="0"
                      step="any"
                      className="add-loan-input has-icon has-suffix"
                      placeholder={isFlexible ? 'Optional (0)' : 'e.g., 10.5'}
                      value={interestRate}
                      onChange={(e) => setInterestRate(e.target.value)}
                      required={!isFlexible}
                    />
                    <span className="input-suffix">% p.a.</span>
                  </div>
                </div>
              </div>

              {/* Row 4: Phone Number + Loan Account # / Purpose */}
              <div className="add-loan-row add-loan-row-split">
                <div className="add-loan-field">
                  <label htmlFor="loanPhone" className="add-loan-label">
                    Phone Number
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-telephone input-icon" />
                    <input
                      id="loanPhone"
                      type="tel"
                      className="add-loan-input has-icon"
                      placeholder="98XXXXXXXX"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div className="add-loan-field">
                  <label htmlFor="loanPurposeAccount" className="add-loan-label">
                    Loan Account # / Purpose
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-journal-text input-icon" />
                    <input
                      id="loanPurposeAccount"
                      type="text"
                      className="add-loan-input has-icon"
                      placeholder="e.g., A/C 0192837482 · Store expansion or stock"
                      value={purposeOrAccount}
                      onChange={(e) => setPurposeOrAccount(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Row 5: Remarks & Terms */}
              <div className="add-loan-row add-loan-row-full">
                <div className="add-loan-field">
                  <label htmlFor="loanRemarks" className="add-loan-label">
                    Remarks &amp; Terms
                  </label>
                  <div className="add-loan-input-wrap">
                    <i className="bi bi-card-text input-icon" />
                    <input
                      id="loanRemarks"
                      type="text"
                      className="add-loan-input has-icon"
                      placeholder="Collateral notes, guarantor, repayment day, or special terms..."
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Dark Live Summary Preview Card */}
            <section className="add-loan-summary-card" aria-label="Live Summary Preview">
              <div className="add-loan-summary-inner">
                <div className="add-loan-summary-left">
                  <div className="add-loan-summary-header">
                    <div className="add-loan-summary-title-group">
                      <span className="summary-live-dot" />
                      <h3>Live Summary Preview</h3>
                    </div>
                    <div className="add-loan-summary-pills">
                      <span className="summary-type-pill">{LENDER_TYPE_LABELS[lenderType]}</span>
                      <span className="summary-emi-pill">{getInterestTypeLabel(interestType)}</span>
                    </div>
                  </div>

                  <div className="add-loan-summary-grid">
                    <div className="summary-stat-item">
                      <span className="summary-stat-label">To Give &amp; Contact</span>
                      <strong className="summary-stat-value text-truncate">
                        {lenderName.trim() || 'Not specified'}
                      </strong>
                      <span className="summary-stat-sub text-truncate">
                        {phoneNumber.trim() || 'No phone'}
                        {purposeOrAccount.trim() ? ` · ${purposeOrAccount.trim()}` : ''}
                      </span>
                    </div>

                    <div className="summary-stat-item">
                      <span className="summary-stat-label">Period &amp; Schedule</span>
                      <strong className="summary-stat-value">
                        {parsedTenure > 0 ? `${parsedTenure} Months` : 'Open / Flexible'}
                      </strong>
                      <span className="summary-stat-sub">
                        {formatDisplayDate(startDate)} →{' '}
                        {hasEndDate ? formatDisplayDate(endDate) : 'Open-ended'}
                      </span>
                    </div>

                    <div className="summary-stat-item">
                      <span className="summary-stat-label">Principal &amp; Rate</span>
                      <strong className="summary-stat-value">
                        {formatCurrency(parsedPrincipal)}
                      </strong>
                      <span className="summary-stat-sub">{parsedRate}% annual interest</span>
                    </div>

                    <div className="summary-stat-item">
                      <span className="summary-stat-label">Total Interest</span>
                      <strong className="summary-stat-value text-sky">
                        {formatCurrency(emiSummary.totalInterest)}
                      </strong>
                      <span className="summary-stat-sub">
                        Total Payable: {formatCurrency(emiSummary.totalPayable)}
                      </span>
                    </div>
                  </div>

                  {remarks.trim() && (
                    <div className="add-loan-summary-remarks">
                      <i className="bi bi-chat-left-quote" />
                      <span>{remarks.trim()}</span>
                    </div>
                  )}
                </div>

                <div className="add-loan-summary-right">
                  <div className="add-loan-payable-box">
                    <span className="payable-label">{heroLabel}</span>
                    <div className="payable-value">
                      {isFlexible ? 'Pay Anytime' : formatCurrency(emiSummary.monthlyEmi)}
                    </div>
                    <div className="payable-breakdown">
                      {isFlexible
                        ? `Any amount · Principal ${formatCurrency(parsedPrincipal)} + Int ${formatCurrency(emiSummary.totalInterest)}`
                        : `Principal ${formatCurrency(parsedPrincipal)} + Int ${formatCurrency(emiSummary.totalInterest)}`}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <footer className="add-loan-footer">
              <button
                type="button"
                className="add-loan-btn-cancel"
                onClick={close}
                disabled={isSubmitting}
              >
                <i className="bi bi-arrow-left" /> Cancel
              </button>
              <button
                type="submit"
                className="add-loan-btn-submit"
                disabled={isSubmitting || !canCreateLoan}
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
                    <span>Save Loan</span>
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

export default AddLoan;
