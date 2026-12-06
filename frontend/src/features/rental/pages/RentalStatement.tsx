import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { toast } from 'react-toastify';
import {
  fetchRental,
  addRental,
  deleteRental,
  RentalItemDto,
} from '@/features/services/rentalItemService';
import {
  getRentalPayments,
  fetchRentalPaymentsApi,
  addRentalPayment,
  updateRentalPayment,
  deleteRentalPayment,
  getRentalSummary,
  getRentalDirection,
  RentalPaymentTransaction,
  RentalPaymentSummary,
} from '@/features/services/rentalPaymentService';
import { deletePayment, updatePayment } from '@/features/services/paymentService';
import ConfirmationModal from '@/components/ConfirmationModal';
import { TransactionDetailModal, TransactionDetailData } from '@/components/TransactionDetailModal';
import { usePermission } from '@/core/rbac/usePermission';
import { useAppSettings } from '@/context/AppSettingsContext';
import '@/styles/RentalStatement.css';

const toInputDate = (val?: string | null): string => {
  if (!val) return '';
  const raw = String(val).split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(val);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const RentalStatement: React.FC = () => {
  const { hasPermission } = usePermission();
  const { formatCurrency, formatDate, formatTime, settings } = useAppSettings();
  const currencySymbol = settings.currency || 'Rs.';

  const canPayRental = hasPermission('rental:payment');
  const canEditRental =
    hasPermission('rental:update') ||
    hasPermission('rental:add') ||
    hasPermission('rental:create');
  const canDeleteRental = hasPermission('rental:delete');

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const rentalId = id ? parseInt(id, 10) : 0;

  // Rental Item details
  const [rentalItem, setRentalItem] = useState<RentalItemDto | null>(
    location.state?.rentalItem || null
  );
  const [loading, setLoading] = useState<boolean>(!rentalItem);
  const [error, setError] = useState<string | null>(null);

  // Transactions & Summary
  const [payments, setPayments] = useState<RentalPaymentTransaction[]>([]);
  const [summary, setSummary] = useState<RentalPaymentSummary>({
    totalRentalAmount: 0,
    totalGiven: 0,
    totalReceived: 0,
    netPaid: 0,
    remainingBalance: 0,
    isFullyPaid: false,
  });

  // Payment Modals
  const [showGaveModal, setShowGaveModal] = useState<boolean>(false);
  const [showReceivedModal, setShowReceivedModal] = useState<boolean>(false);
  const [editingTransactionId, setEditingTransactionId] = useState<string | null>(null);

  // Transaction Detail Popup State
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionDetailData | null>(null);
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState<boolean>(false);

  // Edit Item Modal (triggered by clicking middle item name / icon)
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [isDeletingItem, setIsDeletingItem] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [editForm, setEditForm] = useState({
    rentalItemName: '',
    phoneNumber: '',
    address: '',
    rentalAmount: '',
    rentalPeriod: 'Daily',
    startDate: '',
    endDate: '',
    remarks: '',
  });

  // Payment Form States
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'CARD' | 'QR' | 'BANK' | 'CHEQUE'>('CASH');
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().substring(0, 10)
  );
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [paymentRemarks, setPaymentRemarks] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [modeFilter, setModeFilter] = useState<string>('ALL');

  // Escape key closes open modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDeleteConfirm) return;
        if (showEditModal) setShowEditModal(false);
        if (showGaveModal) setShowGaveModal(false);
        if (showReceivedModal) setShowReceivedModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showEditModal, showGaveModal, showReceivedModal, showDeleteConfirm]);

  const refreshTransactions = useCallback(
    async (forceRefresh = false, overrideRentalAmount?: number) => {
      if (!rentalId) return;

      const effectiveRentalAmount =
        overrideRentalAmount !== undefined ? overrideRentalAmount : rentalItem?.rentalAmount || 0;

      const cached = getRentalPayments(rentalId);
      if (cached && cached.length > 0) {
        setPayments(cached);
        setSummary(getRentalSummary(rentalId, effectiveRentalAmount, cached));
      }

      try {
        const freshPayments = await fetchRentalPaymentsApi(rentalId, forceRefresh);
        setPayments(freshPayments);
        setSummary(getRentalSummary(rentalId, effectiveRentalAmount, freshPayments));
      } catch (err) {
        console.error('Failed to load rental payments from backend API:', err);
      }
    },
    [rentalId, rentalItem?.rentalAmount]
  );

  useEffect(() => {
    let isCancelled = false;

    const initData = async () => {
      let currentItem = rentalItem;

      if (!currentItem || currentItem.id !== rentalId) {
        setLoading(true);
        setError(null);
        try {
          const items = await fetchRental(true);
          if (isCancelled) return;
          const found = (items || []).find((item) => Number(item.id) === rentalId);
          if (found) {
            setRentalItem(found);
            currentItem = found;
          } else {
            setError(`Rental item with ID #${rentalId} not found.`);
          }
        } catch (err) {
          if (isCancelled) return;
          console.error('Failed to fetch rental item:', err);
          setError('Unable to load rental item details.');
        } finally {
          if (!isCancelled) setLoading(false);
        }
      }

      if (rentalId && !isCancelled) {
        const cached = getRentalPayments(rentalId);
        const amt = currentItem?.rentalAmount || 0;
        if (cached && cached.length > 0) {
          setPayments(cached);
          setSummary(getRentalSummary(rentalId, amt, cached));
        }

        try {
          const freshPayments = await fetchRentalPaymentsApi(rentalId);
          if (isCancelled) return;
          setPayments(freshPayments);
          setSummary(getRentalSummary(rentalId, amt, freshPayments));
        } catch (err) {
          console.error('Failed to load rental payments:', err);
        }
      }
    };

    void initData();

    return () => {
      isCancelled = true;
    };
  }, [rentalId]);

  const handleOpenEditModal = () => {
    if (!rentalItem) return;
    setEditForm({
      rentalItemName: rentalItem.rentalItemName || '',
      phoneNumber: rentalItem.phoneNumber || '',
      address: rentalItem.address || '',
      rentalAmount:
        rentalItem.rentalAmount !== undefined && rentalItem.rentalAmount !== null
          ? String(rentalItem.rentalAmount)
          : '',
      rentalPeriod: rentalItem.rentalPeriod || 'Daily',
      startDate: toInputDate(rentalItem.startDate),
      endDate: toInputDate(rentalItem.endDate),
      remarks: rentalItem.remarks || '',
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditRental || !rentalId) return;

    if (!editForm.rentalItemName.trim()) {
      toast.error('Rental item name is required');
      return;
    }
    if (!editForm.phoneNumber.trim()) {
      toast.error('Phone number is required');
      return;
    }
    const parsedAmt = parseFloat(editForm.rentalAmount);
    if (isNaN(parsedAmt) || parsedAmt <= 0) {
      toast.error('Rental amount must be greater than 0');
      return;
    }
    if (!editForm.startDate || !editForm.endDate) {
      toast.error('Start and end dates are required');
      return;
    }
    if (editForm.endDate < editForm.startDate) {
      toast.error('End date cannot be before start date');
      return;
    }

    setIsSavingEdit(true);
    try {
      const startIso = `${editForm.startDate}T00:00:00`;
      const endIso = `${editForm.endDate}T23:59:59`;

      await addRental(
        {
          rentalItemName: editForm.rentalItemName.trim(),
          phoneNumber: editForm.phoneNumber.trim(),
          address: editForm.address.trim(),
          rentalAmount: parsedAmt,
          rentalPeriod: editForm.rentalPeriod,
          startDate: startIso,
          endDate: endIso,
          remarks: editForm.remarks.trim(),
        },
        true,
        rentalId
      );

      // Re-fetch fresh list or apply updated object immediately
      let updatedItem: RentalItemDto | null = null;
      try {
        const freshList = await fetchRental(true);
        updatedItem = freshList.find((r) => Number(r.id) === rentalId) || null;
      } catch {
        // fallback below
      }

      const finalItem: RentalItemDto = updatedItem || {
        ...(rentalItem as RentalItemDto),
        id: rentalId,
        rentalItemName: editForm.rentalItemName.trim(),
        phoneNumber: editForm.phoneNumber.trim(),
        address: editForm.address.trim(),
        rentalAmount: parsedAmt,
        rentalPeriod: editForm.rentalPeriod,
        startDate: startIso,
        endDate: endIso,
        remarks: editForm.remarks.trim(),
      };

      setRentalItem(finalItem);
      setSummary(getRentalSummary(rentalId, finalItem.rentalAmount || 0, payments));
      window.dispatchEvent(
        new CustomEvent('rentalUpdated', { detail: { rentalId, rentalItem: finalItem } })
      );
      toast.success('Rental item updated successfully');
      setShowEditModal(false);
    } catch (err: any) {
      console.error('Error updating rental item:', err);
      toast.error(err?.message || 'Failed to update rental item');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDeleteRental = async () => {
    if (!rentalId) return;
    setIsDeletingItem(true);
    try {
      await deleteRental(rentalId);
      toast.success('Rental item deleted successfully');
      window.dispatchEvent(
        new CustomEvent('rentalUpdated', { detail: { rentalId, deleted: true } })
      );
      navigate('/rental-items', { replace: true });
    } catch (err: any) {
      console.error('Failed to delete rental item:', err);
      toast.error(err?.message || 'Failed to delete rental item');
    } finally {
      setIsDeletingItem(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleOpenGaveModal = (prefillAmount?: number) => {
    setEditingTransactionId(null);
    setPaymentAmount(prefillAmount !== undefined && prefillAmount > 0 ? prefillAmount.toString() : '');
    setPaymentMode('CASH');
    setPaymentDate(new Date().toISOString().substring(0, 10));
    setPaymentRef('');
    setPaymentRemarks('');
    setShowGaveModal(true);
  };

  const handleOpenReceivedModal = (prefillAmount?: number) => {
    setEditingTransactionId(null);
    setPaymentAmount(prefillAmount !== undefined && prefillAmount > 0 ? prefillAmount.toString() : '');
    setPaymentMode('CASH');
    setPaymentDate(new Date().toISOString().substring(0, 10));
    setPaymentRef('');
    setPaymentRemarks('');
    setShowReceivedModal(true);
  };

  const handleSavePayment = async (category: 'GIVEN' | 'RECEIVED') => {
    const amt = parseFloat(paymentAmount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid payment amount.');
      return;
    }

    if (!rentalId) {
      toast.error('Rental ID is missing.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingTransactionId) {
        let backendPaymentType: 'CASH' | 'CARD' | 'QR' = 'CASH';
        if (paymentMode === 'CARD') backendPaymentType = 'CARD';
        else if (paymentMode === 'QR') backendPaymentType = 'QR';

        let formattedRemarks = paymentRemarks?.trim() || '';
        if (paymentRef?.trim()) {
          formattedRemarks = formattedRemarks
            ? `${formattedRemarks} [Ref: ${paymentRef.trim()}]`
            : `[Ref: ${paymentRef.trim()}]`;
        }

        if (/^\d+$/.test(editingTransactionId)) {
          await updatePayment({
            paymentId: Number(editingTransactionId),
            amount: amt,
            paymentCategory: category,
            paymentType: backendPaymentType,
            remarks: formattedRemarks || null,
          });
        }

        updateRentalPayment(rentalId, editingTransactionId, {
          amount: amt,
          paymentCategory: category,
          paymentType: paymentMode,
          date: paymentDate,
          referenceNo: paymentRef,
          remarks: paymentRemarks,
        });

        toast.success(`Payment of ${formatCurrency(amt)} updated successfully!`);
      } else {
        await addRentalPayment(rentalId, {
          amount: amt,
          paymentCategory: category,
          paymentType: paymentMode,
          date: paymentDate,
          referenceNo: paymentRef,
          remarks: paymentRemarks,
        });

        toast.success(
          category === 'GIVEN'
            ? `Payment of ${formatCurrency(amt)} recorded successfully!`
            : `Advance/Deposit of ${formatCurrency(amt)} recorded successfully!`
        );
      }

      setEditingTransactionId(null);
      setShowGaveModal(false);
      setShowReceivedModal(false);

      await refreshTransactions(true);
    } catch (err) {
      console.error('Error saving payment:', err);
      toast.error(editingTransactionId ? 'Failed to update payment record.' : 'Failed to save payment record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTransactionClick = (tx: RentalPaymentTransaction) => {
    const isReceived = tx.paymentCategory === 'RECEIVED';
    const amountAbs = Math.abs(tx.amount || 0);
    const categoryLabel = isReceived ? 'You Received (Advance)' : 'You Gave (Paid)';
    const rentalName = rentalItem?.rentalItemName || `Rental #${rentalId}`;

    setSelectedTransaction({
      id: tx.id,
      partyId: rentalId,
      partyName: rentalName,
      partyPhone: rentalItem?.phoneNumber,
      partyType: 'Rental',
      amount: amountAbs,
      paymentCategory: tx.paymentCategory || 'GIVEN',
      paymentType: tx.paymentType || 'CASH',
      categoryLabel,
      referenceNo: tx.referenceNo,
      date: tx.date || tx.createdAt,
      details: `${categoryLabel} (${tx.paymentType || 'CASH'}) - ${formatDate(tx.date || tx.createdAt)}`,
      remarks: tx.remarks,
    });
    setIsTransactionModalOpen(true);
  };

  const handleEditFromPopup = (txn: TransactionDetailData) => {
    const matched = payments.find((p) => String(p.id) === String(txn.id));
    setEditingTransactionId(String(txn.id));
    setPaymentAmount(String(Math.abs(matched?.amount ?? txn.amount ?? 0)));
    setPaymentMode((matched?.paymentType ?? (txn.paymentType as any) ?? 'CASH') as any);
    setPaymentDate(toInputDate(matched?.date || matched?.createdAt || txn.date) || new Date().toISOString().substring(0, 10));
    setPaymentRef(matched?.referenceNo ?? txn.referenceNo ?? '');
    setPaymentRemarks(matched?.remarks ?? txn.remarks ?? '');

    if ((matched?.paymentCategory ?? txn.paymentCategory) === 'RECEIVED') {
      setShowReceivedModal(true);
    } else {
      setShowGaveModal(true);
    }
  };

  const handleDeleteFromPopup = async (txn: TransactionDetailData) => {
    const idStr = String(txn.id);
    if (/^\d+$/.test(idStr)) {
      await deletePayment(Number(idStr));
    }
    deleteRentalPayment(rentalId, idStr);
    await refreshTransactions(true);
  };

  const handleCall = () => {
    if (rentalItem?.phoneNumber) {
      window.location.href = `tel:${rentalItem.phoneNumber}`;
    } else {
      toast.info('No phone number available for this rental item.');
    }
  };

  const filteredPayments = useMemo(() => {
    return payments
      .filter((tx) => {
        if (categoryFilter !== 'ALL' && tx.paymentCategory !== categoryFilter) {
          return false;
        }
        if (modeFilter !== 'ALL' && tx.paymentType !== modeFilter) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesRemarks = (tx.remarks || '').toLowerCase().includes(q);
          const matchesRef = (tx.referenceNo || '').toLowerCase().includes(q);
          const matchesAmount = tx.amount.toString().includes(q);
          return matchesRemarks || matchesRef || matchesAmount;
        }
        return true;
      })
      .sort((a, b) => {
        const tA = new Date(a.date || a.createdAt || 0).getTime();
        const tB = new Date(b.date || b.createdAt || 0).getTime();
        return tB - tA;
      });
  }, [payments, categoryFilter, modeFilter, searchQuery]);

  const paidPercentage =
    summary.totalRentalAmount > 0
      ? Math.min(100, Math.round((summary.netPaid / summary.totalRentalAmount) * 100))
      : 0;

  const rentalDirection = getRentalDirection(rentalItem?.remarks, payments);

  const getPaymentModeIcon = (mode?: string) => {
    const m = (mode || '').toUpperCase();
    if (m === 'QR') return 'bi-qr-code';
    if (m === 'CARD' || m === 'BANK') return 'bi-credit-card';
    return 'bi-cash-coin';
  };

  if (loading) {
    return (
      <div className="rental-statement-container">
        <Sidebar />
        <div className="rental-statement-main">
          <div className="rental-loading-box">
            <i className="bi bi-arrow-clockwise spin" />
            <span>Loading rental statement...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rental-statement-container">
      <Sidebar />
      <main className="rental-statement-main">
        {error && (
          <div className="alert alert-danger mb-3" role="alert">
            <i className="bi bi-exclamation-triangle-fill me-2" />
            {error}
          </div>
        )}

        {rentalItem && (
          <>
            {/* 1. Top Profile Card (Centered Editable Item Name & Phone like Staff Payment, Cross button on Right) */}
            <div className="rental-top-profile-card">
              <div className="rental-top-header-left" />

              <div className="rental-top-profile-info">
                <div
                  className="rental-top-avatar-wrapper"
                  onClick={handleOpenEditModal}
                  title={canEditRental ? 'Click to edit rental item' : 'View rental item details'}
                >
                  <i className="bi bi-box-seam" />
                </div>
                <div className="rental-top-details">
                  <h2
                    className="rental-top-name"
                    onClick={handleOpenEditModal}
                    title={canEditRental ? 'Click to edit rental item' : 'View rental item details'}
                  >
                    {rentalItem.rentalItemName || `Rental #${rentalId}`}
                    <i className="bi bi-pencil-square rental-edit-name-icon" />
                  </h2>
                  <div className="rental-top-meta-row">
                    <span>
                      <i className="bi bi-telephone me-1" />
                      {rentalItem.phoneNumber || 'No phone'}
                    </span>
                    {rentalItem.address && (
                      <>
                        <span>•</span>
                        <span>
                          <i className="bi bi-geo-alt me-1" />
                          {rentalItem.address}
                        </span>
                      </>
                    )}
                    {(rentalItem.startDate || rentalItem.endDate) && (
                      <>
                        <span>•</span>
                        <span>
                          <i className="bi bi-calendar-event me-1" />
                          {rentalItem.startDate ? formatDate(rentalItem.startDate) : 'N/A'} –{' '}
                          {rentalItem.endDate ? formatDate(rentalItem.endDate) : 'N/A'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="rental-top-header-right">
                <button
                  type="button"
                  className="rental-top-icon-btn"
                  onClick={() => window.print()}
                  title="Print Statement"
                >
                  <i className="bi bi-printer" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  className="rental-top-icon-btn"
                  onClick={handleCall}
                  title={rentalItem.phoneNumber || 'No phone number available'}
                >
                  <i className="bi bi-telephone" />
                  <span>Call</span>
                </button>
                <button
                  type="button"
                  className="rental-top-close-btn"
                  onClick={() => navigate('/rental-items')}
                  aria-label="Back to Rental Items"
                  title="Close"
                >
                  <i className="bi bi-x-lg" />
                </button>
              </div>
            </div>

            {/* 2. Compact Three Summary Boxes (Matching Staff Payment) */}
            <div className="rental-payment-three-boxes">
              <div className="rental-payment-summary-card rental-due-card">
                <div className="rental-payment-card-content">
                  <div className="rental-payment-icon rental-icon-danger">
                    <i className="bi bi-clock-history" />
                  </div>
                  <div className="rental-payment-card-info">
                    <span className="rental-payment-summary-title">Due Amount</span>
                    <div
                      className="rental-payment-summary-amount"
                      style={{ color: summary.remainingBalance > 0 ? '#dc2626' : '#059669' }}
                    >
                      {formatCurrency(summary.remainingBalance)}
                    </div>
                    <span className="rental-payment-card-subtitle">
                      {summary.remainingBalance > 0
                        ? `Rental ${formatCurrency(summary.totalRentalAmount)} − Paid ${formatCurrency(summary.netPaid)}`
                        : 'No pending due balance'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rental-payment-summary-card rental-paid-card">
                <div className="rental-payment-card-content">
                  <div className="rental-payment-icon rental-icon-success">
                    <i className="bi bi-check-circle-fill" />
                  </div>
                  <div className="rental-payment-card-info">
                    <span className="rental-payment-summary-title">Paid Amount</span>
                    <div className="rental-payment-summary-amount" style={{ color: '#059669' }}>
                      {formatCurrency(summary.netPaid)}
                    </div>
                    <span className="rental-payment-card-subtitle">
                      Gave {formatCurrency(summary.totalGiven)} • Received {formatCurrency(summary.totalReceived)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rental-payment-summary-card rental-total-card">
                <div className="rental-payment-card-content">
                  <div className="rental-payment-icon rental-icon-primary">
                    <i className="bi bi-cash-stack" />
                  </div>
                  <div className="rental-payment-card-info">
                    <span className="rental-payment-summary-title">Total Rental</span>
                    <div className="rental-payment-summary-amount" style={{ color: '#255DCE' }}>
                      {formatCurrency(summary.totalRentalAmount)}
                    </div>
                    <span className="rental-payment-card-subtitle">
                      {paidPercentage}% paid • {rentalItem.rentalPeriod || 'Rental'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rental-payment-summary-card rental-rate-card">
                <div className="rental-payment-card-content">
                  <div className="rental-payment-icon rental-icon-rate">
                    <i className="bi bi-wallet2" />
                  </div>
                  <div className="rental-payment-card-info">
                    <span className="rental-payment-summary-title">
                      {rentalItem.rentalPeriod || 'Monthly'}
                    </span>
                    <div className="rental-payment-summary-amount" style={{ color: '#0284c7' }}>
                      {formatCurrency(rentalItem.rentalAmount || 0)}
                    </div>
                    <span className="rental-payment-card-subtitle">
                      Configured rental rate
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Rental Payment Transactions List (Card Layout Matching Staff Payment) */}
            <section className="rental-payment-history-card">
              <div className="rental-payment-history-header">
                <div className="rental-payment-history-title">
                  <i className="bi bi-receipt-cutoff" />
                  <div>
                    <h3>Rental Transactions</h3>
                    <span>
                      {filteredPayments.length}{' '}
                      {filteredPayments.length === 1 ? 'transaction' : 'transactions'} • Total Paid:{' '}
                      {formatCurrency(summary.netPaid)}
                    </span>
                  </div>
                </div>

                <div className="rental-transactions-filters">
                  <div className="rental-tx-search-box">
                    <i className="bi bi-search" />
                    <input
                      type="text"
                      placeholder="Search ref, remarks, amount..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <select
                    className="rental-tx-dropdown"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="ALL">All Types</option>
                    <option value="GIVEN">You Gave</option>
                    <option value="RECEIVED">You Received</option>
                  </select>

                  <select
                    className="rental-tx-dropdown"
                    value={modeFilter}
                    onChange={(e) => setModeFilter(e.target.value)}
                  >
                    <option value="ALL">All Modes</option>
                    <option value="CASH">Cash</option>
                    <option value="QR">QR Code</option>
                    <option value="CARD">Card</option>
                    <option value="BANK">Bank</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              <div className="rental-payment-history-list">
                {filteredPayments.length === 0 ? (
                  <div className="rental-payment-empty-state">
                    <i className="bi bi-inbox me-2" />
                    No payment transactions recorded yet
                  </div>
                ) : (
                  filteredPayments.map((tx) => {
                    const isReceived = tx.paymentCategory === 'RECEIVED';
                    const formattedDate = formatDate(tx.date || tx.createdAt);
                    const formattedTime = formatTime(tx.date || tx.createdAt);
                    const paymentModeLabel = tx.paymentType || 'CASH';
                    const combinedRemarks = [
                      tx.referenceNo ? `Ref: ${tx.referenceNo}` : '',
                      tx.remarks || '',
                    ]
                      .filter(Boolean)
                      .join(' • ');

                    return (
                      <div
                        key={tx.id}
                        className="rental-payment-history-item"
                        onClick={() => handleTransactionClick(tx)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleTransactionClick(tx);
                          }
                        }}
                        title="Click to view, edit, delete, share, or print transaction"
                      >
                        <div className="rental-payment-history-details">
                          <div className="rental-payment-history-top-row">
                            <span
                              className={
                                isReceived ? 'rental-tx-badge-received' : 'rental-tx-badge-given'
                              }
                            >
                              {isReceived ? 'You Received (Advance)' : 'You Gave (Paid)'}
                            </span>

                            <div className="rental-tx-top-right">
                              <div className="rental-payment-history-total">
                                {formatCurrency(Math.abs(tx.amount || 0))}
                              </div>
                            </div>
                          </div>

                          <div className="rental-payment-history-row">
                            <span className="rental-payment-history-label">
                              <i className={`bi ${getPaymentModeIcon(paymentModeLabel)}`} />
                              Payment Mode:
                            </span>
                            <span className="rental-payment-history-value">
                              <span className="rental-payment-mode-badge">{paymentModeLabel}</span>
                            </span>
                          </div>

                          <div className="rental-payment-history-row">
                            <span className="rental-payment-history-label">
                              <i className="bi bi-clock" />
                              Date/Time:
                            </span>
                            <span className="rental-payment-history-value">
                              {formattedDate}
                              {formattedTime ? ` ${formattedTime}` : ''}
                            </span>
                          </div>

                          <div className="rental-payment-history-row">
                            <span className="rental-payment-history-label">
                              <i className="bi bi-chat-text" />
                              Remarks:
                            </span>
                            <span className="rental-payment-history-value">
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

      {/* Sticky Bottom-Right Add Payment Button (matching Staff Payment) */}
      {canPayRental && rentalItem && (
        <button
          type="button"
          className="rental-sticky-add-button"
          onClick={() =>
            rentalDirection === 'IN'
              ? handleOpenGaveModal(summary.remainingBalance)
              : handleOpenReceivedModal(summary.remainingBalance)
          }
          aria-label="Add Payment"
          title="Add Payment"
        >
          <i className="bi bi-plus-lg" />
          <span>Add Payment</span>
        </button>
      )}

      {/* Modal: Edit / View Rental Item (Clicking Middle Name/Icon) */}
      {showEditModal && rentalItem && (
        <div className="rental-popup-overlay" onClick={() => setShowEditModal(false)}>
          <div
            className="rental-popup-card rental-edit-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="rental-popup-header edit">
              <h3>
                <i className="bi bi-box-seam" />
                {canEditRental ? 'Edit Rental Item' : 'Rental Item Details'}
              </h3>
              <button
                type="button"
                className="rental-popup-close"
                onClick={() => setShowEditModal(false)}
                aria-label="Close"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="rental-edit-form">
              <div className="rental-popup-body">
                <div className="rental-edit-grid">
                  <div className="rental-form-group">
                    <label className="rental-form-label">
                      Item Name <span className="text-danger">*</span>
                    </label>
                    <input
                      type="text"
                      className="rental-form-control"
                      value={editForm.rentalItemName}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, rentalItemName: e.target.value }))
                      }
                      required
                      disabled={!canEditRental}
                    />
                  </div>

                  <div className="rental-form-group">
                    <label className="rental-form-label">
                      Phone Number <span className="text-danger">*</span>
                    </label>
                    <input
                      type="tel"
                      className="rental-form-control"
                      value={editForm.phoneNumber}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, phoneNumber: e.target.value }))
                      }
                      required
                      disabled={!canEditRental}
                    />
                  </div>

                  <div className="rental-form-group">
                    <label className="rental-form-label">Address</label>
                    <input
                      type="text"
                      className="rental-form-control"
                      value={editForm.address}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, address: e.target.value }))
                      }
                      disabled={!canEditRental}
                    />
                  </div>

                  <div className="rental-form-group">
                    <label className="rental-form-label">Rental Period</label>
                    <select
                      className="rental-form-control"
                      value={editForm.rentalPeriod}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, rentalPeriod: e.target.value }))
                      }
                      disabled={!canEditRental}
                    >
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Monthly">Monthly</option>
                    </select>
                  </div>

                  <div className="rental-form-group">
                    <label className="rental-form-label">
                      Rental Amount ({currencySymbol}) <span className="text-danger">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="rental-form-control"
                      value={editForm.rentalAmount}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, rentalAmount: e.target.value }))
                      }
                      required
                      disabled={!canEditRental}
                    />
                  </div>

                  <div className="rental-form-group">
                    <label className="rental-form-label">Start Date</label>
                    <input
                      type="date"
                      className="rental-form-control"
                      value={editForm.startDate}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, startDate: e.target.value }))
                      }
                      required
                      disabled={!canEditRental}
                    />
                  </div>

                  <div className="rental-form-group">
                    <label className="rental-form-label">End Date</label>
                    <input
                      type="date"
                      className="rental-form-control"
                      value={editForm.endDate}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, endDate: e.target.value }))
                      }
                      required
                      disabled={!canEditRental}
                    />
                  </div>

                  <div className="rental-form-group rental-edit-full">
                    <label className="rental-form-label">Remarks</label>
                    <textarea
                      className="rental-form-control"
                      rows={2}
                      value={editForm.remarks}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, remarks: e.target.value }))
                      }
                      disabled={!canEditRental}
                      style={{ minHeight: '64px', resize: 'vertical' }}
                    />
                  </div>
                </div>
              </div>

              <div className="rental-popup-footer rental-edit-footer">
                {canDeleteRental ? (
                  <button
                    type="button"
                    className="rental-btn-delete-item"
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={isDeletingItem || isSavingEdit}
                  >
                    <i className="bi bi-trash" />
                    Delete
                  </button>
                ) : (
                  <div />
                )}

                <div className="rental-edit-footer-right">
                  <button
                    type="button"
                    className="rental-btn-cancel"
                    onClick={() => setShowEditModal(false)}
                    disabled={isSavingEdit}
                  >
                    {canEditRental ? 'Cancel' : 'Close'}
                  </button>
                  {canEditRental && (
                    <button
                      type="submit"
                      className="rental-btn-submit edit"
                      disabled={isSavingEdit}
                    >
                      <i className="bi bi-check-circle" />
                      {isSavingEdit ? 'Saving...' : 'Save Changes'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: You Gave (Pay for Rental) */}
      {showGaveModal && (
        <div className="rental-popup-overlay" onClick={() => setShowGaveModal(false)}>
          <div className="rental-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="rental-popup-header gave">
              <h3>
                <i className={editingTransactionId ? 'bi bi-pencil-square' : 'bi bi-arrow-up-circle'} />
                {editingTransactionId ? 'Edit Payment (You Gave)' : 'Pay for Rental (You Gave)'}
              </h3>
              <button
                type="button"
                className="rental-popup-close"
                onClick={() => setShowGaveModal(false)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="rental-popup-body">
              {summary.remainingBalance > 0 && (
                <div className="rental-quick-fill-row">
                  <span className="rental-quick-fill-label">Quick Presets:</span>
                  <button
                    type="button"
                    className="rental-quick-btn"
                    onClick={() => setPaymentAmount(summary.remainingBalance.toString())}
                  >
                    Full Balance ({formatCurrency(summary.remainingBalance)})
                  </button>
                  <button
                    type="button"
                    className="rental-quick-btn"
                    onClick={() =>
                      setPaymentAmount(Math.round(summary.remainingBalance / 2).toString())
                    }
                  >
                    50% ({formatCurrency(Math.round(summary.remainingBalance / 2))})
                  </button>
                </div>
              )}

              <div className="rental-form-group">
                <label className="rental-form-label">
                  Payment Amount ({currencySymbol}) <span className="text-danger">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="rental-form-control"
                  placeholder="Enter amount"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Payment Mode</label>
                <select
                  className="rental-form-control"
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value as 'CASH' | 'CARD' | 'QR' | 'BANK' | 'CHEQUE'
                    )
                  }
                >
                  <option value="CASH">Cash</option>
                  <option value="QR">QR Code</option>
                  <option value="CARD">Card / POS</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Payment Date</label>
                <input
                  type="date"
                  className="rental-form-control"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Reference / Bill No. (Optional)</label>
                <input
                  type="text"
                  className="rental-form-control"
                  placeholder="e.g. REC-10294 or Txn ID"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                />
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Remarks / Description</label>
                <input
                  type="text"
                  className="rental-form-control"
                  placeholder="e.g. Weekly installment payment"
                  value={paymentRemarks}
                  onChange={(e) => setPaymentRemarks(e.target.value)}
                />
              </div>
            </div>

            <div className="rental-popup-footer">
              <button
                type="button"
                className="rental-btn-cancel"
                onClick={() => setShowGaveModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rental-btn-submit gave"
                disabled={isSubmitting}
                onClick={() => void handleSavePayment('GIVEN')}
              >
                <i className="bi bi-check-circle" />
                {isSubmitting ? 'Saving...' : editingTransactionId ? 'Update Payment' : 'Record Payment'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: You Received (Advance / Deposit) */}
      {showReceivedModal && (
        <div className="rental-popup-overlay" onClick={() => setShowReceivedModal(false)}>
          <div className="rental-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="rental-popup-header received">
              <h3>
                <i className={editingTransactionId ? 'bi bi-pencil-square' : 'bi bi-arrow-down-circle'} />
                {editingTransactionId ? 'Edit Received Payment' : 'Receive Payment / Advance (You Received)'}
              </h3>
              <button
                type="button"
                className="rental-popup-close"
                onClick={() => setShowReceivedModal(false)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div className="rental-popup-body">
              <div className="rental-form-group">
                <label className="rental-form-label">
                  Received Amount ({currencySymbol}) <span className="text-danger">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  className="rental-form-control"
                  placeholder="Enter amount"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Payment Mode</label>
                <select
                  className="rental-form-control"
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value as 'CASH' | 'CARD' | 'QR' | 'BANK' | 'CHEQUE'
                    )
                  }
                >
                  <option value="CASH">Cash</option>
                  <option value="QR">QR Code</option>
                  <option value="CARD">Card / POS</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Date</label>
                <input
                  type="date"
                  className="rental-form-control"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Reference / Receipt No.</label>
                <input
                  type="text"
                  className="rental-form-control"
                  placeholder="e.g. ADV-001 or Receipt #"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                />
              </div>

              <div className="rental-form-group">
                <label className="rental-form-label">Remarks / Description</label>
                <input
                  type="text"
                  className="rental-form-control"
                  placeholder="e.g. Initial security deposit"
                  value={paymentRemarks}
                  onChange={(e) => setPaymentRemarks(e.target.value)}
                />
              </div>
            </div>

            <div className="rental-popup-footer">
              <button
                type="button"
                className="rental-btn-cancel"
                onClick={() => setShowReceivedModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rental-btn-submit received"
                disabled={isSubmitting}
                onClick={() => void handleSavePayment('RECEIVED')}
              >
                <i className="bi bi-check-circle" />
                {isSubmitting ? 'Saving...' : editingTransactionId ? 'Update Received' : 'Record Received'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Detail Popup Modal */}
      <TransactionDetailModal
        isOpen={isTransactionModalOpen}
        onClose={() => {
          setIsTransactionModalOpen(false);
          setSelectedTransaction(null);
        }}
        transaction={selectedTransaction}
        onDelete={handleDeleteFromPopup}
        onEdit={canPayRental ? handleEditFromPopup : undefined}
      />

      <ConfirmationModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleConfirmDeleteRental}
        title="Confirm Deletion"
        message="Are you sure you want to delete this rental item? This action cannot be undone."
        confirmText={isDeletingItem ? 'Deleting...' : 'Yes, Delete'}
        cancelText="No, Keep it"
        type="danger"
      />
    </div>
  );
};
