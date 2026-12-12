import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ListPageLayout,
    ListToolbar,
    ListToolbarButton,
    ListStats,
    ListError,
    ListLoading,
    ListEmpty,
    ListContainer,
    ListCard,
    ListAvatar,
    ListBadge,
    ListAddButton,
} from '@/components/list/ListPage';
import {
    User,
    fetchUsers,
    addUser,
    updateUser,
    deleteUser,
    AddUserRequest,
} from '../../services/userService';
import { fetchRoles, Role } from '@/features/services/permissionService';
import { getAllOrganization, GetAllMember } from '@/features/services/organizationService';
import { useAuth } from '@/core/auth/AuthContext';
import { usePermission } from '@/core/rbac/usePermission';
import ConfirmationModal from '@/components/ConfirmationModal';
import { getRelativeTime } from '@/utils/relativeTime';
import { toast } from 'react-toastify';
import {
    FormModal,
    FormSection,
    FormGrid,
    FormField,
    FormCheck,
    FormAlert,
    FormButton,
    FormActions,
    fieldClass,
} from '@/components/form/FormPage';
import '@/styles/UserManagement.css';

export const UserManagement: React.FC = () => {
    const navigate = useNavigate();
    const { user: currentAuthUser } = useAuth();
    const { hasPermission, hasAnyPermission } = usePermission();

    const canAddUser = hasPermission('user:create');
    const canViewUser = hasAnyPermission(['user:single', 'user:list']);
    const canEditUser = hasPermission('user:update');
    const canDeleteUser = hasPermission('user:delete');
    const canOpenRecycleBin = hasAnyPermission([
        'recycleBin:view',
        'user:delete',
        'user:list',
    ]);

    const currentUserId = useMemo(() => {
        if (!currentAuthUser?.id) return null;
        const parsed = Number(currentAuthUser.id);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    }, [currentAuthUser]);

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
    const [modalError, setModalError] = useState<string>('');

    // Expandable Password Form State
    const [isPasswordExpanded, setIsPasswordExpanded] = useState<boolean>(true);
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);

    // View User Details State
    const [viewingUser, setViewingUser] = useState<User | null>(null);

    // Delete Confirmation Modal State (Soft delete -> Recycle Bin)
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const [isDeleting, setIsDeleting] = useState<boolean>(false);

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
                fetchRoles().catch(() => [] as Role[]),
                getAllOrganization().catch(() => [] as GetAllMember[]),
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
        setModalError('');
        setIsModalOpen(true);
    };

    const getUserAccess = (u: User) => {
        const uid = u.id || u.userId;
        const isCurrentUser = currentUserId !== null && uid === currentUserId;
        const isMainUser = u.mainUser === true;
        const editable = isMainUser ? false : u.editable !== false;
        const deletable = isMainUser || isCurrentUser ? false : u.deletable !== false;
        const lockReason =
            u.lockReason ||
            (isMainUser
                ? 'Main user is locked and cannot be edited or deleted. Only created users can be edited or deleted.'
                : isCurrentUser
                  ? 'Cannot move your own currently logged-in account to Recycle Bin.'
                  : '');
        return { isMainUser, isCurrentUser, editable, deletable, lockReason };
    };

    const handleOpenEditModal = (user: User) => {
        const access = getUserAccess(user);
        if (!access.editable) {
            toast.warning(access.lockReason || 'Main user is locked and cannot be edited.');
            return;
        }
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
        setShowPassword(false);
        setShowConfirmPassword(false);
        setModalError('');
        setIsModalOpen(true);
    };

    const handleOpenViewModal = (user: User) => {
        if (!canViewUser) return;
        setViewingUser(user);
    };

    const handleConfirmDelete = async () => {
        if (!deletingUser) return;
        const uid = deletingUser.id || deletingUser.userId;
        const displayName = deletingUser.userName || (deletingUser as any).fullName || deletingUser.email || 'User';

        setIsDeleting(true);
        try {
            const res = await deleteUser(uid);
            setUsers((prev) => prev.filter((item) => (item.id || item.userId) !== uid));
            if (viewingUser && (viewingUser.id || viewingUser.userId) === uid) {
                setViewingUser(null);
            }
            toast.success(res.message || `User "${displayName}" moved to Recycle Bin.`);
            setDeletingUser(null);
        } catch (err: any) {
            console.error('Failed to move user to Recycle Bin:', err);
            const msg = err?.message || `Failed to move user "${displayName}" to Recycle Bin.`;
            toast.error(msg);
        } finally {
            setIsDeleting(false);
        }
    };

    const handleSubmitUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setModalError('');

        if (!userName.trim()) {
            setModalError('Username is required.');
            toast.error('Username is required.');
            return;
        }

        if (!email.trim()) {
            setModalError('Email address is required.');
            toast.error('Email address is required.');
            return;
        }

        if (!roleId) {
            setModalError('Please assign a valid role to the user.');
            toast.error('Please assign a valid role.');
            return;
        }

        if (!editingUserId || password.trim().length > 0) {
            if (!password || password.trim().length < 6) {
                setModalError('Password must be at least 6 characters long.');
                toast.error('Password must be at least 6 characters long.');
                setIsPasswordExpanded(true);
                return;
            }

            if (password !== confirmPassword) {
                setModalError('Password and Confirm Password do not match.');
                toast.error('Password and Confirm Password do not match.');
                setIsPasswordExpanded(true);
                return;
            }
        }

        setSubmitting(true);

        try {
            if (editingUserId) {
                const res = await updateUser(editingUserId, {
                    userName: userName.trim(),
                    email: email.trim(),
                    phoneNumber: phoneNumber.trim() || undefined,
                    role: String(roleId),
                    enable: status,
                    password: password.trim() || undefined,
                });
                toast.success(res.message || 'User updated successfully!');
            } else {
                const payload: AddUserRequest = {
                    userName: userName.trim(),
                    email: email.trim(),
                    phoneNumber: phoneNumber.trim() || undefined,
                    role: String(roleId),
                    enable: status,
                    password: password.trim(),
                };
                await addUser(payload);
                toast.success('User enrolled successfully under selected member!');
            }
            setIsModalOpen(false);
            await loadData();
        } catch (err: any) {
            console.error('Failed to save user:', err);
            const msg = err?.message || 'Failed to save user record. Please check inputs and try again.';
            setModalError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const getRoleLabel = (roleVal?: string) => {
        if (!roleVal) return 'N/A';
        const matched = availableRoles.find(
            (r) => String(r.id) === String(roleVal) || r.name === roleVal
        );
        return matched ? matched.name : roleVal;
    };

    const formatDateValue = (dateStr?: string) => {
        if (!dateStr) return 'N/A';
        try {
            const d = new Date(dateStr);
            return isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString();
        } catch {
            return 'N/A';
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
                if (statusFilter === 'CREATED' && u.mainUser === true) return false;
                if (statusFilter === 'LOCKED' && u.mainUser !== true) return false;

                if (searchQuery.trim()) {
                    const q = searchQuery.toLowerCase().trim();
                    const name = (u.userName || (u as any).fullName || '').toLowerCase();
                    const uEmail = (u.email || '').toLowerCase();
                    const uPhone = (u.phoneNumber || '').toLowerCase();
                    const uRole = getRoleLabel(u.role).toLowerCase();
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

    const resetFilters = () => {
        setStatusFilter('');
        setSearchQuery('');
        setSelectedOrgFilter('');
    };

    const toggleStatusFilter = (value: 'ACTIVE' | 'INACTIVE') =>
        setStatusFilter((prev) => (prev === value ? '' : value));

    return (
        <ListPageLayout>
            <ListToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search user by name, email, phone, role..."
                selects={[
                    {
                        kind: 'filter',
                        value: statusFilter,
                        onChange: setStatusFilter,
                        title: 'Filter users by status',
                        options: [
                            { value: '', label: `All Status (${users.length})` },
                            { value: 'ACTIVE', label: `Active (${activeUsersCount})` },
                            { value: 'INACTIVE', label: `Inactive (${inactiveUsersCount})` },
                            {
                                value: 'CREATED',
                                label: `Created Users (${users.filter((u) => u.mainUser !== true).length})`,
                            },
                            {
                                value: 'LOCKED',
                                label: `Main Users • Locked (${users.filter((u) => u.mainUser === true).length})`,
                            },
                        ],
                    },
                    ...(organizations.length > 0
                        ? [
                              {
                                  kind: 'filter' as const,
                                  value: selectedOrgFilter === '' ? '' : String(selectedOrgFilter),
                                  onChange: (v: string) => setSelectedOrgFilter(v ? Number(v) : ''),
                                  title: 'Filter users by organization',
                                  options: [
                                      { value: '', label: `All Orgs (${organizations.length})` },
                                      ...organizations.map((org) => ({
                                          value: String(org.id),
                                          label: org.organizationName,
                                      })),
                                  ],
                              },
                          ]
                        : []),
                    {
                        kind: 'sort',
                        value: sortBy,
                        onChange: setSortBy,
                        title: 'Sort users',
                        options: [
                            { value: 'name_asc', label: 'Name (A-Z)' },
                            { value: 'name_desc', label: 'Name (Z-A)' },
                            { value: 'active_first', label: 'Active First' },
                            { value: 'newest', label: 'Newest' },
                        ],
                    },
                ]}
                actions={
                    canOpenRecycleBin ? (
                        <ListToolbarButton
                            icon="bi-trash3"
                            label="Recycle Bin"
                            variant="secondary"
                            onClick={() => navigate('/settings/recycle-bin')}
                            title="Open Recycle Bin to view or restore deleted Users"
                        />
                    ) : undefined
                }
            />

            <ListStats
                items={[
                    {
                        label: 'Active Accounts',
                        value: activeUsersCount,
                        icon: 'bi-person-check',
                        tone: 'green',
                        sub: 'Ready to sign in',
                        onClick: () => toggleStatusFilter('ACTIVE'),
                        active: statusFilter === 'ACTIVE',
                        title: 'Click to filter active accounts',
                    },
                    {
                        label: 'Inactive Accounts',
                        value: inactiveUsersCount,
                        icon: 'bi-person-x',
                        tone: 'red',
                        sub: 'Disabled or pending',
                        onClick: () => toggleStatusFilter('INACTIVE'),
                        active: statusFilter === 'INACTIVE',
                        title: 'Click to filter inactive accounts',
                    },
                    {
                        label: 'Total Users',
                        value: users.length,
                        icon: 'bi-people-fill',
                        tone: 'blue',
                        sub: `${organizations.length} organization(s)`,
                        onClick: resetFilters,
                        title: 'Click to reset filters and view all users',
                    },
                ]}
            />

            <ListError message={error} onDismiss={() => setError('')} />

            {loading ? (
                <ListLoading label="Loading user directory..." />
            ) : filteredUsers.length === 0 ? (
                <ListEmpty
                    icon="👥"
                    title="No Users Found"
                    message='No users found for this selection. Click "+ Add User" to enroll a user.'
                />
            ) : (
                <ListContainer>
                    {filteredUsers.map((u) => {
                        const displayName = u.userName || (u as any).fullName || 'User';
                        const uid = u.id || u.userId;
                        const access = getUserAccess(u);

                        return (
                            <ListCard
                                key={uid}
                                onClick={canViewUser ? () => handleOpenViewModal(u) : undefined}
                                tooltip={
                                    canViewUser
                                        ? access.isMainUser
                                            ? 'Main user is locked • Click to view details'
                                            : 'Click to view, edit, or delete user'
                                        : undefined
                                }
                                avatar={<ListAvatar name={displayName} />}
                                title={displayName}
                                idBadge={uid}
                                muted={!u.isActive}
                                badges={
                                    <>
                                        {access.isMainUser ? (
                                            <ListBadge tone="amber" title={access.lockReason}>
                                                <i className="bi bi-lock-fill" /> Main User • Locked
                                            </ListBadge>
                                        ) : (
                                            <ListBadge tone="blue" title="Created user • Editable and deletable">
                                                Created User
                                            </ListBadge>
                                        )}
                                        {access.isCurrentUser && (
                                            <ListBadge tone="purple" title="Currently logged-in account">
                                                Current User
                                            </ListBadge>
                                        )}
                                    </>
                                }
                                meta={[
                                    {
                                        icon: 'bi-envelope',
                                        text: u.email || 'N/A',
                                    },
                                    {
                                        icon: 'bi-clock',
                                        text: getRelativeTime(u.updatedAt || u.createdAt, 'Recently'),
                                    },
                                ]}
                                right={
                                    <div className="um-metrics-group">
                                        <div className="um-metric-box role-box">
                                            <span className="um-metric-label">Role:</span>
                                            <span className="um-metric-value">{getRoleLabel(u.role)}</span>
                                        </div>
                                        <div
                                            className={`um-metric-box ${
                                                u.isActive ? 'status-box' : 'inactive-box'
                                            }`}
                                        >
                                            <span className="um-metric-label">Status:</span>
                                            <span className="um-metric-value">
                                                {u.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                    </div>
                                }
                            />
                        );
                    })}
                </ListContainer>
            )}

            {canAddUser && (
                <ListAddButton label="Add User" onClick={handleOpenAddModal} title="Add New User" />
            )}

            {/* View User Details Modal */}
            <FormModal
                isOpen={Boolean(viewingUser)}
                onClose={() => setViewingUser(null)}
                width="lg"
                icon="bi-person-vcard"
                title={viewingUser?.userName || (viewingUser as any)?.fullName || 'User Details'}
                subtitle={`#USR-${viewingUser?.id || viewingUser?.userId || ''} • ${
                    viewingUser?.isActive ? 'Active Account' : 'Inactive Account'
                }`}
            >
                {viewingUser && (() => {
                    const access = getUserAccess(viewingUser);
                    const memberName = getMemberName(viewingUser.memberId);

                    return (
                        <div className="um-detail-wrap">
                            {(access.isMainUser || !access.deletable || !access.editable) && (
                                <FormAlert type={access.isMainUser ? 'warning' : 'info'}>
                                    <i className={`bi ${access.isMainUser ? 'bi-lock-fill' : 'bi-info-circle'} me-1`} />
                                    {access.lockReason}
                                </FormAlert>
                            )}

                            <div className="um-detail-grid">
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Username</span>
                                    <span className="um-detail-value">
                                        {viewingUser.userName || (viewingUser as any).fullName || '—'}
                                    </span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Email Address</span>
                                    <span className="um-detail-value">{viewingUser.email || '—'}</span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Phone Number</span>
                                    <span className="um-detail-value">{viewingUser.phoneNumber || '—'}</span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Assigned Role</span>
                                    <span className="um-detail-value">{getRoleLabel(viewingUser.role)}</span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Account Status</span>
                                    <span className="um-detail-value">
                                        {viewingUser.isActive ? 'ACTIVE' : 'INACTIVE'}
                                        {access.isCurrentUser ? ' (Current Logged-In User)' : ''}
                                    </span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Account Lock</span>
                                    <span className="um-detail-value">
                                        {access.isMainUser
                                            ? 'Main User (Locked)'
                                            : 'Created User (Editable & Deletable)'}
                                    </span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Organization</span>
                                    <span className="um-detail-value">{memberName || 'Active Organization'}</span>
                                </div>
                                <div className="um-detail-item">
                                    <span className="um-detail-label">Created By / Date</span>
                                    <span className="um-detail-value">
                                        {viewingUser.createdBy || 'System'} • {formatDateValue(viewingUser.createdAt)}
                                    </span>
                                </div>
                                <div className="um-detail-item full">
                                    <span className="um-detail-label">Last Updated By / Date</span>
                                    <span className="um-detail-value">
                                        {viewingUser.updatedBy || '—'} • {formatDateValue(viewingUser.updatedAt)}
                                    </span>
                                </div>
                            </div>

                            <div className="um-detail-footer">
                                <FormButton variant="secondary" onClick={() => setViewingUser(null)}>
                                    Close
                                </FormButton>
                                {canDeleteUser && (
                                    <FormButton
                                        variant="danger"
                                        icon={access.isMainUser ? 'bi-lock-fill' : 'bi-trash3'}
                                        disabled={!access.deletable}
                                        title={
                                            access.deletable
                                                ? 'Move User to Recycle Bin'
                                                : access.lockReason
                                        }
                                        onClick={() => {
                                            if (!access.deletable) return;
                                            const target = viewingUser;
                                            setViewingUser(null);
                                            setDeletingUser(target);
                                        }}
                                    >
                                        Delete
                                    </FormButton>
                                )}
                                {canEditUser && (
                                    <FormButton
                                        variant="primary"
                                        icon={access.isMainUser ? 'bi-lock-fill' : 'bi-pencil'}
                                        disabled={!access.editable}
                                        title={
                                            access.editable
                                                ? 'Edit User'
                                                : access.lockReason
                                        }
                                        onClick={() => {
                                            if (!access.editable) return;
                                            const target = viewingUser;
                                            setViewingUser(null);
                                            handleOpenEditModal(target);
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

            {/* Add / Edit User Modal */}
            <FormModal
                isOpen={isModalOpen}
                onClose={() => {
                    if (!submitting) setIsModalOpen(false);
                }}
                closeOnBackdrop={!submitting}
                width="md"
                icon={editingUserId ? 'bi-person-gear' : 'bi-person-plus'}
                title={editingUserId ? 'Edit User' : 'Create New User'}
                subtitle="Provide account details, set security credentials, and associate with member organization"
            >
                <form onSubmit={handleSubmitUser}>
                    <FormAlert type="error" onDismiss={() => setModalError('')}>
                        {modalError}
                    </FormAlert>

                    <FormSection title="Account Details" icon="bi-person-vcard">
                        <FormGrid>
                            <FormField label="Username" icon="bi-person" required>
                                <input
                                    type="text"
                                    className={fieldClass.input}
                                    placeholder="e.g. Suman Dhungana"
                                    value={userName}
                                    onChange={(e) => setUserName(e.target.value)}
                                    required
                                />
                            </FormField>

                            <FormField label="Email Address" icon="bi-envelope" required>
                                <input
                                    type="email"
                                    className={fieldClass.input}
                                    placeholder="e.g. suman@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </FormField>

                            <FormField label="Phone Number" icon="bi-telephone">
                                <input
                                    type="text"
                                    className={fieldClass.input}
                                    placeholder="e.g. 9869047520"
                                    value={phoneNumber}
                                    onChange={(e) => setPhoneNumber(e.target.value)}
                                />
                            </FormField>

                            <FormField label="Assign Role" icon="bi-person-badge" required>
                                <select
                                    className={fieldClass.select}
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
                            </FormField>

                            <FormField label="Account Status" icon="bi-toggle-on" span="full">
                                <FormCheck
                                    id="user-account-active"
                                    checked={status}
                                    onChange={setStatus}
                                    label={status ? 'ACTIVE' : 'INACTIVE'}
                                    description="Only active accounts can sign in"
                                />
                            </FormField>
                        </FormGrid>
                    </FormSection>

                    <FormSection
                        title="Password Credentials"
                        icon="bi-key"
                        description={
                            editingUserId ? 'Expand to change user password' : 'Set login password & confirm password'
                        }
                        actions={
                            <FormButton
                                variant="light"
                                size="sm"
                                icon={isPasswordExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}
                                onClick={() => setIsPasswordExpanded(!isPasswordExpanded)}
                                aria-expanded={isPasswordExpanded}
                            >
                                {isPasswordExpanded ? 'Collapse' : 'Expand Form'}
                            </FormButton>
                        }
                    >
                        {isPasswordExpanded && (
                            <FormGrid>
                                <FormField label="Password" icon="bi-lock" required={!editingUserId}>
                                    <div className="fp-input-group">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            className={fieldClass.input}
                                            placeholder="Enter password (minimum 6 characters)"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            required={!editingUserId}
                                            minLength={6}
                                        />
                                        <button
                                            type="button"
                                            className="fp-addon"
                                            onClick={() => setShowPassword(!showPassword)}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                                        </button>
                                    </div>
                                </FormField>

                                <FormField
                                    label="Confirm Password"
                                    icon="bi-lock-fill"
                                    required={!editingUserId}
                                    error={
                                        confirmPassword && password !== confirmPassword
                                            ? 'Passwords do not match'
                                            : undefined
                                    }
                                    hint={
                                        confirmPassword && password === confirmPassword ? (
                                            <>
                                                <i className="bi bi-check-circle-fill" /> Passwords match
                                            </>
                                        ) : undefined
                                    }
                                >
                                    <div className="fp-input-group">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            className={fieldClass.input}
                                            placeholder="Re-enter password to confirm"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            required={!editingUserId || password.length > 0}
                                            minLength={6}
                                        />
                                        <button
                                            type="button"
                                            className="fp-addon"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            aria-label={
                                                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                                            }
                                        >
                                            <i className={`bi ${showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                                        </button>
                                    </div>
                                </FormField>
                            </FormGrid>
                        )}
                    </FormSection>

                    <FormActions
                        onCancel={() => setIsModalOpen(false)}
                        saving={submitting}
                        submitLabel={editingUserId ? 'Update User' : 'Create & Save User'}
                    />
                </form>
            </FormModal>

            {/* Delete Confirmation Modal (Soft Delete to Recycle Bin) */}
            {deletingUser && (
                <ConfirmationModal
                    isOpen={Boolean(deletingUser)}
                    onClose={() => !isDeleting && setDeletingUser(null)}
                    onConfirm={() => void handleConfirmDelete()}
                    title="Move User to Recycle Bin"
                    message={`Are you sure you want to move "${
                        deletingUser.userName || (deletingUser as any).fullName || deletingUser.email
                    }" (#USR-${deletingUser.id || deletingUser.userId}) to the Recycle Bin? This user will not be able to sign in until restored from Settings → Recycle Bin.`}
                    confirmText={isDeleting ? 'Moving...' : 'Yes, Move to Recycle Bin'}
                    cancelText="No, Keep It"
                    type="warning"
                    verificationKey="user"
                    verificationLabel='Please enter "user" to move this User to Recycle Bin:'
                    verificationPlaceholder="Enter user"
                    confirmDisabled={isDeleting}
                />
            )}
        </ListPageLayout>
    );
};

export default UserManagement;
