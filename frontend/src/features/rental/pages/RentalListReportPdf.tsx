"use client";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Sidebar } from '@/components/Sidebar';
import { fetchRental, RentalItemDto } from '@/features/services/rentalItemService';
import {
  getGlobalRentalSummary,
  getRentalDirection,
  getRentalSummary,
  RentalPaymentTransaction,
  syncAllRentalPayments,
} from '@/features/services/rentalPaymentService';
import { useAppSettings } from '@/context/AppSettingsContext';
import { toCalendarDateString } from '@/utils/staffFinancialUtils';
import logo from '../../../assets/logo.png';
import '../../../styles/CustomerListReportPdf.css';

export const RentalListReportPdf: React.FC = () => {
  const navigate = useNavigate();
  const { formatCurrency, formatDate } = useAppSettings();
  const reportRef = useRef<HTMLDivElement>(null);

  const [rentalItems, setRentalItems] = useState<RentalItemDto[]>([]);
  const [paymentsMap, setPaymentsMap] = useState<Record<number, RentalPaymentTransaction[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [mobileView, setMobileView] = useState<'cards' | 'table'>('cards');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [initialDateRange, setInitialDateRange] = useState<{ from: string; to: string }>({
    from: '',
    to: '',
  });

  const organizationName =
    localStorage.getItem('organizationName') ||
    localStorage.getItem('companyName') ||
    'Organization';

  useEffect(() => {
    const loadData = async () => {
      try {
        const data = await fetchRental();
        const items = data || [];
        setRentalItems(items);

        if (items.length > 0) {
          const syncedMap = await syncAllRentalPayments(items.map((item) => item.id));
          setPaymentsMap(syncedMap);
        }

        const dates = items
          .map((item) => toCalendarDateString(item.startDate))
          .filter((d): d is string => Boolean(d))
          .sort();

        if (dates.length > 0) {
          const fromStr = dates[0];
          const toStr = dates[dates.length - 1];
          setFromDate(fromStr);
          setToDate(toStr);
          setInitialDateRange({ from: fromStr, to: toStr });
        } else {
          const todayStr = toCalendarDateString(new Date()) || new Date().toISOString().split('T')[0];
          setFromDate(todayStr);
          setToDate(todayStr);
          setInitialDateRange({ from: todayStr, to: todayStr });
        }

        setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load rental report data');
        setLoading(false);
      }
    };

    void loadData();
  }, []);

  const displayItems = useMemo(() => {
    if (!fromDate && !toDate) return rentalItems;
    return rentalItems.filter((item) => {
      const startStr = toCalendarDateString(item.startDate);
      if (!startStr) return true;
      if (fromDate && startStr < fromDate) return false;
      if (toDate && startStr > toDate) return false;
      return true;
    });
  }, [rentalItems, fromDate, toDate]);

  const reportSummary = useMemo(
    () => getGlobalRentalSummary(displayItems, paymentsMap),
    [displayItems, paymentsMap]
  );

  const handleBack = () => {
    navigate('/rental-items');
  };

  const handleResetDates = () => {
    setFromDate(initialDateRange.from);
    setToDate(initialDateRange.to);
  };

  const handleGeneratePdf = async () => {
    if (!reportRef.current) return;

    setGeneratingPdf(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        windowWidth: 1200,
        onclone: (clonedDoc) => {
          const clonedContent = clonedDoc.querySelector('.customer-report-content') as HTMLElement;
          if (clonedContent) {
            clonedContent.style.padding = '8px 12px';
            clonedContent.style.border = 'none';
            clonedContent.style.boxShadow = 'none';
            clonedContent.style.borderRadius = '0';
            clonedContent.style.margin = '0';
          }

          const logoSection = clonedDoc.querySelector('.customer-report-logo-section') as HTMLElement;
          if (logoSection) {
            logoSection.style.marginBottom = '6px';
            logoSection.style.display = 'flex';
            logoSection.style.justifyContent = 'flex-end';
            logoSection.style.alignItems = 'center';
          }

          const logoImg = clonedDoc.querySelector('.customer-report-logo-img') as HTMLElement;
          if (logoImg) {
            logoImg.style.height = '85px';
            logoImg.style.maxHeight = '85px';
            logoImg.style.width = 'auto';
            logoImg.style.maxWidth = '220px';
          }

          const title = clonedDoc.querySelector('.customer-report-title') as HTMLElement;
          if (title) {
            title.style.fontSize = '1.3rem';
            title.style.marginBottom = '4px';
            title.style.paddingBottom = '4px';
          }

          const dateSection = clonedDoc.querySelector('.customer-report-date-section') as HTMLElement;
          if (dateSection) {
            dateSection.style.marginBottom = '8px';
            dateSection.style.gap = '2px';
          }

          const summary = clonedDoc.querySelector('.customer-report-summary-section') as HTMLElement;
          if (summary) {
            summary.style.padding = '6px 10px';
            summary.style.marginBottom = '8px';
            summary.style.gap = '8px';
          }

          const count = clonedDoc.querySelector('.customer-report-customer-count') as HTMLElement;
          if (count) {
            count.style.marginBottom = '8px';
            count.style.padding = '5px 8px';
            count.style.fontSize = '0.85rem';
          }

          const toggle = clonedDoc.querySelector('.report-view-toggle-bar') as HTMLElement | null;
          if (toggle) toggle.style.display = 'none';
          const mobileCards = clonedDoc.querySelector('.customer-report-mobile-cards') as HTMLElement | null;
          if (mobileCards) mobileCards.style.display = 'none';
          const tableContainer = clonedDoc.querySelector('.customer-report-table-container') as HTMLElement | null;
          if (tableContainer) {
            tableContainer.style.display = 'block';
            tableContainer.classList.remove('d-mobile-none');
            tableContainer.style.boxShadow = 'none';
            tableContainer.style.borderRadius = '6px';
          }
          const table = clonedDoc.querySelector('.customer-report-table') as HTMLElement | null;
          if (table) {
            table.style.minWidth = '750px';
            table.style.width = '100%';
          }

          const footer = clonedDoc.querySelector('.customer-report-footer') as HTMLElement;
          if (footer) {
            footer.style.marginTop = '8px';
            footer.style.padding = '6px 10px';
            footer.style.fontSize = '0.78rem';
          }
        },
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = 210;
      const pageHeight = 295;
      const margin = 8;
      const imgWidth = pageWidth - margin * 2;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = margin;

      pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
      heightLeft -= pageHeight - margin * 2;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight + margin;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - margin * 2;
      }

      const currentDate = new Date().toISOString().split('T')[0];
      const safeOrgName = organizationName.replace(/[^a-zA-Z0-9_-]/g, '_');
      pdf.save(`${safeOrgName}_Rental_List_Report_${currentDate}.pdf`);
    } catch (err) {
      console.error('Error generating rental report PDF:', err);
      alert('Error generating PDF. Please try again.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="customer-report-container">
        <Sidebar />
        <main className="customer-report-main-content">
          <div className="customer-report-content-container">
            <div className="customer-report-loading">
              <i className="bi bi-arrow-clockwise spin" />
              Loading rental report data...
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="customer-report-container">
        <Sidebar />
        <main className="customer-report-main-content">
          <div className="customer-report-content-container">
            <div className="customer-report-error">
              <i className="bi bi-exclamation-triangle-fill" />
              {error}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="customer-report-container">
      <Sidebar />

      <main className="customer-report-main-content">
        <div className="customer-report-content-container">
          <div className="customer-report-button-container">
            <div className="customer-report-filter-bar">
              <div className="customer-report-date-group">
                <label className="customer-report-date-label">From:</label>
                <input
                  type="date"
                  className="customer-report-date-input"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </div>
              <div className="customer-report-date-group">
                <label className="customer-report-date-label">To:</label>
                <input
                  type="date"
                  className="customer-report-date-input"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </div>
              {(fromDate !== initialDateRange.from || toDate !== initialDateRange.to) && (
                <button
                  type="button"
                  className="customer-report-date-reset-btn"
                  onClick={handleResetDates}
                  title="Reset Date Range"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="customer-report-actions-group">
              <button
                type="button"
                onClick={handleGeneratePdf}
                className="customer-report-generate-button"
                disabled={generatingPdf}
              >
                <i className={`bi ${generatingPdf ? 'bi-arrow-clockwise spin' : 'bi-file-earmark-pdf'}`} />
                {generatingPdf ? 'Generating...' : 'Generate PDF'}
              </button>
              <button
                type="button"
                onClick={handleBack}
                className="customer-report-close-button"
                title="Close report"
                aria-label="Close"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>

          <div ref={reportRef} className="customer-report-content">
            <div className="customer-report-logo-section">
              <img
                src={logo}
                alt="logo"
                crossOrigin="anonymous"
                className="customer-report-logo-img"
              />
            </div>

            <h1 className="customer-report-title">
              <i className="bi bi-box-seam me-2" />
              {organizationName} Rental List Report
            </h1>

            <div className="customer-report-date-section">
              <p className="customer-report-date">
                <i className="bi bi-calendar-event me-1" />
                (Generated On: {formatDate(new Date())})
              </p>
              <p className="customer-report-range-date">
                (From: {fromDate ? formatDate(fromDate) : '-'} To: {toDate ? formatDate(toDate) : '-'})
              </p>
            </div>

            <div className="customer-report-summary-section">
              <div className="customer-report-summary-item">
                <p className="customer-report-summary-item-title-gave">
                  <i className="bi bi-clock-history me-1" />
                  Total Due Amount
                </p>
                <p className="customer-report-summary-item-value customer-report-gave-value">
                  {formatCurrency(reportSummary.remainingDue)}
                </p>
              </div>
              <div className="customer-report-summary-divider" />
              <div className="customer-report-summary-item">
                <p className="customer-report-summary-item-title-received">
                  <i className="bi bi-arrow-down-circle me-1" />
                  Total Advance Amount
                </p>
                <p className="customer-report-summary-item-value customer-report-received-value">
                  {formatCurrency(reportSummary.totalPaid)}
                </p>
              </div>
              <div className="customer-report-summary-divider" />
              <div className="customer-report-summary-item">
                <p className="customer-report-summary-item-title">
                  <i className="bi bi-calculator me-1" />
                  Total Rental Amount
                </p>
                <p className="customer-report-summary-item-value customer-report-net-value">
                  {formatCurrency(reportSummary.totalAmount)}
                </p>
              </div>
            </div>

            <div className="customer-report-customer-count">
              <i className="bi bi-box-seam me-1" />
              Total Rental Items: {displayItems.length}
            </div>

            {/* Mobile View Toggle Bar */}
            <div className="report-view-toggle-bar">
              <button
                type="button"
                className={`report-view-toggle-btn ${mobileView === 'cards' ? 'active' : ''}`}
                onClick={() => setMobileView('cards')}
              >
                <i className="bi bi-grid me-1" /> Cards View ({displayItems.length})
              </button>
              <button
                type="button"
                className={`report-view-toggle-btn ${mobileView === 'table' ? 'active' : ''}`}
                onClick={() => setMobileView('table')}
              >
                <i className="bi bi-table me-1" /> Table View
              </button>
            </div>

            {/* Mobile Cards View */}
            <div className={`customer-report-mobile-cards ${mobileView === 'cards' ? 'd-mobile-flex' : 'd-mobile-none'}`}>
              {displayItems.map((item) => {
                const itemSummary = getRentalSummary(
                  item.id,
                  item.rentalAmount || 0,
                  paymentsMap[item.id],
                  {
                    rentalPeriod: item.rentalPeriod,
                    startDate: item.startDate,
                    endDate: item.endDate,
                  }
                );
                const direction = getRentalDirection(item.remarks, paymentsMap[item.id]);

                return (
                  <div className="customer-report-mobile-card" key={item.id}>
                    <div className="crmc-header">
                      <div className="crmc-name-wrap">
                        <span className="crmc-avatar">
                          <i className="bi bi-box-seam" />
                        </span>
                        <div className="crmc-name-details">
                          <h4 className="crmc-name">
                            {item.rentalItemName} ({direction})
                          </h4>
                          {item.phoneNumber && (
                            <span className="crmc-phone">
                              <i className="bi bi-telephone-fill me-1" />
                              {item.phoneNumber}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="crmc-reminder-badge">
                        <i className="bi bi-calendar-event me-1" />
                        {item.startDate ? formatDate(item.startDate) : '-'}
                      </span>
                    </div>

                    <div className="crmc-financial-row">
                      <div className="crmc-fin-box gave">
                        <span className="crmc-fin-label">Due Amount</span>
                        <span className="crmc-fin-val text-danger">
                          {itemSummary.remainingBalance > 0
                            ? formatCurrency(itemSummary.remainingBalance)
                            : '-'}
                        </span>
                      </div>
                      <div className="crmc-fin-box received">
                        <span className="crmc-fin-label">Advance / Paid</span>
                        <span className="crmc-fin-val text-success">
                          {formatCurrency(itemSummary.netPaid)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className={`customer-report-table-container ${mobileView === 'cards' ? 'd-mobile-none' : 'd-mobile-block'}`}>
              <table className="customer-report-table">
                <thead>
                  <tr>
                    <th className="customer-report-table-header-name">
                      <i className="bi bi-box-seam me-1" />
                      Rental Item
                    </th>
                    <th className="customer-report-table-header-phone">
                      <i className="bi bi-telephone me-1" />
                      Contact
                    </th>
                    <th className="customer-report-table-header-collection-date">
                      <i className="bi bi-calendar-event me-1" />
                      Period / Dates
                    </th>
                    <th className="customer-report-table-header-received">
                      <i className="bi bi-cash me-1" />
                      Rental Amount
                    </th>
                    <th className="customer-report-table-header-gave">
                      <i className="bi bi-clock-history me-1" />
                      Due / Advance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {displayItems.map((item) => {
                    const itemSummary = getRentalSummary(
                      item.id,
                      item.rentalAmount || 0,
                      paymentsMap[item.id],
                      {
                        rentalPeriod: item.rentalPeriod,
                        startDate: item.startDate,
                        endDate: item.endDate,
                      }
                    );
                    const direction = getRentalDirection(item.remarks, paymentsMap[item.id]);

                    return (
                      <tr key={item.id}>
                        <td className="customer-report-table-cell customer-report-name-cell">
                          {item.rentalItemName || 'Unnamed Item'} ({direction})
                        </td>
                        <td className="customer-report-table-cell customer-report-phone-cell">
                          <div>{item.phoneNumber || '-'}</div>
                          {item.address && (
                            <small style={{ color: '#64748b' }}>{item.address}</small>
                          )}
                        </td>
                        <td className="customer-report-table-cell customer-report-collection-cell">
                          <div>{item.rentalPeriod || 'Daily'}</div>
                          <small style={{ color: '#64748b' }}>
                            {item.startDate ? formatDate(item.startDate) : 'N/A'} –{' '}
                            {item.endDate ? formatDate(item.endDate) : 'Open'}
                          </small>
                        </td>
                        <td className="customer-report-table-cell customer-report-received-cell">
                          {formatCurrency(item.rentalAmount || 0)}
                        </td>
                        <td
                          className={`customer-report-table-cell ${
                            itemSummary.remainingBalance > 0
                              ? 'customer-report-gave-cell'
                              : 'customer-report-received-cell'
                          }`}
                        >
                          {itemSummary.remainingBalance > 0
                            ? `Due: ${formatCurrency(itemSummary.remainingBalance)}`
                            : itemSummary.advanceAmount > 0
                            ? `Adv: ${formatCurrency(itemSummary.advanceAmount)}`
                            : `Settled (${formatCurrency(0)})`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="customer-report-total-row">
                    <td colSpan={3}>
                      <strong>Grand Total</strong>
                    </td>
                    <td className="customer-report-received-cell" style={{ paddingLeft: '12px' }}>
                      <strong>{formatCurrency(reportSummary.totalAmount)}</strong>
                    </td>
                    <td className="customer-report-gave-cell" style={{ paddingLeft: '12px' }}>
                      <strong>{formatCurrency(reportSummary.remainingDue)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="customer-report-footer">
              <i className="bi bi-info-circle me-1" />
              {organizationName} Rental Report
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default RentalListReportPdf;
