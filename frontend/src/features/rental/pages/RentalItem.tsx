import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { useNavigate } from 'react-router-dom';
import { fetchRental, RentalItemDto } from '@/features/services/rentalItemService';
import {
  getRentalSummary,
  getGlobalRentalSummary,
  getRentalDirection,
  syncAllRentalPayments,
  RentalPaymentTransaction,
} from '@/features/services/rentalPaymentService';
import { usePermission } from '@/core/rbac/usePermission';
import { useAppSettings } from '@/context/AppSettingsContext';
import { toast } from 'react-toastify';
import '@/styles/RentalItem.css';

const formatRentalDuration = (
  startDate?: string | null,
  endDate?: string | null,
  rentalPeriod?: string | null
): string => {
  if (!startDate) return 'N/A';
  if (!endDate) return 'Open-ended';

  const start = new Date(`${String(startDate).slice(0, 10)}T00:00:00`);
  const end = new Date(`${String(endDate).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 'N/A';
  }

  const totalDays = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  if (totalDays >= 365) {
    const years = Math.floor(totalDays / 365);
    const remMonths = Math.floor((totalDays % 365) / 30);
    const yrLabel = `${years} ${years === 1 ? 'year' : 'years'}`;
    return remMonths > 0
      ? `${yrLabel}, ${remMonths} ${remMonths === 1 ? 'month' : 'months'}`
      : yrLabel;
  }

  if (totalDays >= 30 || (rentalPeriod || '').toLowerCase() === 'monthly') {
    const months = Math.floor(totalDays / 30);
    const remDays = totalDays % 30;
    if (months >= 1) {
      const moLabel = `${months} ${months === 1 ? 'month' : 'months'}`;
      if (remDays <= 1 && months === 1 && totalDays <= 31) return moLabel;
      return remDays > 0
        ? `${moLabel}, ${remDays} ${remDays === 1 ? 'day' : 'days'}`
        : moLabel;
    }
  }

  return `${totalDays} ${totalDays === 1 ? 'day' : 'days'}`;
};

export const RentalItem: React.FC = () => {
  const navigate = useNavigate();
  const { formatCurrency, formatDate } = useAppSettings();
  const { hasPermission } = usePermission();
  const canAddRental = hasPermission('rental:add') || hasPermission('rental:create');

  const [rentalItems, setRentalItems] = useState<RentalItemDto[]>([]);
  const [paymentsMap, setPaymentsMap] = useState<Record<number, RentalPaymentTransaction[]>>({});
  const [totalRentalAmount, setTotalRentalAmount] = useState<number>(0);
  const [totalPaidAmount, setTotalPaidAmount] = useState<number>(0);
  const [totalRemainingDue, setTotalRemainingDue] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Search, Filter & Sort States (matching Staff Management)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterBy, setFilterBy] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('');

  const loadRentalItems = async (forceRefresh: boolean = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRental(forceRefresh);
      const items = data || [];
      setRentalItems(items);

      const initialSummary = getGlobalRentalSummary(items);
      setTotalRentalAmount(initialSummary.totalAmount);
      setTotalPaidAmount(initialSummary.totalPaid);
      setTotalRemainingDue(initialSummary.remainingDue);

      if (items.length > 0) {
        const itemIds = items.map((item) => item.id);
        const syncedMap = await syncAllRentalPayments(itemIds, forceRefresh);
        setPaymentsMap(syncedMap);

        const syncedSummary = getGlobalRentalSummary(items, syncedMap);
        setTotalRentalAmount(syncedSummary.totalAmount);
        setTotalPaidAmount(syncedSummary.totalPaid);
        setTotalRemainingDue(syncedSummary.remainingDue);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch rental items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRentalItems();
  }, []);

  useEffect(() => {
    const handleRentalUpdated = () => {
      void loadRentalItems(true);
    };
    window.addEventListener('rentalUpdated', handleRentalUpdated);
    return () => window.removeEventListener('rentalUpdated', handleRentalUpdated);
  }, []);

  const { dueCount, advanceCount, paidCount } = useMemo(() => {
    let dueC = 0;
    let advanceC = 0;
    let paidC = 0;
    rentalItems.forEach((item) => {
      const summary = getRentalSummary(item.id, item.rentalAmount || 0, paymentsMap[item.id]);
      if (summary.remainingBalance > 0) dueC++;
      else paidC++;
      if (summary.netPaid > 0) advanceC++;
    });
    return { dueCount: dueC, advanceCount: advanceC, paidCount: paidC };
  }, [rentalItems, paymentsMap]);

  const handleReminder = () => {
    if (dueCount === 0) {
      toast.info('No rental items currently have pending due balance.');
      return;
    }
    toast.info(`Rental payment reminder active for ${dueCount} item(s) with pending due.`);
  };

  // Filtering and Sorting (matching Staff Management)
  const sortedItems = useMemo(() => {
    return rentalItems
      .filter((item) => {
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const qDigits = q.replace(/[^0-9]/g, '');

          const nameMatch = (item?.rentalItemName ?? '').toLowerCase().includes(q);
          const addressMatch = (item?.address ?? '').toLowerCase().includes(q);
          const periodMatch = (item?.rentalPeriod ?? '').toLowerCase().includes(q);
          const phoneRaw = (item?.phoneNumber ?? '').toLowerCase();
          const phoneDigits = phoneRaw.replace(/[^0-9]/g, '');
          const phoneMatch =
            phoneRaw.includes(q) || (qDigits.length > 0 && phoneDigits.includes(qDigits));

          if (!nameMatch && !phoneMatch && !addressMatch && !periodMatch) {
            return false;
          }
        }

        if (!filterBy) return true;
        const itemSummary = getRentalSummary(item.id, item.rentalAmount || 0, paymentsMap[item.id]);
        if (filterBy === 'due') return itemSummary.remainingBalance > 0;
        if (filterBy === 'advance') return itemSummary.netPaid > 0;
        if (filterBy === 'paid') return itemSummary.remainingBalance <= 0;

        const periodLower = (item?.rentalPeriod ?? '').toLowerCase();
        if (filterBy === 'monthly') return periodLower === 'monthly';
        if (filterBy === 'daily') return periodLower === 'daily';
        if (filterBy === 'weekly') return periodLower === 'weekly';

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'name_asc':
            return (a?.rentalItemName ?? '').localeCompare(b?.rentalItemName ?? '');
          case 'name_desc':
            return (b?.rentalItemName ?? '').localeCompare(a?.rentalItemName ?? '');
          case 'due_desc': {
            const dueA = getRentalSummary(a.id, a.rentalAmount || 0, paymentsMap[a.id]).remainingBalance;
            const dueB = getRentalSummary(b.id, b.rentalAmount || 0, paymentsMap[b.id]).remainingBalance;
            return dueB - dueA;
          }
          case 'amount_asc':
            return (Number(a?.rentalAmount) || 0) - (Number(b?.rentalAmount) || 0);
          case 'amount_desc':
            return (Number(b?.rentalAmount) || 0) - (Number(a?.rentalAmount) || 0);
          case 'start_asc':
            return new Date(a?.startDate || 0).getTime() - new Date(b?.startDate || 0).getTime();
          case 'start_desc':
            return new Date(b?.startDate || 0).getTime() - new Date(a?.startDate || 0).getTime();
          case 'created_asc':
            return new Date(a?.createdAt || 0).getTime() - new Date(b?.createdAt || 0).getTime();
          case 'created_desc':
          default: {
            const timeA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
            const timeB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
            if (timeB !== timeA) return timeB - timeA;
            return (Number(b?.id) || 0) - (Number(a?.id) || 0);
          }
        }
      });
  }, [rentalItems, searchQuery, filterBy, sortBy, paymentsMap]);

  return (
    <div className="rental-management-page-wrapper">
      <Sidebar />
      <div className="rental-management-container">
        {error && (
          <div className="alert alert-danger mb-3" role="alert">
            <i className="bi bi-exclamation-triangle-fill me-2" />
            {error}
          </div>
        )}

        <div className="rental-management-card">
          {/* Summary Section (matching Staff Management) */}
          <div className="rental-summary-container">
            <div
              className={`rental-summary-box due ${filterBy === 'due' ? 'active-filter' : ''}`}
              onClick={() => setFilterBy((prev) => (prev === 'due' ? '' : 'due'))}
              title="Click to filter items with due amount"
              style={{ cursor: 'pointer' }}
            >
              <div className="rental-summary-title-row">
                <span className="rental-summary-title">Total Due Amount</span>
                {filterBy === 'due' && <span className="rental-summary-active-pill">Filtered</span>}
              </div>
              <span className="rental-summary-value">{formatCurrency(totalRemainingDue)}</span>
              <span className="rental-summary-count-sub">{dueCount} item(s) with due</span>
            </div>

            <div
              className={`rental-summary-box paid ${filterBy === 'advance' ? 'active-filter' : ''}`}
              onClick={() => setFilterBy((prev) => (prev === 'advance' ? '' : 'advance'))}
              title="Click to filter items with advance amount"
              style={{ cursor: 'pointer' }}
            >
              <div className="rental-summary-title-row">
                <span className="rental-summary-title">Total Advance Amount</span>
                {filterBy === 'advance' && <span className="rental-summary-active-pill">Filtered</span>}
              </div>
              <span className="rental-summary-value">{formatCurrency(totalPaidAmount)}</span>
              <span className="rental-summary-count-sub">{advanceCount} item(s) with advance</span>
            </div>

            <div
              className="rental-summary-box total"
              onClick={() => {
                setFilterBy('');
                setSearchQuery('');
              }}
              title="Click to view all rental items"
              style={{ cursor: 'pointer' }}
            >
              <div className="rental-summary-title-row">
                <span className="rental-summary-title">Total Rental Amount</span>
              </div>
              <span className="rental-summary-value">{formatCurrency(totalRentalAmount)}</span>
              <span className="rental-summary-count-sub">{rentalItems.length} total item(s)</span>
            </div>
          </div>

          {/* Search & Filter Toolbar (exact Staff Management style) */}
          <div className="rental-toolbar">
            <button
              type="button"
              className="rental-toolbar-btn rental-all-btn"
              onClick={() => {
                setFilterBy('');
                setSearchQuery('');
              }}
              title="Click to reset filters and view all rental items"
            >
              <i className="bi bi-box-seam" />
              For Rental ({rentalItems.length})
            </button>

            {/* Search Box with Integrated Sort */}
            <div className="rental-toolbar-search">
              <div className="rental-toolbar-search-input-wrap">
                <i className="bi bi-search rental-search-icon" />
                <input
                  type="text"
                  placeholder="Search rental by name, phone, address..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="clear-btn"
                    onClick={() => setSearchQuery('')}
                    title="Clear search"
                  >
                    <i className="bi bi-x-circle-fill" />
                  </button>
                )}
              </div>

              <div className="rental-toolbar-search-selects-wrap">
                <i className="bi bi-sort-down rental-search-sort-icon" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  title="Sort rental items"
                >
                  <option value="">Sort</option>
                  <option value="name_asc">A-Z</option>
                  <option value="name_desc">Z-A</option>
                  <option value="due_desc">High Due</option>
                  <option value="amount_asc">Amount: Low</option>
                  <option value="amount_desc">Amount: High</option>
                  <option value="created_desc">Newest</option>
                  <option value="created_asc">Oldest</option>
                  <option value="start_desc">Start: New</option>
                  <option value="start_asc">Start: Old</option>
                </select>
              </div>
            </div>

            {/* Filter Dropdown */}
            <div className="rental-toolbar-filter-group">
              <div className="rental-toolbar-select-wrap">
                <i className="bi bi-funnel" />
                <select value={filterBy} onChange={(e) => setFilterBy(e.target.value)}>
                  <option value="">Filter (All)</option>
                  <option value="due">Due ({dueCount})</option>
                  <option value="advance">Advance ({advanceCount})</option>
                  <option value="paid">Paid ({paidCount})</option>
                  <option value="monthly">Monthly</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              className="rental-toolbar-btn rental-reminder-btn"
              onClick={handleReminder}
              title="Rental dues reminder"
            >
              <i className="bi bi-bell" />
              Reminder
            </button>

            <div className="rental-toolbar-info">
              <div
                className="rental-total-highlight"
                title={`Total Rental: ${formatCurrency(totalRentalAmount)}`}
              >
                <i className="bi bi-cash-stack" />
                <span className="rental-toolbar-info-text">
                  <span className="rental-toolbar-info-label">
                    <span className="rental-toolbar-info-label-total">Total </span>Rental:{' '}
                  </span>
                  <strong className="rental-toolbar-info-value">
                    {formatCurrency(totalRentalAmount)}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Rental Items List (no Status, no Statement/Pay button, click card directly) */}
        {loading ? (
          <div className="rental-management-loading">
            <i className="bi bi-arrow-clockwise me-2" />
            Loading rental items...
          </div>
        ) : sortedItems.length === 0 ? (
          <div className="rental-management-empty">
            <i className="bi bi-inbox me-2" />
            {searchQuery
              ? 'No rental items found matching your search'
              : filterBy === 'due'
              ? 'No rental items have pending due balance'
              : filterBy === 'advance'
              ? 'No rental items with advance payment found'
              : filterBy === 'paid'
              ? 'No fully paid rental items found'
              : 'No rental items found'}
          </div>
        ) : (
          sortedItems.map((item) => {
            const itemSummary = getRentalSummary(
              item.id,
              item.rentalAmount || 0,
              paymentsMap[item.id]
            );
            const hasDue = itemSummary.remainingBalance > 0;
            const advanceExcess = Math.max(0, itemSummary.netPaid - (Number(item?.rentalAmount) || 0));
            const direction = getRentalDirection(item?.remarks, paymentsMap[item.id]);

            return (
              <div
                key={item.id}
                className="rental-management-item-card"
                onClick={() =>
                  navigate(`/rental-items/statement/${item.id}`, {
                    state: { rentalItem: item },
                  })
                }
                title="Click to view statement and payments"
              >
                <div className="rental-management-item-header">
                  {/* Left: Icon + Rental Details */}
                  <div className="rental-management-item-info">
                    <div className="rental-management-icon-placeholder">
                      <i className="bi bi-box-seam" />
                    </div>
                    <div className="rental-management-item-details">
                      <div className="rental-item-title-row">
                        <div className="rental-management-item-name">
                          {item?.rentalItemName ?? 'Unnamed Item'}
                        </div>
                        <span className={`rental-direction-badge ${direction === 'IN' ? 'is-in' : 'is-out'}`}>
                          {direction}
                        </span>
                      </div>
                      <div className="rental-management-item-meta">
                        <i className="bi bi-telephone" />
                        <span>{item?.phoneNumber || 'No phone'}</span>
                      </div>
                      {item?.address && (
                        <div className="rental-management-item-meta">
                          <i className="bi bi-geo-alt" />
                          <span className="rental-meta-truncate">{item.address}</span>
                        </div>
                      )}
                      <div
                        className="rental-management-item-meta"
                        title={
                          item?.startDate
                            ? `${formatDate(item.startDate)} – ${
                                item?.endDate ? formatDate(item.endDate) : 'Open-ended'
                              }`
                            : undefined
                        }
                      >
                        <i className="bi bi-hourglass-split" />
                        <span>
                          Duration:{' '}
                          {formatRentalDuration(
                            item?.startDate,
                            item?.endDate,
                            item?.rentalPeriod
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Parallel stacked boxes matching Inventory & Staff List */}
                  <div className="rental-item-right">
                    <div className="rental-metrics-group">
                      <div className="rental-metric-box rental-box">
                        <span className="rental-metric-label">
                          {item?.rentalPeriod ? `${item.rentalPeriod} Amount:` : 'Rental Amount:'}
                        </span>
                        <span className="rental-metric-value rental">
                          {formatCurrency(item?.rentalAmount ?? 0)}
                        </span>
                      </div>

                      {hasDue ? (
                        <div className="rental-metric-box due-box">
                          <span className="rental-metric-label">Due Amount:</span>
                          <span className="rental-metric-value due">
                            {formatCurrency(itemSummary.remainingBalance)}
                          </span>
                        </div>
                      ) : advanceExcess > 0 ? (
                        <div className="rental-metric-box settled-box">
                          <span className="rental-metric-label">Advance Amount:</span>
                          <span className="rental-metric-value settled">
                            {formatCurrency(advanceExcess)}
                          </span>
                        </div>
                      ) : (
                        <div className="rental-metric-box settled-box">
                          <span className="rental-metric-label">Due / Advance:</span>
                          <span className="rental-metric-value settled">
                            Settled ({formatCurrency(0)})
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Sticky Bottom-Right Add Rental Button */}
        {canAddRental && (
          <button
            type="button"
            className="rental-management-add-button"
            onClick={() => navigate('/rental/add')}
          >
            <i className="bi bi-plus-lg" />
            <span>Add Rental Items</span>
          </button>
        )}
      </div>
    </div>
  );
};
