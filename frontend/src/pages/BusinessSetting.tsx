import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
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
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import { getRelativeTime } from '@/utils/relativeTime';
import {
    getKhataBooks,
    getSelectedKhataBook,
    updateOwnKhataBook,
    deleteOwnKhataBook,
    switchKhataBook,
    UserBasedAllMember,
} from '@/features/services/khataBookService';
import '../styles/BusinessSetting.css';

// Same choices as the onboarding form (features/onboarding/pages/AddKhataBook.tsx)
const ORGANIZATION_TYPES: { value: string; label: string }[] = [
    { value: 'Individual', label: 'Individual' },
    { value: 'Sole Proprietorship', label: 'Sole Proprietorship' },
    { value: 'Partnership', label: 'Partnership' },
    { value: 'Private Limited', label: 'Private Limited' },
    { value: 'Public Limited', label: 'Public Limited' },
    { value: 'Non Profit', label: 'Non Profit Organization' },
    { value: 'Other', label: 'Other' },
];

interface KhataBookFormState {
    organizationName: string;
    organizationContactNumber: string;
    organizationEmail: string;
    panVatNumber: string;
    branch: string;
    organizationType: string;
    organizationAddress: string;
    notes: string;
}

const EMPTY_FORM: KhataBookFormState = {
    organizationName: '',
    organizationContactNumber: '',
    organizationEmail: '',
    panVatNumber: '',
    branch: '',
    organizationType: '',
    organizationAddress: '',
    notes: '',
};

const toForm = (member: UserBasedAllMember): KhataBookFormState => ({
    organizationName: member.organizationName || '',
    organizationContactNumber: member.organizationContactNumber || '',
    organizationEmail: member.organizationEmail || '',
    panVatNumber: member.panVatNumber || '',
    branch: member.branch || '',
    organizationType: member.organizationType || '',
    organizationAddress: member.organizationAddress || '',
    notes: member.notes || '',
});

const BusinessSetting: React.FC = () => {
    const navigate = useNavigate();
    const { formatDate } = useAppSettings();
    const { hasPermission, isOwnKhataBookOnly } = usePermission();

    const canOnboard = !isOwnKhataBookOnly && hasPermission('ownKhataBook:onboarding');
    const canEdit = !isOwnKhataBookOnly && hasPermission('ownKhataBook:update');
    const canDelete = !isOwnKhataBookOnly && hasPermission('ownKhataBook:delete');
    const canSwitch = !isOwnKhataBookOnly && hasPermission('ownKhataBook:switch');

    const [khataBooks, setKhataBooks] = useState<UserBasedAllMember[]>([]);
    const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');

    // Search, Filter & Sort state (matching Customer List UI)
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterBy, setFilterBy] = useState<string>('all');
    const [sortBy, setSortBy] = useState<string>('mostRecent');

    // View Modal state
    const [viewingKhataBook, setViewingKhataBook] = useState<UserBasedAllMember | null>(null);

    // Edit Modal state
    const [editingKhataBook, setEditingKhataBook] = useState<UserBasedAllMember | null>(null);
    const [editForm, setEditForm] = useState<KhataBookFormState>(EMPTY_FORM);
    const [modalError, setModalError] = useState<string>('');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    // Delete Confirmation Modal state
    const [deletingKhataBook, setDeletingKhataBook] = useState<UserBasedAllMember | null>(null);
    const [isDeleting, setIsDeleting] = useState<boolean>(false);

    const loadKhataBooks = useCallback(async () => {
        setIsLoading(true);
        setError('');
        try {
            const [listRes, selectedRes] = await Promise.allSettled([
                getKhataBooks(),
                getSelectedKhataBook(true),
            ]);

            const list = listRes.status === 'fulfilled' && Array.isArray(listRes.value) ? listRes.value : [];
            const activeId =
                selectedRes.status === 'fulfilled' && selectedRes.value?.id
                    ? Number(selectedRes.value.id)
                    : Number(localStorage.getItem('selectedKhataBookId') || 0) || null;

            setKhataBooks(list);
            setSelectedMemberId(activeId);
        } catch (err) {
            console.error('Error loading Own KhataBooks:', err);
            const msg = err instanceof Error ? err.message : 'Failed to load KhataBooks';
            setError(msg);
            toast.error(msg);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadKhataBooks();
    }, [loadKhataBooks]);

    const getAccessState = useCallback(
        (kb: UserBasedAllMember) => {
            const isOwnKhataBook = Boolean(kb.referenceMemberId && Number(kb.referenceMemberId) > 0);
            const isCurrentSelected =
                typeof kb.currentSelected === 'boolean'
                    ? kb.currentSelected
                    : selectedMemberId !== null && Number(kb.id) === Number(selectedMemberId);

            const isManageable =
                typeof kb.editable === 'boolean'
                    ? kb.editable
                    : Boolean(
                          isOwnKhataBook &&
                              !isCurrentSelected &&
                              selectedMemberId !== null &&
                              Number(kb.referenceMemberId) === Number(selectedMemberId)
                      );

            let lockReason = kb.lockReason || '';
            if (!isManageable && !lockReason) {
                if (!isOwnKhataBook) {
                    lockReason = 'Primary organization (Super Admin / Self-Registered) cannot be edited or deleted';
                } else if (isCurrentSelected) {
                    lockReason = 'Cannot edit or delete the currently active Own KhataBook from within itself';
                } else {
                    lockReason = 'Only users from the parent organization can edit or delete this Own KhataBook';
                }
            }

            return {
                isOwnKhataBook,
                isCurrentSelected,
                editable: isManageable,
                deletable: typeof kb.deletable === 'boolean' ? kb.deletable : isManageable,
                lockReason,
            };
        },
        [selectedMemberId]
    );

    const stats = useMemo(() => {
        let manageableCount = 0;
        let lockedCount = 0;
        khataBooks.forEach((kb) => {
            const access = getAccessState(kb);
            if (access.editable) manageableCount += 1;
            else lockedCount += 1;
        });
        return {
            total: khataBooks.length,
            manageable: manageableCount,
            locked: lockedCount,
        };
    }, [khataBooks, getAccessState]);

    const filteredAndSortedKhataBooks = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        return [...khataBooks]
            .filter((kb) => {
                if (q) {
                    const name = (kb.organizationName || '').toLowerCase();
                    const phone = (kb.organizationContactNumber || '').toLowerCase();
                    const branch = (kb.branch || '').toLowerCase();
                    const address = (kb.organizationAddress || '').toLowerCase();
                    const email = (kb.organizationEmail || '').toLowerCase();
                    if (
                        !name.includes(q) &&
                        !phone.includes(q) &&
                        !branch.includes(q) &&
                        !address.includes(q) &&
                        !email.includes(q) &&
                        !String(kb.id).includes(q)
                    ) {
                        return false;
                    }
                }

                const access = getAccessState(kb);
                switch (filterBy) {
                    case 'manageable':
                        return access.editable;
                    case 'own':
                        return access.isOwnKhataBook;
                    case 'locked':
                        return !access.editable;
                    default:
                        return true;
                }
            })
            .sort((a, b) => {
                const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
                const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
                switch (sortBy) {
                    case 'mostRecent':
                        return timeB - timeA;
                    case 'oldest':
                        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
                    case 'byName':
                        return (a.organizationName || '').localeCompare(b.organizationName || '');
                    default:
                        return 0;
                }
            });
    }, [khataBooks, searchQuery, filterBy, sortBy, getAccessState]);

    const typeOptions = useMemo(() => {
        const currentType = editForm.organizationType;
        if (currentType && !ORGANIZATION_TYPES.some((t) => t.value === currentType)) {
            return [...ORGANIZATION_TYPES, { value: currentType, label: currentType }];
        }
        return ORGANIZATION_TYPES;
    }, [editForm.organizationType]);

    const handleOpenEdit = (kb: UserBasedAllMember) => {
        const access = getAccessState(kb);
        if (!access.editable) {
            toast.warning(access.lockReason || 'This KhataBook cannot be edited');
            return;
        }
        setEditingKhataBook(kb);
        setEditForm(toForm(kb));
        setModalError('');
    };

    const handleEditChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
    ) => {
        const { name, value } = e.target;
        setEditForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingKhataBook) return;

        if (!editForm.organizationName.trim()) {
            setModalError('Organization Name is required.');
            return;
        }
        if (!editForm.organizationAddress.trim()) {
            setModalError('Organization Address is required.');
            return;
        }

        setIsSaving(true);
        setModalError('');
        try {
            const updated = await updateOwnKhataBook(editingKhataBook.id, {
                organizationName: editForm.organizationName.trim(),
                organizationContactNumber: editForm.organizationContactNumber.trim(),
                organizationEmail: editForm.organizationEmail.trim(),
                panVatNumber: editForm.panVatNumber.trim(),
                branch: editForm.branch.trim(),
                organizationType: editForm.organizationType,
                organizationAddress: editForm.organizationAddress.trim(),
                notes: editForm.notes.trim(),
            });

            setKhataBooks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
            setEditingKhataBook(null);
            toast.success(`"${updated.organizationName}" updated successfully!`);
        } catch (err) {
            console.error('Error updating Own KhataBook:', err);
            const msg = err instanceof Error ? err.message : 'Failed to update Own KhataBook';
            setModalError(msg);
            toast.error(msg);
        } finally {
            setIsSaving(false);
        }
    };

    const handleOpenDelete = (kb: UserBasedAllMember) => {
        const access = getAccessState(kb);
        if (!access.deletable) {
            toast.warning(access.lockReason || 'This KhataBook cannot be deleted');
            return;
        }
        setDeletingKhataBook(kb);
    };

    const handleConfirmDelete = async () => {
        if (!deletingKhataBook) return;
        setIsDeleting(true);
        try {
            const res = await deleteOwnKhataBook(deletingKhataBook.id);
            setKhataBooks((prev) => prev.filter((item) => item.id !== deletingKhataBook.id));
            if (viewingKhataBook?.id === deletingKhataBook.id) {
                setViewingKhataBook(null);
            }
            toast.success(res.message || `"${deletingKhataBook.organizationName}" deleted successfully!`);
            setDeletingKhataBook(null);
        } catch (err) {
            console.error('Error deleting Own KhataBook:', err);
            toast.error(err instanceof Error ? err.message : 'Failed to delete Own KhataBook');
        } finally {
            setIsDeleting(false);
        }
    };

    const handleSwitch = async (kb: UserBasedAllMember) => {
        try {
            await switchKhataBook(kb.id, kb.referenceMemberId);
        } catch (err) {
            console.error('Error switching KhataBook:', err);
            toast.error('Failed to switch KhataBook. Please try again.');
        }
    };

    const toggleFilter = (next: string) => {
        setFilterBy((prev) => (prev === next ? 'all' : next));
    };

    return (
        <ListPageLayout>
            <ListToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search Own KhataBooks by name, phone, branch, address..."
                selects={[
                    {
                        kind: 'filter',
                        value: filterBy,
                        onChange: setFilterBy,
                        title: 'Filter KhataBooks',
                        options: [
                            { value: 'all', label: 'All KhataBooks' },
                            { value: 'manageable', label: 'Editable / Deletable' },
                            { value: 'own', label: 'Own KhataBooks' },
                            { value: 'locked', label: 'Protected / Locked' },
                        ],
                    },
                    {
                        kind: 'sort',
                        value: sortBy,
                        onChange: setSortBy,
                        title: 'Sort KhataBooks',
                        options: [
                            { value: 'mostRecent', label: 'Most Recent' },
                            { value: 'byName', label: 'Name (A-Z)' },
                            { value: 'oldest', label: 'Oldest' },
                        ],
                    },
                ]}
                actions={
                    <>
                        <ListToolbarButton
                            icon="bi-trash3"
                            label="Recycle Bin"
                            variant="secondary"
                            onClick={() => navigate('/settings/recycle-bin')}
                            title="Open Recycle Bin to view or restore deleted KhataBooks"
                        />
                        <ListToolbarButton
                            icon="bi-arrow-clockwise"
                            label="Refresh"
                            variant="secondary"
                            onClick={() => void loadKhataBooks()}
                            disabled={isLoading}
                            title="Reload KhataBook list"
                        />
                    </>
                }
            />

            <ListStats
                items={[
                    {
                        label: 'Total KhataBooks',
                        value: stats.total,
                        icon: 'bi-journal-bookmark',
                        tone: 'blue',
                        sub: 'All linked business ledgers',
                        onClick: () => setFilterBy('all'),
                        active: filterBy === 'all',
                        title: 'Show all KhataBooks',
                    },
                    {
                        label: 'Editable / Deletable',
                        value: stats.manageable,
                        icon: 'bi-pencil-square',
                        tone: 'green',
                        sub: 'Own KhataBooks under active org',
                        onClick: () => toggleFilter('manageable'),
                        active: filterBy === 'manageable',
                        title: 'Filter editable & deletable Own KhataBooks',
                    },
                    {
                        label: 'Protected / Locked',
                        value: stats.locked,
                        icon: 'bi-shield-lock',
                        tone: 'amber',
                        sub: 'Primary or currently active ledger',
                        onClick: () => toggleFilter('locked'),
                        active: filterBy === 'locked',
                        title: 'Filter protected or locked KhataBooks',
                    },
                ]}
            />

            <ListError message={error} onDismiss={() => setError('')} />

            {isLoading ? (
                <ListLoading label="Loading KhataBooks..." />
            ) : filteredAndSortedKhataBooks.length === 0 ? (
                <ListEmpty
                    icon="📒"
                    title="No KhataBooks Found"
                    message={
                        searchQuery || filterBy !== 'all'
                            ? 'Try adjusting your search or filter criteria.'
                            : canOnboard
                              ? 'Click "+ Add KhataBook" below to create your own KhataBook.'
                              : 'No KhataBooks are linked to your account.'
                    }
                />
            ) : (
                <div className="bs-list-wrap">
                    <ListContainer>
                        {filteredAndSortedKhataBooks.map((kb) => {
                            const access = getAccessState(kb);
                            const latestTimestamp = kb.updatedAt || kb.createdAt;

                            return (
                                <ListCard
                                    key={kb.id}
                                    onClick={() => setViewingKhataBook(kb)}
                                    tooltip={
                                        access.editable
                                            ? 'Click to view, edit, or delete KhataBook'
                                            : 'Locked • Click to view KhataBook details'
                                    }
                                    avatar={<ListAvatar name={kb.organizationName || 'K'} />}
                                    title={kb.organizationName || 'Unnamed KhataBook'}
                                    idBadge={`KHATA-${kb.id}`}
                                    badges={
                                        <>
                                            {access.isOwnKhataBook ? (
                                                <ListBadge tone="blue" title="Created via Create Your Own KhataBook">
                                                    Own KhataBook
                                                </ListBadge>
                                            ) : (
                                                <ListBadge
                                                    tone="purple"
                                                    title="Onboarded via Super Admin or Self-Registration"
                                                >
                                                    Primary Organization
                                                </ListBadge>
                                            )}
                                            {!access.editable && (
                                                <ListBadge tone="amber" title={access.lockReason}>
                                                    <i className="bi bi-lock-fill" /> Locked
                                                </ListBadge>
                                            )}
                                        </>
                                    }
                                    meta={[
                                        {
                                            icon: 'bi-geo-alt',
                                            text: `${kb.organizationAddress || 'N/A'}${
                                                kb.organizationContactNumber
                                                    ? ` • ${kb.organizationContactNumber}`
                                                    : ''
                                            }`,
                                        },
                                        {
                                            icon: 'bi-clock',
                                            text: getRelativeTime(latestTimestamp, 'Recently'),
                                        },
                                    ]}
                                    right={
                                        <div className="bs-metrics-group">
                                            <div className="bs-metric-box type-box">
                                                <span className="bs-metric-label">Org Type:</span>
                                                <span className="bs-metric-value">
                                                    {kb.organizationType || 'Standard'}
                                                </span>
                                            </div>
                                            <div
                                                className={`bs-metric-box ${
                                                    access.isCurrentSelected ? 'status-box' : 'linked-box'
                                                }`}
                                            >
                                                <span className="bs-metric-label">Status:</span>
                                                <span className="bs-metric-value">
                                                    {access.isCurrentSelected ? 'Active' : 'Linked'}
                                                </span>
                                            </div>
                                        </div>
                                    }
                                />
                            );
                        })}
                    </ListContainer>
                </div>
            )}

            {canOnboard && (
                <ListAddButton
                    label="Add KhataBook"
                    onClick={() => navigate('/add-khatabook')}
                    title="Create Your Own KhataBook"
                />
            )}

            {/* View Details Modal */}
            <FormModal
                isOpen={Boolean(viewingKhataBook)}
                onClose={() => setViewingKhataBook(null)}
                width="md"
                icon="bi-building"
                title={viewingKhataBook?.organizationName || 'KhataBook Details'}
                subtitle={`KHATA-${viewingKhataBook?.id ?? ''}${
                    viewingKhataBook && getAccessState(viewingKhataBook).isOwnKhataBook
                        ? ' • Own KhataBook'
                        : ' • Primary Organization'
                }`}
            >
                {viewingKhataBook && (() => {
                    const access = getAccessState(viewingKhataBook);
                    return (
                        <div className="bs-detail-wrap">
                            {(!access.editable || !access.deletable) && (
                                <FormAlert type="warning">
                                    <i className="bi bi-lock-fill me-1" />
                                    {access.lockReason}
                                </FormAlert>
                            )}

                            <div className="bs-detail-grid">
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Organization Name</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.organizationName || '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Contact Number</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.organizationContactNumber || '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Email</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.organizationEmail || '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Organization Type</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.organizationType || '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">PAN / VAT Number</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.panVatNumber || '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Branch</span>
                                    <span className="bs-detail-value">{viewingKhataBook.branch || '—'}</span>
                                </div>
                                <div className="bs-detail-item bs-detail-full">
                                    <span className="bs-detail-label">Address</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.organizationAddress || '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item bs-detail-full">
                                    <span className="bs-detail-label">Notes</span>
                                    <span className="bs-detail-value">{viewingKhataBook.notes || '—'}</span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Created At</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.createdAt ? formatDate(viewingKhataBook.createdAt) : '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Last Updated</span>
                                    <span className="bs-detail-value">
                                        {viewingKhataBook.updatedAt ? formatDate(viewingKhataBook.updatedAt) : '—'}
                                    </span>
                                </div>
                            </div>

                            <div className="bs-detail-footer">
                                <FormButton
                                    variant="secondary"
                                    onClick={() => setViewingKhataBook(null)}
                                >
                                    Close
                                </FormButton>
                                {!access.isCurrentSelected && canSwitch && (
                                    <FormButton
                                        variant="secondary"
                                        icon="bi-arrow-left-right"
                                        onClick={() => void handleSwitch(viewingKhataBook)}
                                    >
                                        Switch to KhataBook
                                    </FormButton>
                                )}
                                {canDelete && (
                                    <FormButton
                                        variant="danger"
                                        icon={access.deletable ? 'bi-trash3' : 'bi-lock-fill'}
                                        disabled={!access.deletable}
                                        title={
                                            access.deletable
                                                ? 'Move Own KhataBook to Recycle Bin'
                                                : access.lockReason
                                        }
                                        onClick={() => {
                                            if (!access.deletable) return;
                                            const target = viewingKhataBook;
                                            setViewingKhataBook(null);
                                            handleOpenDelete(target);
                                        }}
                                    >
                                        Delete
                                    </FormButton>
                                )}
                                {canEdit && (
                                    <FormButton
                                        variant="primary"
                                        icon={access.editable ? 'bi-pencil' : 'bi-lock-fill'}
                                        disabled={!access.editable}
                                        title={
                                            access.editable
                                                ? 'Edit Own KhataBook'
                                                : access.lockReason
                                        }
                                        onClick={() => {
                                            if (!access.editable) return;
                                            const target = viewingKhataBook;
                                            setViewingKhataBook(null);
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

            {/* Edit Own KhataBook Modal */}
            <FormModal
                isOpen={Boolean(editingKhataBook)}
                onClose={() => !isSaving && setEditingKhataBook(null)}
                closeOnBackdrop={!isSaving}
                width="lg"
                icon="bi-pencil-square"
                title={`Edit Own KhataBook${editingKhataBook ? `: ${editingKhataBook.organizationName}` : ''}`}
                subtitle="Update organization details for this Own KhataBook"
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
                                    placeholder="Business / Shop Name"
                                    required
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Organization Contact Number" icon="bi-telephone">
                                <input
                                    type="text"
                                    name="organizationContactNumber"
                                    value={editForm.organizationContactNumber}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Business Contact Number"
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
                                    placeholder="Business Email Address"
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
                                    placeholder="Enter PAN/VAT Number"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Branch" icon="bi-diagram-3">
                                <input
                                    type="text"
                                    name="branch"
                                    value={editForm.branch}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="e.g. Kathmandu, Pokhara"
                                    disabled={isSaving}
                                />
                            </FormField>

                            <FormField label="Organization Type" icon="bi-briefcase">
                                <select
                                    name="organizationType"
                                    value={editForm.organizationType}
                                    onChange={handleEditChange}
                                    className={fieldClass.select}
                                    disabled={isSaving}
                                >
                                    <option value="">Select organization type</option>
                                    {typeOptions.map((t) => (
                                        <option key={t.value} value={t.value}>
                                            {t.label}
                                        </option>
                                    ))}
                                </select>
                            </FormField>

                            <FormField label="Organization Address" icon="bi-geo-alt" required span="full">
                                <input
                                    type="text"
                                    name="organizationAddress"
                                    value={editForm.organizationAddress}
                                    onChange={handleEditChange}
                                    className={fieldClass.input}
                                    placeholder="Physical address"
                                    required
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

                    <FormActions
                        onCancel={() => setEditingKhataBook(null)}
                        saving={isSaving}
                        submitLabel="Save Changes"
                    />
                </form>
            </FormModal>

            {/* Delete Confirmation Modal (Soft Delete to Recycle Bin) */}
            {deletingKhataBook && (
                <ConfirmationModal
                    isOpen={Boolean(deletingKhataBook)}
                    onClose={() => !isDeleting && setDeletingKhataBook(null)}
                    onConfirm={() => void handleConfirmDelete()}
                    title="Move Own KhataBook to Recycle Bin"
                    message={`Are you sure you want to move "${deletingKhataBook.organizationName}" (KHATA-${deletingKhataBook.id}) to the Recycle Bin? You can restore it later from Settings → Recycle Bin.`}
                    confirmText={isDeleting ? 'Moving...' : 'Yes, Move to Recycle Bin'}
                    cancelText="No, Keep It"
                    type="warning"
                    verificationKey="khatabook"
                    verificationLabel='Please enter "khatabook" to move this KhataBook to Recycle Bin:'
                    verificationPlaceholder="Enter khatabook"
                    confirmDisabled={isDeleting}
                />
            )}
        </ListPageLayout>
    );
};

export default BusinessSetting;
