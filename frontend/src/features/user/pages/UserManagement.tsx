import React, { useEffect, useState, useMemo } from 'react';
import {
    ListPageLayout,
    ListToolbar,
    ListStats,
    ListError,
    ListLoading,
    ListEmpty,
    ListContainer,
    ListCard,
    ListAvatar,
    ListBadge,
    ListCardButton,
    ListAddButton,
} from '@/components/list/ListPage';
import { User, fetchUsers, addUser, deleteUser, AddUserRequest } from '../../services/userService';
import { fetchRoles, Role } from '@/features/services/permissionService';
import { getAllOrganization, GetAllMember } from '@/features/services/organizationService';
import ViewUserModal from '../components/ViewUserModal';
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
// Still needed by ViewUserModal (modal-overlay / modal-content / view-* classes)
import '@/styles/UserManagement.css';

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
                        const memberName = getMemberName(u.memberId);
                        const uid = u.id || u.userId;

                        return (
                            <ListCard
                                key={uid}
                                onClick={() => handleOpenViewModal(u)}
                                tooltip="Click to view user details"
                                avatar={<ListAvatar name={displayName} />}
                                title={displayName}
                                idBadge={uid}
                                badges={
                                    <>
                                        <ListBadge tone={u.isActive ? 'green' : 'slate'}>
                                            {u.isActive ? 'ACTIVE' : 'INACTIVE'}
                                        </ListBadge>
                                        {memberName && (
                                            <ListBadge tone="blue" title="Organization">
                                                <i className="bi bi-building" /> {memberName}
                                            </ListBadge>
                                        )}
                                    </>
                                }
                                meta={[
                                    { icon: 'bi-envelope', text: u.email || 'N/A' },
                                    { icon: 'bi-telephone', text: u.phoneNumber || 'N/A' },
                                    { icon: 'bi-person-badge', text: `Role: ${u.role || 'N/A'}` },
                                    {
                                        icon: 'bi-clock',
                                        text: getRelativeTime(u.updatedAt || u.createdAt, 'Recently'),
                                    },
                                ]}
                                actions={
                                    <>
                                        <ListCardButton
                                            label="Edit"
                                            variant="edit"
                                            onClick={() => handleOpenEditModal(u)}
                                            title="Edit user"
                                        />
                                        <ListCardButton
                                            label="Delete"
                                            variant="delete"
                                            onClick={() => void handleDeleteUser(uid, displayName)}
                                            title="Delete user"
                                        />
                                    </>
                                }
                            />
                        );
                    })}
                </ListContainer>
            )}

            <ListAddButton label="Add User" onClick={handleOpenAddModal} title="Add New User" />

            {/* View Details Modal */}
            <ViewUserModal
                isOpen={isViewModalOpen}
                onClose={handleCloseViewModal}
                user={viewingUser}
            />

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
                    <FormAlert type="error" onDismiss={() => setError('')}>
                        {error}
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
        </ListPageLayout>
    );
};

export default UserManagement;
