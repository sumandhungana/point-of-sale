import React, { useEffect, useState, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { Sidebar } from '@/components/Sidebar';
import { User, fetchUsers, addUser, deleteUser, AddUserRequest } from '../../services/userService';
import { fetchRoles, Role } from '@/features/services/permissionService';
import { getAllOrganization, GetAllMember } from '@/features/services/organizationService';
import ViewUserModal from '../components/ViewUserModal';
import { toast } from 'react-toastify';
import '@/styles/UserManagement.css';

interface UserModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
}

const UserModal: React.FC<UserModalProps> = ({ isOpen, onClose, children }) => {
    if (!isOpen) return null;

    return ReactDOM.createPortal(
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content large" onClick={(e) => e.stopPropagation()}>
                {children}
            </div>
        </div>,
        document.body
    );
};

export const UserManagement: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [availableRoles, setAvailableRoles] = useState<Role[]>([]);
    const [organizations, setOrganizations] = useState<GetAllMember[]>([]);
    const [selectedOrgFilter, setSelectedOrgFilter] = useState<number | ''>('');
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [sortBy, setSortBy] = useState<string>('name_asc');
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');

    // Add/Edit Form State
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [editingUserId, setEditingUserId] = useState<number | null>(null);
    const [userName, setUserName] = useState<string>('');
    const [email, setEmail] = useState<string>('');
    const [phoneNumber, setPhoneNumber] = useState<string>('');
    const [roleId, setRoleId] = useState<number | string>('');
    const [status, setStatus] = useState<boolean>(true);

    // Expandable Password Form State
    const [isPasswordExpanded, setIsPasswordExpanded] = useState<boolean>(true);
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);

    // View User Details State
    const [viewingUser, setViewingUser] = useState<User | null>(null);
    const [isViewModalOpen, setIsViewModalOpen] = useState<boolean>(false);

    useEffect(() => {
        void loadData();
    }, [selectedOrgFilter]);

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            const memberIdParam = selectedOrgFilter ? Number(selectedOrgFilter) : undefined;
            const [fetchedUsers, fetchedRoles, fetchedOrgs] = await Promise.all([
                fetchUsers(memberIdParam),
                fetchRoles(),
                getAllOrganization(),
            ]);
            setUsers(fetchedUsers || []);
            setAvailableRoles(fetchedRoles || []);
            setOrganizations(fetchedOrgs || []);
        } catch (err: any) {
            console.error('Failed to load user data:', err);
            setError(err?.message || 'Failed to load user records. Please check your network.');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenAddModal = () => {
        setEditingUserId(null);
        setUserName('');
        setEmail('');
        setPhoneNumber('');
        setRoleId(availableRoles.length > 0 ? availableRoles[0].id : '');
        setStatus(true);
        setPassword('');
        setConfirmPassword('');
        setIsPasswordExpanded(true);
        setShowPassword(false);
        setShowConfirmPassword(false);
        setError('');
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (user: User) => {
        setEditingUserId(user.id || user.userId);
        setUserName(user.userName);
        setEmail(user.email);
        setPhoneNumber(user.phoneNumber || '');
        const matchedRole = availableRoles.find(
            (r) => r.name === user.role || String(r.id) === String(user.role)
        );
        setRoleId(matchedRole ? matchedRole.id : user.role);
        setStatus(user.isActive);
        setPassword('');
        setConfirmPassword('');
        setIsPasswordExpanded(false);
        setError('');
        setIsModalOpen(true);
    };

    const handleOpenViewModal = (user: User) => {
        setViewingUser(user);
        setIsViewModalOpen(true);
    };

    const handleCloseViewModal = () => {
        setIsViewModalOpen(false);
        setViewingUser(null);
    };

    const handleDeleteUser = async (userId: number, name: string) => {
        if (!window.confirm(`Are you sure you want to remove user "${name}"?`)) {
            return;
        }

        setError('');
        try {
            await deleteUser(userId);
            toast.success(`User "${name}" removed successfully.`);
            await loadData();
        } catch (err: any) {
            console.error('Failed to delete user:', err);
            setError(err?.message || `Failed to delete user "${name}".`);
            toast.error(err?.message || `Failed to delete user "${name}".`);
        }
    };

    const handleSubmitUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!userName.trim()) {
            setError('Username is required.');
            toast.error('Username is required.');
            return;
        }

        if (!email.trim()) {
            setError('Email address is required.');
            toast.error('Email address is required.');
            return;
        }

        if (!roleId) {
            setError('Please assign a valid role to the user.');
            toast.error('Please assign a valid role.');
            return;
        }

        if (!editingUserId || password.trim().length > 0) {
            if (!password || password.trim().length < 6) {
                setError('Password must be at least 6 characters long.');
                toast.error('Password must be at least 6 characters long.');
                setIsPasswordExpanded(true);
                return;
            }

            if (password !== confirmPassword) {
                setError('Password and Confirm Password do not match.');
                toast.error('Password and Confirm Password do not match.');
                setIsPasswordExpanded(true);
                return;
            }
        }

        setSubmitting(true);

        const payload: AddUserRequest = {
            userName: userName.trim(),
            email: email.trim(),
            phoneNumber: phoneNumber.trim() || undefined,
            role: String(roleId),
            enable: status,
            password: password.trim(),
        };

        try {
            await addUser(payload);
            toast.success(
                editingUserId ? 'User updated successfully!' : 'User enrolled successfully under selected member!'
            );
            setIsModalOpen(false);
            await loadData();
        } catch (err: any) {
            console.error('Failed to save user:', err);
            const msg = err?.message || 'Failed to save user record. Please check inputs and try again.';
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const activeUsersCount = users.filter((u) => u.isActive).length;
    const inactiveUsersCount = users.length - activeUsersCount;

    const getMemberName = (memberId?: number | null) => {
        if (!memberId) return null;
        const org = organizations.find((o) => o.id === memberId);
        return org ? org.organizationName : `Member #${memberId}`;
    };

    const filteredUsers = useMemo(() => {
        return users
            .filter((u) => {
                if (statusFilter === 'ACTIVE' && !u.isActive) return false;
                if (statusFilter === 'INACTIVE' && u.isActive) return false;

                if (searchQuery.trim()) {
                    const q = searchQuery.toLowerCase().trim();
                    const name = (u.userName || (u as any).fullName || '').toLowerCase();
                    const uEmail = (u.email || '').toLowerCase();
                    const uPhone = (u.phoneNumber || '').toLowerCase();
                    const uRole = (u.role || '').toLowerCase();
                    if (!name.includes(q) && !uEmail.includes(q) && !uPhone.includes(q) && !uRole.includes(q)) {
                        return false;
                    }
                }
                return true;
            })
            .sort((a, b) => {
                const nameA = (a.userName || (a as any).fullName || '').toLowerCase();
                const nameB = (b.userName || (b as any).fullName || '').toLowerCase();
                if (sortBy === 'name_desc') return nameB.localeCompare(nameA);
                if (sortBy === 'active_first') return Number(b.isActive) - Number(a.isActive);
                if (sortBy === 'newest') return (b.id || b.userId || 0) - (a.id || a.userId || 0);
                return nameA.localeCompare(nameB);
            });
    }, [users, statusFilter, searchQuery, sortBy]);

    return (
        <div className="um-page-wrapper">
            <Sidebar />
            <div className="um-container">
                {error && (
                    <div className="user-error-banner">
                        <span>{error}</span>
                        <button type="button" className="user-error-close" onClick={() => setError('')}>
                            &times;
                        </button>
                    </div>
                )}

                <div className="user-management-card">
                    {/* Summary Section (Matching Staff, Rental, Loan & Organization UI) */}
                    <div className="user-summary-container">
                        <div
                            className={`user-summary-box active ${statusFilter === 'ACTIVE' ? 'active-filter' : ''}`}
                            onClick={() => setStatusFilter((prev) => (prev === 'ACTIVE' ? '' : 'ACTIVE'))}
                            title="Click to filter active accounts"
                        >
                            <div className="user-summary-title-row">
                                <span className="user-summary-title">Active Accounts</span>
                                {statusFilter === 'ACTIVE' && <span className="user-summary-active-pill">Filtered</span>}
                            </div>
                            <span className="user-summary-value">{activeUsersCount}</span>
                            <span className="user-summary-count-sub">Ready to sign in</span>
                        </div>

                        <div
                            className={`user-summary-box inactive ${statusFilter === 'INACTIVE' ? 'active-filter' : ''}`}
                            onClick={() => setStatusFilter((prev) => (prev === 'INACTIVE' ? '' : 'INACTIVE'))}
                            title="Click to filter inactive accounts"
                        >
                            <div className="user-summary-title-row">
                                <span className="user-summary-title">Inactive Accounts</span>
                                {statusFilter === 'INACTIVE' && <span className="user-summary-active-pill">Filtered</span>}
                            </div>
                            <span className="user-summary-value">{inactiveUsersCount}</span>
                            <span className="user-summary-count-sub">Disabled or pending</span>
                        </div>

                        <div
                            className="user-summary-box total"
                            onClick={() => {
                                setStatusFilter('');
                                setSearchQuery('');
                                setSelectedOrgFilter('');
                            }}
                            title="Click to reset filters and view all users"
                        >
                            <div className="user-summary-title-row">
                                <span className="user-summary-title">Total Users</span>
                            </div>
                            <span className="user-summary-value">{users.length}</span>
                            <span className="user-summary-count-sub">{organizations.length} organization(s)</span>
                        </div>
                    </div>

                    {/* Toolbar (Identical Fluid Layout to Staff, Rental, Loan & Organization) */}
                    <div className="user-toolbar">
                        <button
                            type="button"
                            className="user-toolbar-btn user-all-btn"
                            onClick={() => {
                                setStatusFilter('');
                                setSearchQuery('');
                                setSelectedOrgFilter('');
                            }}
                            title="Click to reset filters and view all users"
                        >
                            <i className="bi bi-people-fill" />
                            Users ({users.length})
                        </button>

                        {/* Integrated Search + Sort */}
                        <div className="user-toolbar-search">
                            <div className="user-toolbar-search-input-wrap">
                                <i className="bi bi-search user-search-icon" />
                                <input
                                    type="text"
                                    placeholder="Search user by name, email, phone, role..."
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

                            <div className="user-toolbar-search-selects-wrap">
                                <i className="bi bi-sort-down user-search-sort-icon" />
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    title="Sort users"
                                >
                                    <option value="name_asc">A-Z</option>
                                    <option value="name_desc">Z-A</option>
                                    <option value="active_first">Active</option>
                                    <option value="newest">Newest</option>
                                </select>
                            </div>
                        </div>

                        {/* Status Filter */}
                        <div className="user-toolbar-filter-group">
                            <div className="user-toolbar-select-wrap">
                                <i className="bi bi-funnel" />
                                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                                    <option value="">All Status</option>
                                    <option value="ACTIVE">Active ({activeUsersCount})</option>
                                    <option value="INACTIVE">Inactive ({inactiveUsersCount})</option>
                                </select>
                            </div>
                        </div>

                        {/* Organization Filter (when available) */}
                        {organizations.length > 0 && (
                            <div className="user-toolbar-filter-group">
                                <div className="user-toolbar-select-wrap">
                                    <i className="bi bi-building" />
                                    <select
                                        value={selectedOrgFilter}
                                        onChange={(e) =>
                                            setSelectedOrgFilter(e.target.value ? Number(e.target.value) : '')
                                        }
                                        title="Filter users by organization"
                                    >
                                        <option value="">All Orgs ({organizations.length})</option>
                                        {organizations.map((org) => (
                                            <option key={org.id} value={org.id}>
                                                {org.organizationName}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}

                        <div className="user-toolbar-info">
                            <div className="user-orgs-highlight" title={`${organizations.length} Organizations`}>
                                <i className="bi bi-building-check" />
                                <span className="user-toolbar-info-text">
                                    <span className="user-toolbar-info-label">Orgs: </span>
                                    <strong className="user-toolbar-info-value">{organizations.length}</strong>
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Compact User List Cards */}
                {loading ? (
                    <div className="user-management-loading">
                        <i className="bi bi-arrow-clockwise spin me-2" />
                        Loading user directory...
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <div className="user-management-empty">
                        <i className="bi bi-people me-2" />
                        No users found for this selection. Click <strong>+ Add User</strong> to enroll a user.
                    </div>
                ) : (
                    filteredUsers.map((u) => {
                        const displayName = u.userName || (u as any).fullName || 'User';
                        const firstLetter = displayName.charAt(0).toUpperCase();
                        const memberName = getMemberName(u.memberId);
                        const uid = u.id || u.userId;

                        return (
                            <div
                                className="user-management-item-card"
                                key={uid}
                                onClick={() => handleOpenViewModal(u)}
                                title="Click to view user details"
                            >
                                <div className="user-management-item-header">
                                    {/* Left: Avatar + User Details */}
                                    <div className="user-management-item-info">
                                        <div className="user-management-avatar">{firstLetter}</div>
                                        <div className="user-management-item-details">
                                            <div className="user-management-name-row">
                                                <span className="user-management-item-name">{displayName}</span>
                                                <span className="user-id-chip">#{uid}</span>
                                                {memberName && (
                                                    <span className="user-org-chip">
                                                        <i className="bi bi-building" /> {memberName}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="user-management-item-meta">
                                                <i className="bi bi-envelope" />
                                                <span className="user-meta-truncate">{u.email}</span>
                                                <span className="user-meta-sep">•</span>
                                                <i className="bi bi-telephone" />
                                                <span>{u.phoneNumber || 'N/A'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Parallel Stacked Boxes (Role / Status / Edit & Delete Actions) */}
                                    <div className="user-item-right">
                                        <div className="user-metrics-group">
                                            <div className="user-metric-box role-box">
                                                <span className="user-metric-label">Role:</span>
                                                <span className="user-metric-value role">{u.role}</span>
                                            </div>

                                            <div
                                                className={`user-metric-box ${
                                                    u.isActive ? 'active-box' : 'inactive-box'
                                                }`}
                                            >
                                                <span className="user-metric-label">Status:</span>
                                                <span
                                                    className={`user-metric-value ${
                                                        u.isActive ? 'active' : 'inactive'
                                                    }`}
                                                >
                                                    {u.isActive ? 'ACTIVE' : 'INACTIVE'}
                                                </span>
                                            </div>

                                            <div
                                                className="user-metric-box actions-box"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <span className="user-metric-label">Actions:</span>
                                                <div className="user-inline-actions">
                                                    <button
                                                        type="button"
                                                        className="user-inline-btn edit"
                                                        onClick={() => handleOpenEditModal(u)}
                                                        title="Edit user"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="user-inline-btn delete"
                                                        onClick={() => handleDeleteUser(uid, displayName)}
                                                        title="Delete user"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Sticky Bottom-Right Add User Button */}
            <button
                type="button"
                className="user-add-sticky-button"
                onClick={handleOpenAddModal}
                title="Add New User"
            >
                <span style={{ fontSize: '18px', fontWeight: 'bold', lineHeight: 1 }}>+</span>
                <span>Add User</span>
            </button>

            {/* View Details Modal */}
            <ViewUserModal
                isOpen={isViewModalOpen}
                onClose={handleCloseViewModal}
                user={viewingUser}
            />

            {/* Add / Edit User Modal */}
            <UserModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
                <div className="modal-header">
                    <div>
                        <h3 className="modal-title">{editingUserId ? 'Edit User' : 'Create New User'}</h3>
                        <p className="modal-subtitle">
                            Provide account details, set security credentials, and associate with member organization
                        </p>
                    </div>
                    <button
                        type="button"
                        className="form-close-btn"
                        onClick={() => setIsModalOpen(false)}
                        aria-label="Close"
                        title="Close"
                    >
                        <i className="bi bi-x-lg" />
                    </button>
                </div>

                <form onSubmit={handleSubmitUser} className="modal-form-wrapper">
                    <div className="modal-body custom-scroll">
                        <div className="form-section">
                            <div className="form-group">
                                <label className="form-label">
                                    Username <span className="required-star">*</span>
                                </label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. Suman Dhungana"
                                    value={userName}
                                    onChange={(e) => setUserName(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">
                                    Email Address <span className="required-star">*</span>
                                </label>
                                <input
                                    type="email"
                                    className="form-input"
                                    placeholder="e.g. suman@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Phone Number</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. 9869047520"
                                    value={phoneNumber}
                                    onChange={(e) => setPhoneNumber(e.target.value)}
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">
                                    Assign Role <span className="required-star">*</span>
                                </label>
                                <select
                                    className="form-input"
                                    value={roleId}
                                    onChange={(e) => setRoleId(e.target.value)}
                                    required
                                >
                                    <option value="" disabled>
                                        Select a role...
                                    </option>
                                    {availableRoles.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Account Status</label>
                                <select
                                    className="form-input"
                                    value={status ? 'ACTIVE' : 'INACTIVE'}
                                    onChange={(e) => setStatus(e.target.value === 'ACTIVE')}
                                >
                                    <option value="ACTIVE">ACTIVE</option>
                                    <option value="INACTIVE">INACTIVE</option>
                                </select>
                            </div>

                            <div className="expandable-card">
                                <div
                                    className="expandable-card-header"
                                    onClick={() => setIsPasswordExpanded(!isPasswordExpanded)}
                                    role="button"
                                    tabIndex={0}
                                    aria-expanded={isPasswordExpanded}
                                >
                                    <div className="expandable-header-title">
                                        <span className="expandable-icon">🔑</span>
                                        <div>
                                            <h4 className="expandable-title">Password Credentials</h4>
                                            <p className="expandable-subtitle">
                                                {editingUserId
                                                    ? 'Expand to change user password'
                                                    : 'Set login password & confirm password'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="expandable-toggle-action">
                                        <span className="expandable-badge">
                                            {isPasswordExpanded ? 'Collapse' : 'Expand Form'}
                                        </span>
                                        <i
                                            className={`bi ${
                                                isPasswordExpanded ? 'bi-chevron-up' : 'bi-chevron-down'
                                            }`}
                                        />
                                    </div>
                                </div>

                                {isPasswordExpanded && (
                                    <div className="expandable-card-body">
                                        <div className="form-group">
                                            <label className="form-label">
                                                Password {!editingUserId && <span className="required-star">*</span>}
                                            </label>
                                            <div className="password-input-wrapper">
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    className="form-input"
                                                    placeholder="Enter password (minimum 6 characters)"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    required={!editingUserId}
                                                    minLength={6}
                                                />
                                                <button
                                                    type="button"
                                                    className="password-toggle-btn"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                >
                                                    <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="form-group">
                                            <label className="form-label">
                                                Confirm Password{' '}
                                                {!editingUserId && <span className="required-star">*</span>}
                                            </label>
                                            <div className="password-input-wrapper">
                                                <input
                                                    type={showConfirmPassword ? 'text' : 'password'}
                                                    className="form-input"
                                                    placeholder="Re-enter password to confirm"
                                                    value={confirmPassword}
                                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                                    required={!editingUserId || password.length > 0}
                                                    minLength={6}
                                                />
                                                <button
                                                    type="button"
                                                    className="password-toggle-btn"
                                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                    aria-label={
                                                        showConfirmPassword
                                                            ? 'Hide confirm password'
                                                            : 'Show confirm password'
                                                    }
                                                >
                                                    <i
                                                        className={`bi ${
                                                            showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'
                                                        }`}
                                                    />
                                                </button>
                                            </div>

                                            {confirmPassword && (
                                                <div
                                                    className={`password-match-indicator ${
                                                        password === confirmPassword ? 'match' : 'mismatch'
                                                    }`}
                                                >
                                                    <i
                                                        className={`bi ${
                                                            password === confirmPassword
                                                                ? 'bi-check-circle-fill'
                                                                : 'bi-exclamation-circle-fill'
                                                        }`}
                                                    />
                                                    <span>
                                                        {password === confirmPassword
                                                            ? 'Passwords match'
                                                            : 'Passwords do not match'}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="modal-footer">
                        <button
                            type="button"
                            className="btn-modal-cancel"
                            onClick={() => setIsModalOpen(false)}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="btn-modal-submit" disabled={submitting}>
                            {submitting ? 'Saving...' : editingUserId ? 'Update User' : 'Create & Save User'}
                        </button>
                    </div>
                </form>
            </UserModal>
        </div>
    );
};

export default UserManagement;
