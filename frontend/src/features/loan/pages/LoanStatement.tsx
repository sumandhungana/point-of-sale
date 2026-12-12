import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { toast } from 'react-toastify';
import {
  Loan,
  LoanTransaction,
  LenderType,
  LoanStatus,
  TransactionType,
  PaymentMode,
  fetchLoanById,
  fetchLoanTransactionsByLoanId,
  updateLoan,
  deleteLoanRecord,
  recordLoanTransaction,
  getInterestTypeLabel,
  isFlexibleLoanType,
} from '@/features/services/loanService';
import ConfirmationModal from '@/components/ConfirmationModal';
import { printHtmlContent } from '@/features/inventoryManagement/utils/printInvoice';
import { formatSystemNumber } from '@/features/services/appSettingService';
import { usePermission } from '@/core/rbac/usePermission';
import { useAppSettings } from '@/context/AppSettingsContext';
import '@/styles/LoanStatement.css';

export const LoanStatement: React.FC = () => {
  const { hasPermission, isSuperAdmin } = usePermission();
  const canEditLoan = isSuperAdmin || hasPermission('loan:update');
  const canDeleteLoan = isSuperAdmin || hasPermission('loan:delete');
  const canRecordPayment = isSuperAdmin || hasPermission('loan:payment');

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { formatCurrency, formatDate, formatTime } = useAppSettings();

  const stateLoan = (location.state as { loan?: Loan } | null)?.loan || null;

  const [loan, setLoan] = useState<Loan | null>(stateLoan);
  const [transactions, setTransactions] = useState<LoanTransaction[]>([]);
  const [loading, setLoading] = useState<boolean>(!stateLoan);
  const [error, setError] = useState<string | null>(null);

  // Transaction Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [modeFilter, setModeFilter] = useState<string>('ALL');

  // Payment Popup State ('PAYMENT_GIVEN' | 'PAYMENT_RECEIVED' | null)
  const [paymentModalType, setPaymentModalType] = useState<TransactionType | null>(null);
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [txMode, setTxMode] = useState<PaymentMode>('BANK_TRANSFER');
  const [txRef, setTxRef] = useState('');
  const [txRemarks, setTxRemarks] = useState('');
  const [isSubmittingTx, setIsSubmittingTx] = useState(false);

  // Schedule Modal State
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // Edit / View Loan Modal State (Opened when clicking Lender Name/Avatar in Top Middle)
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    lenderName: '',
    lenderType: 'BANK' as LenderType,
    phoneNumber: '',
    accountNumber: '',
    purpose: '',
    remarks: '',
    status: 'ACTIVE' as LoanStatus,
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeletingLoan, setIsDeletingLoan] = useState(false);

  const loadLoanData = useCallback(async () => {
    if (!id) {
      setError('Invalid loan ID');
      setLoading(false);
      return;
    }

    try {
      setError(null);
      const [fetchedLoan, fetchedTxs] = await Promise.all([
        fetchLoanById(id),
        fetchLoanTransactionsByLoanId(id),
      ]);

      if (!fetchedLoan && !stateLoan) {
        setError('Loan record not found');
      } else {
        setLoan(fetchedLoan || stateLoan);
      }
      setTransactions(fetchedTxs);
    } catch (err: any) {
      console.error('Error loading loan statement:', err);
      setError(err?.message || 'Failed to load loan details');
    } finally {
      setLoading(false);
    }
  }, [id, stateLoan]);

  useEffect(() => {
    void loadLoanData();
  }, [loadLoanData]);

  // Payment popup handlers
  const handleOpenPaymentModal = (type: TransactionType, defaultAmount?: number) => {
    setPaymentModalType(type);
    if (defaultAmount !== undefined) {
      setTxAmount(defaultAmount > 0 ? String(defaultAmount) : '');
    } else if (type === 'PAYMENT_GIVEN' && loan?.monthlyEmi) {
      setTxAmount(String(loan.monthlyEmi));
    } else {
      setTxAmount('');
    }
    setTxDate(new Date().toISOString().split('T')[0]);
    setTxMode('BANK_TRANSFER');
    setTxRef('');
    setTxRemarks('');
    setShowScheduleModal(false);
  };

  const handleClosePaymentModal = () => {
    setPaymentModalType(null);
    setTxAmount('');
    setTxRef('');
    setTxRemarks('');
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loan || !paymentModalType) return;

    const parsedAmount = parseFloat(txAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    setIsSubmittingTx(true);
    try {
      const result = await recordLoanTransaction({
        loanId: loan.id,
        type: paymentModalType,
        amount: parsedAmount,
        paymentDate: txDate || new Date().toISOString().split('T')[0],
        paymentMode: txMode,
        referenceNo: txRef.trim() || undefined,
        remarks: txRemarks.trim() || undefined,
      });

      setLoan(result.loan);
      setTransactions((prev) => [result.transaction, ...prev]);
      window.dispatchEvent(new CustomEvent('loanUpdated', { detail: { loanId: loan.id } }));
      toast.success(
        paymentModalType === 'PAYMENT_GIVEN'
          ? 'Repayment recorded successfully'
          : 'Received funds recorded successfully'
      );
      handleClosePaymentModal();
    } catch (err: any) {
      console.error('Failed to record loan payment:', err);
      toast.error(err?.message || 'Failed to record loan transaction');
    } finally {
      setIsSubmittingTx(false);
    }
  };

  // Edit / View Loan Modal Handlers
  const handleOpenEditModal = () => {
    if (!loan) return;
    setEditForm({
      lenderName: loan.lenderName || '',
      lenderType: loan.lenderType || 'BANK',
      phoneNumber: loan.phoneNumber || '',
      accountNumber: loan.accountNumber || '',
      purpose: loan.purpose || '',
      remarks: loan.remarks || '',
      status: loan.status || 'ACTIVE',
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditLoan || !loan) return;

    if (!editForm.lenderName.trim()) {
      toast.error('Lender name is required');
      return;
    }

    setIsSavingEdit(true);
    try {
      const updated = await updateLoan(loan.id, {
        lenderName: editForm.lenderName.trim(),
        lenderType: editForm.lenderType,
        phoneNumber: editForm.phoneNumber.trim() || undefined,
        accountNumber: editForm.accountNumber.trim() || undefined,
        purpose: editForm.purpose.trim() || undefined,
        remarks: editForm.remarks.trim() || undefined,
        status: editForm.status,
      });

      setLoan(updated);
      window.dispatchEvent(new CustomEvent('loanUpdated', { detail: { loanId: updated.id, loan: updated } }));
      toast.success('Loan updated successfully');
      setShowEditModal(false);
    } catch (err: any) {
      console.error('Error updating loan:', err);
      toast.error(err?.message || 'Failed to update loan');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDeleteLoan = async () => {
    if (!loan) return;
    setIsDeletingLoan(true);
    try {
      await deleteLoanRecord(loan.id);
      toast.success('Loan deleted successfully');
      window.dispatchEvent(new CustomEvent('loanUpdated', { detail: { loanId: loan.id, deleted: true } }));
      setShowDeleteConfirm(false);
      setShowEditModal(false);
      navigate('/others/loan');
    } catch (err: any) {
      console.error('Error deleting loan:', err);
      toast.error(err?.message || 'Failed to delete loan');
    } finally {
      setIsDeletingLoan(false);
    }
  };

  const handleCall = () => {
    const phone = loan?.phoneNumber?.trim();
    if (phone) {
      window.location.href = `tel:${phone}`;
    } else {
      toast.warning('No phone number registered for this lender');
    }
  };

  const handlePrintStatement = () => {
    if (!loan) return;
    const companyName =
      localStorage.getItem('organizationName') ||
      localStorage.getItem('companyName') ||
      'Point of Sale Store';

    const scheduleRowsHtml = (loan.schedule || [])
      .map(
        (item) => `
          <tr>
            <td class="text-center">${item.installmentNo}</td>
            <td>${formatDate(item.dueDate)}</td>
            <td class="text-end">Rs. ${formatSystemNumber(item.beginningBalance)}</td>
            <td class="text-end fw-bold" style="color: #255dce;">Rs. ${formatSystemNumber(item.emiAmount)}</td>
            <td class="text-end">Rs. ${formatSystemNumber(item.principalComponent)}</td>
            <td class="text-end">Rs. ${formatSystemNumber(item.interestComponent)}</td>
            <td class="text-end">Rs. ${formatSystemNumber(item.endingBalance)}</td>
            <td class="text-center">${item.status}</td>
          </tr>
        `
      )
      .join('');

    const html = `
      <div class="invoice-paper-header">
        <div class="invoice-brand">
          <h1>${companyName}</h1>
          <p>Official Loan Statement & Repayment Schedule</p>
        </div>
        <div class="invoice-type-banner">
          <h2>LOAN STATEMENT</h2>
          <div class="num">${loan.loanNumber}</div>
        </div>
      </div>

      <div class="invoice-meta-grid">
        <div class="invoice-party-col">
          <h4>Lender Information</h4>
          <div class="invoice-party-name">${loan.lenderName} (${loan.lenderType})</div>
          ${loan.accountNumber ? `<div class="invoice-party-detail">Account: ${loan.accountNumber}</div>` : ''}
          ${loan.phoneNumber ? `<div class="invoice-party-detail">Phone: ${loan.phoneNumber}</div>` : ''}
          ${loan.purpose ? `<div class="invoice-party-detail">Purpose: ${loan.purpose}</div>` : ''}
        </div>
        <div class="invoice-dates-col">
          <div class="invoice-info-row"><span class="invoice-info-label">Principal:</span><span class="invoice-info-val">Rs. ${formatSystemNumber(loan.principalAmount)}</span></div>
          <div class="invoice-info-row"><span class="invoice-info-label">Interest:</span><span class="invoice-info-val">${loan.interestRate}% (${getInterestTypeLabel(loan.interestType)})</span></div>
          <div class="invoice-info-row"><span class="invoice-info-label">Repayment Plan:</span><span class="invoice-info-val">${isFlexibleLoanType(loan.interestType) ? 'Flexible (Pay Anytime)' : `Rs. ${formatSystemNumber(loan.monthlyEmi)} / mo`}</span></div>
          <div class="invoice-info-row"><span class="invoice-info-label">Tenure:</span><span class="invoice-info-val">${loan.tenureMonths} Months</span></div>
        </div>
      </div>

      <div class="report-kpis">
        <div class="report-kpi"><span>Total Payable</span><span style="color: #0f172a;">Rs. ${formatSystemNumber(loan.totalPayable)}</span></div>
        <div class="report-kpi"><span>Total Repaid</span><span style="color: #059669;">Rs. ${formatSystemNumber(loan.totalPaid)}</span></div>
        <div class="report-kpi"><span>Outstanding Due</span><span style="color: #dc2626;">Rs. ${formatSystemNumber(loan.remainingBalance)}</span></div>
      </div>

      ${
        scheduleRowsHtml
          ? `<h4 style="margin: 20px 0 10px 0; font-size: 14px; text-transform: uppercase;">Amortization Schedule</h4>
             <table>
               <thead>
                 <tr>
                   <th style="width: 35px;" class="text-center">#</th>
                   <th>Due Date</th>
                   <th class="text-end">Beginning</th>
                   <th class="text-end">EMI</th>
                   <th class="text-end">Principal</th>
                   <th class="text-end">Interest</th>
                   <th class="text-end">Ending Balance</th>
                   <th class="text-center">Status</th>
                 </tr>
               </thead>
               <tbody>${scheduleRowsHtml}</tbody>
             </table>`
          : ''
      }
    `;

    printHtmlContent(html, `Loan_Statement_${loan.loanNumber}`);
  };

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (categoryFilter !== 'ALL' && tx.type !== categoryFilter) return false;
        if (modeFilter !== 'ALL' && (tx.paymentMode || '').toUpperCase() !== modeFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchRef = (tx.referenceNo || '').toLowerCase().includes(q);
          const matchRemarks = (tx.remarks || '').toLowerCase().includes(q);
          const matchMode = (tx.paymentMode || '').toLowerCase().includes(q);
          const matchAmt = String(tx.amount || '').includes(q);
          if (!matchRef && !matchRemarks && !matchMode && !matchAmt) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const tA = new Date(a.date || a.createdAt || 0).getTime();
        const tB = new Date(b.date || b.createdAt || 0).getTime();
        return tB - tA;
      });
  }, [transactions, categoryFilter, modeFilter, searchQuery]);

  const paidPercentage =
    loan && loan.totalPayable > 0
      ? Math.min(100, Math.round((loan.totalPaid / loan.totalPayable) * 100))
      : 0;

  const getPaymentModeIcon = (mode?: string) => {
    const m = (mode || '').toUpperCase();
    if (m === 'DIGITAL') return 'bi-qr-code';
    if (m === 'BANK_TRANSFER' || m === 'CHEQUE') return 'bi-bank';
    return 'bi-cash-coin';
  };

  if (loading) {
    return (
      <div className="loan-statement-container">
        <Sidebar />
        <div className="loan-statement-main">
          <div className="loan-loading-box">
            <i className="bi bi-arrow-clockwise spin" />
            <span>Loading loan statement...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="loan-statement-container">
      <Sidebar />
      <main className="loan-statement-main">
        {error && (
          <div className="alert alert-danger mb-3" role="alert">
            <i className="bi bi-exclamation-triangle-fill me-2" />
            {error}
          </div>
        )}

        {loan && (
          <>
            {/* 1. Top Profile Header Card (Centered Editable Lender Name + Cross Button on Right) */}
            <div className="loan-top-profile-card">
              <div className="loan-top-header-left" />

              <div className="loan-top-profile-info">
                <div
                  className={`loan-top-avatar-wrapper ${
                    loan.lenderType === 'BANK'
                      ? 'bank'
                      : loan.lenderType === 'INSTITUTION'
                      ? 'inst'
                      : 'person'
                  }`}
                  onClick={handleOpenEditModal}
                  title={canEditLoan ? 'Click to edit loan details' : 'View loan details'}
                >
                  <i
                    className={`bi ${
                      loan.lenderType === 'BANK'
                        ? 'bi-bank'
                        : loan.lenderType === 'INSTITUTION'
                        ? 'bi-building'
                        : 'bi-person-fill'
                    }`}
                  />
                </div>
                <div className="loan-top-details">
                  <h2
                    className="loan-top-name"
                    onClick={handleOpenEditModal}
                    title={canEditLoan ? 'Click to edit loan details' : 'View loan details'}
                  >
                    {loan.lenderName}
                    <i className="bi bi-pencil-square loan-edit-name-icon" />
                  </h2>
                  <div className="loan-top-meta-row">
                    <span>
                      <i className="bi bi-hash" />
                      {loan.loanNumber}
                    </span>
                    <span>•</span>
                    <span>{loan.lenderType}</span>
                    {loan.phoneNumber && (
                      <>
                        <span>•</span>
                        <span>
                          <i className="bi bi-telephone" />
                          {loan.phoneNumber}
                        </span>
                      </>
                    )}
                    {loan.accountNumber && (
                      <>
                        <span>•</span>
                        <span>
                          <i className="bi bi-credit-card-2-front" />
                          {loan.accountNumber}
                        </span>
                      </>
                    )}
                    {loan.startDate && (
                      <>
                        <span>•</span>
                        <span>
                          <i className="bi bi-calendar-event" />
                          {formatDate(loan.startDate)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="loan-top-header-right">
                <button
                  type="button"
                  className="loan-top-icon-btn"
                  onClick={() => setShowScheduleModal(true)}
                  title="View Monthly EMI Schedule"
                >
                  <i className="bi bi-calendar3" />
                  <span>Schedule</span>
                </button>
                <button
                  type="button"
                  className="loan-top-icon-btn"
                  onClick={handlePrintStatement}
                  title="Print Loan Statement"
                >
                  <i className="bi bi-printer" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  className="loan-top-icon-btn"
                  onClick={handleCall}
                  title={loan.phoneNumber || 'No phone number available'}
                >
                  <i className="bi bi-telephone" />
                  <span>Call</span>
                </button>
                <button
                  type="button"
                  className="loan-top-close-btn"
                  onClick={() => navigate('/others/loan')}
                  aria-label="Back to Loans"
                  title="Close"
                >
                  <i className="bi bi-x-lg" />
                </button>
              </div>
            </div>

            {/* 2. Compact Three Summary Boxes (Matching Staff & Rental Payment) */}
            <div className="loan-payment-three-boxes">
              <div className="loan-payment-summary-card loan-due-card">
                <div className="loan-payment-card-content">
                  <div className="loan-payment-icon loan-icon-danger">
                    <i className="bi bi-clock-history" />
                  </div>
                  <div className="loan-payment-card-info">
                    <span className="loan-payment-summary-title">Due Amount</span>
                    <div
                      className="loan-payment-summary-amount"
                      style={{ color: loan.remainingBalance > 0 ? '#dc2626' : '#059669' }}
                    >
                      {formatCurrency(loan.remainingBalance || 0)}
                    </div>
                    <span className="loan-payment-card-subtitle">
                      {loan.remainingBalance > 0
                        ? `Payable ${formatCurrency(loan.totalPayable)} − Paid ${formatCurrency(loan.totalPaid)}`
                        : 'Loan fully settled'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="loan-payment-summary-card loan-paid-card">
                <div className="loan-payment-card-content">
                  <div className="loan-payment-icon loan-icon-success">
                    <i className="bi bi-check-circle" />
                  </div>
                  <div className="loan-payment-card-info">
                    <span className="loan-payment-summary-title">Paid Amount</span>
                    <div className="loan-payment-summary-amount" style={{ color: '#059669' }}>
                      {formatCurrency(loan.totalPaid || 0)}
                    </div>
                    <span className="loan-payment-card-subtitle">
                      {isFlexibleLoanType(loan.interestType)
                        ? 'Flexible repayment (any amount / time)'
                        : `EMI: ${formatCurrency(loan.monthlyEmi || 0)} / month`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="loan-payment-summary-card loan-total-card">
                <div className="loan-payment-card-content">
                  <div className="loan-payment-icon loan-icon-primary">
                    <i className="bi bi-bank" />
                  </div>
                  <div className="loan-payment-card-info">
                    <span className="loan-payment-summary-title">Total Payable</span>
                    <div className="loan-payment-summary-amount" style={{ color: '#255dce' }}>
                      {formatCurrency(loan.totalPayable || 0)}
                    </div>
                    <span className="loan-payment-card-subtitle">
                      {paidPercentage}% paid • Principal {formatCurrency(loan.principalAmount || 0)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="loan-payment-summary-card loan-emi-card">
                <div className="loan-payment-card-content">
                  <div className="loan-payment-icon loan-icon-emi">
                    <i className="bi bi-wallet2" />
                  </div>
                  <div className="loan-payment-card-info">
                    <span className="loan-payment-summary-title">
                      {isFlexibleLoanType(loan.interestType) ? 'Repayment Plan' : 'Monthly EMI'}
                    </span>
                    <div className="loan-payment-summary-amount" style={{ color: '#0284c7' }}>
                      {isFlexibleLoanType(loan.interestType)
                        ? 'Flexible'
                        : formatCurrency(loan.monthlyEmi || 0)}
                    </div>
                    <span className="loan-payment-card-subtitle">
                      {isFlexibleLoanType(loan.interestType)
                        ? `${loan.interestRate}% • Pay random amount anytime`
                        : `${loan.interestRate}% (${loan.interestType}) • ${loan.tenureMonths}m`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Loan Transactions List (Card Layout Matching Staff Payment) */}
            <section className="loan-payment-history-card">
              <div className="loan-payment-history-header">
                <div className="loan-payment-history-title">
                  <i className="bi bi-receipt-cutoff" />
                  <div>
                    <h3>Loan Transactions</h3>
                    <span>
                      {filteredTransactions.length}{' '}
                      {filteredTransactions.length === 1 ? 'transaction' : 'transactions'} • Total Repaid:{' '}
                      {formatCurrency(loan.totalPaid || 0)}
                    </span>
                  </div>
                </div>

                <div className="loan-transactions-filters">
                  <div className="loan-tx-search-box">
                    <i className="bi bi-search" />
                    <input
                      type="text"
                      placeholder="Search ref, remarks, amount..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <select
                    className="loan-tx-dropdown"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="ALL">All Types</option>
                    <option value="PAYMENT_GIVEN">You Gave (Repay)</option>
                    <option value="PAYMENT_RECEIVED">You Received</option>
                  </select>

                  <select
                    className="loan-tx-dropdown"
                    value={modeFilter}
                    onChange={(e) => setModeFilter(e.target.value)}
                  >
                    <option value="ALL">All Modes</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="DIGITAL">Digital / QR</option>
                  </select>
                </div>
              </div>

              <div className="loan-payment-history-list">
                {filteredTransactions.length === 0 ? (
                  <div className="loan-payment-empty-state">
                    <i className="bi bi-inbox me-2" />
                    No loan transactions recorded yet
                  </div>
                ) : (
                  filteredTransactions.map((tx) => {
                    const isReceived = tx.type === 'PAYMENT_RECEIVED';
                    const formattedDate = formatDate(tx.date || tx.createdAt);
                    const formattedTime = formatTime(tx.createdAt || tx.date);
                    const modeLabel = (tx.paymentMode || 'BANK_TRANSFER').replace('_', ' ');
                    const combinedRemarks = [
                      tx.referenceNo ? `Ref: ${tx.referenceNo}` : '',
                      tx.remarks || '',
                    ]
                      .filter(Boolean)
                      .join(' • ');

                    return (
                      <div key={tx.id} className="loan-payment-history-item">
                        <div className="loan-payment-history-details">
                          <div className="loan-payment-history-top-row">
                            <span
                              className={
                                isReceived ? 'loan-tx-badge-received' : 'loan-tx-badge-given'
                              }
                            >
                              {isReceived ? 'You Received (Loan Inflow)' : 'You Gave (EMI / Repayment)'}
                            </span>

                            <div className="loan-tx-top-right">
                              <div className="loan-payment-history-total">
                                {formatCurrency(Math.abs(tx.amount || 0))}
                              </div>
                            </div>
                          </div>

                          <div className="loan-payment-history-row">
                            <span className="loan-payment-history-label">
                              <i className={`bi ${getPaymentModeIcon(tx.paymentMode)}`} />
                              Payment Mode:
                            </span>
                            <span className="loan-payment-history-value">
                              <span className="loan-payment-mode-badge">{modeLabel}</span>
                            </span>
                          </div>

                          <div className="loan-payment-history-row">
                            <span className="loan-payment-history-label">
                              <i className="bi bi-clock" />
                              Date/Time:
                            </span>
                            <span className="loan-payment-history-value">
                              {formattedDate}
                              {formattedTime ? ` ${formattedTime}` : ''}
                            </span>
                          </div>

                          <div className="loan-payment-history-row">
                            <span className="loan-payment-history-label">
                              <i className="bi bi-chat-text" />
                              Remarks:
                            </span>
                            <span className="loan-payment-history-value">
                              {combinedRemarks || '-'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Sticky Bottom Action Buttons */}
      {canRecordPayment && loan && (
        <div className="loan-sticky-actions-bar">
          <button
            type="button"
            className="loan-sticky-btn gave"
            onClick={() => handleOpenPaymentModal('PAYMENT_GIVEN', loan.monthlyEmi)}
          >
            <i className="bi bi-arrow-up-circle" />
            <span>You Gave</span>
          </button>

          <button
            type="button"
            className="loan-sticky-btn received"
            onClick={() => handleOpenPaymentModal('PAYMENT_RECEIVED', 0)}
          >
            <i className="bi bi-arrow-down-circle" />
            <span>You Received</span>
          </button>
        </div>
      )}

      {/* =================================================================
          Edit / View Loan Modal (Opened from Middle Lender Name / Avatar)
          ================================================================= */}
      {showEditModal && loan && (
        <div className="loan-popup-overlay" onClick={() => !isSavingEdit && setShowEditModal(false)}>
          <div
            className="loan-popup-card loan-edit-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="loan-popup-header edit">
              <h3>
                <i className={`bi ${canEditLoan ? 'bi-pencil-square' : 'bi-eye'} me-2`} />
                {canEditLoan ? 'Edit Loan Account' : 'View Loan Account'}
              </h3>
              <button
                type="button"
                className="loan-popup-close"
                onClick={() => setShowEditModal(false)}
                disabled={isSavingEdit}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="loan-edit-form">
              <div className="loan-popup-body">
                <div className="loan-edit-grid">
                  <div className="loan-form-group loan-edit-full">
                    <label className="loan-form-label">Lender Name *</label>
                    <input
                      type="text"
                      className="loan-form-control"
                      value={editForm.lenderName}
                      onChange={(e) => setEditForm((f) => ({ ...f, lenderName: e.target.value }))}
                      disabled={!canEditLoan}
                      required
                    />
                  </div>

                  <div className="loan-form-group">
                    <label className="loan-form-label">Lender Source / Type</label>
                    <select
                      className="loan-form-control"
                      value={editForm.lenderType}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, lenderType: e.target.value as LenderType }))
                      }
                      disabled={!canEditLoan}
                    >
                      <option value="BANK">Commercial Bank</option>
                      <option value="PERSON">Individual / Person</option>
                      <option value="INSTITUTION">Institution / Cooperative</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div className="loan-form-group">
                    <label className="loan-form-label">Phone Number</label>
                    <input
                      type="text"
                      className="loan-form-control"
                      value={editForm.phoneNumber}
                      onChange={(e) => setEditForm((f) => ({ ...f, phoneNumber: e.target.value }))}
                      disabled={!canEditLoan}
                      placeholder="e.g. +977-9800000000"
                    />
                  </div>

                  <div className="loan-form-group">
                    <label className="loan-form-label">Account # / Ref</label>
                    <input
                      type="text"
                      className="loan-form-control"
                      value={editForm.accountNumber}
                      onChange={(e) => setEditForm((f) => ({ ...f, accountNumber: e.target.value }))}
                      disabled={!canEditLoan}
                      placeholder="Account number"
                    />
                  </div>

                  <div className="loan-form-group">
                    <label className="loan-form-label">Status</label>
                    <select
                      className="loan-form-control"
                      value={editForm.status}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, status: e.target.value as LoanStatus }))
                      }
                      disabled={!canEditLoan}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="CLOSED">CLOSED</option>
                      <option value="OVERDUE">OVERDUE</option>
                    </select>
                  </div>

                  <div className="loan-form-group loan-edit-full">
                    <label className="loan-form-label">Purpose</label>
                    <input
                      type="text"
                      className="loan-form-control"
                      value={editForm.purpose}
                      onChange={(e) => setEditForm((f) => ({ ...f, purpose: e.target.value }))}
                      disabled={!canEditLoan}
                      placeholder="Purpose of loan"
                    />
                  </div>

                  <div className="loan-form-group loan-edit-full">
                    <label className="loan-form-label">Remarks / Notes</label>
                    <input
                      type="text"
                      className="loan-form-control"
                      value={editForm.remarks}
                      onChange={(e) => setEditForm((f) => ({ ...f, remarks: e.target.value }))}
                      disabled={!canEditLoan}
                      placeholder="Optional notes..."
                    />
                  </div>
                </div>
              </div>

              <div className="loan-popup-footer loan-edit-footer">
                {canDeleteLoan && (
                  <button
                    type="button"
                    className="loan-btn-delete-item"
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={isSavingEdit || isDeletingLoan}
                  >
                    <i className="bi bi-trash" /> Delete
                  </button>
                )}

                <div className="loan-edit-footer-right">
                  <button
                    type="button"
                    className="loan-btn-cancel"
                    onClick={() => setShowEditModal(false)}
                    disabled={isSavingEdit}
                  >
                    {canEditLoan ? 'Cancel' : 'Close'}
                  </button>

                  {canEditLoan && (
                    <button type="submit" className="loan-btn-submit edit" disabled={isSavingEdit}>
                      {isSavingEdit ? (
                        <>
                          <i className="bi bi-arrow-clockwise spin me-1" /> Saving...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-check-lg me-1" /> Save Changes
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================
          EMI Amortization Schedule Modal
          ================================================================= */}
      {showScheduleModal && loan && (
        <div className="loan-popup-overlay" onClick={() => setShowScheduleModal(false)}>
          <div
            className="loan-popup-card loan-schedule-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="loan-popup-header edit">
              <h3>
                <i className="bi bi-calendar3 me-2" />
                Monthly EMI Schedule ({(loan.schedule || []).length})
              </h3>
              <button
                type="button"
                className="loan-popup-close"
                onClick={() => setShowScheduleModal(false)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="loan-popup-body">
              {(loan.schedule || []).length === 0 ? (
                <div className="loan-payment-empty-state">No amortization schedule available.</div>
              ) : (
                <div className="loan-schedule-table-wrap">
                  <table className="loan-schedule-table">
                    <thead>
                      <tr>
                        <th style={{ width: '40px' }}>#</th>
                        <th>Due Date</th>
                        <th className="text-end">EMI</th>
                        <th className="text-end">Principal</th>
                        <th className="text-end">Interest</th>
                        <th className="text-end">Ending</th>
                        <th className="text-center">Status</th>
                        {canRecordPayment && <th className="text-center">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {loan.schedule.map((item) => (
                        <tr key={item.installmentNo}>
                          <td className="text-center">{item.installmentNo}</td>
                          <td>{formatDate(item.dueDate)}</td>
                          <td className="text-end fw-bold" style={{ color: '#255dce' }}>
                            {formatCurrency(item.emiAmount)}
                          </td>
                          <td className="text-end">{formatCurrency(item.principalComponent)}</td>
                          <td className="text-end">{formatCurrency(item.interestComponent)}</td>
                          <td className="text-end">{formatCurrency(item.endingBalance)}</td>
                          <td className="text-center">
                            <span
                              className={`loan-sched-badge ${
                                item.status === 'PAID' ? 'paid' : 'pending'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          {canRecordPayment && (
                            <td className="text-center">
                              {item.status === 'PENDING' ? (
                                <button
                                  type="button"
                                  className="loan-quick-btn"
                                  onClick={() =>
                                    handleOpenPaymentModal('PAYMENT_GIVEN', item.emiAmount)
                                  }
                                >
                                  Pay EMI
                                </button>
                              ) : (
                                <span style={{ color: '#059669', fontSize: '0.75rem', fontWeight: 600 }}>
                                  Paid
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="loan-popup-footer">
              <button
                type="button"
                className="loan-btn-cancel"
                onClick={() => setShowScheduleModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          You Gave / You Received Payment Popup Modal
          ================================================================= */}
      {paymentModalType && loan && (
        <div
          className="loan-popup-overlay"
          onClick={() => !isSubmittingTx && handleClosePaymentModal()}
        >
          <div className="loan-popup-card" onClick={(e) => e.stopPropagation()}>
            <div
              className={`loan-popup-header ${
                paymentModalType === 'PAYMENT_GIVEN' ? 'gave' : 'received'
              }`}
            >
              <h3>
                <i
                  className={`bi ${
                    paymentModalType === 'PAYMENT_GIVEN'
                      ? 'bi-arrow-up-circle'
                      : 'bi-arrow-down-circle'
                  } me-2`}
                />
                {paymentModalType === 'PAYMENT_GIVEN'
                  ? 'You Gave (EMI / Repayment)'
                  : 'You Received (Loan Inflow)'}
              </h3>
              <button
                type="button"
                className="loan-popup-close"
                onClick={handleClosePaymentModal}
                disabled={isSubmittingTx}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment}>
              <div className="loan-popup-body">
                {paymentModalType === 'PAYMENT_GIVEN' && loan.remainingBalance > 0 && (
                  <div className="loan-quick-fill-row">
                    <span className="loan-quick-fill-label">
                      Due: <strong>{formatCurrency(loan.remainingBalance)}</strong>
                    </span>
                    <div className="d-flex gap-2">
                      {loan.monthlyEmi > 0 && (
                        <button
                          type="button"
                          className="loan-quick-btn"
                          onClick={() => setTxAmount(String(loan.monthlyEmi))}
                        >
                          EMI ({formatCurrency(loan.monthlyEmi)})
                        </button>
                      )}
                      <button
                        type="button"
                        className="loan-quick-btn"
                        onClick={() => setTxAmount(String(loan.remainingBalance))}
                      >
                        Pay Full Due
                      </button>
                    </div>
                  </div>
                )}

                <div className="loan-form-group">
                  <label className="loan-form-label">Amount *</label>
                  <input
                    type="number"
                    className="loan-form-control"
                    placeholder="Enter amount"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    min="0.01"
                    step="0.01"
                    required
                    autoFocus
                  />
                </div>

                <div className="loan-edit-grid">
                  <div className="loan-form-group">
                    <label className="loan-form-label">Date *</label>
                    <input
                      type="date"
                      className="loan-form-control"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="loan-form-group">
                    <label className="loan-form-label">Payment Mode</label>
                    <select
                      className="loan-form-control"
                      value={txMode}
                      onChange={(e) => setTxMode(e.target.value as PaymentMode)}
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CASH">Cash</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="DIGITAL">Digital / QR</option>
                    </select>
                  </div>
                </div>

                <div className="loan-form-group">
                  <label className="loan-form-label">Reference No. (Optional)</label>
                  <input
                    type="text"
                    className="loan-form-control"
                    placeholder="e.g. TXN-98123 / Cheque #"
                    value={txRef}
                    onChange={(e) => setTxRef(e.target.value)}
                  />
                </div>

                <div className="loan-form-group">
                  <label className="loan-form-label">Remarks (Optional)</label>
                  <input
                    type="text"
                    className="loan-form-control"
                    placeholder="e.g. Monthly EMI installment..."
                    value={txRemarks}
                    onChange={(e) => setTxRemarks(e.target.value)}
                  />
                </div>
              </div>

              <div className="loan-popup-footer">
                <button
                  type="button"
                  className="loan-btn-cancel"
                  onClick={handleClosePaymentModal}
                  disabled={isSubmittingTx}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`loan-btn-submit ${
                    paymentModalType === 'PAYMENT_GIVEN' ? 'gave' : 'received'
                  }`}
                  disabled={isSubmittingTx}
                >
                  {isSubmittingTx ? (
                    <>
                      <i className="bi bi-arrow-clockwise spin me-1" /> Saving...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-lg me-1" /> Confirm Transaction
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Loan Confirmation Modal */}
      <ConfirmationModal
        isOpen={showDeleteConfirm}
        title="Delete Loan Account"
        message={`Are you sure you want to delete loan "${loan?.lenderName} (${loan?.loanNumber})"? This action cannot be undone.`}
        confirmText={isDeletingLoan ? 'Deleting...' : 'Delete'}
        cancelText="Cancel"
        onConfirm={handleConfirmDeleteLoan}
        onClose={() => !isDeletingLoan && setShowDeleteConfirm(false)}
        type="danger"
      />
    </div>
  );
};
