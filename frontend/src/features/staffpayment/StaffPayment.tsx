import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { AddPayments, EditingStaffPayment } from './AddPayments';
import { TransactionDetailModal, TransactionDetailData } from '@/components/TransactionDetailModal';
import { toast } from 'react-toastify';
import { getPaymentList, GetPaymentResponse } from '../services/paymentService';
import { fetchStaffById, GetStaffResponse } from '@/features/services/staffService';
import {
    fetchStaffAttendanceByStaffId,
    recordStaffAttendance,
    StaffAttendanceRecord,
    AttendanceStatusType,
    ATTENDANCE_STATUS_LIST,
    getAttendanceConfig,
    isSameCalendarDay,
} from '@/features/services/staffAttendanceService';
import { usePermission } from '@/core/rbac/usePermission';
import { calculateStaffFinancials } from '@/utils/staffFinancialUtils';
import { useAppSettings } from '@/context/AppSettingsContext';
import { resolveImageSrc } from '@/utils/ImageResolver';
import '../../styles/StaffPayment.css';

const StaffAvatar: React.FC<{ name?: string; imageSrc?: string | null }> = ({ name, imageSrc }) => {
    const [imgError, setImgError] = useState(false);
    const resolvedSrc = useMemo(() => resolveImageSrc(imageSrc), [imageSrc]);

    useEffect(() => {
        setImgError(false);
    }, [resolvedSrc]);

    if (!resolvedSrc || imgError) {
        return (
            <div className="staff-top-avatar-fallback">
                {name ? name.trim().charAt(0).toUpperCase() : <i className="bi bi-person-fill" />}
            </div>
        );
    }

    return (
        <img
            src={resolvedSrc}
            alt={name || 'Staff'}
            className="staff-top-avatar-img"
            onError={() => setImgError(true)}
        />
    );
};

export const StaffPayment: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { formatCurrency, formatDate, formatTime } = useAppSettings();

    // Permission checks
    const { hasModule, hasPermission } = usePermission();
    const canViewAttendance =
        hasModule('staffAttendance') ||
        hasModule('staffManagement') ||
        hasPermission('staffAttendance:list') ||
        hasPermission('staffManagement:list') ||
        hasPermission('staff:list');
    const canMarkAttendance =
        hasPermission('staffAttendance:create') ||
        hasPermission('staffAttendance:update') ||
        hasPermission('staffManagement:update') ||
        hasPermission('staffManagement:create') ||
        hasPermission('staff:update') ||
        hasPermission('staff:create');
    const canMakePayment =
        hasPermission('staffManagement:payment') ||
        hasPermission('staffManagement:update') ||
        hasPermission('staffManagement:create') ||
        hasModule('staffManagement');

    // Extract staffId from route parameters
    const { id } = useParams<{ id: string }>();
    const staffId = id ? parseInt(id, 10) : 0;

    // Staff Profile State
    const [staffInfo, setStaffInfo] = useState<GetStaffResponse | null>(null);
    const [isLoadingStaff, setIsLoadingStaff] = useState<boolean>(true);

    // Calendar & Attendance State
    const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState<boolean>(false);
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [currentMonth, setCurrentMonth] = useState<number>(new Date().getMonth());
    const [currentYear, setCurrentYear] = useState<number>(new Date().getFullYear());
    const [selectedStatus, setSelectedStatus] = useState<string>('present');
    const [attendanceList, setAttendanceList] = useState<StaffAttendanceRecord[]>([]);
    const [attendanceNote, setAttendanceNote] = useState<string>('');
    const [isSavingAttendance, setIsSavingAttendance] = useState<boolean>(false);

    useEffect(() => {
        if (!isAttendanceModalOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsAttendanceModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAttendanceModalOpen]);

    // Add / Edit Payment Modal State
    const [isAddPaymentOpen, setIsAddPaymentOpen] = useState<boolean>(false);
    const [editingPayment, setEditingPayment] = useState<EditingStaffPayment | null>(null);

    // View Transaction Detail Popup State
    const [selectedTransaction, setSelectedTransaction] = useState<TransactionDetailData | null>(null);
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState<boolean>(false);

    // Payment List State
    const [paymentHistory, setPaymentHistory] = useState<GetPaymentResponse[]>([]);
    const [isLoadingPayments, setIsLoadingPayments] = useState<boolean>(true);

    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December',
    ];

    const baseYear = new Date().getFullYear();
    const minYear = Math.min(baseYear - 5, currentYear);
    const maxYear = Math.max(baseYear + 5, currentYear);
    const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i);

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

    // Fetch payments using getPaymentList API
    const fetchPayments = useCallback(async () => {
        if (!staffId) {
            setIsLoadingPayments(false);
            return;
        }

        setIsLoadingPayments(true);
        try {
            const payments = await getPaymentList({
                paymentParty: 'STAFF',
                partyId: staffId,
            });
            setPaymentHistory(Array.isArray(payments) ? payments : []);
        } catch (error) {
            console.error('Error fetching staff payment list:', error);
        } finally {
            setIsLoadingPayments(false);
        }
    }, [staffId]);

    // Fetch staff member profile details
    const fetchStaffDetails = useCallback(async () => {
        if (!staffId) {
            setIsLoadingStaff(false);
            return;
        }
        setIsLoadingStaff(true);
        try {
            const data = await fetchStaffById(staffId);
            if (data) {
                setStaffInfo(data);
            }
        } catch (error) {
            console.error('Error fetching staff profile details:', error);
        } finally {
            setIsLoadingStaff(false);
        }
    }, [staffId]);

    // Fetch attendance records from backend
    const fetchAttendances = useCallback(async () => {
        if (!staffId || !canViewAttendance) return;
        try {
            const records = await fetchStaffAttendanceByStaffId(staffId);
            setAttendanceList(Array.isArray(records) ? records : []);
        } catch (err) {
            console.error('Failed to fetch staff attendance records:', err);
        }
    }, [staffId, canViewAttendance]);

    useEffect(() => {
        if (location.state?.staff) {
            setStaffInfo(location.state.staff as GetStaffResponse);
            setIsLoadingStaff(false);
        }
        void fetchPayments();
        void fetchStaffDetails();
        void fetchAttendances();
    }, [location.state, fetchPayments, fetchStaffDetails, fetchAttendances]);

    // Auto-refresh when staff details are updated/deleted in StaffProfile
    useEffect(() => {
        const handleStaffUpdated = (e: Event) => {
            const customEvent = e as CustomEvent<{
                staffId?: number;
                staff?: GetStaffResponse;
                deleted?: boolean;
            }>;
            const detail = customEvent.detail;
            if (!detail || (detail.staffId && Number(detail.staffId) === Number(staffId))) {
                if (detail?.staff) {
                    setStaffInfo(detail.staff);
                }
                void fetchStaffDetails();
            }
        };

        window.addEventListener('staffUpdated', handleStaffUpdated);
        return () => window.removeEventListener('staffUpdated', handleStaffUpdated);
    }, [staffId, fetchStaffDetails]);

    // Merge API attendance list with nested fallback if needed
    const effectiveAttendanceList = useMemo<StaffAttendanceRecord[]>(() => {
        if (attendanceList.length > 0) return attendanceList;
        if (staffInfo && Array.isArray(staffInfo.staffAttendanceEntities) && staffInfo.staffAttendanceEntities.length > 0) {
            return staffInfo.staffAttendanceEntities.map((e) => ({
                id: e.id,
                staffId: e.staffId ?? staffId,
                date: e.date,
                status: (e.status?.toUpperCase() || 'PRESENT') as AttendanceStatusType,
                note: e.note ?? undefined,
                createdAt: e.createdAt,
                updatedAt: e.updatedAt,
            }));
        }
        return [];
    }, [attendanceList, staffInfo, staffId]);

    const getAttendanceForDate = useCallback(
        (date: Date): StaffAttendanceRecord | undefined => {
            return effectiveAttendanceList.find((a) => isSameCalendarDay(date, a.date));
        },
        [effectiveAttendanceList]
    );

    // Sync attendance status & note when selectedDate changes
    useEffect(() => {
        if (selectedDate) {
            const existing = getAttendanceForDate(selectedDate);
            if (existing) {
                const s = existing.status.toLowerCase();
                setSelectedStatus(s === 'half_day' ? 'halfDay' : s);
                setAttendanceNote(existing.note || '');
            } else {
                setSelectedStatus('present');
                setAttendanceNote('');
            }
        }
    }, [selectedDate, getAttendanceForDate]);

    // Compute stats for any month/year
    const computeStats = useCallback(
        (targetMonth: number, targetYear: number) => {
            const records = effectiveAttendanceList.filter((a) => {
                if (!a.date) return false;
                if (typeof a.date === 'string') {
                    const m = a.date.match(/^(\d{4})-(\d{2})/);
                    if (m) {
                        const y = parseInt(m[1], 10);
                        const mo = parseInt(m[2], 10) - 1;
                        return y === targetYear && mo === targetMonth;
                    }
                }
                const d = new Date(a.date);
                return !isNaN(d.getTime()) && d.getMonth() === targetMonth && d.getFullYear() === targetYear;
            });

            const presentCount = records.filter((a) => a.status === 'PRESENT').length;
            const halfDayCount = records.filter((a) => a.status === 'HALF_DAY').length;
            const absentCount = records.filter((a) => a.status === 'ABSENT').length;
            const leaveCount = records.filter((a) => a.status === 'LEAVE').length;
            const totalLogged = records.length;
            const effectivePresent = presentCount + halfDayCount * 0.5;
            const percentage = totalLogged > 0 ? Math.round((effectivePresent / totalLogged) * 100) : 0;

            return {
                presentCount,
                halfDayCount,
                absentCount,
                leaveCount,
                totalLogged,
                percentage,
            };
        },
        [effectiveAttendanceList]
    );

    // Monthly Status synchronized with the calendar's active month & year
    const selectedMonthStats = useMemo(() => {
        return computeStats(currentMonth, currentYear);
    }, [computeStats, currentMonth, currentYear]);

    // Calendar month navigation helpers
    const handlePrevMonth = () => {
        if (currentMonth === 0) {
            setCurrentMonth(11);
            setCurrentYear((y) => y - 1);
        } else {
            setCurrentMonth((m) => m - 1);
        }
    };

    const handleNextMonth = () => {
        if (currentMonth === 11) {
            setCurrentMonth(0);
            setCurrentYear((y) => y + 1);
        } else {
            setCurrentMonth((m) => m + 1);
        }
    };

    const handleJumpToToday = () => {
        const now = new Date();
        setCurrentMonth(now.getMonth());
        setCurrentYear(now.getFullYear());
        setSelectedDate(now);
    };

    // Save attendance for the selected date inside the Calendar popup
    const handleSaveAttendance = async () => {
        if (!staffId || !selectedDate) return;
        setIsSavingAttendance(true);
        try {
            const statusUpper = (
                selectedStatus === 'halfDay' ? 'HALF_DAY' : selectedStatus.toUpperCase()
            ) as AttendanceStatusType;

            const y = selectedDate.getFullYear();
            const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
            const d = String(selectedDate.getDate()).padStart(2, '0');
            const dateStr = `${y}-${m}-${d}T12:00:00.000Z`;

            const success = await recordStaffAttendance({
                staffId,
                date: dateStr,
                status: statusUpper,
                note: attendanceNote,
            });

            if (success) {
                toast.success(
                    `Attendance for ${formatDate(selectedDate)} marked as ${statusUpper.replace('_', ' ')}!`,
                    { position: 'top-right', autoClose: 3000 }
                );
                await fetchAttendances();
            } else {
                toast.error('Failed to save attendance record');
            }
        } catch (err) {
            console.error('Error saving attendance:', err);
            toast.error('Unexpected error while saving attendance');
        } finally {
            setIsSavingAttendance(false);
        }
    };

    // Total net payments given to staff
    const totalGiven = useMemo(() => {
        return paymentHistory.reduce((sum, payment) => {
            const amt = Math.abs(Number(payment.amount) || 0);
            if (payment.paymentCategory === 'RECEIVED') {
                return sum - amt;
            }
            return sum + amt;
        }, 0);
    }, [paymentHistory]);

    // Financial calculation: Due Amount, Advance Amount, Accrued Amount
    const financials = useMemo(() => {
        return calculateStaffFinancials(staffInfo, totalGiven, effectiveAttendanceList);
    }, [staffInfo, totalGiven, effectiveAttendanceList]);

    const sortedPayments = useMemo(() => {
        return [...paymentHistory].sort((a, b) => {
            const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return timeB - timeA;
        });
    }, [paymentHistory]);

    const handleProfileClick = () => {
        if (!staffId) {
            toast.error('Staff ID not available');
            return;
        }
        navigate(`/staff/profile/${staffId}`, {
            state: { staff: staffInfo },
        });
    };

    const handleCall = () => {
        if (staffInfo?.phone) {
            window.location.href = `tel:${staffInfo.phone}`;
        } else {
            toast.info('No phone number available for this staff member.');
        }
    };

    const handleSavePayment = () => {
        void fetchPayments();
        setEditingPayment(null);
        setIsAddPaymentOpen(false);
    };

    const handleTransactionClick = (transaction: GetPaymentResponse) => {
        const isReceived = transaction.paymentCategory === 'RECEIVED';
        const amountAbs = Math.abs(transaction.amount || 0);
        const categoryLabel = isReceived ? 'Payment Returned' : 'Salary Paid';
        const staffName = staffInfo?.name || `Staff Member #${staffId}`;

        setSelectedTransaction({
            id: transaction.id,
            partyId: staffId,
            partyName: staffName,
            partyPhone: staffInfo?.phone,
            partyType: 'Staff',
            amount: amountAbs,
            paymentCategory: transaction.paymentCategory || 'GIVEN',
            paymentType: transaction.paymentType || 'CASH',
            categoryLabel,
            date: transaction.createdAt,
            details: `${categoryLabel} (${transaction.paymentType || 'CASH'}) - ${formatDate(transaction.createdAt)}`,
            remarks: transaction.remarks,
        });
        setIsTransactionModalOpen(true);
    };

    const handleEditTransaction = (txn: TransactionDetailData) => {
        const matched = paymentHistory.find((p) => Number(p.id) === Number(txn.id));
        setEditingPayment({
            id: Number(txn.id),
            amount: matched?.amount ?? txn.amount,
            remarks: matched?.remarks ?? txn.remarks ?? '',
            date: matched?.createdAt ?? txn.date,
            paymentType: matched?.paymentType ?? txn.paymentType,
            paymentCategory: (matched?.paymentCategory ?? txn.paymentCategory) as 'GIVEN' | 'RECEIVED',
        });
        setIsAddPaymentOpen(true);
    };

    const selectedDateRecord = selectedDate ? getAttendanceForDate(selectedDate) : undefined;
    const selectedDateConfig = selectedDateRecord ? getAttendanceConfig(selectedDateRecord.status) : undefined;

    const getPaymentModeIcon = (mode?: string) => {
        const m = (mode || '').toUpperCase();
        if (m === 'QR') return 'bi-qr-code';
        if (m === 'CARD' || m === 'ONLINE') return 'bi-credit-card';
        return 'bi-cash-coin';
    };

    return (
        <div className="staff-payment-container">
            <Sidebar />

            <main className="staff-payment-main">
                {/* 1. Top Staff Profile Card (Staff Name & Phone centered like Customer Statements) */}
                <div className="staff-top-profile-card">
                    <div className="staff-top-header-left" />

                    <div className="staff-top-profile-info">
                        <div
                            className="staff-top-avatar-wrapper"
                            onClick={handleProfileClick}
                            title="View or edit staff profile"
                        >
                            <StaffAvatar name={staffInfo?.name} imageSrc={staffInfo?.profileImageUrl} />
                        </div>
                        <div className="staff-top-details">
                            <h2
                                className="staff-top-name"
                                onClick={handleProfileClick}
                                title="View or edit staff profile"
                            >
                                {isLoadingStaff ? 'Loading...' : staffInfo?.name || `Staff Member #${staffId}`}
                            </h2>
                            <div className="staff-top-meta-row">
                                <span>
                                    <i className="bi bi-telephone me-1" />
                                    {staffInfo?.phone || 'No phone'}
                                </span>
                                {staffInfo?.address && (
                                    <>
                                        <span>•</span>
                                        <span>
                                            <i className="bi bi-geo-alt me-1" />
                                            {staffInfo.address}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="staff-top-header-right">
                        <button
                            type="button"
                            className="staff-top-call-btn"
                            onClick={handleCall}
                            title={staffInfo?.phone || 'No phone number available'}
                        >
                            <i className="bi bi-telephone" />
                            <span>Call</span>
                        </button>
                        <button
                            type="button"
                            className="staff-payment-close-btn"
                            onClick={() => navigate('/staff')}
                            aria-label="Back to Staff"
                            title="Back to Staff"
                        >
                            <i className="bi bi-x-lg" />
                        </button>
                    </div>
                </div>

                {/* 2. Two-Column Section: Left = Attendance Calendar Button, Right = Monthly Status */}
                {canViewAttendance && (
                    <div className="staff-attendance-split-grid">
                        {/* Left: One Button to Open Attendance Calendar Popup */}
                        <div className="staff-attendance-calendar-trigger-box">
                            <button
                                type="button"
                                className="staff-attendance-calendar-trigger-btn"
                                onClick={() => setIsAttendanceModalOpen(true)}
                            >
                                <div className="staff-attendance-trigger-icon">
                                    <i className="bi bi-calendar3" />
                                </div>
                                <div className="staff-attendance-trigger-content">
                                    <span className="staff-attendance-trigger-title">Attendance Calendar</span>
                                    <span className="staff-attendance-trigger-sub">
                                        {months[currentMonth]} {currentYear} • Open calendar
                                    </span>
                                </div>
                                <i className="bi bi-chevron-right staff-attendance-trigger-arrow" />
                            </button>
                        </div>

                        {/* Right: Monthly Status Card (Present, Half Day, Absent, Leave) */}
                        <section className="staff-monthly-status-card">
                            <div className="staff-monthly-status-header">
                                <div className="staff-monthly-status-title-group">
                                    <div className="staff-monthly-status-icon">
                                        <i className="bi bi-bar-chart-line-fill" />
                                    </div>
                                    <h3>Monthly Status</h3>
                                    <span className="staff-monthly-month-chip">
                                        {months[currentMonth]} {currentYear}
                                    </span>
                                </div>

                                <div className="staff-monthly-rate-pill">
                                    <i className="bi bi-graph-up-arrow" />
                                    <span>{selectedMonthStats.percentage}% Attendance</span>
                                </div>
                            </div>

                            <div className="staff-monthly-status-grid">
                                <div className="staff-status-stat-box status-present">
                                    <div className="staff-status-stat-icon">
                                        <i className="bi bi-check-circle-fill" />
                                    </div>
                                    <div className="staff-status-stat-info">
                                        <span className="staff-status-stat-label">Present</span>
                                        <span className="staff-status-stat-count">
                                            {selectedMonthStats.presentCount}
                                        </span>
                                    </div>
                                </div>

                                <div className="staff-status-stat-box status-halfday">
                                    <div className="staff-status-stat-icon">
                                        <i className="bi bi-clock-fill" />
                                    </div>
                                    <div className="staff-status-stat-info">
                                        <span className="staff-status-stat-label">Half Day</span>
                                        <span className="staff-status-stat-count">
                                            {selectedMonthStats.halfDayCount}
                                        </span>
                                    </div>
                                </div>

                                <div className="staff-status-stat-box status-absent">
                                    <div className="staff-status-stat-icon">
                                        <i className="bi bi-x-circle-fill" />
                                    </div>
                                    <div className="staff-status-stat-info">
                                        <span className="staff-status-stat-label">Absent</span>
                                        <span className="staff-status-stat-count">
                                            {selectedMonthStats.absentCount}
                                        </span>
                                    </div>
                                </div>

                                <div className="staff-status-stat-box status-leave">
                                    <div className="staff-status-stat-icon">
                                        <i className="bi bi-calendar2-minus" />
                                    </div>
                                    <div className="staff-status-stat-info">
                                        <span className="staff-status-stat-label">Leave</span>
                                        <span className="staff-status-stat-count">
                                            {selectedMonthStats.leaveCount}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                )}

                {/* 3. Three Summary Boxes: Due Amount, Advance Amount, Accrued Amount */}
                <div className="staff-payment-three-boxes">
                    <div className="staff-payment-summary-card staff-payment-due-card">
                        <div className="staff-payment-card-content">
                            <div className="staff-payment-icon staff-payment-icon-danger">
                                <i className="bi bi-clock-history" />
                            </div>
                            <div className="staff-payment-card-info">
                                <span className="staff-payment-summary-title">Due Amount</span>
                                <div className="staff-payment-summary-amount" style={{ color: '#dc2626' }}>
                                    {formatCurrency(financials.due)}
                                </div>
                                <span className="staff-payment-card-subtitle">
                                    {financials.due > 0
                                        ? `Accrued ${formatCurrency(financials.accrued)} − Paid ${formatCurrency(financials.paid)}`
                                        : 'No pending salary dues'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="staff-payment-summary-card staff-payment-advance-card">
                        <div className="staff-payment-card-content">
                            <div className="staff-payment-icon staff-payment-icon-primary">
                                <i className="bi bi-arrow-up-right-circle-fill" />
                            </div>
                            <div className="staff-payment-card-info">
                                <span className="staff-payment-summary-title">Advance Amount</span>
                                <div className="staff-payment-summary-amount" style={{ color: '#255DCE' }}>
                                    {formatCurrency(financials.advance)}
                                </div>
                                <span className="staff-payment-card-subtitle">
                                    {financials.advance > 0
                                        ? 'Paid exceeding accrued salary'
                                        : `Total Paid: ${formatCurrency(financials.paid)}`}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="staff-payment-summary-card staff-payment-accrued-card">
                        <div className="staff-payment-card-content">
                            <div className="staff-payment-icon staff-payment-icon-accrued">
                                <i className="bi bi-calendar3-range" />
                            </div>
                            <div className="staff-payment-card-info">
                                <span className="staff-payment-summary-title">Accrued Amount</span>
                                <div className="staff-payment-summary-amount" style={{ color: '#0284c7' }}>
                                    {formatCurrency(financials.accrued)}
                                </div>
                                <span className="staff-payment-card-subtitle">
                                    {financials.primarySalary?.salaryType || 'Salary'} earned to date (
                                    {financials.effectiveDays ?? 0} days)
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="staff-payment-summary-card staff-payment-salary-card">
                        <div className="staff-payment-card-content">
                            <div className="staff-payment-icon staff-payment-icon-salary">
                                <i className="bi bi-wallet2" />
                            </div>
                            <div className="staff-payment-card-info">
                                <span className="staff-payment-summary-title">
                                    {financials.primarySalary?.salaryType || 'Monthly'}
                                </span>
                                <div className="staff-payment-summary-amount" style={{ color: '#059669' }}>
                                    {formatCurrency(financials.primarySalary?.amount || 0)}
                                </div>
                                <span className="staff-payment-card-subtitle">
                                    Configured salary rate
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 4. Salary Transactions List (Payment Mode, Date/Time, Remarks) */}
                <section className="staff-payment-history-card">
                    <div className="staff-payment-history-header">
                        <div className="staff-payment-history-title">
                            <i className="bi bi-receipt-cutoff" />
                            <div>
                                <h3>Salary Transactions</h3>
                                <span>
                                    {paymentHistory.length}{' '}
                                    {paymentHistory.length === 1 ? 'transaction' : 'transactions'} • Total Paid:{' '}
                                    {formatCurrency(totalGiven)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="staff-payment-history-list">
                        {isLoadingPayments ? (
                            <div className="staff-payment-empty-state">
                                <i className="bi bi-hourglass-split me-2" />
                                Loading salary transactions...
                            </div>
                        ) : sortedPayments.length === 0 ? (
                            <div className="staff-payment-empty-state">
                                <i className="bi bi-inbox me-2" />
                                No salary transactions found
                            </div>
                        ) : (
                            sortedPayments.map((transaction) => {
                                const isReceived = transaction.paymentCategory === 'RECEIVED';
                                const formattedDate = formatDate(transaction.createdAt);
                                const formattedTime = formatTime(transaction.createdAt);
                                const paymentMode = transaction.paymentType || 'CASH';

                                return (
                                    <div
                                        key={transaction.id}
                                        className="staff-payment-history-item"
                                        onClick={() => handleTransactionClick(transaction)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleTransactionClick(transaction);
                                            }
                                        }}
                                        title="Click to view, edit, delete, share, or print transaction"
                                    >
                                        <div className="staff-payment-history-details">
                                            <div className="staff-payment-history-top-row">
                                                <span
                                                    className={
                                                        isReceived ? 'staff-payment-paid' : 'staff-payment-due'
                                                    }
                                                >
                                                    {isReceived ? 'Payment Returned' : 'Salary Paid'}
                                                </span>
                                                <div className="staff-payment-history-total">
                                                    {formatCurrency(Math.abs(transaction.amount || 0))}
                                                </div>
                                            </div>

                                            <div className="staff-payment-history-row">
                                                <span className="staff-payment-history-label">
                                                    <i className={`bi ${getPaymentModeIcon(paymentMode)}`} />
                                                    Payment Mode:
                                                </span>
                                                <span className="staff-payment-history-value">
                                                    <span className="staff-payment-mode-badge">{paymentMode}</span>
                                                </span>
                                            </div>

                                            <div className="staff-payment-history-row">
                                                <span className="staff-payment-history-label">
                                                    <i className="bi bi-clock" />
                                                    Date/Time:
                                                </span>
                                                <span className="staff-payment-history-value">
                                                    {formattedDate}
                                                    {formattedTime ? ` ${formattedTime}` : ''}
                                                </span>
                                            </div>

                                            <div className="staff-payment-history-row">
                                                <span className="staff-payment-history-label">
                                                    <i className="bi bi-chat-text" />
                                                    Remarks:
                                                </span>
                                                <span className="staff-payment-history-value">
                                                    {transaction.remarks?.trim() ? transaction.remarks : '-'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </section>
            </main>

            {/* Sticky Bottom-Right Add Payment Button */}
            {canMakePayment && (
                <button
                    type="button"
                    className="staff-payment-sticky-add-button"
                    onClick={() => {
                        setEditingPayment(null);
                        setIsAddPaymentOpen(true);
                    }}
                    aria-label="Add Payment"
                    title="Add Payment to Staff"
                >
                    <i className="bi bi-plus-lg" />
                    <span>Add Payment</span>
                </button>
            )}

            {/* ATTENDANCE CALENDAR POPUP MODAL */}
            {isAttendanceModalOpen && (
                <div
                    className="staff-payment-attendance-modal-overlay"
                    onClick={() => setIsAttendanceModalOpen(false)}
                >
                    <div
                        className="staff-payment-attendance-modal-content"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="staff-attendance-modal-title"
                    >
                        <div className="staff-payment-modal-header">
                            <div className="staff-payment-calendar-title">
                                <div className="staff-payment-calendar-title-icon">
                                    <i className="bi bi-calendar3" />
                                </div>
                                <div>
                                    <h3 id="staff-attendance-modal-title">Attendance Calendar</h3>
                                    <span>
                                        {staffInfo?.name || `Staff #${staffId}`} • Track and update attendance
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setIsAttendanceModalOpen(false)}
                                className="staff-payment-modal-close"
                                aria-label="Close"
                            >
                                <i className="bi bi-x-lg" />
                            </button>
                        </div>

                        {/* Month & Year Controls */}
                        <div className="staff-payment-calendar-controls staff-modal-calendar-controls">
                            <button
                                type="button"
                                className="staff-calendar-nav-btn"
                                onClick={handlePrevMonth}
                                aria-label="Previous month"
                                title="Previous month"
                            >
                                <i className="bi bi-chevron-left" />
                            </button>
                            <select
                                className="staff-payment-calendar-select"
                                value={currentMonth}
                                onChange={(e) => setCurrentMonth(Number(e.target.value))}
                                aria-label="Select month"
                            >
                                {months.map((month, index) => (
                                    <option key={month} value={index}>
                                        {month}
                                    </option>
                                ))}
                            </select>
                            <select
                                className="staff-payment-calendar-select staff-payment-year-select"
                                value={currentYear}
                                onChange={(e) => setCurrentYear(Number(e.target.value))}
                                aria-label="Select year"
                            >
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                className="staff-calendar-nav-btn"
                                onClick={handleNextMonth}
                                aria-label="Next month"
                                title="Next month"
                            >
                                <i className="bi bi-chevron-right" />
                            </button>
                            <button
                                type="button"
                                className="staff-calendar-today-btn"
                                onClick={handleJumpToToday}
                                title="Jump to current month and today"
                            >
                                Today
                            </button>
                        </div>

                        {/* Calendar Grid */}
                        <div className="staff-payment-calendar-grid">
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                                <div
                                    key={day}
                                    className={`staff-payment-calendar-day ${
                                        day === 'Sun' || day === 'Sat' ? 'staff-payment-weekend-day' : ''
                                    }`}
                                >
                                    {day}
                                </div>
                            ))}

                            {Array.from({ length: firstDayOfMonth }).map((_, index) => (
                                <div
                                    key={`empty-${index}`}
                                    className="staff-payment-calendar-date staff-payment-empty-date"
                                />
                            ))}

                            {Array.from({ length: daysInMonth }).map((_, index) => {
                                const date = new Date(currentYear, currentMonth, index + 1, 12, 0, 0);
                                const isSelected =
                                    selectedDate &&
                                    date.getDate() === selectedDate.getDate() &&
                                    date.getMonth() === selectedDate.getMonth() &&
                                    date.getFullYear() === selectedDate.getFullYear();
                                const isToday = isSameCalendarDay(new Date(), date);
                                const rec = getAttendanceForDate(date);
                                const statusConfig = rec ? getAttendanceConfig(rec.status) : undefined;

                                const dateClassName = [
                                    'staff-payment-calendar-date',
                                    statusConfig ? `attendance-${statusConfig.key.toLowerCase().replace('_', '-')}` : '',
                                    isSelected ? 'staff-payment-selected-date' : '',
                                    isToday ? 'staff-payment-today-date' : '',
                                ]
                                    .filter(Boolean)
                                    .join(' ');

                                return (
                                    <button
                                        type="button"
                                        key={index + 1}
                                        className={dateClassName}
                                        data-has-attendance={statusConfig ? 'true' : 'false'}
                                        data-status={statusConfig?.key || 'none'}
                                        onClick={() => setSelectedDate(date)}
                                        title={
                                            statusConfig
                                                ? `${formatDate(date)}: ${statusConfig.label}${rec?.note ? ` (${rec.note})` : ''}`
                                                : formatDate(date)
                                        }
                                    >
                                        <span>{index + 1}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Calendar Legend */}
                        <div className="staff-payment-calendar-legend">
                            {ATTENDANCE_STATUS_LIST.map((item) => (
                                <span key={item.key} className="staff-payment-legend-item">
                                    <span
                                        className="staff-payment-legend-color"
                                        style={{ backgroundColor: item.color }}
                                    />
                                    <span className="staff-payment-legend-label">
                                        {item.key === 'HALF_DAY' ? 'Half Day' : item.label}
                                    </span>
                                </span>
                            ))}
                        </div>

                        {canMarkAttendance && (
                            <>
                                <div className="staff-payment-attendance-section">
                                    <div className="staff-payment-section-label">
                                        <span>
                                            <i className="bi bi-person-check me-1" />
                                            Attendance Status for {formatDate(selectedDate)}
                                        </span>
                                        {selectedDateConfig && (
                                            <span
                                                className="staff-selected-status-pill"
                                                style={{
                                                    backgroundColor: selectedDateConfig.bgColor,
                                                    color: selectedDateConfig.darkColor,
                                                    borderColor: `${selectedDateConfig.color}40`,
                                                }}
                                            >
                                                {selectedDateConfig.key === 'HALF_DAY'
                                                    ? 'Half Day'
                                                    : selectedDateConfig.label}
                                            </span>
                                        )}
                                    </div>

                                    <div className="staff-payment-attendance-status">
                                        {ATTENDANCE_STATUS_LIST.map((item) => {
                                            const isChecked = selectedStatus === item.radioValue;
                                            const displayLabel = item.key === 'HALF_DAY' ? 'Half Day' : item.label;
                                            return (
                                                <label key={item.key} className="staff-payment-status-item">
                                                    <input
                                                        type="radio"
                                                        name="modal-attendance"
                                                        value={item.radioValue}
                                                        checked={isChecked}
                                                        onChange={(e) => setSelectedStatus(e.target.value)}
                                                        className="staff-payment-radio-button"
                                                    />
                                                    <span
                                                        className={`staff-payment-status-label ${isChecked ? 'active' : ''}`}
                                                        style={
                                                            isChecked
                                                                ? {
                                                                      borderColor: item.color,
                                                                      background: item.bgColor,
                                                                      color: item.darkColor,
                                                                      boxShadow: `0 0 0 2px ${item.color}25`,
                                                                      fontWeight: 700,
                                                                  }
                                                                : undefined
                                                        }
                                                    >
                                                        <i
                                                            className={`bi ${item.icon}`}
                                                            style={{ color: item.color }}
                                                        />
                                                        {displayLabel}
                                                    </span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="staff-modal-note-group">
                                    <label className="staff-modal-note-label" htmlFor="staff-attendance-modal-note">
                                        <i className="bi bi-chat-left-text me-1" />
                                        Attendance Note / Remarks (Optional)
                                    </label>
                                    <input
                                        id="staff-attendance-modal-note"
                                        type="text"
                                        value={attendanceNote}
                                        onChange={(e) => setAttendanceNote(e.target.value)}
                                        placeholder="e.g. Approved sick leave, worked extra hours, etc."
                                        className="staff-inline-note-input"
                                    />
                                </div>

                                <div className="staff-payment-bottom-controls">
                                    <div className="staff-payment-date-input-wrapper">
                                        <i className="bi bi-calendar-date" />
                                        <input
                                            type="date"
                                            className="staff-payment-date-picker"
                                            value={
                                                selectedDate
                                                    ? `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`
                                                    : ''
                                            }
                                            onChange={(e) => {
                                                if (e.target.value) {
                                                    const [y, m, d] = e.target.value.split('-').map(Number);
                                                    setSelectedDate(new Date(y, m - 1, d, 12, 0, 0));
                                                    setCurrentMonth(m - 1);
                                                    setCurrentYear(y);
                                                }
                                            }}
                                        />
                                    </div>

                                    <div className="staff-modal-footer-actions">
                                        <button
                                            type="button"
                                            className="staff-modal-cancel-btn"
                                            onClick={() => setIsAttendanceModalOpen(false)}
                                            disabled={isSavingAttendance}
                                        >
                                            Close
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isSavingAttendance || !selectedDate}
                                            onClick={() => void handleSaveAttendance()}
                                            className="staff-inline-save-btn"
                                        >
                                            {isSavingAttendance ? (
                                                <>
                                                    <i className="bi bi-arrow-clockwise spinning" /> Saving...
                                                </>
                                            ) : (
                                                <>
                                                    <i className="bi bi-check2-circle" /> Save Attendance
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ADD / EDIT PAYMENTS POPUP MODAL */}
            <AddPayments
                isOpen={isAddPaymentOpen}
                staffId={staffId}
                editingPayment={editingPayment}
                onClose={() => {
                    setIsAddPaymentOpen(false);
                    setEditingPayment(null);
                }}
                onSave={handleSavePayment}
            />

            {/* TRANSACTION DETAIL POPUP MODAL */}
            <TransactionDetailModal
                isOpen={isTransactionModalOpen}
                onClose={() => {
                    setIsTransactionModalOpen(false);
                    setSelectedTransaction(null);
                }}
                transaction={selectedTransaction}
                onDeleteSuccess={() => void fetchPayments()}
                onEdit={canMakePayment ? handleEditTransaction : undefined}
            />
        </div>
    );
};
