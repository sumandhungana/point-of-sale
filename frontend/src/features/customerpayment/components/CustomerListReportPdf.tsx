"use client";

import { useState, useEffect, useRef, useMemo } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { useNavigate } from 'react-router-dom';
import { getCustomers, Customer } from '@/features/services/customerService';
import {
    getPaymentList,
    GetPaymentResponse
} from '@/features/services/paymentService';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import '../../../styles/CustomerListReportPdf.css';
import logo from '../../../assets/logo.png';
import { formatSystemNumber } from '@/features/services/appSettingService';

interface CustomerWithBalance extends Customer {
    balance: number;
    paymentHistory: GetPaymentResponse[];
}

interface OverallTotals {
    given: number;
    received: number;
    online: number;
}

export const CustomerListReportPdf = () => {
    const navigate = useNavigate();
    const reportRef = useRef<HTMLDivElement>(null);
    const [customers, setCustomers] = useState<CustomerWithBalance[]>([]);
    const [, setOverallTotals] = useState<OverallTotals>({ given: 0, received: 0, online: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [generatingPdf, setGeneratingPdf] = useState(false);
    const [mobileView, setMobileView] = useState<'cards' | 'table'>('cards');
    const [fromDate, setFromDate] = useState<string>('');
    const [toDate, setToDate] = useState<string>('');
    const [initialDateRange, setInitialDateRange] = useState<{ from: string; to: string }>({ from: '', to: '' });

    const organizationName =
        localStorage.getItem('organizationName') ||
        localStorage.getItem('companyName') ||
        'Organization';

    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                const data = await getCustomers();
                const customersWithBalance = await Promise.all(
                    data.map(async (customer) => {
                        try {
                            const paymentHistory = await getPaymentList({
                                paymentParty: 'CUSTOMER',
                                partyId: Number(customer.customerId)
                            });

                            const balance = paymentHistory.reduce((acc, payment) => {
                                if (payment.paymentCategory === 'RECEIVED') {
                                    return acc + payment.amount;
                                } else {
                                    return acc - payment.amount;
                                }
                            }, 0);
                            return { ...customer, balance, paymentHistory };
                        } catch (err) {
                            console.error(`Failed to fetch payment history for customer ${customer.id}:`, err);
                            return { ...customer, balance: 0, paymentHistory: [] };
                        }
                    })
                );
                setCustomers(customersWithBalance);

                // Initialize Date Range from transactions
                const allDates = customersWithBalance
                    .flatMap(c => c.paymentHistory || [])
                    .map(p => new Date(p.createdAt))
                    .filter(d => !isNaN(d.getTime()));

                if (allDates.length > 0) {
                    const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
                    const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));
                    const fromStr = minDate.toISOString().split('T')[0];
                    const toStr = maxDate.toISOString().split('T')[0];
                    setFromDate(fromStr);
                    setToDate(toStr);
                    setInitialDateRange({ from: fromStr, to: toStr });
                } else {
                    const todayStr = new Date().toISOString().split('T')[0];
                    setFromDate(todayStr);
                    setToDate(todayStr);
                    setInitialDateRange({ from: todayStr, to: todayStr });
                }

                // Calculate overall totals
                const totals = customersWithBalance.reduce((acc, customer) => {
                    customer.paymentHistory.forEach(payment => {
                        if (payment.paymentCategory === 'GIVEN') {
                            acc.given += Math.abs((payment.oldBalance ?? 0) - payment.newBalance);
                        } else if (payment.paymentCategory === 'RECEIVED') {
                            acc.received += Math.abs((payment.oldBalance ?? 0) - payment.newBalance);
                        }
                    });
                    return acc;
                }, { given: 0, received: 0, online: 0 });

                setOverallTotals(totals);
                setLoading(false);
            } catch (err) {
                setError('Failed to load customers');
                setLoading(false);
            }
        };

        fetchCustomers();
    }, []);

    const handleBack = () => {
        navigate('/parties/customers');
    };

    const formatDisplayDate = (dateStr: string) => {
        if (!dateStr) return '-';
        const d = new Date(dateStr);
        return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString();
    };

    const handleResetDates = () => {
        setFromDate(initialDateRange.from);
        setToDate(initialDateRange.to);
    };

    const displayCustomers = useMemo(() => {
        if (!fromDate && !toDate) return customers;
        return customers.map(customer => {
            const filteredHistory = customer.paymentHistory.filter(payment => {
                if (!payment.createdAt) return true;
                const pDate = payment.createdAt.split('T')[0];
                if (fromDate && pDate < fromDate) return false;
                if (toDate && pDate > toDate) return false;
                return true;
            });

            const balance = filteredHistory.reduce((acc, payment) => {
                if (payment.paymentCategory === 'RECEIVED') {
                    return acc + payment.amount;
                } else {
                    return acc - payment.amount;
                }
            }, 0);

            return {
                ...customer,
                balance,
                paymentHistory: filteredHistory
            };
        });
    }, [customers, fromDate, toDate]);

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

                    const date = clonedDoc.querySelector('.customer-report-date') as HTMLElement;
                    if (date) {
                        date.style.fontSize = '0.82rem';
                        date.style.marginBottom = '0';
                    }

                    const rangeDate = clonedDoc.querySelector('.customer-report-range-date') as HTMLElement;
                    if (rangeDate) {
                        rangeDate.style.fontSize = '0.82rem';
                        rangeDate.style.marginBottom = '0';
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

                    const toggle = clonedDoc.querySelector('.report-view-toggle-bar');
                    if (toggle) (toggle as HTMLElement).style.display = 'none';
                    const mobileCards = clonedDoc.querySelector('.customer-report-mobile-cards');
                    if (mobileCards) (mobileCards as HTMLElement).style.display = 'none';
                    const tableContainer = clonedDoc.querySelector('.customer-report-table-container');
                    if (tableContainer) {
                        (tableContainer as HTMLElement).style.display = 'block';
                        (tableContainer as HTMLElement).classList.remove('d-mobile-none');
                        (tableContainer as HTMLElement).style.boxShadow = 'none';
                        (tableContainer as HTMLElement).style.borderRadius = '6px';
                    }
                    const table = clonedDoc.querySelector('.customer-report-table');
                    if (table) {
                        (table as HTMLElement).style.minWidth = '750px';
                        (table as HTMLElement).style.width = '100%';
                    }

                    const footer = clonedDoc.querySelector('.customer-report-footer') as HTMLElement;
                    if (footer) {
                        footer.style.marginTop = '8px';
                        footer.style.padding = '6px 10px';
                        footer.style.fontSize = '0.78rem';
                    }
                }
            });

            const imgData = canvas.toDataURL('image/png');

            const pdf = new jsPDF('p', 'mm', 'a4');
            const pageWidth = 210;
            const pageHeight = 295;
            const margin = 8;
            const imgWidth = pageWidth - (margin * 2);
            const imgHeight = (canvas.height * imgWidth) / canvas.width;
            let heightLeft = imgHeight;
            let position = margin;

            pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
            heightLeft -= (pageHeight - (margin * 2));

            while (heightLeft > 0) {
                position = heightLeft - imgHeight + margin;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', margin, position, imgWidth, imgHeight);
                heightLeft -= (pageHeight - (margin * 2));
            }

            const currentDate = new Date().toISOString().split('T')[0];
            const safeOrgName = organizationName.replace(/[^a-zA-Z0-9_-]/g, '_');
            const filename = `${safeOrgName}_Ledger_Report_${currentDate}.pdf`;

            pdf.save(filename);
        } catch (error) {
            console.error('Error generating PDF:', error);
            alert('Error generating PDF. Please try again.');
        } finally {
            setGeneratingPdf(false);
        }
    };

    const tableTotals = displayCustomers.reduce(
        (acc, customer) => {
            if (customer.balance < 0) {
                acc.given += Math.abs(customer.balance);
            } else if (customer.balance > 0) {
                acc.received += customer.balance;
            }
            return acc;
        },
        { given: 0, received: 0 }
    );

    const totalGave = tableTotals.given;
    const totalReceived = tableTotals.received;
    const netBalance = totalReceived - totalGave;

    if (loading) {
        return (
            <div className="customer-report-container">
                <Sidebar />
                <main className="customer-report-main-content">
                    <div className="customer-report-content-container">
                        <div className="customer-report-loading">
                            <i className="bi bi-arrow-clockwise spin"></i>
                            Loading report data...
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
                            <i className="bi bi-exclamation-triangle-fill"></i>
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
                                onClick={handleGeneratePdf}
                                className="customer-report-generate-button"
                                disabled={generatingPdf}
                            >
                                <i className={`bi ${generatingPdf ? 'bi-arrow-clockwise spin' : 'bi-file-earmark-pdf'}`}></i>
                                {generatingPdf ? 'Generating...' : 'Generate PDF'}
                            </button>
                            <button
                                type="button"
                                onClick={handleBack}
                                className="customer-report-close-button"
                                title="Close report"
                                aria-label="Close"
                            >
                                <i className="bi bi-x-lg"></i>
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
                            <i className="bi bi-people-fill me-2"></i>
                            {organizationName} Ledger Report
                        </h1>
                        <div className="customer-report-date-section">
                            <p className="customer-report-date">
                                <i className="bi bi-calendar-event me-1"></i>
                                (Generated On: {new Date().toLocaleDateString()})
                            </p>
                            <p className="customer-report-range-date">
                                (From: {formatDisplayDate(fromDate)} To: {formatDisplayDate(toDate)})
                            </p>
                        </div>

                        <div className="customer-report-summary-section">
                            <div className="customer-report-summary-item">
                                <p className="customer-report-summary-item-title-gave">
                                    <i className="bi bi-arrow-up-circle me-1"></i>
                                    You Gave
                                </p>
                                <p className={`customer-report-summary-item-value customer-report-gave-value`}>
                                    रू {formatSystemNumber(totalGave)}
                                </p>
                            </div>
                            <div className="customer-report-summary-divider"></div>
                            <div className="customer-report-summary-item">
                                <p className="customer-report-summary-item-title-received">
                                    <i className="bi bi-arrow-down-circle me-1"></i>
                                    You Received
                                </p>
                                <p className={`customer-report-summary-item-value customer-report-received-value`}>
                                    रू {formatSystemNumber(totalReceived)}
                                </p>
                            </div>
                            <div className="customer-report-summary-divider"></div>
                            <div className="customer-report-summary-item">
                                <p className="customer-report-summary-item-title">
                                    <i className="bi bi-calculator me-1"></i>
                                    Net Balance
                                </p>
                                <p className={`customer-report-summary-item-value customer-report-net-value`}>
                                    रू {formatSystemNumber(netBalance)}
                                </p>
                            </div>
                        </div>

                        <div className="customer-report-customer-count">
                            <i className="bi bi-people me-1"></i>
                            Total Doner: {displayCustomers.length}
                        </div>

                        {/* Mobile View Toggle Bar */}
                        <div className="report-view-toggle-bar">
                            <button
                                type="button"
                                className={`report-view-toggle-btn ${mobileView === 'cards' ? 'active' : ''}`}
                                onClick={() => setMobileView('cards')}
                            >
                                <i className="bi bi-grid me-1"></i> Cards View ({displayCustomers.length})
                            </button>
                            <button
                                type="button"
                                className={`report-view-toggle-btn ${mobileView === 'table' ? 'active' : ''}`}
                                onClick={() => setMobileView('table')}
                            >
                                <i className="bi bi-table me-1"></i> Table View
                            </button>
                        </div>

                        {/* Mobile Cards View (Zero horizontal scroll) */}
                        <div className={`customer-report-mobile-cards ${mobileView === 'cards' ? 'd-mobile-flex' : 'd-mobile-none'}`}>
                            {displayCustomers.map((customer) => (
                                <div className="customer-report-mobile-card" key={customer.id}>
                                    <div className="crmc-header">
                                        <div className="crmc-name-wrap">
                                            <span className="crmc-avatar">
                                                <i className="bi bi-person"></i>
                                            </span>
                                            <div className="crmc-name-details">
                                                <h4 className="crmc-name">{customer.name}</h4>
                                                {customer.phone && (
                                                    <a href={`tel:${customer.phone}`} className="crmc-phone">
                                                        <i className="bi bi-telephone-fill me-1"></i>
                                                        {customer.phone}
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                        {customer.paymentDateReminder && (
                                            <span className="crmc-reminder-badge" title="Reminder Date">
                                                <i className="bi bi-calendar-event me-1"></i>
                                                {customer.paymentDateReminder.split("T")[0]}
                                            </span>
                                        )}
                                    </div>

                                    <div className="crmc-financial-row">
                                        <div className="crmc-fin-box gave">
                                            <span className="crmc-fin-label">You Gave</span>
                                            <span className="crmc-fin-val text-danger">
                                                {customer.balance < 0 ? `रू ${formatSystemNumber(Math.abs(customer.balance))}` : "-"}
                                            </span>
                                        </div>
                                        <div className="crmc-fin-box received">
                                            <span className="crmc-fin-label">You Received</span>
                                            <span className="crmc-fin-val text-success">
                                                {customer.balance > 0 ? `रू ${formatSystemNumber(customer.balance)}` : "-"}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className={`customer-report-table-container ${mobileView === 'cards' ? 'd-mobile-none' : 'd-mobile-block'}`}>
                            <table className="customer-report-table">
                                <thead>
                                <tr>
                                    <th className="customer-report-table-header-name">
                                        <i className="bi bi-person me-1"></i>
                                        Name
                                    </th>
                                    <th className="customer-report-table-header-phone">
                                        <i className="bi bi-telephone me-1"></i>
                                        Phone
                                    </th>
                                    <th className="customer-report-table-header-gave">
                                        <i className="bi bi-arrow-up-circle me-1"></i>
                                        You Gave
                                    </th>
                                    <th className="customer-report-table-header-received">
                                        <i className="bi bi-arrow-down-circle me-1"></i>
                                        You Received
                                    </th>
                                    <th className="customer-report-table-header-collection-date">
                                        <i className="bi bi-calculator me-1"></i>
                                        Collection Date
                                    </th>
                                </tr>
                                </thead>
                                <tbody>
                                {displayCustomers.map((customer) => (
                                    <tr key={customer.id}>
                                        <td className="customer-report-table-cell customer-report-name-cell">{customer.name}</td>
                                        <td className="customer-report-table-cell customer-report-phone-cell">{customer.phone}</td>
                                        <td className={`customer-report-table-cell customer-report-gave-cell`}>
                                            {customer.balance < 0 ? `रू ${formatSystemNumber(Math.abs(customer.balance))}` : ""}
                                        </td>
                                        <td className={`customer-report-table-cell customer-report-received-cell`}>
                                            {customer.balance > 0 ? `रू ${formatSystemNumber(customer.balance)}` : ""}
                                        </td>
                                        <td className="customer-report-table-cell customer-report-collection-cell">
                                            {customer.paymentDateReminder
                                                ? customer.paymentDateReminder.split("T")[0]
                                                : "-"}
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                                <tfoot>
                                <tr className="customer-report-total-row">
                                    <td colSpan={2}>
                                        <strong>Grand Total</strong>
                                    </td>
                                    <td className="customer-report-gave-cell" style={{ paddingLeft: "12px" }}>
                                        <strong>रू {formatSystemNumber(tableTotals.given)}</strong>
                                    </td>
                                    <td className="customer-report-received-cell" style={{ paddingLeft: "12px" }}>
                                        <strong>रू {formatSystemNumber(tableTotals.received)}</strong>
                                    </td>
                                    <td className="customer-report-table-cell customer-report-collection-cell"></td>
                                </tr>
                                </tfoot>
                            </table>
                        </div>

                        <div className="customer-report-footer">
                            <i className="bi bi-info-circle me-1"></i>
                            Company Details and Helpline Number
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};
