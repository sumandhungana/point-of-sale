import React from 'react';
import ReactDOM from 'react-dom';
import { FormAlert, FormButton } from '@/components/form/FormPage';
import { Role } from '@/features/services/permissionService';

interface ViewRoleModalProps {
    isOpen: boolean;
    onClose: () => void;
    role: Role | null;
    canUpdate?: boolean;
    canDelete?: boolean;
    onEdit?: (role: Role) => void;
    onToggleStatus?: (role: Role) => void;
    onDelete?: (role: Role) => void;
}

const ViewRoleModal: React.FC<ViewRoleModalProps> = ({
    isOpen,
    onClose,
    role,
    canUpdate = false,
    canDelete = false,
    onEdit,
    onToggleStatus,
    onDelete,
}) => {
    if (!isOpen || !role) return null;

    const totalPermissions = role.permissions
        ? role.permissions.reduce((acc, p) => acc + (p.permissions?.length || 0), 0)
        : 0;
    const isActive = (role.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
    const editable = role.editable !== false;
    const userCount = role.userCount || 0;
    const lockTitle = role.lockReason || 'You cannot modify this role';
    const deleteDisabledReason = !editable
        ? lockTitle
        : userCount > 0
          ? `Assign the ${userCount} user(s) another role first`
          : '';

    return ReactDOM.createPortal(
        <div className="modal-overlay" onClick={onClose}>
            <div
                className="modal-content medium"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="modal-header">
                    <div>
                        <div className="view-modal-title-row">
                            <h3>{role.name}</h3>
                            <span className="role-id-badge">#{role.id}</span>
                        </div>
                        <p>{role.description || 'No description provided for this role.'}</p>
                    </div>
                    <button
                        type="button"
                        className="form-close-btn"
                        onClick={onClose}
                        aria-label="Close"
                        title="Close"
                    >
                        <i className="bi bi-x-lg" />
                    </button>
                </div>

                {/* Body */}
                <div className="modal-body">
                    {!editable && (
                        <FormAlert type="warning">
                            <i className="bi bi-lock-fill me-1" />
                            {lockTitle}
                        </FormAlert>
                    )}

                    {/* Summary Banner */}
                    <div className="view-summary-banner">
                        <div className="summary-item">
                            <span className="summary-label">CATEGORIES</span>
                            <span className="summary-value">{role.permissions?.length || 0}</span>
                        </div>
                        <div className="summary-divider"></div>
                        <div className="summary-item">
                            <span className="summary-label">TOTAL PERMISSIONS</span>
                            <span className="summary-value highlight">{totalPermissions}</span>
                        </div>
                        <div className="summary-divider"></div>
                        <div className="summary-item">
                            <span className="summary-label">USERS</span>
                            <span className="summary-value">{userCount}</span>
                        </div>
                    </div>

                    {/* Permissions Breakdown */}
                    <div className="view-permissions-list">
                        <h4 className="view-section-title">Assigned Permissions</h4>

                        {!role.permissions || role.permissions.length === 0 ? (
                            <div className="empty-permissions-state">
                                No permissions assigned to this role yet.
                            </div>
                        ) : (
                            role.permissions.map((group, index) => (
                                <div key={index} className="view-module-card">
                                    <div className="view-module-header">
                                        <span className="view-module-name">
                                            {group.moduleDisplayName || group.module}
                                        </span>
                                        <span className="view-module-count">
                                            {group.permissions?.length || 0} active
                                        </span>
                                    </div>
                                    <div className="view-pills-wrapper">
                                        {group.permissions?.map((perm, pIdx) => (
                                            <span key={pIdx} className="permission-pill-tag" title={perm}>
                                                <span className="pill-dot"></span>
                                                {group.permissionDisplayNames?.[perm] || perm}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="modal-footer">
                    <FormButton variant="secondary" onClick={onClose}>
                        Close
                    </FormButton>
                    {canUpdate && onToggleStatus && (
                        <FormButton
                            variant={isActive ? 'secondary' : 'success'}
                            icon={!editable ? 'bi-lock-fill' : isActive ? 'bi-pause-circle' : 'bi-check-circle'}
                            disabled={!editable}
                            title={editable ? (isActive ? 'Deactivate role' : 'Activate role') : lockTitle}
                            onClick={() => {
                                if (!editable) return;
                                onToggleStatus(role);
                            }}
                        >
                            {isActive ? 'Deactivate' : 'Activate'}
                        </FormButton>
                    )}
                    {canDelete && onDelete && (
                        <FormButton
                            variant="danger"
                            icon={!editable ? 'bi-lock-fill' : 'bi-trash3'}
                            disabled={!editable || userCount > 0}
                            title={deleteDisabledReason || 'Delete role'}
                            onClick={() => {
                                if (!editable || userCount > 0) return;
                                onDelete(role);
                            }}
                        >
                            Delete
                        </FormButton>
                    )}
                    {canUpdate && onEdit && (
                        <FormButton
                            variant="primary"
                            icon={!editable ? 'bi-lock-fill' : 'bi-pencil'}
                            disabled={!editable}
                            title={editable ? 'Edit role' : lockTitle}
                            onClick={() => {
                                if (!editable) return;
                                onEdit(role);
                            }}
                        >
                            Edit
                        </FormButton>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default ViewRoleModal;
