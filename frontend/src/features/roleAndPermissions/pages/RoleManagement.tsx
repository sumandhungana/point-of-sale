import React, { useEffect, useState, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { Sidebar } from '@/components/Sidebar';
import {
    fetchRoles,
    fetchAvailablePermissions,
    addRole,
    updateRole,
    deleteRole,
    Role,
    PermissionGroup,
    RolePermission,
} from '@/features/services/permissionService';
import '@/styles/RoleAndPermission.css';
import ViewRoleModal from '@/features/roleAndPermissions/components/ViewRoleModal';

interface RoleModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
}

const RoleModal: React.FC<RoleModalProps> = ({ isOpen, onClose, children }) => {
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

export const RoleManagement: React.FC = () => {
    const [roles, setRoles] = useState<Role[]>([]);
    const [availablePermissions, setAvailablePermissions] = useState<PermissionGroup[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');

    // Filter, Search & Sort State
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [permissionFilter, setPermissionFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<string>('name_asc');

    // Edit/Add Modal State
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
    const [roleName, setRoleName] = useState<string>('');
    const [roleDescription, setRoleDescription] = useState<string>('');
    const [selectedPermissions, setSelectedPermissions] = useState<Record<string, string[]>>({});
    const [submitting, setSubmitting] = useState<boolean>(false);

    // View Permissions Modal State
    const [viewingRole, setViewingRole] = useState<Role | null>(null);
    const [isViewModalOpen, setIsViewModalOpen] = useState<boolean>(false);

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

    const summaryStats = useMemo(() => {
        const totalRoles = roles.length;
        const totalPermissions = roles.reduce((acc, r) => acc + getTotalPermissionCount(r), 0);
        const activeRolesCount = roles.filter((r) => getTotalPermissionCount(r) > 0).length;
        const unassignedRolesCount = totalRoles - activeRolesCount;
        const totalAvailablePerms = availablePermissions.reduce(
            (acc, g) => acc + (g.permissions?.length || 0),
            0
        );
        return {
            totalRoles,
            totalPermissions,
            activeRolesCount,
            unassignedRolesCount,
            activeModules: availablePermissions.length,
            totalAvailablePerms,
        };
    }, [roles, availablePermissions]);

    const filteredRoles = useMemo(() => {
        let list = [...roles];

        if (permissionFilter === 'with_perms') {
            list = list.filter((r) => getTotalPermissionCount(r) > 0);
        } else if (permissionFilter === 'no_perms') {
            list = list.filter((r) => getTotalPermissionCount(r) === 0);
        }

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
            if (sortBy === 'newest') return Number(b.id) - Number(a.id);
            return 0;
        });

        return list;
    }, [roles, permissionFilter, searchQuery, sortBy]);

    const handleOpenAddModal = () => {
        setEditingRoleId(null);
        setRoleName('');
        setRoleDescription('');
        setSelectedPermissions({});
        setError('');
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (role: Role) => {
        setEditingRoleId(role.id);
        setRoleName(role.name);
        setRoleDescription(role.description || '');

        const permMap: Record<string, string[]> = {};
        if (role.permissions) {
            role.permissions.forEach((pGroup) => {
                permMap[pGroup.module] = [...pGroup.permissions];
            });
        }

        setSelectedPermissions(permMap);
        setError('');
        setIsModalOpen(true);
    };

    const handleOpenViewModal = (role: Role) => {
        setViewingRole(role);
        setIsViewModalOpen(true);
    };

    const handleCloseViewModal = () => {
        setIsViewModalOpen(false);
        setViewingRole(null);
    };

    const handleDeleteRole = async (roleId: number, name: string) => {
        if (!window.confirm(`Are you sure you want to delete the role "${name}"?`)) {
            return;
        }

        setError('');
        try {
            await deleteRole(roleId);
            await loadData();
        } catch (err) {
            console.error('Failed to delete role:', err);
            setError(`Failed to delete role "${name}". Please try again.`);
        }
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
                [module]: isAllSelected ? [] : [...allModulePermissions],
            };
        });
    };

    const handleSubmitRole = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setError('');

        const formattedPermissions: RolePermission[] = Object.entries(selectedPermissions)
            .filter(([_, perms]) => perms.length > 0)
            .map(([module, permissions]) => ({
                module,
                permissions,
            }));

        try {
            if (editingRoleId) {
                await updateRole({
                    id: editingRoleId,
                    name: roleName,
                    description: roleDescription,
                    permissions: formattedPermissions,
                });
            } else {
                await addRole({
                    name: roleName,
                    description: roleDescription,
                    permissions: formattedPermissions,
                });
            }

            setIsModalOpen(false);
            await loadData();
        } catch (err) {
            console.error('Failed to save role:', err);
            setError('Failed to save role. Please check your inputs and try again.');
            setIsModalOpen(false);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="role-permission-page-wrapper">
            <Sidebar />
            <div className="role-permission-container">
                <div className="role-permission-content">
                    {/* Error Alert Banner */}
                    {error && (
                        <div className="role-error-banner">
                            <span>
                                <i className="bi bi-exclamation-triangle-fill me-2" />
                                {error}
                            </span>
                            <button
                                type="button"
                                className="role-error-close"
                                onClick={() => setError('')}
                            >
                                &times;
                            </button>
                        </div>
                    )}

                    {/* Top 3 Gradient Summary Boxes (Clickable Filters) */}
                    <div className="role-summary-container">
                        <div
                            className={`role-summary-box total ${permissionFilter === 'all' ? 'active-filter' : ''}`}
                            onClick={() => setPermissionFilter('all')}
                            title="Show all roles"
                        >
                            <div className="role-summary-title-row">
                                <span className="role-summary-title">Total Roles</span>
                                {permissionFilter === 'all' && (
                                    <span className="role-summary-active-pill">Active</span>
                                )}
                            </div>
                            <span className="role-summary-value">{summaryStats.totalRoles}</span>
                            <span className="role-summary-count-sub">
                                {summaryStats.unassignedRolesCount > 0
                                    ? `${summaryStats.unassignedRolesCount} unassigned`
                                    : 'Configured profiles'}
                            </span>
                        </div>

                        <div
                            className={`role-summary-box active ${
                                permissionFilter === 'with_perms' ? 'active-filter' : ''
                            }`}
                            onClick={() =>
                                setPermissionFilter(permissionFilter === 'with_perms' ? 'all' : 'with_perms')
                            }
                            title="Filter roles with assigned permissions"
                        >
                            <div className="role-summary-title-row">
                                <span className="role-summary-title">Assigned Permissions</span>
                                {permissionFilter === 'with_perms' && (
                                    <span className="role-summary-active-pill">Active</span>
                                )}
                            </div>
                            <span className="role-summary-value">{summaryStats.totalPermissions}</span>
                            <span className="role-summary-count-sub">
                                {summaryStats.activeRolesCount} active roles
                            </span>
                        </div>

                        <div
                            className={`role-summary-box modules ${
                                permissionFilter === 'no_perms' ? 'active-filter' : ''
                            }`}
                            onClick={() =>
                                setPermissionFilter(permissionFilter === 'no_perms' ? 'all' : 'no_perms')
                            }
                            title="Filter unassigned roles or view module capacity"
                        >
                            <div className="role-summary-title-row">
                                <span className="role-summary-title">Active Modules</span>
                                {permissionFilter === 'no_perms' && (
                                    <span className="role-summary-active-pill">Unassigned</span>
                                )}
                            </div>
                            <span className="role-summary-value">{summaryStats.activeModules}</span>
                            <span className="role-summary-count-sub">
                                {summaryStats.totalAvailablePerms} system permissions
                            </span>
                        </div>
                    </div>

                    {/* Unified Fluid Toolbar */}
                    <div className="role-toolbar">
                        <button
                            type="button"
                            className="role-toolbar-btn role-all-btn"
                            onClick={() => {
                                setPermissionFilter('all');
                                setSearchQuery('');
                            }}
                        >
                            <i className="bi bi-shield-lock" />
                            <span>Roles ({filteredRoles.length})</span>
                        </button>

                        <div className="role-toolbar-search">
                            <div className="role-toolbar-search-input-wrap">
                                <i className="bi bi-search role-search-icon" />
                                <input
                                    type="text"
                                    placeholder="Search roles by name, description, ID..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        className="clear-btn"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Clear search"
                                    >
                                        <i className="bi bi-x" />
                                    </button>
                                )}
                            </div>

                            <div className="role-toolbar-search-selects-wrap">
                                <i className="bi bi-arrow-down-up role-search-sort-icon" />
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    title="Sort roles"
                                >
                                    <option value="name_asc">Name (A-Z)</option>
                                    <option value="name_desc">Name (Z-A)</option>
                                    <option value="perms_desc">Perms (High-Low)</option>
                                    <option value="perms_asc">Perms (Low-High)</option>
                                    <option value="newest">Newest ID</option>
                                </select>
                            </div>
                        </div>

                        <div className="role-toolbar-filter-group">
                            <div className="role-toolbar-select-wrap">
                                <i className="bi bi-funnel" />
                                <select
                                    value={permissionFilter}
                                    onChange={(e) => setPermissionFilter(e.target.value)}
                                    title="Filter by permissions"
                                >
                                    <option value="all">All Roles</option>
                                    <option value="with_perms">With Permissions</option>
                                    <option value="no_perms">Unassigned Only</option>
                                </select>
                            </div>
                        </div>

                        <div className="role-toolbar-info">
                            <div className="role-modules-highlight">
                                <i className="bi bi-grid-3x3-gap" />
                                <span>Modules: {summaryStats.activeModules}</span>
                            </div>
                        </div>
                    </div>

                    {/* Compact Role List Cards */}
                    <div className="role-list-container">
                        {loading ? (
                            <div className="role-loading-state">
                                <i className="bi bi-arrow-repeat spin me-2" />
                                Loading roles and permissions...
                            </div>
                        ) : filteredRoles.length === 0 ? (
                            <div className="role-empty-state">
                                <i className="bi bi-shield-exclamation me-2" />
                                No roles match the current filter. Click &quot;+ Add Role&quot; to create one.
                            </div>
                        ) : (
                            filteredRoles.map((role) => {
                                const permCount = getTotalPermissionCount(role);
                                const modCount = getAssignedModuleCount(role);
                                const firstLetter = (role.name || 'R').charAt(0).toUpperCase();

                                return (
                                    <div
                                        className="role-item-card"
                                        key={role.id}
                                        onClick={() => handleOpenViewModal(role)}
                                    >
                                        <div className="role-item-header">
                                            {/* Left: Avatar + Name & Description */}
                                            <div className="role-item-info">
                                                <div className="role-avatar">{firstLetter}</div>
                                                <div className="role-main-details">
                                                    <div className="role-title-row">
                                                        <span className="role-card-name">{role.name}</span>
                                                        <span className="role-id-badge">#{role.id}</span>
                                                    </div>
                                                    <div className="role-sub-text">
                                                        <i className="bi bi-card-text" />
                                                        <span className="role-desc-truncate">
                                                            {role.description || 'No description provided'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Right: Parallel Stacked Metric/Action Boxes */}
                                            <div className="role-card-right">
                                                <div className="role-metrics-group">
                                                    <div
                                                        className={`role-metric-box ${
                                                            permCount > 0 ? 'perms-active' : 'perms-empty'
                                                        }`}
                                                    >
                                                        <span className="role-metric-label">Permissions:</span>
                                                        <span className="role-metric-value">
                                                            {permCount} {permCount === 1 ? 'perm' : 'perms'}
                                                        </span>
                                                    </div>

                                                    <div className="role-metric-box modules-box">
                                                        <span className="role-metric-label">Modules:</span>
                                                        <span className="role-metric-value">
                                                            {modCount} / {summaryStats.activeModules}
                                                        </span>
                                                    </div>

                                                    <div
                                                        className="role-metric-box actions-box"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <span className="role-metric-label">Actions:</span>
                                                        <div className="role-inline-actions">
                                                            <button
                                                                type="button"
                                                                className="role-inline-btn view"
                                                                onClick={() => handleOpenViewModal(role)}
                                                                title="View permissions"
                                                            >
                                                                View
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="role-inline-btn edit"
                                                                onClick={() => handleOpenEditModal(role)}
                                                                title="Edit role"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="role-inline-btn delete"
                                                                onClick={() => handleDeleteRole(role.id, role.name)}
                                                                title="Delete role"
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

                    {/* Sticky Bottom-Right Add Role Button */}
                    <button
                        type="button"
                        className="role-add-sticky-button"
                        onClick={handleOpenAddModal}
                        title="Add New Role"
                    >
                        <span style={{ fontSize: '18px', fontWeight: 'bold', lineHeight: 1 }}>+</span>
                        <span>Add Role</span>
                    </button>
                </div>

                {/* View Permissions Modal */}
                <ViewRoleModal
                    isOpen={isViewModalOpen}
                    onClose={handleCloseViewModal}
                    role={viewingRole}
                />

                {/* Add/Edit Role Modal */}
                <RoleModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
                    <div className="modal-header">
                        <div>
                            <h3 className="modal-title">{editingRoleId ? 'Edit Role' : 'Add New Role'}</h3>
                            <p className="modal-subtitle">
                                Configure role information and assign module permissions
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

                    <form onSubmit={handleSubmitRole}>
                        <div className="modal-body">
                            <div className="form-group">
                                <label className="form-label">
                                    Role Name <span className="required-star">*</span>
                                </label>
                                <input
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. Sales Manager"
                                    value={roleName}
                                    onChange={(e) => setRoleName(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea
                                    className="form-textarea"
                                    placeholder="Briefly describe what users with this role can do..."
                                    value={roleDescription}
                                    onChange={(e) => setRoleDescription(e.target.value)}
                                />
                            </div>

                            <h4 className="section-title">Assign Permissions</h4>

                            {availablePermissions.map((group) => {
                                const moduleName = group.module;
                                const groupPerms = group.permissions;
                                const currentSelected = selectedPermissions[moduleName] || [];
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
                                                <span className="module-title">{moduleName} Module</span>
                                            </label>
                                            <span className="selected-count">
                                                ({currentSelected.length}/{groupPerms.length} selected)
                                            </span>
                                        </div>

                                        <div className="permissions-grid">
                                            {groupPerms.map((perm) => {
                                                const isChecked = currentSelected.includes(perm);
                                                return (
                                                    <label key={perm} className="permission-checkbox-label">
                                                        <input
                                                            type="checkbox"
                                                            className="checkbox-input"
                                                            checked={isChecked}
                                                            onChange={() =>
                                                                handleCheckboxChange(moduleName, perm)
                                                            }
                                                        />
                                                        <span>{perm}</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="modal-footer">
                            <button
                                type="button"
                                className="btn-secondary"
                                onClick={() => setIsModalOpen(false)}
                                disabled={submitting}
                            >
                                Cancel
                            </button>
                            <button type="submit" className="btn-primary" disabled={submitting}>
                                {submitting ? 'Saving...' : editingRoleId ? 'Update Role' : 'Save Role'}
                            </button>
                        </div>
                    </form>
                </RoleModal>
            </div>
        </div>
    );
};
