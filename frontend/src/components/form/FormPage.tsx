/**
 * Shared add / edit form building blocks, styled after the "Onboard Organization" form
 * (styles/FormPage.css). Use these for every add / edit screen so they look and behave the same.
 *
 * Full page:
 *   <FormPageLayout title="Add Customer" subtitle="…" icon="bi-person-plus" onClose={() => navigate(-1)}>
 *     <form onSubmit={handleSubmit} noValidate>
 *       <FormAlert type="error" onDismiss={…}>{error}</FormAlert>
 *       <FormSection title="Basic Details" icon="bi-person">
 *         <FormGrid>
 *           <FormField label="Name" icon="bi-person" required error={errors.name}>
 *             <input className={fieldClass.input} … />
 *           </FormField>
 *           <FormField label="Notes" span="full"><textarea className={fieldClass.textarea} … /></FormField>
 *         </FormGrid>
 *       </FormSection>
 *       <FormActions onCancel={…} submitLabel="Save Customer" saving={saving} />
 *     </form>
 *   </FormPageLayout>
 *
 * In a modal: wrap the same sections / fields / actions in <FormModal isOpen … onClose … title … />.
 */
import React, { useEffect, useRef } from 'react';
import { Sidebar } from '@/components/Sidebar';
import '@/styles/FormPage.css';

/** Class names for native controls inside a FormField. */
export const fieldClass = {
    input: 'fp-input',
    select: 'fp-input fp-select',
    textarea: 'fp-input fp-textarea',
    checkbox: 'fp-checkbox',
} as const;

/* ------------------------------------------------------------------ layout */

interface FormHeaderProps {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    icon?: string;
    onClose?: () => void;
    /** Extra controls shown left of the close button (e.g. a status pill). */
    headerExtra?: React.ReactNode;
}

const FormHeader: React.FC<FormHeaderProps> = ({ title, subtitle, icon = 'bi-pencil-square', onClose, headerExtra }) => (
    <div className="fp-header">
        <div className="fp-header-left">
            <div className="fp-header-icon">
                <i className={`bi ${icon}`} />
            </div>
            <div className="fp-header-text">
                <h1 className="fp-header-title">{title}</h1>
                {subtitle && <p className="fp-header-subtitle">{subtitle}</p>}
            </div>
        </div>
        <div className="fp-header-right">
            {headerExtra}
            {onClose && (
                <button type="button" className="fp-close-btn" onClick={onClose} aria-label="Close" title="Close">
                    <i className="bi bi-x-lg" />
                </button>
            )}
        </div>
    </div>
);

interface FormPageLayoutProps extends FormHeaderProps {
    children: React.ReactNode;
    /** md ≈ 880px (simple forms), lg ≈ 1100px (default), xl ≈ 1400px (bills with item tables). */
    width?: 'md' | 'lg' | 'xl';
    className?: string;
}

export const FormPageLayout: React.FC<FormPageLayoutProps> = ({ children, width = 'lg', className = '', ...header }) => (
    <div className={`fp-page-wrapper ${className}`}>
        <Sidebar />
        <main className="fp-main">
            <div className={`fp-container fp-width-${width}`}>
                <FormHeader {...header} />
                {children}
            </div>
        </main>
    </div>
);

/* ------------------------------------------------------------------- modal */

interface FormModalProps extends FormHeaderProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    width?: 'sm' | 'md' | 'lg';
    /** Close when clicking the backdrop (default true). Disable while saving. */
    closeOnBackdrop?: boolean;
}

export const FormModal: React.FC<FormModalProps> = ({
    isOpen,
    onClose,
    children,
    width = 'md',
    closeOnBackdrop = true,
    ...header
}) => {
    const dialogRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && closeOnBackdrop) onClose();
        };
        document.addEventListener('keydown', onKey);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [isOpen, onClose, closeOnBackdrop]);

    if (!isOpen) return null;
    return (
        <div
            className="fp-modal-overlay"
            onMouseDown={(e) => {
                if (closeOnBackdrop && e.target === e.currentTarget) onClose();
            }}
        >
            <div className={`fp-modal fp-modal-${width}`} role="dialog" aria-modal="true" ref={dialogRef}>
                <FormHeader {...header} onClose={onClose} />
                <div className="fp-modal-body">{children}</div>
            </div>
        </div>
    );
};

/* ---------------------------------------------------------------- sections */

export const FormSection: React.FC<{
    title?: React.ReactNode;
    icon?: string;
    description?: React.ReactNode;
    /** Controls at the right of the section title (e.g. "Add row"). */
    actions?: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}> = ({ title, icon, description, actions, children, className = '' }) => (
    <section className={`fp-section ${className}`}>
        {(title || actions) && (
            <div className="fp-section-head">
                <div>
                    {title && (
                        <h2 className="fp-section-title">
                            {icon && <i className={`bi ${icon}`} />}
                            {title}
                        </h2>
                    )}
                    {description && <p className="fp-section-desc">{description}</p>}
                </div>
                {actions && <div className="fp-section-actions">{actions}</div>}
            </div>
        )}
        {children}
    </section>
);

export const FormGrid: React.FC<{ columns?: 1 | 2 | 3; children: React.ReactNode }> = ({ columns = 2, children }) => (
    <div className={`fp-grid fp-grid-${columns}`}>{children}</div>
);

interface FormFieldProps {
    label?: React.ReactNode;
    icon?: string;
    required?: boolean;
    hint?: React.ReactNode;
    error?: React.ReactNode;
    /** 'full' spans every column of the grid. */
    span?: 1 | 2 | 'full';
    htmlFor?: string;
    children: React.ReactNode;
    className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
    label,
    icon,
    required,
    hint,
    error,
    span = 1,
    htmlFor,
    children,
    className = '',
}) => (
    <div className={`fp-field fp-span-${span} ${error ? 'has-error' : ''} ${className}`}>
        {label && (
            <label className="fp-label" htmlFor={htmlFor}>
                {icon && <i className={`bi ${icon}`} />}
                <span>{label}</span>
                {required && <span className="fp-required">*</span>}
            </label>
        )}
        {children}
        {error ? <div className="fp-error">{error}</div> : hint ? <div className="fp-hint">{hint}</div> : null}
    </div>
);

/** Two-or-more option toggle (e.g. Cash In / Cash Out, Monthly / Daily). */
export function FormSegmented<T extends string>({
    options,
    value,
    onChange,
    disabled,
}: {
    options: { value: T; label: React.ReactNode; icon?: string; tone?: 'green' | 'red' | 'blue' }[];
    value: T;
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    return (
        <div className="fp-segmented" role="radiogroup">
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    disabled={disabled}
                    className={`fp-segment ${value === o.value ? `active tone-${o.tone || 'blue'}` : ''}`}
                    onClick={() => onChange(o.value)}
                >
                    {o.icon && <i className={`bi ${o.icon}`} />}
                    {o.label}
                </button>
            ))}
        </div>
    );
}

/** Checkbox / switch row with label and optional description. */
export const FormCheck: React.FC<{
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: React.ReactNode;
    description?: React.ReactNode;
    disabled?: boolean;
    id?: string;
}> = ({ checked, onChange, label, description, disabled, id }) => (
    <label className={`fp-check ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}`} htmlFor={id}>
        <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="fp-check-text">
            <span className="fp-check-label">{label}</span>
            {description && <span className="fp-check-desc">{description}</span>}
        </span>
    </label>
);

/** Round (or square) image preview with pick / remove buttons. */
export const FormImagePicker: React.FC<{
    src?: string | null;
    onSelect: (file: File) => void;
    onRemove?: () => void;
    label?: string;
    shape?: 'circle' | 'square';
    placeholderIcon?: string;
    accept?: string;
    disabled?: boolean;
}> = ({
    src,
    onSelect,
    onRemove,
    label = 'Upload Photo',
    shape = 'circle',
    placeholderIcon = 'bi-camera',
    accept = 'image/*',
    disabled,
}) => {
    const inputRef = useRef<HTMLInputElement>(null);
    return (
        <div className="fp-image-picker">
            <button
                type="button"
                className={`fp-image-preview fp-image-${shape} ${src ? 'has-image' : ''}`}
                style={src ? { backgroundImage: `url("${src}")` } : undefined}
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                aria-label={label}
            >
                {!src && <i className={`bi ${placeholderIcon}`} />}
            </button>
            <div className="fp-image-actions">
                <button type="button" className="fp-btn fp-btn-light fp-btn-sm" onClick={() => inputRef.current?.click()} disabled={disabled}>
                    <i className="bi bi-upload" />
                    {src ? 'Change' : label}
                </button>
                {src && onRemove && (
                    <button type="button" className="fp-btn fp-btn-danger-light fp-btn-sm" onClick={onRemove} disabled={disabled}>
                        <i className="bi bi-trash" />
                        Remove
                    </button>
                )}
            </div>
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                hidden
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onSelect(file);
                    e.target.value = '';
                }}
            />
        </div>
    );
};

/* ------------------------------------------------------------ alerts/state */

export const FormAlert: React.FC<{
    type?: 'error' | 'warning' | 'info' | 'success';
    children?: React.ReactNode;
    onDismiss?: () => void;
}> = ({ type = 'error', children, onDismiss }) => {
    if (children === null || children === undefined || children === false || children === '') return null;
    const icon = {
        error: 'bi-exclamation-triangle-fill',
        warning: 'bi-exclamation-circle-fill',
        info: 'bi-info-circle-fill',
        success: 'bi-check-circle-fill',
    }[type];
    return (
        <div className={`fp-alert fp-alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
            <i className={`bi ${icon}`} />
            <div className="fp-alert-body">{children}</div>
            {onDismiss && (
                <button type="button" className="fp-alert-close" onClick={onDismiss} aria-label="Dismiss">
                    <i className="bi bi-x" />
                </button>
            )}
        </div>
    );
};

export const FormLoading: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
    <div className="fp-loading">
        <span className="spinner-border spinner-border-sm" role="status" />
        {label}
    </div>
);

/* ----------------------------------------------------------------- buttons */

export const FormButton: React.FC<
    React.ButtonHTMLAttributes<HTMLButtonElement> & {
        variant?: 'primary' | 'secondary' | 'light' | 'danger' | 'danger-light' | 'success';
        size?: 'sm' | 'md';
        icon?: string;
    }
> = ({ variant = 'secondary', size = 'md', icon, className = '', children, type = 'button', ...rest }) => (
    <button type={type} className={`fp-btn fp-btn-${variant} ${size === 'sm' ? 'fp-btn-sm' : ''} ${className}`} {...rest}>
        {icon && <i className={`bi ${icon}`} />}
        {children}
    </button>
);

interface FormActionsProps {
    onCancel?: () => void;
    cancelLabel?: string;
    submitLabel: React.ReactNode;
    submitIcon?: string;
    saving?: boolean;
    savingLabel?: string;
    submitDisabled?: boolean;
    /** Extra buttons placed left of Cancel (e.g. Reset, Delete). */
    extra?: React.ReactNode;
    /** Make the submit button call this instead of submitting the surrounding <form>. */
    onSubmit?: () => void;
    sticky?: boolean;
}

export const FormActions: React.FC<FormActionsProps> = ({
    onCancel,
    cancelLabel = 'Cancel',
    submitLabel,
    submitIcon = 'bi-check-circle',
    saving,
    savingLabel = 'Saving...',
    submitDisabled,
    extra,
    onSubmit,
    sticky,
}) => (
    <div className={`fp-actions ${sticky ? 'fp-actions-sticky' : ''}`}>
        {extra && <div className="fp-actions-extra">{extra}</div>}
        {onCancel && (
            <button type="button" className="fp-btn fp-btn-secondary fp-btn-lg" onClick={onCancel} disabled={saving}>
                {cancelLabel}
            </button>
        )}
        <button
            type={onSubmit ? 'button' : 'submit'}
            onClick={onSubmit}
            className="fp-btn fp-btn-primary fp-btn-lg"
            disabled={saving || submitDisabled}
        >
            {saving ? (
                <>
                    <span className="spinner-border spinner-border-sm" role="status" />
                    {savingLabel}
                </>
            ) : (
                <>
                    <i className={`bi ${submitIcon}`} />
                    {submitLabel}
                </>
            )}
        </button>
    </div>
);
