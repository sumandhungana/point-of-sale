import React, { useEffect, useState, useMemo } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { usePermission } from '@/core/rbac/usePermission';
import { getAllOrganization, GetAllMember, approveOrganization } from '../../services/organizationService';
import { getRoles, RoleResponse } from '@/services/roleService';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import '../../../styles/OrganizationManagement.css';

export const OrganizationManagement: React.FC = () => {
    const [organizations, setOrganizations] = useState<GetAllMember[]>([]);
    const [roles, setRoles] = useState<RoleResponse[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [activeTab, setActiveTab] = useState<'active' | 'draft'>('active');
    const [selectedRoles, setSelectedRoles] = useState<Record<number, string>>({});
    const [approvingOrgId, setApprovingOrgId] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<string>('');
    const [sortBy, setSortBy] = useState<string>('newest');

    const navigate = useNavigate();
    const { hasPermission } = usePermission();
    const canAddOrganization = hasPermission('organization:registration');

    useEffect(() => {
        void loadData(true);
    }, []);

    const loadData = async (showLoading = true) => {
        if (showLoading) setLoading(true);
        try {
            const [fetchedOrganizations, fetchedRoles] = await Promise.all([
                getAllOrganization(true),
                getRoles().catch(() => [] as RoleResponse[]),
            ]);

            const orgList = fetchedOrganizations || [];
            setOrganizations(orgList);
            setRoles(fetchedRoles || []);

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

                            return (
                                <div className="org-management-item-card" key={org.id}>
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
                                                </div>
                                                <div className="org-management-item-meta">
                                                    <i className="bi bi-diagram-3" />
                                                    <span>{org.branch || 'Main Branch'}</span>
                                                    <span className="org-meta-sep">•</span>
                                                    <i className="bi bi-geo-alt" />
                                                    <span className="org-meta-truncate">
                                                        {org.organizationAddress || 'N/A'}
                                                    </span>
                                                    {org.panVatNumber && (
                                                        <>
                                                            <span className="org-meta-sep">•</span>
                                                            <span>PAN: {org.panVatNumber}</span>
                                                        </>
                                                    )}
                                                </div>
                                                {(org.organizationContactNumber || org.organizationEmail) && (
                                                    <div className="org-management-item-meta">
                                                        {org.organizationContactNumber && (
                                                            <>
                                                                <i className="bi bi-telephone" />
                                                                <span>{org.organizationContactNumber}</span>
                                                            </>
                                                        )}
                                                        {org.organizationContactNumber && org.organizationEmail && (
                                                            <span className="org-meta-sep">•</span>
                                                        )}
                                                        {org.organizationEmail && (
                                                            <>
                                                                <i className="bi bi-envelope" />
                                                                <span className="org-meta-truncate">
                                                                    {org.organizationEmail}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right: Compact Parallel Stacked Boxes (Type / Status / Created) */}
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

                                                <div className="org-metric-box created-box">
                                                    <span className="org-metric-label">Created:</span>
                                                    <span className="org-metric-value created">
                                                        {org.createdBy || 'System'} • {formatDate(org.createdAt)}
                                                    </span>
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
                            <div className="org-draft-item-card" key={org.id}>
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

                                <div className="org-draft-actions-bar">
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
        </div>
    );
};
