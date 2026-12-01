import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from '../components/Sidebar';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
    fetchStaffById,
    updateStaff,
    deleteStaff,
    createStaffSalary,
    updateStaffSalary,
    GetStaffResponse,
} from '../features/services/staffService';
import { getPrimarySalary } from '../utils/staffFinancialUtils';
import { usePermission } from '../core/rbac/usePermission';
import ConfirmationModal from '../components/ConfirmationModal';
import { resolveImageSrc } from '../utils/ImageResolver';
import '../styles/CustomerProfile.css';

const ProfileAvatar = ({ name, imageSrc }: { name?: string; imageSrc: string }) => {
    const [status, setStatus] = useState<'loading' | 'ok' | 'failed'>(
        imageSrc ? 'loading' : 'failed'
    );

    useEffect(() => {
        if (!imageSrc) {
            setStatus('failed');
            return;
        }
        setStatus('loading');

        let cancelled = false;
        const probe = new Image();
        probe.onload = () => {
            if (!cancelled) setStatus('ok');
        };
        probe.onerror = () => {
            if (!cancelled) setStatus('failed');
        };
        probe.src = imageSrc;

        return () => {
            cancelled = true;
            probe.onload = null;
            probe.onerror = null;
        };
    }, [imageSrc]);

    if (status !== 'ok') {
        return (
            <div className="customer-profile-image-placeholder">
                <i className="bi bi-person" />
            </div>
        );
    }

    return (
        <img
            src={imageSrc}
            alt={name || 'Staff Profile'}
            className="customer-profile-image"
            style={{ objectFit: 'cover' }}
        />
    );
};

const toInputDate = (val?: string | null): string => {
    if (!val) {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    const raw = String(val).split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const d = new Date(val);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const StaffProfile: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { id } = useParams<{ id: string }>();

    const { hasPermission } = usePermission();
    const canEdit = hasPermission('staffManagement:update') || hasPermission('staff:update');
    const canDelete = hasPermission('staffManagement:delete') || hasPermission('staff:delete');

    const isValidId = Boolean(id && id !== 'undefined' && !isNaN(Number(id)));
    const numericId = isValidId ? parseInt(id!, 10) : 0;

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const [staffData, setStaffData] = useState<GetStaffResponse | null>(null);
    const [profileImage, setProfileImage] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        address: '',
        email: '',
        remarks: '',
    });

    const [salaryForm, setSalaryForm] = useState({
        salaryId: 0,
        salaryType: 'monthly',
        amount: '',
        calculationDate: toInputDate(),
        permission: 'full',
        isSlideOn: false,
    });

    const activeId = numericId || staffData?.id || 0;

    const handleClose = useCallback(() => {
        if (activeId) {
            navigate(`/staff/payment/${activeId}`, { replace: true });
        } else {
            navigate('/staff');
        }
    }, [activeId, navigate]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !showDeleteModal) {
                handleClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleClose, showDeleteModal]);

    const populateForm = useCallback((data: GetStaffResponse) => {
        setStaffData(data);
        setFormData({
            name: data.name || '',
            phone: data.phone || '',
            address: data.address || '',
            email: data.email || '',
            remarks: data.remarks || '',
        });
        setProfileImage(data.profileImageUrl || null);

        const primarySalary = getPrimarySalary(data);
        if (primarySalary) {
            setSalaryForm({
                salaryId: Number(primarySalary.id) || 0,
                salaryType: (primarySalary.salaryType || 'monthly').toLowerCase(),
                amount: primarySalary.amount !== undefined && primarySalary.amount !== null ? String(primarySalary.amount) : '',
                calculationDate: toInputDate(primarySalary.calculationDate || primarySalary.selectedDate),
                permission: (primarySalary as any).permission || 'full',
                isSlideOn: Boolean((primarySalary as any).isSlideOn),
            });
        }
    }, []);

    useEffect(() => {
        if (location.state?.staff) {
            populateForm(location.state.staff as GetStaffResponse);
            setIsLoading(false);
        }

        if (!isValidId) {
            toast.error('Staff ID is missing in URL');
            setIsLoading(false);
            return;
        }

        const loadStaff = async () => {
            try {
                if (!location.state?.staff) {
                    setIsLoading(true);
                }
                const data = await fetchStaffById(numericId);
                if (!data) {
                    if (!location.state?.staff) {
                        toast.error('Staff member not found');
                    }
                    return;
                }
                populateForm(data);
            } catch (error: any) {
                console.error('Error fetching staff profile:', error);
                if (!location.state?.staff) {
                    toast.error(error?.message || 'Failed to load staff details');
                }
            } finally {
                setIsLoading(false);
            }
        };

        void loadStaff();
    }, [numericId, isValidId, location.state, populateForm]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSalaryChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setSalaryForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            toast.error('Please select a valid image file');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            toast.error('Image size must be less than 5 MB');
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            if (typeof event.target?.result === 'string') {
                setProfileImage(event.target.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canEdit) return;

        if (!activeId) {
            toast.error('Staff ID is missing');
            return;
        }

        if (!formData.name.trim()) {
            toast.error('Staff name is required');
            return;
        }

        setIsSaving(true);
        try {
            await updateStaff(activeId, {
                id: activeId,
                name: formData.name.trim(),
                phone: formData.phone.trim(),
                address: formData.address.trim(),
                email: formData.email.trim(),
                remarks: formData.remarks.trim(),
                profileImageUrl: profileImage ?? '',
            });

            // Save or update salary configuration if provided
            const parsedAmount = Number(salaryForm.amount);
            if (!isNaN(parsedAmount) && parsedAmount >= 0 && salaryForm.amount !== '') {
                const startDate = salaryForm.calculationDate || toInputDate();
                const [yStr, mStr] = startDate.split('-');
                const year = parseInt(yStr, 10) || new Date().getFullYear();
                const month = parseInt(mStr, 10) || new Date().getMonth() + 1;

                if (salaryForm.salaryId > 0) {
                    await updateStaffSalary({
                        id: salaryForm.salaryId,
                        staffId: activeId,
                        month,
                        year,
                        selectedDate: `${startDate}T00:00:00Z`,
                        calculationDate: `${startDate}T00:00:00Z`,
                        isSlideOn: salaryForm.isSlideOn,
                        salaryType: salaryForm.salaryType,
                        amount: parsedAmount,
                        permission: salaryForm.permission,
                    });
                } else if (parsedAmount > 0) {
                    await createStaffSalary({
                        staffId: activeId,
                        month,
                        year,
                        selectedDate: `${startDate}T00:00:00`,
                        calculationDate: `${startDate}T00:00:00`,
                        isSlideOn: salaryForm.isSlideOn,
                        salaryType: salaryForm.salaryType,
                        amount: parsedAmount,
                        permission: salaryForm.permission,
                    });
                }
            }

            let updatedStaff: GetStaffResponse | null = null;
            try {
                updatedStaff = await fetchStaffById(activeId);
                if (updatedStaff) {
                    populateForm(updatedStaff);
                }
            } catch (fetchErr) {
                console.warn('Could not re-fetch updated staff data:', fetchErr);
            }

            const finalStaff: GetStaffResponse = updatedStaff || {
                ...(staffData as GetStaffResponse),
                id: Number(activeId),
                name: formData.name.trim(),
                phone: formData.phone.trim(),
                address: formData.address.trim(),
                email: formData.email.trim(),
                remarks: formData.remarks.trim(),
                profileImageUrl: profileImage || '',
            };

            toast.success('Staff updated successfully');

            window.dispatchEvent(
                new CustomEvent('staffUpdated', {
                    detail: {
                        staffId: Number(activeId),
                        staff: finalStaff,
                    },
                })
            );

            navigate(`/staff/payment/${activeId}`, {
                replace: true,
                state: { staff: finalStaff, refreshedAt: Date.now() },
            });
        } catch (error: any) {
            console.error('Error updating staff:', error);
            toast.error(error?.message || 'Failed to update staff');
        } finally {
            setIsSaving(false);
        }
    };

    const performDelete = async () => {
        if (!activeId) {
            toast.error('Cannot delete: Missing staff ID');
            return;
        }

        setIsDeleting(true);
        try {
            const res = await deleteStaff(activeId);
            toast.success(res?.message || 'Staff deleted successfully');

            window.dispatchEvent(
                new CustomEvent('staffUpdated', {
                    detail: { staffId: Number(activeId), deleted: true },
                })
            );

            navigate('/staff', { replace: true });
        } catch (error: any) {
            console.error('Error deleting staff:', error);
            toast.error(error?.message || 'Failed to delete staff');
        } finally {
            setIsDeleting(false);
            setShowDeleteModal(false);
        }
    };

    const resolvedImage = resolveImageSrc(profileImage);

    return (
        <div className="customer-profile-page-shell">
            <Sidebar />

            {/* Modal Popup Overlay (matching CustomerProfile) */}
            <div className="customer-profile-modal-overlay" onClick={handleClose}>
                <div
                    className="customer-profile-modal-container"
                    onClick={(e) => e.stopPropagation()}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="staff-profile-modal-title"
                >
                    {/* Modal Header */}
                    <div className="customer-profile-modal-header">
                        <div className="customer-profile-modal-title-box">
                            <div className="customer-profile-modal-icon-badge">
                                <i className="bi bi-person-badge" />
                            </div>
                            <div>
                                <h2 id="staff-profile-modal-title" className="customer-profile-modal-title">
                                    Staff Profile
                                </h2>
                                <p className="customer-profile-modal-subtitle">
                                    {activeId ? `#${activeId} • ` : ''}
                                    {staffData?.name || formData.name || (isLoading ? 'Loading...' : 'Staff Details')}
                                    {!canEdit && !isLoading ? ' (View Only)' : ''}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="customer-profile-modal-close-btn"
                            onClick={handleClose}
                            aria-label="Close"
                            title="Close popup"
                        >
                            <i className="bi bi-x-lg" />
                        </button>
                    </div>

                    {/* Modal Body */}
                    <div className="customer-profile-modal-body">
                        {isLoading ? (
                            <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                                <div className="spinner-border text-primary mb-3" role="status" />
                                <p style={{ margin: 0, fontWeight: 500 }}>Loading staff details...</p>
                            </div>
                        ) : (
                            <>
                                {/* Avatar */}
                                <div className="customer-profile-image-container">
                                    <ProfileAvatar name={formData.name || staffData?.name} imageSrc={resolvedImage} />

                                    {canEdit && (
                                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                            <label
                                                htmlFor="staff-profile-image-upload"
                                                className="customer-profile-add-photo-button"
                                            >
                                                <i className="bi bi-camera" />
                                                {resolvedImage ? 'Change Photo' : 'Add Photo'}
                                            </label>
                                            {resolvedImage && (
                                                <button
                                                    type="button"
                                                    onClick={() => setProfileImage('')}
                                                    className="customer-profile-add-photo-button"
                                                    style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                                                >
                                                    <i className="bi bi-trash3" />
                                                    Remove
                                                </button>
                                            )}
                                            <input
                                                id="staff-profile-image-upload"
                                                type="file"
                                                accept="image/*"
                                                onChange={handleImageChange}
                                                className="customer-profile-file-input"
                                            />
                                        </div>
                                    )}
                                </div>

                                <div className="customer-profile-section-divider" />

                                <h3 className="customer-profile-section-title">
                                    <i className="bi bi-person-badge me-2" />
                                    Personal Info
                                </h3>

                                <form onSubmit={handleSubmit}>
                                    <div className="customer-profile-form-row">
                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-person me-1" />
                                                Staff Name <span style={{ color: '#dc2626' }}>*</span>
                                            </label>
                                            <input
                                                type="text"
                                                name="name"
                                                value={formData.name}
                                                onChange={handleChange}
                                                className="customer-profile-input"
                                                placeholder="Enter staff name"
                                                required
                                                disabled={!canEdit}
                                            />
                                        </div>

                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-telephone me-1" />
                                                Phone Number
                                            </label>
                                            <input
                                                type="tel"
                                                name="phone"
                                                value={formData.phone}
                                                onChange={handleChange}
                                                className="customer-profile-input"
                                                placeholder="Enter phone number"
                                                disabled={!canEdit}
                                            />
                                        </div>
                                    </div>

                                    <div className="customer-profile-form-row">
                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-geo-alt me-1" />
                                                Address
                                            </label>
                                            <input
                                                type="text"
                                                name="address"
                                                value={formData.address}
                                                onChange={handleChange}
                                                className="customer-profile-input"
                                                placeholder="Enter address"
                                                disabled={!canEdit}
                                            />
                                        </div>

                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-envelope me-1" />
                                                Email Address
                                            </label>
                                            <input
                                                type="email"
                                                name="email"
                                                value={formData.email}
                                                onChange={handleChange}
                                                className="customer-profile-input"
                                                placeholder="Enter email address"
                                                disabled={!canEdit}
                                            />
                                        </div>
                                    </div>

                                    <div className="customer-profile-form-group" style={{ marginBottom: '12px' }}>
                                        <label className="customer-profile-label">
                                            <i className="bi bi-chat-text me-1" />
                                            Remarks / Notes
                                        </label>
                                        <textarea
                                            name="remarks"
                                            value={formData.remarks}
                                            onChange={handleChange}
                                            className="customer-profile-input"
                                            placeholder="Enter remarks or notes"
                                            rows={2}
                                            disabled={!canEdit}
                                            style={{ resize: 'vertical' }}
                                        />
                                    </div>

                                    <div className="customer-profile-section-divider" />

                                    <h3 className="customer-profile-section-title">
                                        <i className="bi bi-wallet2 me-2" />
                                        Salary Details
                                    </h3>

                                    <div className="customer-profile-form-row">
                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-clock-history me-1" />
                                                Salary Type
                                            </label>
                                            <select
                                                name="salaryType"
                                                value={salaryForm.salaryType}
                                                onChange={handleSalaryChange}
                                                className="customer-profile-input"
                                                disabled={!canEdit}
                                            >
                                                <option value="monthly">Monthly</option>
                                                <option value="weekly">Weekly</option>
                                                <option value="daily">Daily</option>
                                            </select>
                                        </div>

                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-cash-coin me-1" />
                                                Salary Amount
                                            </label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                name="amount"
                                                value={salaryForm.amount}
                                                onChange={handleSalaryChange}
                                                className="customer-profile-input"
                                                placeholder="0.00"
                                                disabled={!canEdit}
                                            />
                                        </div>
                                    </div>

                                    <div className="customer-profile-form-row">
                                        <div className="customer-profile-form-group">
                                            <label className="customer-profile-label">
                                                <i className="bi bi-calendar3 me-1" />
                                                Salary Start Date
                                            </label>
                                            <input
                                                type="date"
                                                name="calculationDate"
                                                value={salaryForm.calculationDate}
                                                onChange={handleSalaryChange}
                                                className="customer-profile-input"
                                                disabled={!canEdit}
                                            />
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="customer-profile-button-container">
                                        {canDelete ? (
                                            <button
                                                type="button"
                                                onClick={() => setShowDeleteModal(true)}
                                                className="customer-profile-delete-button"
                                                disabled={isDeleting || isSaving}
                                            >
                                                <i className="bi bi-trash" />
                                                Delete
                                            </button>
                                        ) : (
                                            <div />
                                        )}

                                        {canEdit ? (
                                            <button
                                                type="submit"
                                                className="customer-profile-save-button"
                                                disabled={isSaving || isDeleting}
                                            >
                                                {isSaving ? (
                                                    <>
                                                        <span
                                                            className="spinner-border spinner-border-sm me-1"
                                                            role="status"
                                                            aria-hidden="true"
                                                        />
                                                        Saving...
                                                    </>
                                                ) : (
                                                    <>
                                                        <i className="bi bi-check-circle" />
                                                        Save Changes
                                                    </>
                                                )}
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={handleClose}
                                                className="customer-profile-save-button"
                                            >
                                                <i className="bi bi-arrow-left" />
                                                Back
                                            </button>
                                        )}
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </div>
            </div>

            <ConfirmationModal
                isOpen={showDeleteModal}
                onClose={() => setShowDeleteModal(false)}
                onConfirm={performDelete}
                title="Confirm Deletion"
                message="Are you sure you want to delete this staff member? This action cannot be undone."
                confirmText={isDeleting ? 'Deleting...' : 'Yes, Delete'}
                cancelText="No, Keep it"
                type="danger"
            />
        </div>
    );
};

export default StaffProfile;

