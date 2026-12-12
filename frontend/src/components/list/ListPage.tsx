/**
 * Shared list-page building blocks, styled exactly like the Customer & Supplier lists
 * (see styles/ListPage.css). Use these for every list screen so they look and behave the same:
 *
 *   <ListPageLayout>
 *     <ListToolbar search=… selects=[…] actions={<ListToolbarButton …/>} />
 *     <ListStats items=[…] />
 *     <ListError message=… />
 *     {loading ? <ListLoading/> : rows.length === 0 ? <ListEmpty …/> :
 *       <ListContainer>{rows.map(r => <ListCard …/>)}</ListContainer>}
 *     <ListAddButton label="Add X" onClick=… />
 *   </ListPageLayout>
 */
import React, { useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import '@/styles/ListPage.css';

/* ------------------------------------------------------------------ layout */

export const ListPageLayout: React.FC<{ children: React.ReactNode; className?: string }> = ({
    children,
    className = '',
}) => (
    <div className={`lp-page-wrapper ${className}`}>
        <Sidebar />
        <main className="lp-main-content">{children}</main>
    </div>
);

/* ----------------------------------------------------------------- toolbar */

export interface ListSelectOption {
    value: string;
    label: string;
}

export interface ListSelectConfig {
    value: string;
    onChange: (value: string) => void;
    options: ListSelectOption[];
    /** 'filter' shows a funnel icon, 'sort' a sort icon. */
    kind?: 'filter' | 'sort';
    title?: string;
}

interface ListToolbarProps {
    searchValue: string;
    onSearchChange: (value: string) => void;
    searchPlaceholder?: string;
    selects?: ListSelectConfig[];
    /** Buttons shown at the right end of the toolbar (use ListToolbarButton). */
    actions?: React.ReactNode;
}

export const ListToolbar: React.FC<ListToolbarProps> = ({
    searchValue,
    onSearchChange,
    searchPlaceholder = 'Search...',
    selects = [],
    actions,
}) => (
    <div className="lp-search-container">
        <div className="lp-search-row">
            <div className="lp-search-group">
                <i className="bi bi-search lp-search-icon"></i>
                <input
                    type="text"
                    placeholder={searchPlaceholder}
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    className="lp-search-input"
                />
                {searchValue && (
                    <button
                        type="button"
                        className="lp-search-clear"
                        onClick={() => onSearchChange('')}
                        aria-label="Clear search"
                        title="Clear search"
                    >
                        <i className="bi bi-x-circle-fill" />
                    </button>
                )}
            </div>
            {selects.length > 0 && (
                <div className="lp-filter-sort-controls">
                    {selects.map((s, i) => (
                        <div className="lp-select-group" key={`${s.kind || 'filter'}-${i}`}>
                            <i
                                className={`bi ${s.kind === 'sort' ? 'bi-sort-down' : 'bi-funnel'} lp-select-icon`}
                            ></i>
                            <select
                                value={s.value}
                                onChange={(e) => s.onChange(e.target.value)}
                                className="lp-select"
                                title={s.title}
                            >
                                {s.options.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ))}
                </div>
            )}
            {actions && <div className="lp-action-buttons">{actions}</div>}
        </div>
    </div>
);

interface ListToolbarButtonProps {
    icon: string;
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary';
    disabled?: boolean;
    title?: string;
}

export const ListToolbarButton: React.FC<ListToolbarButtonProps> = ({
    icon,
    label,
    onClick,
    variant = 'secondary',
    disabled,
    title,
}) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        title={title}
        className={`lp-action-button ${variant === 'primary' ? 'lp-primary-button' : 'lp-secondary-button'}`}
    >
        <i className={`bi ${icon}`}></i>
        {label}
    </button>
);

/* ------------------------------------------------------------------- stats */

/** red = "You Gave"/due/negative, green = received/positive, blue = neutral totals. */
export type ListTone = 'red' | 'green' | 'blue' | 'amber' | 'slate' | 'purple';

const TONE_COLOR: Record<ListTone, string> = {
    red: '#DE1110',
    green: '#10b981',
    blue: '#021861',
    amber: '#d97706',
    slate: '#475569',
    purple: '#7c3aed',
};

export interface ListStatItem {
    label: string;
    value: React.ReactNode;
    icon: string;
    tone?: ListTone;
    /** Small caption under the value (e.g. "4 items"). */
    sub?: React.ReactNode;
    /** Makes the card a filter toggle. */
    onClick?: () => void;
    active?: boolean;
    title?: string;
}

export const ListStats: React.FC<{ items: ListStatItem[] }> = ({ items }) => (
    <div
        className="lp-stats-container"
        style={{ ['--lp-stat-cols' as string]: String(Math.min(Math.max(items.length, 1), 4)) }}
    >
        {items.map((item) => {
            const tone = item.tone || 'blue';
            const clickable = Boolean(item.onClick);
            return (
                <div
                    key={item.label}
                    className={`lp-stat-card ${clickable ? 'is-clickable' : ''} ${item.active ? 'is-active' : ''}`}
                    onClick={item.onClick}
                    title={item.title}
                    role={clickable ? 'button' : undefined}
                    tabIndex={clickable ? 0 : undefined}
                    onKeyDown={
                        clickable
                            ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      item.onClick?.();
                                  }
                              }
                            : undefined
                    }
                >
                    <div className={`lp-stat-icon lp-tone-${tone}`}>
                        <i className={`bi ${item.icon}`}></i>
                    </div>
                    <div className="lp-stat-content">
                        <div className="lp-stat-label">{item.label}</div>
                        <div className="lp-stat-value" style={{ color: TONE_COLOR[tone] }}>
                            {item.value}
                        </div>
                        {item.sub && <div className="lp-stat-sub">{item.sub}</div>}
                    </div>
                    {item.active && <span className="lp-stat-active-pill">Filtered</span>}
                </div>
            );
        })}
    </div>
);

/* ------------------------------------------------------------ list states */

export const ListError: React.FC<{ message?: string | null; onDismiss?: () => void }> = ({ message, onDismiss }) =>
    message ? (
        <div className="lp-error">
            <i className="bi bi-exclamation-triangle me-2"></i>
            {message}
            {onDismiss && (
                <button type="button" className="lp-error-close" onClick={onDismiss} aria-label="Dismiss">
                    &times;
                </button>
            )}
        </div>
    ) : null;

export const ListLoading: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
    <div className="lp-loading-state">
        <div className="spinner-border spinner-border-sm me-2" role="status"></div>
        {label}
    </div>
);

export const ListEmpty: React.FC<{ icon?: string; title: string; message?: string }> = ({
    icon = '📋',
    title,
    message,
}) => (
    <div className="lp-empty-state">
        <div className="empty-icon">{icon}</div>
        <h4>{title}</h4>
        {message && <p>{message}</p>}
    </div>
);

export const ListContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="lp-list-container">{children}</div>
);

/* -------------------------------------------------------------------- card */

/** Round 48px avatar: image if it loads, otherwise an icon or the name's first letter. */
export const ListAvatar: React.FC<{ src?: string | null; name?: string; icon?: string }> = ({ src, name, icon }) => {
    const [failed, setFailed] = useState(false);
    if (src && !failed) {
        return (
            <img
                src={src}
                alt={name || ''}
                className="lp-avatar lp-avatar-img"
                onError={() => setFailed(true)}
            />
        );
    }
    return (
        <div className="lp-avatar lp-avatar-fallback" aria-hidden="true">
            {icon ? <i className={`bi ${icon}`} /> : (name || '?').trim().charAt(0).toUpperCase()}
        </div>
    );
};

export interface ListMetaLine {
    icon: string;
    text: React.ReactNode;
}

/** Status pill shown next to the title (e.g. Active / Inactive / Low stock). */
export const ListBadge: React.FC<{
    children: React.ReactNode;
    tone?: 'green' | 'red' | 'amber' | 'slate' | 'blue' | 'purple';
    title?: string;
}> = ({ children, tone = 'slate', title }) => (
    <span className={`lp-badge lp-badge-${tone}`} title={title}>
        {children}
    </span>
);

/** Amount pill on the right of a card. positive = green, negative = red, zero = grey, info = blue. */
export const ListAmount: React.FC<{
    value: React.ReactNode;
    tone?: 'positive' | 'negative' | 'zero' | 'info' | 'warning';
    label?: string;
}> = ({ value, tone = 'info', label }) => (
    <div className="lp-amount-wrap">
        {label && <span className="lp-amount-label">{label}</span>}
        <span className={`lp-amount lp-amount-${tone}`}>{value}</span>
    </div>
);

interface ListCardProps {
    onClick?: () => void;
    avatar: React.ReactNode;
    title: React.ReactNode;
    /** Shown as "#…" next to the title, e.g. "SUPP-12". */
    idBadge?: React.ReactNode;
    /** Extra pills next to the title (ListBadge). */
    badges?: React.ReactNode;
    meta?: ListMetaLine[];
    /** Right column: one or more ListAmount. */
    right?: React.ReactNode;
    /** Small buttons under the right column (ListCardButton); clicks don't open the card. */
    actions?: React.ReactNode;
    muted?: boolean;
    /** Hover text for the whole card. */
    tooltip?: string;
}

export const ListCard: React.FC<ListCardProps> = ({
    onClick,
    avatar,
    title,
    idBadge,
    badges,
    meta = [],
    right,
    actions,
    muted,
    tooltip,
}) => (
    <div
        className={`lp-card ${onClick ? 'is-clickable' : ''} ${muted ? 'is-muted' : ''}`}
        onClick={onClick}
        title={tooltip}
    >
        <div className="lp-card-info">
            {avatar}
            <div className="lp-card-details">
                <div className="lp-card-title-row">
                    <h3 className="lp-card-name">{title}</h3>
                    {idBadge !== undefined && idBadge !== null && idBadge !== '' && (
                        <span className="lp-id-badge">#{idBadge}</span>
                    )}
                    {badges}
                </div>
                {meta.map((m, i) => (
                    <p className="lp-card-meta" key={i}>
                        <i className={`bi ${m.icon} me-1`}></i>
                        <span className="lp-card-meta-text">{m.text}</span>
                    </p>
                ))}
            </div>
        </div>
        {(right || actions) && (
            <div className="lp-card-right">
                {right && <div className="lp-card-amounts">{right}</div>}
                {actions && (
                    <div className="lp-card-actions" onClick={(e) => e.stopPropagation()}>
                        {actions}
                    </div>
                )}
            </div>
        )}
    </div>
);

export const ListCardButton: React.FC<{
    label: string;
    onClick: () => void;
    variant?: 'view' | 'edit' | 'delete' | 'warn' | 'success';
    icon?: string;
    disabled?: boolean;
    title?: string;
}> = ({ label, onClick, variant = 'view', icon, disabled, title }) => (
    <button
        type="button"
        className={`lp-card-btn lp-card-btn-${variant}`}
        onClick={onClick}
        disabled={disabled}
        title={title || label}
    >
        {icon && <i className={`bi ${icon}`} />}
        {label}
    </button>
);

/* -------------------------------------------------------------- add button */

export const ListAddButton: React.FC<{ label: string; onClick: () => void; title?: string }> = ({
    label,
    onClick,
    title,
}) => (
    <button type="button" className="lp-add-button" onClick={onClick} title={title || label}>
        <span style={{ fontSize: '18px', fontWeight: 'bold', lineHeight: 1 }}>+</span>
        <span>{label}</span>
    </button>
);
