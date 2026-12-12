import React, { useEffect, useState, useMemo } from 'react';
import { toast } from 'react-toastify';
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
    ListAmount,
    ListCardButton,
    ListAddButton,
} from '@/components/list/ListPage';
import ConfirmationModal from '@/components/ConfirmationModal';
import { usePermission } from '@/core/rbac/usePermission';
import {
    fetchRoles,
    fetchAvailablePermissions,
    addRole,
    updateRole,
    updateRoleStatus,
    deleteRole,
    Role,
    PermissionGroup,
    RolePermission,
} from '@/features/services/permissionService';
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
// Still needed by ViewRoleModal and the permission picker (permission-group-card, role-perm-*, ...)
import '@/styles/RoleAndPermission.css';
import ViewRoleModal from '@/features/roleAndPermissions/components/ViewRoleModal';
import { getRelativeTime } from '@/utils/relativeTime';

type RoleFilter = 'all' | 'active' | 'inactive' | 'with_perms' | 'no_perms';

type PendingAction =
    | { kind: 'delete'; role: Role }
    | { kind: 'status'; role: Role; nextStatus: 'ACTIVE' | 'INACTIVE' };

const isRoleActive = (role: Role) => (role.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
const errorMessage = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);

export const RoleManagement: React.FC = () => {
    const { hasPermission } = usePermission();
    const canCreate = hasPermission('roleAndPermissions:create');
    const canUpdate = hasPermission('roleAndPermissions:update');
    const canDelete = hasPermission('roleAndPermissions:delete');

    const [roles, setRoles] = useState<Role[]>([]);
    const [availablePermissions, setAvailablePermissions] = useState<PermissionGroup[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');

    // Filter, Search & Sort State
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
    const [sortBy, setSortBy] = useState<string>('name_asc');

    // Edit/Add Modal State
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
    const [roleName, setRoleName] = useState<string>('');
    const [roleDescription, setRoleDescription] = useState<string>('');
    const [selectedPermissions, setSelectedPermissions] = useState<Record<string, string[]>>({});
    const [permissionSearch, setPermissionSearch] = useState<string>('');
    const [modalError, setModalError] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);

    // View Permissions Modal State
    const [viewingRole, setViewingRole] = useState<Role | null>(null);
    const [isViewModalOpen, setIsViewModalOpen] = useState<boolean>(false);

    // Delete / status confirmation
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
    const [actionBusy, setActionBusy] = useState<boolean>(false);

    useEffect(() => {
        void loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        setError('');
        try {
            const [fetchedRoles, fetchedPermissions] = await Promise.all([
                fetchRoles(),
                fetchAvailablePermissions(),
            ]);
            setRoles(fetchedRoles || []);
            setAvailablePermissions(fetchedPermissions || []);
        } catch (err) {
            console.error('Failed to load access control data:', err);
            setError('Failed to load roles and permission options. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const getTotalPermissionCount = (role: Role) => {
        if (!role.permissions) return 0;
        return role.permissions.reduce((acc, pGroup) => acc + (pGroup.permissions?.length || 0), 0);
    };

    const getAssignedModuleCount = (role: Role) => {
        if (!role.permissions) return 0;
        return role.permissions.filter((g) => (g.permissions?.length || 0) > 0).length;
    };

    // All permission strings the current user may grant
    const grantableSet = useMemo(
        () => new Set(availablePermissions.flatMap((g) => g.permissions || [])),
        [availablePermissions]
    );

    const summaryStats = useMemo(() => {
        const totalRoles = roles.length;
        const activeRoles = roles.filter(isRoleActive).length;
        const totalUsers = roles.reduce((acc, r) => acc + (r.userCount || 0), 0);
        return {
            totalRoles,
            activeRoles,
            inactiveRoles: totalRoles - activeRoles,
            totalUsers,
            activeModules: availablePermissions.length,
            totalAvailablePerms: grantableSet.size,
        };
    }, [roles, availablePermissions, grantableSet]);

    const filteredRoles = useMemo(() => {
        let list = [...roles];

        if (roleFilter === 'active') list = list.filter(isRoleActive);
        else if (roleFilter === 'inactive') list = list.filter((r) => !isRoleActive(r));
        else if (roleFilter === 'with_perms') list = list.filter((r) => getTotalPermissionCount(r) > 0);
        else if (roleFilter === 'no_perms') list = list.filter((r) => getTotalPermissionCount(r) === 0);

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            list = list.filter(
                (r) =>
                    (r.name || '').toLowerCase().includes(q) ||
                    (r.description || '').toLowerCase().includes(q) ||
                    String(r.id).includes(q)
            );
        }

        list.sort((a, b) => {
            if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
            if (sortBy === 'name_desc') return (b.name || '').localeCompare(a.name || '');
            if (sortBy === 'perms_desc') return getTotalPermissionCount(b) - getTotalPermissionCount(a);
            if (sortBy === 'perms_asc') return getTotalPermissionCount(a) - getTotalPermissionCount(b);
            if (sortBy === 'users_desc') return (b.userCount || 0) - (a.userCount || 0);
            if (sortBy === 'newest') return Number(b.id) - Number(a.id);
            return 0;
        });

        return list;
    }, [roles, roleFilter, searchQuery, sortBy]);

    // ---------- Add / Edit modal ----------

    const resetModal = () => {
        setPermissionSearch('');
        setModalError('');
        setIsModalOpen(true);
    };

    const handleOpenAddModal = () => {
        setEditingRoleId(null);
        setRoleName('');
        setRoleDescription('');
        setSelectedPermissions({});
        resetModal();
    };

    const handleOpenEditModal = (role: Role) => {
        setEditingRoleId(role.id);
        setRoleName(role.name);
        setRoleDescription(role.description || '');

        const permMap: Record<string, string[]> = {};
        if (role.permissions) {
            role.permissions.forEach((pGroup) => {
                permMap[pGroup.module] = [...(permMap[pGroup.module] || []), ...pGroup.permissions];
            });
        }

        setSelectedPermissions(permMap);
        resetModal();
    };

    const closeModal = () => {
        if (!submitting) setIsModalOpen(false);
    };

    const handleCheckboxChange = (module: string, permission: string) => {
        setSelectedPermissions((prev) => {
            const currentModulePerms = prev[module] || [];
            const updatedModulePerms = currentModulePerms.includes(permission)
                ? currentModulePerms.filter((p) => p !== permission)
                : [...currentModulePerms, permission];

            return {
                ...prev,
                [module]: updatedModulePerms,
            };
        });
    };

    const handleModuleCheckboxChange = (module: string, allModulePermissions: string[]) => {
        setSelectedPermissions((prev) => {
            const currentModulePerms = prev[module] || [];
            const isAllSelected = allModulePermissions.every((p) => currentModulePerms.includes(p));

            return {
                ...prev,
                [module]: isAllSelected
                    ? currentModulePerms.filter((p) => !allModulePermissions.includes(p))
                    : Array.from(new Set([...currentModulePerms, ...allModulePermissions])),
            };
        });
    };

    const handleSelectAll = () => {
        const all: Record<string, string[]> = {};
        availablePermissions.forEach((g) => {
            all[g.module] = [...g.permissions];
        });
        setSelectedPermissions(all);
    };

    const handleClearAll = () => setSelectedPermissions({});

    const selectedCount = useMemo(
        () => Object.values(selectedPermissions).reduce((acc, perms) => acc + perms.length, 0),
        [selectedPermissions]
    );

    // Permissions on the role that the current user is not allowed to grant (save would be rejected)
    const ungrantableSelected = useMemo(
        () => Object.values(selectedPermissions).flat().filter((p) => !grantableSet.has(p)),
        [selectedPermissions, grantableSet]
    );

    const removeUngrantable = () => {
        setSelectedPermissions((prev) => {
            const next: Record<string, string[]> = {};
            Object.entries(prev).forEach(([module, perms]) => {
                next[module] = perms.filter((p) => grantableSet.has(p));
            });
            return next;
        });
    };

    const visiblePermissionGroups = useMemo(() => {
        const q = permissionSearch.toLowerCase().trim();
        if (!q) return availablePermissions;
        return availablePermissions
            .map((group) => {
                const moduleMatches =
                    (group.moduleDisplayName || group.module).toLowerCase().includes(q) ||
                    group.module.toLowerCase().includes(q);
                const permissions = moduleMatches
                    ? group.permissions
                    : group.permissions.filter((p) =>
                          `${p} ${group.permissionDisplayNames?.[p] || ''}`.toLowerCase().includes(q)
                      );
                return { ...group, permissions };
            })
            .filter((group) => group.permissions.length > 0);
    }, [availablePermissions, permissionSearch]);

    const handleSubmitRole = async (e: React.FormEvent) => {
        e.preventDefault();
        setModalError('');

        const trimmedName = roleName.trim();
        if (!trimmedName) {
            setModalError('Role name is required.');
            return;
        }
        if (ungrantableSelected.length > 0) {
            setModalError('Remove the permissions you are not allowed to grant before saving.');
            return;
        }

        const formattedPermissions: RolePermission[] = Object.entries(selectedPermissions)
            .filter(([, perms]) => perms.length > 0)
            .map(([module, permissions]) => ({ module, permissions }));

        setSubmitting(true);
        try {
            if (editingRoleId) {
                await updateRole({
                    id: editingRoleId,
                    name: trimmedName,
                    description: roleDescription.trim(),
                    permissions: formattedPermissions,
                });
                toast.success(`Role "${trimmedName}" updated`);
            } else {
                await addRole({
                    name: trimmedName,
                    description: roleDescription.trim(),
                    permissions: formattedPermissions,
                });
                toast.success(`Role "${trimmedName}" created`);
            }

            setIsModalOpen(false);
            await loadData();
        } catch (err) {
            console.error('Failed to save role:', err);
            // Keep the modal open so the user doesn't lose their selection
            setModalError(errorMessage(err, 'Failed to save role. Please check your inputs and try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    // ---------- View / delete / status ----------

    const handleOpenViewModal = (role: Role) => {
        setViewingRole(role);
        setIsViewModalOpen(true);
    };

    const handleCloseViewModal = () => {
        setIsViewModalOpen(false);
        setViewingRole(null);
    };

    const handleConfirmAction = async () => {
        if (!pendingAction) return;
        setActionBusy(true);
        try {
            if (pendingAction.kind === 'delete') {
                await deleteRole(pendingAction.role.id);
                toast.success(`Role "${pendingAction.role.name}" deleted`);
            } else {
                const res = await updateRoleStatus(pendingAction.role.id, pendingAction.nextStatus);
                toast.success(res?.message || 'Role status updated');
            }
            setPendingAction(null);
            await loadData();
        } catch (err) {
            console.error('Role action failed:', err);
            toast.error(errorMessage(err, 'Action failed. Please try again.'));
        } finally {
            setActionBusy(false);
        }
    };

    const confirmProps = (() => {
        if (!pendingAction) return null;
        const { role } = pendingAction;
        if (pendingAction.kind === 'delete') {
            return {
                title: 'Delete Role',
                message: `Delete the role "${role.name}"? This cannot be undone.`,
                confirmText: actionBusy ? 'Deleting...' : 'Delete',
                type: 'danger' as const,
            };
        }
        const deactivating = pendingAction.nextStatus === 'INACTIVE';
        const users = role.userCount || 0;
        return {
            title: deactivating ? 'Deactivate Role' : 'Activate Role',
            message: deactivating
                ? `Deactivate "${role.name}"? ${users} user(s) with this role will be blocked until it is activated again.`
                : `Activate "${role.name}"? Its ${users} user(s) will regain access.`,
            confirmText: actionBusy ? 'Saving...' : deactivating ? 'Deactivate' : 'Activate',
            type: deactivating ? ('warning' as const) : ('info' as const),
        };
    })();

    const toggleFilter = (filter: RoleFilter) => setRoleFilter(roleFilter === filter ? 'all' : filter);

    return (
        <ListPageLayout>
            <ListToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search roles by name, description, ID..."
                selects={[
                    {
                        kind: 'filter',
                        value: roleFilter,
                        onChange: (v) => setRoleFilter(v as RoleFilter),
                        title: 'Filter roles',
                        options: [
                            { value: 'all', label: `All Roles (${summaryStats.totalRoles})` },
                            { value: 'active', label: `Active (${summaryStats.activeRoles})` },
                            { value: 'inactive', label: `Inactive (${summaryStats.inactiveRoles})` },
                            { value: 'with_perms', label: 'With Permissions' },
                            { value: 'no_perms', label: 'No Permissions' },
                        ],
                    },
                    {
                        kind: 'sort',
                        value: sortBy,
                        onChange: setSortBy,
                        title: 'Sort roles',
                        options: [
                            { value: 'name_asc', label: 'Name (A-Z)' },
                            { value: 'name_desc', label: 'Name (Z-A)' },
                            { value: 'perms_desc', label: 'Perms (High-Low)' },
                            { value: 'perms_asc', label: 'Perms (Low-High)' },
                            { value: 'users_desc', label: 'Most Users' },
                            { value: 'newest', label: 'Newest ID' },
                        ],
                    },
                ]}
            />

            <ListStats
                items={[
                    {
                        label: 'Total Roles',
                        value: summaryStats.totalRoles,
                        icon: 'bi-shield-lock',
                        tone: 'blue',
                        sub: `${summaryStats.totalUsers} user${summaryStats.totalUsers === 1 ? '' : 's'} assigned · ${
                            summaryStats.activeModules
                        } module(s)`,
                        onClick: () => {
                            setRoleFilter('all');
                            setSearchQuery('');
                        },
                        title: 'Show all roles',
                    },
                    {
                        label: 'Active Roles',
                        value: summaryStats.activeRoles,
                        icon: 'bi-shield-check',
                        tone: 'green',
                        sub: 'Users can sign in',
                        onClick: () => toggleFilter('active'),
                        active: roleFilter === 'active',
                        title: 'Filter active roles',
                    },
                    {
                        label: 'Inactive Roles',
                        value: summaryStats.inactiveRoles,
                        icon: 'bi-shield-x',
                        tone: 'slate',
                        sub: `${summaryStats.totalAvailablePerms} permissions you can grant`,
                        onClick: () => toggleFilter('inactive'),
                        active: roleFilter === 'inactive',
                        title: 'Filter inactive roles',
                    },
                ]}
            />

            <ListError message={error} onDismiss={() => setError('')} />

            {loading ? (
                <ListLoading label="Loading roles and permissions..." />
            ) : filteredRoles.length === 0 ? (
                <ListEmpty
                    icon="🛡️"
                    title="No Roles Found"
                    message={`No roles match the current filter.${canCreate ? ' Click "+ Add Role" to create one.' : ''}`}
                />
            ) : (
                <ListContainer>
                    {filteredRoles.map((role) => {
                        const permCount = getTotalPermissionCount(role);
                        const modCount = getAssignedModuleCount(role);
                        const active = isRoleActive(role);
                        const editable = role.editable !== false;
                        const lockTitle = role.lockReason || 'You cannot modify this role';
                        const userCount = role.userCount || 0;

                        return (
                            <ListCard
                                key={role.id}
                                onClick={() => handleOpenViewModal(role)}
                                tooltip="Click to view permissions"
                                muted={!active}
                                avatar={<ListAvatar name={role.name || 'R'} />}
                                title={role.name}
                                idBadge={role.id}
                                badges={
                                    <>
                                        <ListBadge tone={active ? 'green' : 'slate'}>
                                            {active ? 'Active' : 'Inactive'}
                                        </ListBadge>
                                        {!editable && (
                                            <ListBadge tone="amber" title={lockTitle}>
                                                <i className="bi bi-lock-fill" /> Locked
                                            </ListBadge>
                                        )}
                                    </>
                                }
                                meta={[
                                    { icon: 'bi-card-text', text: role.description || 'No description provided' },
                                    ...(role.updatedAt || role.createdAt
                                        ? [
                                              {
                                                  icon: 'bi-clock',
                                                  text: getRelativeTime(role.updatedAt || role.createdAt, 'Recently'),
                                              },
                                          ]
                                        : []),
                                ]}
                                right={
                                    <>
                                        <ListAmount
                                            label="Permissions"
                                            value={`${permCount} ${permCount === 1 ? 'perm' : 'perms'}`}
                                            tone="info"
                                        />
                                        <ListAmount label="Modules" value={modCount} tone="info" />
                                        <ListAmount label="Users" value={userCount} tone="info" />
                                    </>
                                }
                                actions={
                                    <>
                                        <ListCardButton
                                            label="View"
                                            variant="view"
                                            onClick={() => handleOpenViewModal(role)}
                                            title="View permissions"
                                        />
                                        {canUpdate && (
                                            <ListCardButton
                                                label="Edit"
                                                variant="edit"
                                                onClick={() => handleOpenEditModal(role)}
                                                disabled={!editable}
                                                title={editable ? 'Edit role' : lockTitle}
                                            />
                                        )}
                                        {canUpdate && (
                                            <ListCardButton
                                                label={active ? 'Deactivate' : 'Activate'}
                                                variant="warn"
                                                onClick={() =>
                                                    setPendingAction({
                                                        kind: 'status',
                                                        role,
                                                        nextStatus: active ? 'INACTIVE' : 'ACTIVE',
                                                    })
                                                }
                                                disabled={!editable}
                                                title={
                                                    editable ? (active ? 'Deactivate role' : 'Activate role') : lockTitle
                                                }
                                            />
                                        )}
                                        {canDelete && (
                                            <ListCardButton
                                                label="Delete"
                                                variant="delete"
                                                onClick={() => setPendingAction({ kind: 'delete', role })}
                                                disabled={!editable || userCount > 0}
                                                title={
                                                    !editable
                                                        ? lockTitle
                                                        : userCount > 0
                                                          ? `Assign the ${userCount} user(s) another role first`
                                                          : 'Delete role'
                                                }
                                            />
                                        )}
                                    </>
                                }
                            />
                        );
                    })}
                </ListContainer>
            )}

            {canCreate && <ListAddButton label="Add Role" onClick={handleOpenAddModal} title="Add New Role" />}

            {/* View Permissions Modal */}
            <ViewRoleModal
                isOpen={isViewModalOpen}
                onClose={handleCloseViewModal}
                role={viewingRole}
            />

            {/* Delete / Activate / Deactivate confirmation */}
            {confirmProps && (
                <ConfirmationModal
                    isOpen
                    title={confirmProps.title}
                    message={confirmProps.message}
                    confirmText={confirmProps.confirmText}
                    cancelText="Cancel"
                    type={confirmProps.type}
                    onConfirm={() => void handleConfirmAction()}
                    onClose={() => !actionBusy && setPendingAction(null)}
                />
            )}

            {/* Add/Edit Role Modal */}
            <FormModal
                isOpen={isModalOpen}
                onClose={closeModal}
                closeOnBackdrop={!submitting}
                width="lg"
                icon={editingRoleId ? 'bi-shield-lock' : 'bi-shield-plus'}
                title={editingRoleId ? 'Edit Role' : 'Add New Role'}
                subtitle="Configure role information and assign module permissions"
            >
                <form onSubmit={handleSubmitRole}>
                    <FormAlert type="error" onDismiss={() => setModalError('')}>
                        {modalError}
                    </FormAlert>

                    <FormSection title="Role Details" icon="bi-person-badge">
                        <FormGrid columns={1}>
                            <FormField label="Role Name" icon="bi-tag" required>
                                <input
                                    type="text"
                                    className={fieldClass.input}
                                    placeholder="e.g. Sales Manager"
                                    value={roleName}
                                    onChange={(e) => setRoleName(e.target.value)}
                                    maxLength={100}
                                    required
                                />
                            </FormField>

                            <FormField label="Description" icon="bi-card-text">
                                <textarea
                                    className={fieldClass.textarea}
                                    placeholder="Briefly describe what users with this role can do..."
                                    value={roleDescription}
                                    onChange={(e) => setRoleDescription(e.target.value)}
                                />
                            </FormField>
                        </FormGrid>
                    </FormSection>

                    <FormSection
                        title={
                            <>
                                Assign Permissions
                                <span className="role-perm-count">
                                    {selectedCount} / {summaryStats.totalAvailablePerms} selected
                                </span>
                            </>
                        }
                        icon="bi-shield-check"
                        actions={
                            <>
                                <FormButton variant="light" size="sm" icon="bi-check2-all" onClick={handleSelectAll}>
                                    Select all
                                </FormButton>
                                <FormButton variant="light" size="sm" icon="bi-x-circle" onClick={handleClearAll}>
                                    Clear all
                                </FormButton>
                            </>
                        }
                    >
                        <div className="role-perm-search" style={{ marginBottom: '12px' }}>
                            <i className="bi bi-search" />
                            <input
                                type="text"
                                placeholder="Search modules or permissions..."
                                value={permissionSearch}
                                onChange={(e) => setPermissionSearch(e.target.value)}
                            />
                        </div>

                        <FormAlert type="warning">
                            {ungrantableSelected.length > 0 && (
                                <>
                                    <div>
                                        This role has {ungrantableSelected.length} permission(s) you are not allowed
                                        to grant: {ungrantableSelected.join(', ')}
                                    </div>
                                    <FormButton
                                        variant="danger-light"
                                        size="sm"
                                        icon="bi-trash"
                                        onClick={removeUngrantable}
                                        style={{ marginTop: '8px' }}
                                    >
                                        Remove them
                                    </FormButton>
                                </>
                            )}
                        </FormAlert>

                        {availablePermissions.length === 0 && (
                            <p className="text-muted">You have no permissions that can be granted to other roles.</p>
                        )}
                        {availablePermissions.length > 0 && visiblePermissionGroups.length === 0 && (
                            <p className="text-muted">No permissions match &quot;{permissionSearch}&quot;.</p>
                        )}

                        {visiblePermissionGroups.map((group) => {
                            const moduleName = group.module;
                            const groupPerms = group.permissions;
                            const currentSelected = selectedPermissions[moduleName] || [];
                            const fullGroup = availablePermissions.find((g) => g.module === moduleName);
                            const totalInModule = fullGroup?.permissions.length || groupPerms.length;
                            const selectedInModule = currentSelected.filter((p) => grantableSet.has(p)).length;
                            const isAllChecked =
                                groupPerms.length > 0 &&
                                groupPerms.every((p) => currentSelected.includes(p));

                            return (
                                <div
                                    key={moduleName}
                                    className="permission-group-card"
                                    style={{ marginBottom: '12px' }}
                                >
                                    <div className="permission-group-header">
                                        <label
                                            className="permission-checkbox-label"
                                            style={{ fontWeight: 'bold' }}
                                        >
                                            <input
                                                type="checkbox"
                                                className="checkbox-input"
                                                checked={isAllChecked}
                                                onChange={() =>
                                                    handleModuleCheckboxChange(moduleName, groupPerms)
                                                }
                                            />
                                            <span className="module-title">{group.moduleDisplayName || moduleName} Module</span>
                                        </label>
                                        <span className="selected-count">
                                            ({selectedInModule}/{totalInModule} selected)
                                        </span>
                                    </div>

                                    <div className="permissions-grid">
                                        {groupPerms.map((perm) => {
                                            const isChecked = currentSelected.includes(perm);
                                            return (
                                                <label key={perm} className="permission-checkbox-label" title={perm}>
                                                    <input
                                                        type="checkbox"
                                                        className="checkbox-input"
                                                        checked={isChecked}
                                                        onChange={() =>
                                                            handleCheckboxChange(moduleName, perm)
                                                        }
                                                    />
                                                    <span>{group.permissionDisplayNames?.[perm] || perm}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </FormSection>

                    <FormActions
                        onCancel={closeModal}
                        saving={submitting}
                        submitLabel={editingRoleId ? 'Update Role' : 'Save Role'}
                    />
                </form>
            </FormModal>
        </ListPageLayout>
    );
};
