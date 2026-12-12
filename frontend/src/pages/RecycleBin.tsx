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
    ListAmount,
    ListCardButton,
} from '@/components/list/ListPage';
import { FormAlert, FormButton, FormModal } from '@/components/form/FormPage';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import { getRelativeTime } from '@/utils/relativeTime';
import {
    getRecycleBinItems,
    restoreRecycleBinItem,
    RECYCLE_BIN_OPTIONS,
    RecycleBinFilterType,
    RecycleBinItem,
} from '@/features/services/recycleBinService';
import '../styles/BusinessSetting.css';

const TYPE_META_MAP: Record<string, { label: string; icon: string; tone: 'blue' | 'green' | 'purple' | 'amber' | 'slate' }> = {
    KHATABOOK: { label: 'KhataBook', icon: 'bi-journal-bookmark', tone: 'blue' },
    ORGANIZATION: { label: 'Organization', icon: 'bi-building-gear', tone: 'purple' },
    USER: { label: 'User', icon: 'bi-person-badge', tone: 'green' },
    CUSTOMER: { label: 'Customer', icon: 'bi-people', tone: 'green' },
    SUPPLIER: { label: 'Supplier', icon: 'bi-truck', tone: 'purple' },
    PRODUCT: { label: 'Product', icon: 'bi-box-seam', tone: 'amber' },
    SALES: { label: 'Sales', icon: 'bi-receipt', tone: 'blue' },
    INCOME: { label: 'Income', icon: 'bi-cash-stack', tone: 'green' },
    EXPENSES: { label: 'Expenses', icon: 'bi-wallet2', tone: 'slate' },
};

const parseSnapshot = (snapshot?: string | null): Record<string, unknown> | null => {
    if (!snapshot) return null;
    try {
        const parsed: unknown = JSON.parse(snapshot);
        return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null;
    } catch {
        return null;
    }
};

const RecycleBin: React.FC = () => {
    const navigate = useNavigate();
    const { formatDate } = useAppSettings();
    const { hasAnyPermission } = usePermission();

    const canRestore = hasAnyPermission([
        'recycleBin:restore',
        'ownKhataBook:delete',
        'ownKhataBook:update',
        'organization:delete',
        'organization:user:active',
        'organization:registration',
        'user:delete',
        'user:update',
    ]);

    const [selectedCategory, setSelectedCategory] = useState<RecycleBinFilterType>('KHATABOOK');
    const [sortBy, setSortBy] = useState<string>('newestDeleted');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const [items, setItems] = useState<RecycleBinItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string>('');

    const [viewingItem, setViewingItem] = useState<RecycleBinItem | null>(null);
    const [restoringItem, setRestoringItem] = useState<RecycleBinItem | null>(null);
    const [isRestoring, setIsRestoring] = useState<boolean>(false);

    const loadItems = useCallback(async (category: RecycleBinFilterType) => {
        setIsLoading(true);
        setError('');
        try {
            const data = await getRecycleBinItems(category);
            setItems(data);
        } catch (err) {
            console.error('Error loading Recycle Bin items:', err);
            const msg = err instanceof Error ? err.message : 'Failed to load Recycle Bin';
            setError(msg);
            toast.error(msg);
            setItems([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadItems(selectedCategory);
    }, [selectedCategory, loadItems]);

    const selectedOptionMeta = useMemo(
        () =>
            RECYCLE_BIN_OPTIONS.find((opt) => opt.value === selectedCategory) ||
            RECYCLE_BIN_OPTIONS[0],
        [selectedCategory]
    );

    const filteredAndSortedItems = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        return [...items]
            .filter((item) => {
                if (!q) return true;
                return (
                    (item.title || '').toLowerCase().includes(q) ||
                    (item.subtitle || '').toLowerCase().includes(q) ||
                    (item.branch || '').toLowerCase().includes(q) ||
                    (item.contactNumber || '').toLowerCase().includes(q) ||
                    (item.address || '').toLowerCase().includes(q) ||
                    (item.deletedBy || '').toLowerCase().includes(q) ||
                    String(item.entityId).includes(q)
                );
            })
            .sort((a, b) => {
                const timeA = new Date(a.deletedAt || 0).getTime();
                const timeB = new Date(b.deletedAt || 0).getTime();
                switch (sortBy) {
                    case 'newestDeleted':
                        return timeB - timeA;
                    case 'oldestDeleted':
                        return timeA - timeB;
                    case 'byName':
                        return (a.title || '').localeCompare(b.title || '');
                    default:
                        return 0;
                }
            });
    }, [items, searchQuery, sortBy]);

    const handleConfirmRestore = async () => {
        if (!restoringItem) return;
        setIsRestoring(true);
        try {
            const res = await restoreRecycleBinItem(restoringItem.id);
            setItems((prev) => prev.filter((item) => item.id !== restoringItem.id));
            if (viewingItem?.id === restoringItem.id) {
                setViewingItem(null);
            }
            toast.success(res.message || `"${restoringItem.title}" restored successfully!`);
            setRestoringItem(null);
        } catch (err) {
            console.error('Error restoring Recycle Bin item:', err);
            toast.error(err instanceof Error ? err.message : 'Failed to restore item');
        } finally {
            setIsRestoring(false);
        }
    };

    return (
        <ListPageLayout>
            <ListToolbar
                searchValue={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder={`Search deleted ${selectedOptionMeta.label.toLowerCase()} records...`}
                selects={[
                    {
                        kind: 'filter',
                        value: selectedCategory,
                        onChange: (val) => setSelectedCategory(val as RecycleBinFilterType),
                        title: 'Select Recycle Bin Category',
                        options: RECYCLE_BIN_OPTIONS.map((opt) => ({
                            value: opt.value,
                            label: opt.label,
                        })),
                    },
                    {
                        kind: 'sort',
                        value: sortBy,
                        onChange: setSortBy,
                        title: 'Sort Recycle Bin Items',
                        options: [
                            { value: 'newestDeleted', label: 'Newest Deleted' },
                            { value: 'oldestDeleted', label: 'Oldest Deleted' },
                            { value: 'byName', label: 'Name (A-Z)' },
                        ],
                    },
                ]}
                actions={
                    <>
                        <ListToolbarButton
                            icon="bi-building-gear"
                            label="Business Setting"
                            variant="secondary"
                            onClick={() => navigate('/settings/business')}
                            title="Back to Business Setting"
                        />
                        <ListToolbarButton
                            icon="bi-arrow-clockwise"
                            label="Refresh"
                            variant="secondary"
                            onClick={() => void loadItems(selectedCategory)}
                            disabled={isLoading}
                            title="Reload Recycle Bin"
                        />
                    </>
                }
            />

            <ListStats
                items={[
                    {
                        label: 'Deleted Records',
                        value: filteredAndSortedItems.length,
                        icon: 'bi-trash3',
                        tone: 'amber',
                        sub: `Showing ${selectedOptionMeta.label}`,
                    },
                    {
                        label: 'Selected Category',
                        value: selectedOptionMeta.label,
                        icon: selectedOptionMeta.icon,
                        tone: 'blue',
                        sub: 'Switch category via dropdown',
                    },
                    {
                        label: 'Delete Policy',
                        value: 'Soft Delete',
                        icon: 'bi-arrow-counterclockwise',
                        tone: 'green',
                        sub: 'Saved in Recycle Bin for restore',
                    },
                ]}
            />

            <ListError message={error} onDismiss={() => setError('')} />

            {isLoading ? (
                <ListLoading label={`Loading deleted ${selectedOptionMeta.label.toLowerCase()} items...`} />
            ) : filteredAndSortedItems.length === 0 ? (
                <ListEmpty
                    icon="🗑️"
                    title={`No Deleted ${selectedOptionMeta.label} Items`}
                    message={
                        searchQuery
                            ? 'No deleted items match your search query.'
                            : selectedCategory === 'KHATABOOK'
                              ? 'Soft-deleted Own KhataBooks from Business Setting will appear here and can be restored anytime.'
                              : selectedCategory === 'ORGANIZATION'
                                ? 'Soft-deleted Organizations from Organization Management will appear here and can be restored anytime.'
                                : selectedCategory === 'USER'
                                  ? 'Soft-deleted Users from User Management will appear here and can be restored anytime.'
                                  : `No soft-deleted ${selectedOptionMeta.label.toLowerCase()} records are in the Recycle Bin.`
                    }
                />
            ) : (
                <ListContainer>
                    {filteredAndSortedItems.map((item) => {
                        const typeMeta = TYPE_META_MAP[item.entityType] || {
                            label: item.entityTypeLabel || item.entityType,
                            icon: 'bi-archive',
                            tone: 'slate' as const,
                        };
                        const idPrefix =
                            item.entityType === 'KHATABOOK'
                                ? 'KHATA'
                                : item.entityType === 'ORGANIZATION'
                                  ? 'ORG'
                                  : item.entityType === 'USER'
                                    ? 'USR'
                                    : item.entityType;

                        return (
                            <ListCard
                                key={item.id}
                                onClick={() => setViewingItem(item)}
                                tooltip="Click to view deleted record details"
                                muted
                                avatar={<ListAvatar name={item.title || 'R'} icon={typeMeta.icon} />}
                                title={item.title || 'Unnamed Item'}
                                idBadge={`${idPrefix}-${item.entityId}`}
                                badges={
                                    <>
                                        <ListBadge tone={typeMeta.tone}>{typeMeta.label}</ListBadge>
                                        <ListBadge tone="amber" title="Soft deleted — preserved in Recycle Bin">
                                            <i className="bi bi-trash3" /> Soft Deleted
                                        </ListBadge>
                                    </>
                                }
                                meta={[
                                    {
                                        icon: 'bi-telephone',
                                        text: item.contactNumber || 'No contact number',
                                    },
                                    {
                                        icon: 'bi-geo-alt',
                                        text:
                                            [item.address, item.branch].filter(Boolean).join(' • ') ||
                                            item.subtitle ||
                                            'No additional details',
                                    },
                                    {
                                        icon: 'bi-clock',
                                        text: `Deleted ${getRelativeTime(item.deletedAt, 'recently')}${
                                            item.deletedBy ? ` by ${item.deletedBy}` : ''
                                        }`,
                                    },
                                ]}
                                right={
                                    <ListAmount
                                        label={item.branch ? `Branch: ${item.branch}` : 'Status'}
                                        value="Restorable"
                                        tone={item.restorable ? 'positive' : 'warning'}
                                    />
                                }
                                actions={
                                    <>
                                        <ListCardButton
                                            label="View"
                                            variant="view"
                                            icon="bi-eye"
                                            onClick={() => setViewingItem(item)}
                                            title="View deleted record snapshot"
                                        />
                                        {canRestore && (
                                            <ListCardButton
                                                label="Restore"
                                                variant="success"
                                                icon="bi-arrow-counterclockwise"
                                                onClick={() => setRestoringItem(item)}
                                                disabled={!item.restorable}
                                                title={
                                                    item.restorable
                                                        ? `Restore ${typeMeta.label}`
                                                        : `Restore for ${typeMeta.label} is coming soon`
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

            {/* View Snapshot Modal */}
            <FormModal
                isOpen={Boolean(viewingItem)}
                onClose={() => setViewingItem(null)}
                width="md"
                icon="bi-trash3"
                title={viewingItem?.title || 'Deleted Record'}
                subtitle={`${
                    TYPE_META_MAP[viewingItem?.entityType || '']?.label || viewingItem?.entityType || 'Item'
                } #${viewingItem?.entityId ?? ''} • Soft Deleted`}
            >
                {viewingItem && (() => {
                    const snapshot = parseSnapshot(viewingItem.snapshot);
                    return (
                        <div className="bs-detail-wrap">
                            <FormAlert type="info">
                                <i className="bi bi-info-circle me-1" />
                                This record is soft-deleted and safely stored in the Recycle Bin. Restoring it will make it active again.
                            </FormAlert>

                            <div className="bs-detail-grid">
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Name / Title</span>
                                    <span className="bs-detail-value">{viewingItem.title || '—'}</span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Category</span>
                                    <span className="bs-detail-value">
                                        {TYPE_META_MAP[viewingItem.entityType]?.label || viewingItem.entityType}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Contact Number</span>
                                    <span className="bs-detail-value">{viewingItem.contactNumber || '—'}</span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Branch</span>
                                    <span className="bs-detail-value">{viewingItem.branch || '—'}</span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Type / Details</span>
                                    <span className="bs-detail-value">
                                        {viewingItem.subtitle ||
                                            (typeof snapshot?.organizationType === 'string'
                                                ? snapshot.organizationType
                                                : '—')}
                                    </span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Email</span>
                                    <span className="bs-detail-value">
                                        {typeof snapshot?.organizationEmail === 'string'
                                            ? snapshot.organizationEmail || '—'
                                            : '—'}
                                    </span>
                                </div>
                                <div className="bs-detail-item bs-detail-full">
                                    <span className="bs-detail-label">Address</span>
                                    <span className="bs-detail-value">{viewingItem.address || '—'}</span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Deleted By</span>
                                    <span className="bs-detail-value">{viewingItem.deletedBy || '—'}</span>
                                </div>
                                <div className="bs-detail-item">
                                    <span className="bs-detail-label">Deleted At</span>
                                    <span className="bs-detail-value">
                                        {viewingItem.deletedAt ? formatDate(viewingItem.deletedAt) : '—'}
                                    </span>
                                </div>
                            </div>

                            <div className="bs-detail-footer">
                                <FormButton variant="secondary" onClick={() => setViewingItem(null)}>
                                    Close
                                </FormButton>
                                {canRestore && viewingItem.restorable && (
                                    <FormButton
                                        variant="primary"
                                        icon="bi-arrow-counterclockwise"
                                        onClick={() => {
                                            const target = viewingItem;
                                            setViewingItem(null);
                                            setRestoringItem(target);
                                        }}
                                    >
                                        Restore
                                    </FormButton>
                                )}
                            </div>
                        </div>
                    );
                })()}
            </FormModal>

            {/* Restore Confirmation Modal */}
            {restoringItem && (
                <ConfirmationModal
                    isOpen={Boolean(restoringItem)}
                    onClose={() => !isRestoring && setRestoringItem(null)}
                    onConfirm={() => void handleConfirmRestore()}
                    title="Restore from Recycle Bin"
                    message={`Restore "${restoringItem.title}" back to active ${
                        TYPE_META_MAP[restoringItem.entityType]?.label || restoringItem.entityType
                    } records?`}
                    confirmText={isRestoring ? 'Restoring...' : 'Yes, Restore'}
                    cancelText="Cancel"
                    type="info"
                />
            )}
        </ListPageLayout>
    );
};

export default RecycleBin;
