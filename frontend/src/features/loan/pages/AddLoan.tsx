import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FormPageLayout,
  FormSection,
  FormGrid,
  FormField,
  FormCheck,
  FormAlert,
  FormButton,
  FormActions,
  fieldClass,
} from '@/components/form/FormPage';
import {
  calculateEMI,
  createLoan,
  CreateLoanPayload,
  InterestType,
  LenderType,
} from '@/features/services/loanService';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
// Still needed for the dark live-summary (EMI preview) panel.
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

const EMI_TYPE_LABELS: Record<InterestType, string> = {
  REDUCING: 'Monthly Installment',
  INTEREST_ONLY: 'Only Interest',
  FLAT: 'Monthly Installment + Interest',
};

export const AddLoan: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formatCurrency, settings } = useAppSettings();
  const { hasPermission } = usePermission();

  const canCreateLoan = hasPermission('loan:create');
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

    if (interestRate === '' || parsedRate < 0) {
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
        ...(hasEndDate && endDate ? { endDate } : {}),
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

  const heroLabel =
    interestType === 'INTEREST_ONLY'
      ? 'Monthly Interest'
      : interestType === 'FLAT'
      ? 'Monthly Installment + Interest'
      : 'Monthly Installment';

  const close = () => navigate('/others/loan');

  return (
    <FormPageLayout
      width="lg"
      icon="bi-bank"
      title="Add Loan"
      subtitle="Record borrowing agreement, interest plan & repayment schedule"
      onClose={close}
    >
      <form onSubmit={handleSubmit} noValidate>
        {!canCreateLoan && (
          <FormAlert type="warning">You do not have permission to create loan records.</FormAlert>
        )}
        <FormAlert type="error" onDismiss={() => setErrorMsg('')}>
          {errorMsg}
        </FormAlert>
        <FormAlert type="success" onDismiss={() => setSuccessMsg('')}>
          {successMsg}
        </FormAlert>

        <FormSection title="Lender Details" icon="bi-building">
          <FormGrid columns={3}>
            <FormField label="Loan Type" icon="bi-building" required htmlFor="loanType">
              <select
                id="loanType"
                className={fieldClass.select}
                value={lenderType}
                onChange={(e) => setLenderType(e.target.value as LenderType)}
              >
                <option value="BANK">Commercial Bank</option>
                <option value="INSTITUTION">Co-operative</option>
                <option value="PERSON">Individual</option>
                <option value="OTHER">Other</option>
              </select>
            </FormField>

            <FormField label="To Give Name" icon="bi-person-badge" required htmlFor="toGiveName">
              <input
                id="toGiveName"
                type="text"
                className={fieldClass.input}
                placeholder="Bank, Co-operative, or Person name"
                value={lenderName}
                onChange={(e) => setLenderName(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Phone Number" icon="bi-telephone" htmlFor="loanPhone">
              <input
                id="loanPhone"
                type="tel"
                className={fieldClass.input}
                placeholder="98XXXXXXXX"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </FormField>
          </FormGrid>
        </FormSection>

        <FormSection title="Loan Period" icon="bi-calendar-range">
          <FormGrid columns={3}>
            <FormField
              label="Loan Period (Months)"
              icon="bi-hourglass-split"
              required
              htmlFor="loanPeriod"
              hint={
                <span style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                  Quick:
                  {[6, 12, 24].map((m) => (
                    <FormButton
                      key={m}
                      size="sm"
                      variant={parsedTenure === m ? 'primary' : 'light'}
                      onClick={() => applyQuickTenure(m)}
                      title={`Set ${m} months`}
                    >
                      {m}m
                    </FormButton>
                  ))}
                </span>
              }
            >
              <input
                id="loanPeriod"
                type="number"
                min="1"
                max="360"
                className={fieldClass.input}
                placeholder="e.g., 12"
                value={tenureMonths}
                onChange={(e) => handleTenureChange(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Start Date" icon="bi-calendar-event" required htmlFor="loanStartDate">
              <input
                id="loanStartDate"
                type="date"
                className={fieldClass.input}
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                required
              />
            </FormField>

            <FormField label="End Date" icon="bi-calendar-check" required={hasEndDate} htmlFor="loanEndDate">
              {hasEndDate ? (
                <input
                  id="loanEndDate"
                  type="date"
                  className={fieldClass.input}
                  value={endDate}
                  min={startDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  required
                />
              ) : (
                <input
                  id="loanEndDate"
                  type="text"
                  className={fieldClass.input}
                  value="No fixed end date"
                  disabled
                  readOnly
                />
              )}
            </FormField>

            <FormField span="full">
              <FormCheck
                id="loanHasEndDate"
                checked={hasEndDate}
                onChange={() => handleEndDateToggle()}
                label="Confirmed end date"
                description={
                  hasEndDate
                    ? 'Untick for an open-ended loan with no fixed end date.'
                    : 'Open-ended loan. Tick to set a confirmed end date.'
                }
              />
            </FormField>
          </FormGrid>
        </FormSection>

        <FormSection title="Amount & Interest" icon="bi-cash-stack">
          <FormGrid columns={3}>
            <FormField label="Loan Amount" icon="bi-currency-exchange" required htmlFor="loanAmount">
              <div className="fp-input-group">
                <span className="fp-addon">{currencyPrefix}</span>
                <input
                  id="loanAmount"
                  type="number"
                  min="1"
                  step="any"
                  className={fieldClass.input}
                  placeholder="0.00"
                  value={principalAmount}
                  onChange={(e) => setPrincipalAmount(e.target.value)}
                  required
                />
              </div>
            </FormField>

            <FormField label="Interest Rate %" icon="bi-graph-up" required htmlFor="interestRate">
              <div className="fp-input-group">
                <input
                  id="interestRate"
                  type="number"
                  min="0"
                  step="any"
                  className={fieldClass.input}
                  placeholder="e.g., 10.5"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  required
                />
                <span className="fp-addon">% p.a.</span>
              </div>
            </FormField>

            <FormField label="EMI Type" icon="bi-percent" required htmlFor="emiType">
              <select
                id="emiType"
                className={fieldClass.select}
                value={interestType}
                onChange={(e) => setInterestType(e.target.value as InterestType)}
              >
                <option value="REDUCING">Monthly Installment</option>
                <option value="INTEREST_ONLY">Only Interest</option>
                <option value="FLAT">Monthly Installment + Interest</option>
              </select>
            </FormField>
          </FormGrid>
        </FormSection>

        <FormSection title="Additional Information" icon="bi-journal-text">
          <FormGrid>
            <FormField
              label="Loan Account # / Purpose"
              icon="bi-journal-text"
              span="full"
              htmlFor="loanPurposeAccount"
            >
              <input
                id="loanPurposeAccount"
                type="text"
                className={fieldClass.input}
                placeholder="e.g., A/C 0192837482 · Store expansion or stock"
                value={purposeOrAccount}
                onChange={(e) => setPurposeOrAccount(e.target.value)}
              />
            </FormField>

            <FormField label="Remarks & Terms" icon="bi-card-text" span="full" htmlFor="loanRemarks">
              <input
                id="loanRemarks"
                type="text"
                className={fieldClass.input}
                placeholder="Collateral notes, guarantor, repayment day, or special terms..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </FormField>
          </FormGrid>
        </FormSection>

        <FormSection title="Live Summary Preview" icon="bi-calculator">
          {/* Dark EMI preview panel — styled by AddLoan.css */}
          <div className="add-loan-summary-card" aria-label="Live summary preview">
            <div className="add-loan-summary-inner">
              <div className="add-loan-summary-left">
                <div className="add-loan-summary-header">
                  <div className="add-loan-summary-title-group">
                    <span className="summary-live-dot" />
                    <h3>Live Preview</h3>
                  </div>
                  <div className="add-loan-summary-pills">
                    <span className="summary-type-pill">{LENDER_TYPE_LABELS[lenderType]}</span>
                    <span className="summary-emi-pill">{EMI_TYPE_LABELS[interestType]}</span>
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
                  <div className="payable-value">{formatCurrency(emiSummary.monthlyEmi)}</div>
                  <div className="payable-breakdown">
                    Principal {formatCurrency(parsedPrincipal)} + Int{' '}
                    {formatCurrency(emiSummary.totalInterest)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </FormSection>

        <FormActions
          onCancel={close}
          saving={isSubmitting}
          submitDisabled={!canCreateLoan}
          submitLabel="Save Loan"
        />
      </form>
    </FormPageLayout>
  );
};

export default AddLoan;
