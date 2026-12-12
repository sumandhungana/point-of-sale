import React, { useEffect, useState, useMemo } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { usePermission } from '@/core/rbac/usePermission';
import {
    getAllOrganization,
    GetAllMember,
    approveOrganization,
    updateOrganization,
    deleteOrganization,
} from '../../services/organizationService';
import { getSelectedKhataBook } from '../../services/khataBookService';
import { getRoles, RoleResponse } from '@/services/roleService';
import {
    FormModal,
    FormSection,
    FormGrid,
    FormField,
    FormAlert,
    FormButton,
    FormActions,
    fieldClass,
} from '@/components/form/FormPage';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { getRelativeTime } from '@/utils/relativeTime';
import '../../../styles/OrganizationManagement.css';

const ORGANIZATION_TYPES: { value: string; label: string }[] = [
    { value: 'Individual', label: 'Individual' },
    { value: 'Sole Proprietorship', label: 'Sole Proprietorship' },
    { value: 'Partnership', label: 'Partnership' },
    { value: 'Private Limited', label: 'Private Limited' },
    { value: 'Public Limited', label: 'Public Limited' },
    { value: 'Non Profit', label: 'Non Profit Organization' },
    { value: 'Other', label: 'Other' },
];

interface EditOrganizationFormState {
    organizationName: string;
    organizationType: string;
    branch: string;
    organizationAddress: string;
    panVatNumber: string;
    organizationContactNumber: string;
    organizationEmail: string;
    notes: string;
    roleId: string;
    isActive: boolean;
}

const EMPTY_EDIT_FORM: EditOrganizationFormState = {
    organizationName: '',
    organizationType: '',
    branch: '',
    organizationAddress: '',
    panVatNumber: '',
    organizationContactNumber: '',
    organizationEmail: '',
    notes: '',
    roleId: '',
    isActive: true,
};

const toEditForm = (org: GetAllMember): EditOrganizationFormState => ({
    organizationName: org.organizationName || '',
    organizationType: org.organizationType || '',
    branch: org.branch || '',
    organizationAddress: org.organizationAddress || '',
    panVatNumber: org.panVatNumber || '',
    organizationContactNumber: org.organizationContactNumber || '',
    organizationEmail: org.organizationEmail || '',
    notes: org.notes || '',
    roleId: org.roleId ? String(org.roleId) : '',
    isActive: org.isActive !== false,
});

export const OrganizationManagement: React.FC = () => {
    const [organizations, setOrganizations] = useState<GetAllMember[]>([]);
    const [roles, setRoles] = useState<RoleResponse[]>([]);
    const [currentMemberId, setCurrentMemberId] = useState<number | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [activeTab, setActiveTab] = useState<'active' | 'draft'>('active');
    const [selectedRoles, setSelectedRoles] = useState<Record<number, string>>({});
    const [approvingOrgId, setApprovingOrgId] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<string>('');
    const [sortBy, setSortBy] = useState<string>('newest');

    // View Modal state
    const [viewingOrg, setViewingOrg] = useState<GetAllMember | null>(null);

    // Edit Modal state
    const [editingOrg, setEditingOrg] = useState<GetAllMember | null>(null);
    const [editForm, setEditForm] = useState<EditOrganizationFormState>(EMPTY_EDIT_FORM);
    const [modalError, setModalError] = useState<string>('');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    // Delete Confirmation Modal state (Soft delete -> Recycle Bin)
    const [deletingOrg, setDeletingOrg] = useState<GetAllMember | null>(null);
    const [isDeleting, setIsDeleting] = useState<boolean>(false);

    const navigate = useNavigate();
    const { hasPermission, hasAnyPermission } = usePermission();
    const canAddOrganization = hasPermission('organization:registration');
    const canViewOrganization = hasAnyPermission([
        'organization:single',
        'organization:list',
        'organization:registration',
    ]);
    const canEditOrganization = hasAnyPermission([
        'organization:user:active',
        'organization:user:module_change',
        'organization:registration',
    ]);
    const canDeleteOrganization = hasAnyPermission([
        'organization:delete',
        'organization:user:active',
        'organization:registration',
    ]);
    const canOpenRecycleBin = hasAnyPermission([
        'recycleBin:view',
        'ownKhataBook:view',
        'ownKhataBook:delete',
        'organization:delete',
        'organization:list',
    ]);

    useEffect(() => {
        void loadData(true);
    }, []);

    const loadData = async (showLoading = true) => {
        if (showLoading) setLoading(true);
        try {
            const [fetchedOrganizations, fetchedRoles, selectedRes] = await Promise.all([
                getAllOrganization(true),
                getRoles().catch(() => [] as RoleResponse[]),
                getSelectedKhataBook(true).catch(() => null),
            ]);

            const orgList = fetchedOrganizations || [];
            setOrganizations(orgList);
            setRoles(fetchedRoles || []);

            const activeId =
                selectedRes?.id
                    ? Number(selectedRes.id)
                    : Number(localStorage.getItem('selectedKhataBookId') || 0) || null;
            setCurrentMemberId(activeId);

            const hasActive = orgList.some((org) => org.isActive !== false);
            const hasDraft = orgList.some((org) => org.isActive === false);
            if (!hasActive && hasDraft) {
                setActiveTab('draft');
            }

            const initialRoles: Record<number, string> = {};
            orgList.forEach((org) => {
                if (org.roleId) {
                    initialRoles[org.id] = String(org.roleId);
                }
            });
            setSelectedRoles((prev) => ({ ...initialRoles, ...prev }));
        } catch (err) {
            console.error('Failed to load organization data', err);
            toast.error('Failed to load organization data');
        } finally {
            setLoading(false);
        }
    };

    const handleRoleChange = (orgId: number, roleId: string) => {
        setSelectedRoles((prev) => ({
            ...prev,
            [orgId]: roleId,
        }));
    };

    const handleApprove = async (org: GetAllMember) => {
        const roleToAssign = selectedRoles[org.id] || org.roleId;
        if (!roleToAssign) {
            toast.warning('Please select a role to assign before approving');
            return;
        }

        setApprovingOrgId(org.id);
        try {
            await approveOrganization({
                memberId: org.id,
                userId: org.userId,
                roleId: roleToAssign,
            });
            toast.success(`Organization "${org.organizationName}" approved and activated!`);
            await loadData(false);
        } catch (err: any) {
            console.error('Failed to approve organization:', err);
            toast.error(err.message || 'Failed to approve organization');
        } finally {
            setApprovingOrgId(null);
        }
    };

    const handleOpenView = (org: GetAllMember) => {
        if (!canViewOrganization) return;
        setViewingOrg(org);
    };

    const handleOpenEdit = (org: GetAllMember) => {
        setEditingOrg(org);
        setEditForm(toEditForm(org));
        setModalError('');
    };

    const handleEditChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    ) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const checked = (e.target as HTMLInputElement).checked;
            setEditForm((prev) => ({ ...prev, [name]: checked }));
        } else {
            setEditForm((prev) => ({ ...prev, [name]: value }));
        }
        if (modalError) setModalError('');
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingOrg) return;

        if (!editForm.organizationName.trim()) {
            setModalError('Organization Name is required.');
            return;
        }

        setIsSaving(true);
        setModalError('');
        try {
            const res = await updateOrganization(editingOrg.id, {
                organizationName: editForm.organizationName.trim(),
                organizationType: editForm.organizationType.trim(),
                branch: editForm.branch.trim(),
                organizationAddress: editForm.organizationAddress.trim(),
                panVatNumber: editForm.panVatNumber.trim(),
                organizationContactNumber: editForm.organizationContactNumber.trim(),
                organizationEmail: editForm.organizationEmail.trim(),
                notes: editForm.notes.trim(),
                userId: editingOrg.userId,
                roleId: editForm.roleId || undefined,
                isActive: editForm.isActive,
            });
            toast.success(res.message || `"${editForm.organizationName.trim()}" updated successfully!`);
            setEditingOrg(null);
            await loadData(false);
        } catch (err: any) {
            console.error('Failed to update organization:', err);
            const msg = err?.message || 'Failed to update organization';
            setModalError(msg);
            toast.error(msg);
        } finally {
            setIsSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deletingOrg) return;
        setIsDeleting(true);
        try {
            const res = await deleteOrganization(deletingOrg.id);
            setOrganizations((prev) => prev.filter((item) => item.id !== deletingOrg.id));
            if (viewingOrg?.id === deletingOrg.id) {
                setViewingOrg(null);
            }
            toast.success(res.message || `"${deletingOrg.organizationName}" moved to Recycle Bin`);
            setDeletingOrg(null);
        } catch (err: any) {
            console.error('Failed to move organization to Recycle Bin:', err);
            toast.error(err?.message || 'Failed to move organization to Recycle Bin');
        } finally {
            setIsDeleting(false);
        }
    };

    const getInitials = (name?: string) => {
        if (!name) return 'OR';
        const words = name.trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) return 'OR';
        if (words.length === 1) return words[0].substring(0, 2).toUpperCase();
        return (words[0][0] + words[1][0]).toUpperCase();
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return 'N/A';
        try {
            const d = new Date(dateStr);
            return isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString();
        } catch {
            return 'N/A';
        }
    };

    const organizationTypes = useMemo(() => {
        return Array.from(new Set(organizations.map((o) => o.organizationType).filter(Boolean))) as string[];
    }, [organizations]);

    const filteredOrganizations = useMemo(() => {
        return organizations
            .filter((org) => {
                if (typeFilter && (org.organizationType || '') !== typeFilter) {
                    return false;
                }
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase().trim();
                return (
                    (org.organizationName && org.organizationName.toLowerCase().includes(q)) ||
                    (org.organizationAddress && org.organizationAddress.toLowerCase().includes(q)) ||
                    (org.branch && org.branch.toLowerCase().includes(q)) ||
                    (org.panVatNumber && org.panVatNumber.toLowerCase().includes(q)) ||
                    (org.organizationType && org.organizationType.toLowerCase().includes(q)) ||
                    (org.organizationEmail && org.organizationEmail.toLowerCase().includes(q)) ||
                    (org.organizationContactNumber && org.organizationContactNumber.toLowerCase().includes(q)) ||
                    (org.userName && org.userName.toLowerCase().includes(q)) ||
                    (org.userEmail && org.userEmail.toLowerCase().includes(q))
                );
            })
            .sort((a, b) => {
                if (sortBy === 'name_asc') {
                    return (a.organizationName || '').localeCompare(b.organizationName || '');
                }
                if (sortBy === 'name_desc') {
                    return (b.organizationName || '').localeCompare(a.organizationName || '');
                }
                if (sortBy === 'oldest') {
                    return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
                }
                return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            });
    }, [organizations, searchQuery, typeFilter, sortBy]);

    const activeOrganizations = filteredOrganizations.filter((org) => org.isActive !== false);
    const draftOrganizations = filteredOrganizations.filter((org) => org.isActive === false);

    const totalOrganizations = organizations.length;
    const totalActiveCount = organizations.filter((org) => org.isActive !== false).length;
    const totalDraftCount = organizations.filter((org) => org.isActive === false).length;
    const uniqueTypes = organizationTypes.length;

    return (
        <div className="org-management-page-wrapper">
            <Sidebar />
            <div className="org-management-container">
                <div className="org-management-card">
                    {/* Summary Section (Matching Staff, Rental & Loan UI) */}
                    <div className="org-summary-container">
                        <div
                            className={`org-summary-box active ${activeTab === 'active' ? 'active-filter' : ''}`}
                            onClick={() => setActiveTab('active')}
                            title="Click to view Active Organizations"
                        >
                            <div className="org-summary-title-row">
                                <span className="org-summary-title">Active Organizations</span>
                                {activeTab === 'active' && <span className="org-summary-active-pill">Viewing</span>}
                            </div>
                            <span className="org-summary-value">{totalActiveCount}</span>
                            <span className="org-summary-count-sub">Approved & operational</span>
                        </div>

                        <div
                            className={`org-summary-box draft ${activeTab === 'draft' ? 'active-filter' : ''}`}
                            onClick={() => setActiveTab('draft')}
                            title="Click to view Draft / Pending Organizations"
                        >
                            <div className="org-summary-title-row">
                                <span className="org-summary-title">Draft / Pending</span>
                                {activeTab === 'draft' && <span className="org-summary-active-pill">Viewing</span>}
                            </div>
                            <span className="org-summary-value">{totalDraftCount}</span>
                            <span className="org-summary-count-sub">Awaiting role & approval</span>
                        </div>

                        <div
                            className="org-summary-box total"
                            onClick={() => {
                                setActiveTab('active');
                                setSearchQuery('');
                                setTypeFilter('');
                            }}
                            title="Click to reset filters and view all organizations"
                        >
                            <div className="org-summary-title-row">
                                <span className="org-summary-title">Total Organizations</span>
                            </div>
                            <span className="org-summary-value">{totalOrganizations}</span>
                            <span className="org-summary-count-sub">{uniqueTypes} organization type(s)</span>
                        </div>
                    </div>

                    {/* Toolbar (Identical Fluid Layout to Staff / Rental / Loan) */}
                    <div className="org-toolbar">
                        <button
                            type="button"
                            className={`org-toolbar-btn org-tab-active-btn ${activeTab === 'active' ? 'is-selected' : ''}`}
                            onClick={() => setActiveTab('active')}
                            title="Show Active Organizations"
                        >
                            <i className="bi bi-building-check" />
                            Active ({totalActiveCount})
                        </button>

                        <button
                            type="button"
                            className={`org-toolbar-btn org-tab-draft-btn ${activeTab === 'draft' ? 'is-selected' : ''}`}
                            onClick={() => setActiveTab('draft')}
                            title="Show Draft Organizations"
                        >
                            <i className="bi bi-hourglass-split" />
                            Draft ({totalDraftCount})
                        </button>

                        {/* Search Box with Integrated Sort */}
                        <div className="org-toolbar-search">
                            <div className="org-toolbar-search-input-wrap">
                                <i className="bi bi-search org-search-icon" />
                                <input
                                    type="text"
                                    placeholder="Search org by name, branch, PAN, email..."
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

                            <div className="org-toolbar-search-selects-wrap">
                                <i className="bi bi-sort-down org-search-sort-icon" />
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    title="Sort organizations"
                                >
                                    <option value="newest">Newest</option>
                                    <option value="name_asc">A-Z</option>
                                    <option value="name_desc">Z-A</option>
                                    <option value="oldest">Oldest</option>
                                </select>
                            </div>
                        </div>

                        {/* Type Filter */}
                        <div className="org-toolbar-filter-group">
                            <div className="org-toolbar-select-wrap">
                                <i className="bi bi-funnel" />
                                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                                    <option value="">All Types</option>
                                    {organizationTypes.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="org-toolbar-info">
                            <div className="org-types-highlight" title={`${uniqueTypes} Organization Types`}>
                                <i className="bi bi-tags" />
                                <span className="org-toolbar-info-text">
                                    <span className="org-toolbar-info-label">Types: </span>
                                    <strong className="org-toolbar-info-value">{uniqueTypes}</strong>
                                </span>
                            </div>
                        </div>

                        {canOpenRecycleBin && (
                            <button
                                type="button"
                                className="org-toolbar-btn org-recycle-bin-btn"
                                onClick={() => navigate('/settings/recycle-bin')}
                                title="Open Recycle Bin to view or restore deleted Organizations"
                            >
                                <i className="bi bi-trash3" />
                                Recycle Bin
                            </button>
                        )}
                    </div>
                </div>

                {/* Organizations List */}
                {loading ? (
                    <div className="org-management-loading">
                        <i className="bi bi-arrow-clockwise spin me-2" />
                        Loading organizations...
                    </div>
                ) : activeTab === 'active' ? (
                    activeOrganizations.length === 0 ? (
                        <div className="org-management-empty">
                            <i className="bi bi-building me-2" />
                            <div>No active organizations found matching your filter.</div>
                            {totalDraftCount > 0 && (
                                <button
                                    type="button"
                                    className="org-switch-draft-btn"
                                    onClick={() => setActiveTab('draft')}
                                >
                                    View Draft Organizations ({totalDraftCount})
                                </button>
                            )}
                        </div>
                    ) : (
                        activeOrganizations.map((org) => {
                            const initials = getInitials(org.organizationName);
                            const isCurrentOrg = currentMemberId !== null && org.id === currentMemberId;

                            return (
                                <div
                                    className={`org-management-item-card ${canViewOrganization ? 'is-clickable' : ''}`}
                                    key={org.id}
                                    role={canViewOrganization ? 'button' : undefined}
                                    tabIndex={canViewOrganization ? 0 : undefined}
                                    onClick={() => handleOpenView(org)}
                                    onKeyDown={(e) => {
                                        if ((e.key === 'Enter' || e.key === ' ') && canViewOrganization) {
                                            e.preventDefault();
                                            handleOpenView(org);
                                        }
                                    }}
                                    title={canViewOrganization ? 'Click to view, edit, or delete organization' : undefined}
                                >
                                    <div className="org-management-item-header">
                                        {/* Left: Avatar + Organization Info */}
                                        <div className="org-management-item-info">
                                            <div className="org-management-avatar">{initials}</div>
                                            <div className="org-management-item-details">
                                                <div className="org-management-name-row">
                                                    <span className="org-management-item-name">
                                                        {org.organizationName}
                                                    </span>
                                                    <span className="org-id-chip">#ORG-{org.id}</span>
                                                    {isCurrentOrg && (
                                                        <span className="org-current-chip">Current Org</span>
                                                    )}
                                                </div>
                                                <div className="org-management-item-meta">
                                                    <i className="bi bi-geo-alt" />
                                                    <span className="org-meta-truncate">
                                                        {org.organizationAddress || 'N/A'}
                                                    </span>
                                                    {org.organizationContactNumber && (
                                                        <>
                                                            <span className="org-meta-sep">•</span>
                                                            <i className="bi bi-telephone" />
                                                            <span>{org.organizationContactNumber}</span>
                                                        </>
                                                    )}
                                                    {org.organizationEmail && (
                                                        <>
                                                            <span className="org-meta-sep">•</span>
                                                            <i className="bi bi-envelope" />
                                                            <span className="org-meta-truncate">
                                                                {org.organizationEmail}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                                <div
                                                    className="org-management-item-meta"
                                                    title={`Created: ${formatDate(org.createdAt)} | Updated: ${formatDate(org.updatedAt)}`}
                                                >
                                                    <i className="bi bi-clock" />
                                                    <span>
                                                        {getRelativeTime(org.updatedAt || org.createdAt, 'Recently')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right: Compact Parallel Stacked Boxes (Type / Status) */}
                                        <div className="org-item-right">
                                            <div className="org-metrics-group">
                                                <div className="org-metric-box type-box">
                                                    <span className="org-metric-label">Org Type:</span>
                                                    <span className="org-metric-value type">
                                                        {org.organizationType || 'Standard'}
                                                    </span>
                                                </div>

                                                <div className="org-metric-box status-box">
                                                    <span className="org-metric-label">Status:</span>
                                                    <span className="org-metric-value status">Active</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )
                ) : draftOrganizations.length === 0 ? (
                    <div className="org-management-empty">
                        <i className="bi bi-clipboard-check me-2" />
                        No draft organizations pending approval.
                    </div>
                ) : (
                    draftOrganizations.map((org) => {
                        const currentRoleValue =
                            selectedRoles[org.id] ?? (org.roleId ? String(org.roleId) : '');

                        return (
                            <div
                                className={`org-draft-item-card ${canViewOrganization ? 'is-clickable' : ''}`}
                                key={org.id}
                                role={canViewOrganization ? 'button' : undefined}
                                tabIndex={canViewOrganization ? 0 : undefined}
                                onClick={() => handleOpenView(org)}
                                onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && canViewOrganization) {
                                        e.preventDefault();
                                        handleOpenView(org);
                                    }
                                }}
                                title={canViewOrganization ? 'Click to view, edit, or delete organization' : undefined}
                            >
                                <div className="org-draft-header-row">
                                    <div className="org-draft-title">
                                        <span className="org-management-avatar draft">
                                            {getInitials(org.organizationName)}
                                        </span>
                                        <span>{org.organizationName}</span>
                                        <span className="org-id-chip">#ORG-{org.id}</span>
                                        <span className="org-type-chip">{org.organizationType || 'Standard'}</span>
                                    </div>
                                    <span className="org-draft-badge">
                                        <i className="bi bi-clock-history" /> Pending Approval
                                    </span>
                                </div>

                                <div className="org-draft-info-grid">
                                    <div className="org-draft-info-item">
                                        <strong>Branch & Address</strong>
                                        <span>
                                            {org.branch || 'Main Branch'} • {org.organizationAddress || 'N/A'}
                                        </span>
                                    </div>
                                    <div className="org-draft-info-item">
                                        <strong>PAN / VAT</strong>
                                        <span>{org.panVatNumber || 'Not Provided'}</span>
                                    </div>
                                    <div className="org-draft-info-item">
                                        <strong>Contact & Email</strong>
                                        <span>
                                            {org.organizationContactNumber || 'N/A'} •{' '}
                                            {org.organizationEmail || org.userEmail || 'N/A'}
                                        </span>
                                    </div>
                                    <div className="org-draft-info-item">
                                        <strong>Registered User</strong>
                                        <span>{org.userName || org.userEmail || 'Self-Registered'}</span>
                                    </div>
                                    <div className="org-draft-info-item">
                                        <strong>Submission Date</strong>
                                        <span>
                                            {org.createdAt ? new Date(org.createdAt).toLocaleString() : 'N/A'}
                                        </span>
                                    </div>
                                    <div className="org-draft-info-item">
                                        <strong>Current Role</strong>
                                        <span>{org.roleName || org.roleId || 'None'}</span>
                                    </div>
                                </div>

                                <div
                                    className="org-draft-actions-bar"
                                    onClick={(e) => e.stopPropagation()}
                                    onKeyDown={(e) => e.stopPropagation()}
                                >
                                    <div className="org-draft-role-picker">
                                        <label htmlFor={`role-select-${org.id}`}>Assign Role:</label>
                                        <select
                                            id={`role-select-${org.id}`}
                                            className="org-role-select"
                                            value={currentRoleValue}
                                            onChange={(e) => handleRoleChange(org.id, e.target.value)}
                                            disabled={approvingOrgId === org.id}
                                        >
                                            <option value="">-- Select Role to Assign --</option>
                                            {roles.map((r) => (
                                                <option key={r.id} value={String(r.id)}>
                                                    {r.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <button
                                        type="button"
                                        className="org-btn-approve"
                                        onClick={() => void handleApprove(org)}
                                        disabled={approvingOrgId === org.id}
                                    >
                                        {approvingOrgId === org.id ? (
                                            <>
                                                <span
                                                    className="spinner-border spinner-border-sm me-1"
                                                    role="status"
                                                    aria-hidden="true"
                                                />
                                                Approving...
                                            </>
                                        ) : (
                                            <>
                                                <i className="bi bi-check-lg" /> Approve & Activate
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Sticky Bottom-Right Onboard Button - Shown in Active tab */}
            {canAddOrganization && activeTab === 'active' && (
                <button
                    type="button"
                    className="org-management-add-button"
                    onClick={() => navigate('/add-organization')}
                    title="Onboard New Organization"
                >
                    <i className="bi bi-plus-lg" />
                    <span>Onboard New Organization</span>
                </button>
            )}

            {/* View Organization Details Modal */}
            <FormModal
                isOpen={Boolean(viewingOrg)}
                onClose={() => setViewingOrg(null)}
                width="lg"
                icon="bi-building"
                title={viewingOrg?.organizationName || 'Organization Details'}
                subtitle={`#ORG-${viewingOrg?.id ?? ''} • ${
                    viewingOrg?.isActive === false ? 'Draft / Pending' : 'Active Organization'
                }`}
            >
                {viewingOrg && (() => {
                    const isCurrentOrg = currentMemberId !== null && viewingOrg.id === currentMemberId;
                    return (
                        <div className="org-detail-wrap">
                            <div className="org-detail-grid">
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Organization Name</span>
                                    <span className="org-detail-value">{viewingOrg.organizationName || '—'}</span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Organization Type</span>
                                    <span className="org-detail-value">{viewingOrg.organizationType || 'Standard'}</span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Branch</span>
                                    <span className="org-detail-value">{viewingOrg.branch || 'Main Branch'}</span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">PAN / VAT Number</span>
                                    <span className="org-detail-value">{viewingOrg.panVatNumber || '—'}</span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Contact Number</span>
                                    <span className="org-detail-value">
                                        {viewingOrg.organizationContactNumber || '—'}
                                    </span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Organization Email</span>
                                    <span className="org-detail-value">{viewingOrg.organizationEmail || '—'}</span>
                                </div>
                                <div className="org-detail-item full">
                                    <span className="org-detail-label">Address</span>
                                    <span className="org-detail-value">{viewingOrg.organizationAddress || '—'}</span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Registered User</span>
                                    <span className="org-detail-value">
                                        {viewingOrg.userName || viewingOrg.userEmail || '—'}
                                    </span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">User Email / Role</span>
                                    <span className="org-detail-value">
                                        {[viewingOrg.userEmail, viewingOrg.roleName || viewingOrg.roleId]
                                            .filter(Boolean)
                                            .join(' • ') || '—'}
                                    </span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Status</span>
                                    <span className="org-detail-value">
                                        {viewingOrg.isActive === false ? 'Draft / Pending Approval' : 'Active'}
                                        {isCurrentOrg ? ' (Current Logged-In Org)' : ''}
                                    </span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Created By / Date</span>
                                    <span className="org-detail-value">
                                        {viewingOrg.createdBy || 'System'} • {formatDate(viewingOrg.createdAt)}
                                    </span>
                                </div>
                                <div className="org-detail-item">
                                    <span className="org-detail-label">Last Updated By / Date</span>
                                    <span className="org-detail-value">
                                        {viewingOrg.updatedBy || '—'} • {formatDate(viewingOrg.updatedAt)}
                                    </span>
                                </div>
                                <div className="org-detail-item full">
                                    <span className="org-detail-label">Notes</span>
                                    <span className="org-detail-value">{viewingOrg.notes || '—'}</span>
                                </div>
                            </div>

                            <div className="org-detail-footer">
                                <FormButton variant="secondary" onClick={() => setViewingOrg(null)}>
                                    Close
                                </FormButton>
                                {canDeleteOrganization && (
                                    <FormButton
                                        variant="danger"
                                        icon="bi-trash3"
                                        disabled={isCurrentOrg}
                                        title={
                                            isCurrentOrg
                                                ? 'Cannot delete the currently logged-in organization'
                                                : 'Move Organization to Recycle Bin'
                                        }
                                        onClick={() => {
                                            const target = viewingOrg;
                                            setViewingOrg(null);
                                            setDeletingOrg(target);
                                        }}
                                    >
                                        Delete
                                    </FormButton>
                                )}
                                {canEditOrganization && (
                                    <FormButton
                                        variant="primary"
                                        icon="bi-pencil"
                                        onClick={() => {
                                            const target = viewingOrg;
                                            setViewingOrg(null);
                                            handleOpenEdit(target);
                                        }}
                                    >
                                        Edit
                                    </FormButton>
                                )}
                            </div>
                        </div>
                    );
                })()}
            </FormModal>

            {/* Edit Organization Modal */}
            <FormModal
                isOpen={Boolean(editingOrg)}
                onClose={() => !isSaving && setEditingOrg(null)}
                closeOnBackdrop={!isSaving}
                width="lg"
                icon="bi-pencil-square"
                title={`Edit Organization${editingOrg ? `: ${editingOrg.organizationName}` : ''}`}
                subtitle="Update organization profile, assigned role, and activation status"
            >
                <form onSubmit={handleSaveEdit}>
                    <FormAlert type="error" onDismiss={() => setModalError('')}>
                        {modalError}
                    </FormAlert>

                    <FormSection title="Organization Details" icon="bi-building">
                        <FormGrid>
                            <FormField label="Organization Name" icon="bi-building" required>
                                <input
                                    type="text"
                                    name="organizationName"
                                    value={editForm.organizationName}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Business / Organization Name"
                                    required
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Organization Type" icon="bi-tags">
                                <select
                                    name="organizationType"
                                    value={editForm.organizationType}
                                    onChange={handleEditChange}
                                    className={fieldClass.select}
                                    disabled={isSaving}
                                >
                                    <option value="">-- Select Type --</option>
                                    {editForm.organizationType &&
                                        !ORGANIZATION_TYPES.some(
                                            (t) => t.value === editForm.organizationType
                                        ) && (
                                            <option value={editForm.organizationType}>
                                                {editForm.organizationType}
                                            </option>
                                        )}
                                    {ORGANIZATION_TYPES.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </select>
                            </FormField>

                            <FormField label="Branch" icon="bi-diagram-3">
                                <input
                                    type="text"
                                    name="branch"
                                    value={editForm.branch}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="e.g. Main Branch"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="PAN / VAT Number" icon="bi-card-text">
                                <input
                                    type="text"
                                    name="panVatNumber"
                                    value={editForm.panVatNumber}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="PAN / VAT Number"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Contact Number" icon="bi-telephone">
                                <input
                                    type="text"
                                    name="organizationContactNumber"
                                    value={editForm.organizationContactNumber}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Organization Contact Number"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Organization Email" icon="bi-envelope">
                                <input
                                    type="email"
                                    name="organizationEmail"
                                    value={editForm.organizationEmail}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Organization Email"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Organization Address" icon="bi-geo-alt" span="full">
                                <input
                                    type="text"
                                    name="organizationAddress"
                                    value={editForm.organizationAddress}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Physical Address"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Notes" icon="bi-journal-text" span="full">
                                <input
                                    type="text"
                                    name="notes"
                                    value={editForm.notes}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Optional remarks"
                                    disabled={isSaving}
                                />
                            </FormField>
                        </FormGrid>
                    </FormSection>

                    <FormSection title="Role & Activation" icon="bi-shield-check">
                        <FormGrid>
                            <FormField label="Assigned Role" icon="bi-person-badge">
                                <select
                                    name="roleId"
                                    value={editForm.roleId}
                                    onChange={handleEditChange}
                                    className={fieldClass.select}
                                    disabled={isSaving}
                                >
                                    <option value="">-- Keep Current Role --</option>
                                    {roles.map((r) => (
                                        <option key={r.id} value={String(r.id)}>
                                            {r.name}
                                        </option>
                                    ))}
                                </select>
                            </FormField>

                            <FormField label="Status" icon="bi-toggle-on">
                                <select
                                    name="status"
                                    value={editForm.isActive ? 'active' : 'draft'}
                                    onChange={(e) =>
                                        setEditForm((prev) => ({
                                            ...prev,
                                            isActive: e.target.value === 'active',
                                        }))
                                    }
                                    className={fieldClass.select}
                                    disabled={isSaving}
                                >
                                    <option value="active">Active</option>
                                    <option value="draft">Draft / Inactive</option>
                                </select>
                            </FormField>
                        </FormGrid>
                    </FormSection>

                    <FormActions
                        onCancel={() => setEditingOrg(null)}
                        saving={isSaving}
                        submitLabel="Save Changes"
                    />
                </form>
            </FormModal>

            {/* Delete Confirmation Modal (Soft Delete to Recycle Bin) */}
            {deletingOrg && (
                <ConfirmationModal
                    isOpen={Boolean(deletingOrg)}
                    onClose={() => !isDeleting && setDeletingOrg(null)}
                    onConfirm={() => void handleConfirmDelete()}
                    title="Move Organization to Recycle Bin"
                    message={`Are you sure you want to move "${deletingOrg.organizationName}" (#ORG-${deletingOrg.id}) to the Recycle Bin? Users under this organization will not be able to sign in until it is restored from Settings → Recycle Bin.`}
                    confirmText={isDeleting ? 'Moving...' : 'Yes, Move to Recycle Bin'}
                    cancelText="No, Keep It"
                    type="warning"
                    verificationKey="organization"
                    verificationLabel='Please enter "organization" to move this Organization to Recycle Bin:'
                    verificationPlaceholder="Enter organization"
                    confirmDisabled={isDeleting}
                />
            )}
        </div>
    );
};
