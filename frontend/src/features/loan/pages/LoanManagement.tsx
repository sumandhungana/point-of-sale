import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import {
    Loan,
    fetchAllLoans,
    createLoan,
    CreateLoanPayload,
    InterestType,
} from '@/features/services/loanService';
import { AddLoanModal } from '../components/AddLoanModal';
import { EmiCalculatorModal } from '../components/EmiCalculatorModal';
import { printHtmlContent } from '@/features/inventoryManagement/utils/printInvoice';
import { usePermission } from '@/core/rbac/usePermission';
import { useAppSettings } from '@/context/AppSettingsContext';
import '@/styles/LoanManagement.css';

export const LoanManagement: React.FC = () => {
    const navigate = useNavigate();
    const { formatCurrency, formatDate } = useAppSettings();
    const { hasPermission, isSuperAdmin, hasModule } = usePermission();
    const canAccessLoan = isSuperAdmin || hasModule('loan') || hasPermission('loan:list');
    const canCreateLoan = hasPermission('loan:create');

    const [loans, setLoans] = useState<Loan[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterBy, setFilterBy] = useState<string>('');
    const [sortBy, setSortBy] = useState<string>('NEWEST');

    // Modals state (Add Loan + EMI Calculator)
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isCalcModalOpen, setIsCalcModalOpen] = useState(false);
    const [prefilledLoanPayload, setPrefilledLoanPayload] = useState<Partial<CreateLoanPayload> | undefined>(undefined);

    const loadData = async (forceRefresh = false) => {
        if (!canAccessLoan) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const data = await fetchAllLoans(forceRefresh);
            setLoans(data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadData();
    }, [canAccessLoan]);

    useEffect(() => {
        const handleLoanUpdated = () => {
            void loadData(true);
        };
        window.addEventListener('loanUpdated', handleLoanUpdated);
        return () => window.removeEventListener('loanUpdated', handleLoanUpdated);
    }, [canAccessLoan]);

    // Aggregate KPI Metrics
    const { totalBorrowed, totalRepaid, totalOutstanding, totalMonthlyEmi, dueCount, paidCount } = useMemo(() => {
        let borrowed = 0;
        let repaid = 0;
        let outstanding = 0;
        let emiOutflow = 0;
        let withDue = 0;
        let fullyPaid = 0;

        loans.forEach((l) => {
            borrowed += Number(l.principalAmount) || 0;
            repaid += Number(l.totalPaid) || 0;
            const rem = Number(l.remainingBalance) || 0;
            outstanding += rem;
            if (l.status === 'ACTIVE' && rem > 0) {
                emiOutflow += Number(l.monthlyEmi) || 0;
            }
            if (rem > 0) withDue++;
            else fullyPaid++;
        });

        return {
            totalBorrowed: borrowed,
            totalRepaid: repaid,
            totalOutstanding: outstanding,
            totalMonthlyEmi: emiOutflow,
            dueCount: withDue,
            paidCount: fullyPaid,
        };
    }, [loans]);

    // Filter and Sort Loans
    const filteredLoans = useMemo(() => {
        return loans
            .filter((l) => {
                const query = searchQuery.trim().toLowerCase();
                const matchesSearch =
                    !query ||
                    l.lenderName.toLowerCase().includes(query) ||
                    l.loanNumber.toLowerCase().includes(query) ||
                    (l.phoneNumber || '').toLowerCase().includes(query) ||
                    (l.purpose || '').toLowerCase().includes(query) ||
                    (l.accountNumber || '').toLowerCase().includes(query);

                if (!matchesSearch) return false;

                if (filterBy === 'due') return (Number(l.remainingBalance) || 0) > 0;
                if (filterBy === 'paid') return (Number(l.remainingBalance) || 0) <= 0;
                if (filterBy === 'BANK' || filterBy === 'PERSON' || filterBy === 'INSTITUTION') {
                    return l.lenderType === filterBy;
                }
                return true;
            })
            .sort((a, b) => {
                switch (sortBy) {
                    case 'NAME_ASC':
                        return a.lenderName.localeCompare(b.lenderName);
                    case 'NAME_DESC':
                        return b.lenderName.localeCompare(a.lenderName);
                    case 'HIGHEST_DUE':
                        return (b.remainingBalance || 0) - (a.remainingBalance || 0);
                    case 'HIGHEST_AMOUNT':
                        return (b.principalAmount || 0) - (a.principalAmount || 0);
                    case 'HIGHEST_EMI':
                        return (b.monthlyEmi || 0) - (a.monthlyEmi || 0);
                    case 'LOWEST_BALANCE':
                        return (a.remainingBalance || 0) - (b.remainingBalance || 0);
                    case 'NEWEST':
                    default:
                        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
                }
            });
    }, [loans, searchQuery, filterBy, sortBy]);

    const handleCreateLoan = async (payload: CreateLoanPayload) => {
        await createLoan(payload);
        await loadData(true);
    };

    const handleApplyFromCalculator = (params: {
        principal: number;
        rate: number;
        tenure: number;
        type: InterestType;
    }) => {
        setPrefilledLoanPayload({
            principalAmount: params.principal,
            interestRate: params.rate,
            tenureMonths: params.tenure,
            interestType: params.type,
            lenderName: '',
            lenderType: 'BANK',
            startDate: new Date().toISOString().split('T')[0],
        });
        setIsAddModalOpen(true);
    };

    const handleExportReport = () => {
        const companyName =
            localStorage.getItem('organizationName') ||
            localStorage.getItem('companyName') ||
            'Point of Sale Store';

        const rowsHtml = filteredLoans
            .map(
                (l, idx) => `
            <tr>
                <td class="text-center">${idx + 1}</td>
                <td class="fw-bold" style="color: #255dce;">${l.loanNumber}</td>
                <td><strong>${l.lenderName}</strong> (${l.lenderType})</td>
                <td class="text-end">${formatCurrency(l.principalAmount)}</td>
                <td class="text-center">${l.interestRate}% (${l.interestType})</td>
                <td class="text-end fw-bold" style="color: #255dce;">${formatCurrency(l.monthlyEmi)}</td>
                <td class="text-end" style="color: #16a34a;">${formatCurrency(l.totalPaid)}</td>
                <td class="text-end fw-bold" style="color: #dc2626;">${formatCurrency(l.remainingBalance)}</td>
            </tr>
        `
            )
            .join('');

        const html = `
            <div class="invoice-paper-header">
                <div class="invoice-brand">
                    <h1>${companyName}</h1>
                    <p>Loan Liabilities & Debt Portfolio Report</p>
                </div>
                <div class="invoice-type-banner">
                    <h2>DEBT PORTFOLIO</h2>
                    <div class="num">Generated: ${formatDate(new Date())}</div>
                </div>
            </div>

            <div class="report-kpis">
                <div class="report-kpi">
                    <span>Total Borrowed</span>
                    <span style="color: #0f172a;">${formatCurrency(totalBorrowed)}</span>
                </div>
                <div class="report-kpi">
                    <span>Total Repaid</span>
                    <span style="color: #16a34a;">${formatCurrency(totalRepaid)}</span>
                </div>
                <div class="report-kpi">
                    <span>Total Outstanding</span>
                    <span style="color: #dc2626;">${formatCurrency(totalOutstanding)}</span>
                </div>
                <div class="report-kpi">
                    <span>Monthly EMI Burden</span>
                    <span style="color: #255dce;">${formatCurrency(totalMonthlyEmi)} / mo</span>
                </div>
            </div>

            <h4 style="margin: 20px 0 10px 0; font-size: 14px; text-transform: uppercase;">Active & Historical Loan Accounts</h4>
            <table>
                <thead>
                    <tr>
                        <th style="width: 30px;" class="text-center">#</th>
                        <th>Loan #</th>
                        <th>Lender Source</th>
                        <th class="text-end">Principal</th>
                        <th class="text-center">Rate</th>
                        <th class="text-end">Monthly EMI</th>
                        <th class="text-end">Total Paid</th>
                        <th class="text-end">Outstanding</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>

            <div class="disclaimer">
                Executive Liability Statement | Generated by ${companyName} POS Core | ${new Date().toLocaleString()}
            </div>
        `;

        printHtmlContent(html, `Loan_Portfolio_Report_${new Date().toISOString().split('T')[0]}`);
    };

    return (
        <div className="loan-management-page-wrapper">
            <Sidebar />
            <div className="loan-management-container">
                <div className="loan-management-card">
                    {/* Summary Section (Matching Staff & Rental Management) */}
                    <div className="loan-summary-container">
                        <div
                            className={`loan-summary-box due ${filterBy === 'due' ? 'active-filter' : ''}`}
                            onClick={() => setFilterBy((prev) => (prev === 'due' ? '' : 'due'))}
                            title="Click to filter loans with outstanding due"
                        >
                            <div className="loan-summary-title-row">
                                <span className="loan-summary-title">Outstanding Due</span>
                                {filterBy === 'due' && <span className="loan-summary-active-pill">Filtered</span>}
                            </div>
                            <span className="loan-summary-value">{formatCurrency(totalOutstanding)}</span>
                            <span className="loan-summary-count-sub">{dueCount} loan(s) with due</span>
                        </div>

                        <div
                            className={`loan-summary-box paid ${filterBy === 'paid' ? 'active-filter' : ''}`}
                            onClick={() => setFilterBy((prev) => (prev === 'paid' ? '' : 'paid'))}
                            title="Click to filter settled loans"
                        >
                            <div className="loan-summary-title-row">
                                <span className="loan-summary-title">Total Repaid</span>
                                {filterBy === 'paid' && <span className="loan-summary-active-pill">Filtered</span>}
                            </div>
                            <span className="loan-summary-value">{formatCurrency(totalRepaid)}</span>
                            <span className="loan-summary-count-sub">{paidCount} loan(s) settled</span>
                        </div>

                        <div
                            className="loan-summary-box total"
                            onClick={() => {
                                setFilterBy('');
                                setSearchQuery('');
                            }}
                            title="Click to view all loans"
                        >
                            <div className="loan-summary-title-row">
                                <span className="loan-summary-title">Total Borrowed</span>
                            </div>
                            <span className="loan-summary-value">{formatCurrency(totalBorrowed)}</span>
                            <span className="loan-summary-count-sub">{loans.length} total loan(s)</span>
                        </div>
                    </div>

                    {/* Search & Filter Toolbar (Exact Staff & Rental Management Style) */}
                    <div className="loan-toolbar">
                        <button
                            type="button"
                            className="loan-toolbar-btn loan-all-btn"
                            onClick={() => {
                                setFilterBy('');
                                setSearchQuery('');
                            }}
                            title="Click to reset filters and view all loans"
                        >
                            <i className="bi bi-bank" />
                            Loans ({loans.length})
                        </button>

                        {/* Search Box with Integrated Sort */}
                        <div className="loan-toolbar-search">
                            <div className="loan-toolbar-search-input-wrap">
                                <i className="bi bi-search loan-search-icon" />
                                <input
                                    type="text"
                                    placeholder="Search loan by lender, #, phone..."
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

                            <div className="loan-toolbar-search-selects-wrap">
                                <i className="bi bi-sort-down loan-search-sort-icon" />
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    title="Sort loans"
                                >
                                    <option value="NEWEST">Newest</option>
                                    <option value="NAME_ASC">A-Z</option>
                                    <option value="NAME_DESC">Z-A</option>
                                    <option value="HIGHEST_DUE">High Due</option>
                                    <option value="HIGHEST_AMOUNT">High Principal</option>
                                    <option value="HIGHEST_EMI">High EMI</option>
                                    <option value="LOWEST_BALANCE">Low Due</option>
                                </select>
                            </div>
                        </div>

                        {/* Filter Dropdown */}
                        <div className="loan-toolbar-filter-group">
                            <div className="loan-toolbar-select-wrap">
                                <i className="bi bi-funnel" />
                                <select value={filterBy} onChange={(e) => setFilterBy(e.target.value)}>
                                    <option value="">Filter (All)</option>
                                    <option value="due">Due ({dueCount})</option>
                                    <option value="paid">Settled ({paidCount})</option>
                                    <option value="BANK">Banks</option>
                                    <option value="PERSON">Persons</option>
                                    <option value="INSTITUTION">Institutions</option>
                                </select>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="loan-toolbar-btn loan-calc-btn"
                            onClick={() => setIsCalcModalOpen(true)}
                            title="Open EMI Calculator"
                        >
                            <i className="bi bi-calculator" />
                            EMI Calc
                        </button>

                        <button
                            type="button"
                            className="loan-toolbar-btn loan-export-btn"
                            onClick={handleExportReport}
                            title="Export Loan Portfolio Report"
                        >
                            <i className="bi bi-printer" />
                            Export
                        </button>

                        <div className="loan-toolbar-info">
                            <div
                                className="loan-emi-highlight"
                                title={`Monthly EMI Burden: ${formatCurrency(totalMonthlyEmi)}`}
                            >
                                <i className="bi bi-calendar2-week" />
                                <span className="loan-toolbar-info-text">
                                    <span className="loan-toolbar-info-label">
                                        <span className="loan-toolbar-info-label-monthly">Monthly </span>EMI:{' '}
                                    </span>
                                    <strong className="loan-toolbar-info-value">
                                        {formatCurrency(totalMonthlyEmi)}
                                    </strong>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Compact Loan Items List (Click card directly to open Loan Statement/Payment page) */}
                {loading ? (
                    <div className="loan-management-loading">
                        <i className="bi bi-arrow-clockwise me-2" />
                        Loading loan accounts...
                    </div>
                ) : filteredLoans.length === 0 ? (
                    <div className="loan-management-empty">
                        <i className="bi bi-inbox me-2" />
                        {searchQuery
                            ? 'No loans found matching your search'
                            : filterBy === 'due'
                            ? 'No loans have pending due balance'
                            : filterBy === 'paid'
                            ? 'No settled loans found'
                            : 'No loan records found'}
                    </div>
                ) : (
                    filteredLoans.map((loan) => {
                        const isBank = loan.lenderType === 'BANK';
                        const isInst = loan.lenderType === 'INSTITUTION';
                        const hasDue = (Number(loan.remainingBalance) || 0) > 0;

                        return (
                            <div
                                key={loan.id}
                                className="loan-management-item-card"
                                onClick={() =>
                                    navigate(`/others/loan/${loan.id}`, {
                                        state: { loan },
                                    })
                                }
                                title="Click to view loan statement, schedule, and payments"
                            >
                                <div className="loan-management-item-header">
                                    {/* Left: Icon + Lender Info */}
                                    <div className="loan-management-item-info">
                                        <div
                                            className={`loan-management-icon-placeholder ${
                                                isBank ? 'bank' : isInst ? 'inst' : 'person'
                                            }`}
                                        >
                                            <i
                                                className={`bi ${
                                                    isBank ? 'bi-bank' : isInst ? 'bi-building' : 'bi-person-fill'
                                                }`}
                                            />
                                        </div>
                                        <div className="loan-management-item-details">
                                            <div className="loan-management-item-name">
                                                {loan.lenderName}
                                            </div>
                                            <div className="loan-management-item-meta">
                                                <span>{loan.loanNumber}</span>
                                                <span className="loan-meta-sep">•</span>
                                                <span>{loan.lenderType}</span>
                                                {loan.phoneNumber && (
                                                    <>
                                                        <span className="loan-meta-sep">•</span>
                                                        <i className="bi bi-telephone" />
                                                        <span className="loan-meta-truncate">{loan.phoneNumber}</span>
                                                    </>
                                                )}
                                            </div>
                                            <div className="loan-management-item-meta">
                                                <i className="bi bi-wallet2" />
                                                <span>
                                                    EMI: {formatCurrency(loan.monthlyEmi)} • {loan.interestRate}% ({loan.interestType}) • {loan.tenureMonths}m
                                                </span>
                                                {loan.startDate && (
                                                    <>
                                                        <span className="loan-meta-sep">•</span>
                                                        <i className="bi bi-calendar-event" />
                                                        <span>{formatDate(loan.startDate)}</span>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right Column: Parallel stacked boxes matching Inventory, Staff & Rental List */}
                                    <div className="loan-item-right">
                                        <div className="loan-metrics-group">
                                            <div className="loan-metric-box principal-box">
                                                <span className="loan-metric-label">Principal Amount:</span>
                                                <span className="loan-metric-value principal">
                                                    {formatCurrency(loan.principalAmount)}
                                                </span>
                                            </div>

                                            {hasDue ? (
                                                <div className="loan-metric-box due-box">
                                                    <span className="loan-metric-label">Due Amount:</span>
                                                    <span className="loan-metric-value due">
                                                        {formatCurrency(loan.remainingBalance)}
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="loan-metric-box settled-box">
                                                    <span className="loan-metric-label">Due Status:</span>
                                                    <span className="loan-metric-value settled">
                                                        Settled ({formatCurrency(0)})
                                                    </span>
                                                </div>
                                            )}

                                            <div className="loan-metric-box paid-box">
                                                <span className="loan-metric-label">Paid Amount:</span>
                                                <span className="loan-metric-value paid">
                                                    {formatCurrency(loan.totalPaid)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Sticky Bottom-Right Add Loan Button */}
            {canCreateLoan && (
                <button
                    type="button"
                    className="loan-add-sticky-button"
                    onClick={() => {
                        setPrefilledLoanPayload(undefined);
                        setIsAddModalOpen(true);
                    }}
                    title="Add New Loan"
                >
                    <span style={{ fontSize: '18px', fontWeight: 'bold', lineHeight: 1 }}>+</span>
                    <span>Add New Loan</span>
                </button>
            )}

            {/* Add Loan Modal */}
            <AddLoanModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onSubmit={handleCreateLoan}
                initialData={prefilledLoanPayload}
            />

            {/* EMI Calculator Tool Modal */}
            <EmiCalculatorModal
                isOpen={isCalcModalOpen}
                onClose={() => setIsCalcModalOpen(false)}
                onApplyToNewLoan={handleApplyFromCalculator}
            />
        </div>
    );
};
