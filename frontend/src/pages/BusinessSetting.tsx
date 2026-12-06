import Navbar from '@/components/Navbar';
import { Sidebar } from '@/components/Sidebar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';

import {
    getSelectedKhataBook,
    updateKhataBook,
} from '@/features/services/khataBookService';

import '../styles/BusinessSetting.css';

type BusinessSectionFilter = 'all' | 'profile' | 'business' | 'financial';

const CATEGORY_LABELS: Record<string, string> = {
    '0': 'Retail',
    '1': 'Wholesale',
    '2': 'Manufacturing',
    '3': 'Service',
};

const TYPE_LABELS: Record<string, string> = {
    '0': 'Sole Proprietorship',
    '1': 'Partnership',
    '2': 'Corporation',
    '3': 'LLC',
};

const BusinessSetting: React.FC = () => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [sectionFilter, setSectionFilter] = useState<BusinessSectionFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const [selectedImage, setSelectedImage] = useState<File | null>(null);

    const [formData, setFormData] = useState({
        id: 0,
        companyName: '',
        companyNumber: '',
        companyAddress: '',
        companyEmail: '',
        businessCategory: '',
        businessType: '',
        taxVat: false,
        bookAccount: false,
        kyc: false,
        imagePath: '',
    });

    useEffect(() => {
        void fetchSelectedKhataBook();
    }, []);

    const fetchSelectedKhataBook = async () => {
        try {
            setIsLoading(true);
            const data = await getSelectedKhataBook();

            setFormData({
                id: data.id,
                companyName: data.organizationName || '',
                companyNumber: data.organizationContactNumber || '',
                companyAddress: data.organizationAddress || '',
                companyEmail: data.organizationEmail || '',
                businessCategory: '',
                businessType: data.organizationType || '',
                taxVat: false,
                bookAccount: false,
                kyc: false,
                imagePath: '',
            });
        } catch (error) {
            console.error('Error loading KhataBook:', error);
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Failed to load business settings'
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleInputChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value, type } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]:
                type === 'checkbox'
                    ? (e.target as HTMLInputElement).checked
                    : value,
        }));
    };

    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSelectedImage(file);
        const imageUrl = URL.createObjectURL(file);

        setFormData((prev) => ({
            ...prev,
            imagePath: imageUrl,
        }));
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!formData.companyName.trim()) {
            toast.error('Name is required!');
            return;
        }

        if (!formData.id) {
            toast.error('KhataBook ID not found!');
            return;
        }

        setIsSubmitting(true);

        try {
            const dataToSend = new FormData();
            dataToSend.append('CompanyName', formData.companyName);
            dataToSend.append('CompanyNumber', formData.companyNumber);
            dataToSend.append('CompanyAddress', formData.companyAddress);
            dataToSend.append('CompanyEmail', formData.companyEmail);
            dataToSend.append('BusinessCategory', formData.businessCategory);
            dataToSend.append('BusinessType', formData.businessType);
            dataToSend.append('TaxVat', String(formData.taxVat));
            dataToSend.append('BookAccount', String(formData.bookAccount));
            dataToSend.append('KYC', String(formData.kyc));

            if (selectedImage) {
                dataToSend.append('imageFile', selectedImage);
            }

            await updateKhataBook(formData.id, dataToSend);

            toast.success('Business settings updated successfully!');
            setSelectedImage(null);
            await fetchSelectedKhataBook();
        } catch (error) {
            console.error('Update error:', error);
            toast.error(
                error instanceof Error
                    ? error.message
                    : 'Failed to update business settings'
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const enabledComplianceCount = useMemo(() => {
        return [formData.taxVat, formData.bookAccount, formData.kyc].filter(Boolean).length;
    }, [formData.taxVat, formData.bookAccount, formData.kyc]);

    const categoryLabel = CATEGORY_LABELS[formData.businessCategory] || formData.businessCategory || 'Retail';
    const typeLabel = TYPE_LABELS[formData.businessType] || formData.businessType || 'Standard';

    const logoSrc = useMemo(() => {
        if (!formData.imagePath) return '';
        if (
            formData.imagePath.startsWith('blob:') ||
            formData.imagePath.startsWith('data:') ||
            formData.imagePath.startsWith('http')
        ) {
            return formData.imagePath;
        }
        return `http://localhost:5000${formData.imagePath}`;
    }, [formData.imagePath]);

    const matchesSearch = (keywords: string) => {
        if (!searchQuery.trim()) return true;
        return keywords.toLowerCase().includes(searchQuery.toLowerCase().trim());
    };

    const showProfileSection =
        (sectionFilter === 'all' || sectionFilter === 'profile') &&
        matchesSearch(
            `logo brand profile photo ${formData.companyName} ${formData.companyEmail} ${formData.companyNumber}`
        );

    const showBusinessSection =
        (sectionFilter === 'all' || sectionFilter === 'business') &&
        matchesSearch(
            `business info company name number address email category type ${categoryLabel} ${typeLabel}`
        );

    const showFinancialSection =
        (sectionFilter === 'all' || sectionFilter === 'financial') &&
        matchesSearch('financial info compliance tax vat book account kyc');

    const anySectionVisible = showProfileSection || showBusinessSection || showFinancialSection;

    return (
        <div className="update-khatabook-page-wrapper">
            <Sidebar />
            <Navbar />

            <div className="update-khatabook-page-main">
                <div className="update-khata-book-container">
                    {/* Top 3 Clickable Gradient Summary Boxes */}
                    <div className="business-summary-container">
                        <div
                            className={`business-summary-box profile ${
                                sectionFilter === 'profile' ? 'active-filter' : ''
                            }`}
                            onClick={() =>
                                setSectionFilter(sectionFilter === 'profile' ? 'all' : 'profile')
                            }
                            title="Filter Logo & Brand Profile"
                        >
                            <div className="business-summary-title-row">
                                <span className="business-summary-title">Organization Profile</span>
                                {sectionFilter === 'profile' && (
                                    <span className="business-summary-active-pill">Active</span>
                                )}
                            </div>
                            <span className="business-summary-value">
                                {formData.companyName || 'Business Profile'}
                            </span>
                            <span className="business-summary-count-sub">
                                {formData.companyNumber || formData.companyEmail || 'Logo & Identity'}
                            </span>
                        </div>

                        <div
                            className={`business-summary-box classification ${
                                sectionFilter === 'business' ? 'active-filter' : ''
                            }`}
                            onClick={() =>
                                setSectionFilter(sectionFilter === 'business' ? 'all' : 'business')
                            }
                            title="Filter Business Information"
                        >
                            <div className="business-summary-title-row">
                                <span className="business-summary-title">Classification</span>
                                {sectionFilter === 'business' && (
                                    <span className="business-summary-active-pill">Active</span>
                                )}
                            </div>
                            <span className="business-summary-value">{categoryLabel}</span>
                            <span className="business-summary-count-sub">{typeLabel}</span>
                        </div>

                        <div
                            className={`business-summary-box compliance ${
                                sectionFilter === 'financial' ? 'active-filter' : ''
                            }`}
                            onClick={() =>
                                setSectionFilter(sectionFilter === 'financial' ? 'all' : 'financial')
                            }
                            title="Filter Financial & Compliance Settings"
                        >
                            <div className="business-summary-title-row">
                                <span className="business-summary-title">Financial &amp; KYC</span>
                                {sectionFilter === 'financial' && (
                                    <span className="business-summary-active-pill">Active</span>
                                )}
                            </div>
                            <span className="business-summary-value">
                                {enabledComplianceCount} / 3 Enabled
                            </span>
                            <span className="business-summary-count-sub">Tax/VAT • Book A/C • KYC</span>
                        </div>
                    </div>

                    {/* Unified Fluid Toolbar */}
                    <div className="business-toolbar">
                        <button
                            type="button"
                            className="business-toolbar-btn business-all-btn"
                            onClick={() => {
                                setSectionFilter('all');
                                setSearchQuery('');
                            }}
                        >
                            <i className="bi bi-building" />
                            <span>Business Profile</span>
                        </button>

                        <div className="business-toolbar-search">
                            <div className="business-toolbar-search-input-wrap">
                                <i className="bi bi-search business-search-icon" />
                                <input
                                    type="text"
                                    placeholder="Search company info, logo, tax/VAT, KYC..."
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

                            <div className="business-toolbar-search-selects-wrap">
                                <i className="bi bi-funnel business-search-sort-icon" />
                                <select
                                    value={sectionFilter}
                                    onChange={(e) =>
                                        setSectionFilter(e.target.value as BusinessSectionFilter)
                                    }
                                    title="Filter sections"
                                >
                                    <option value="all">All Sections</option>
                                    <option value="profile">Brand &amp; Logo</option>
                                    <option value="business">Business Info</option>
                                    <option value="financial">Financial &amp; KYC</option>
                                </select>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="business-toolbar-btn business-refresh-btn"
                            onClick={() => void fetchSelectedKhataBook()}
                            disabled={isLoading}
                            title="Reload business settings"
                        >
                            <i className={`bi bi-arrow-clockwise ${isLoading ? 'spin' : ''}`} />
                            <span>Refresh</span>
                        </button>

                        <div className="business-toolbar-info">
                            <div className="business-id-highlight">
                                <i className="bi bi-hash" />
                                <span>Book ID: {formData.id || '—'}</span>
                            </div>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="business-loading-state">
                            <i className="bi bi-arrow-repeat spin me-2" />
                            Loading business settings...
                        </div>
                    ) : !anySectionVisible ? (
                        <div className="business-empty-state">
                            No sections match &quot;{searchQuery}&quot;. Clear search to view all settings.
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit}>
                            {/* Compact Brand Logo & Profile Strip Card */}
                            {showProfileSection && (
                                <div className="business-profile-card">
                                    <div className="business-profile-left">
                                        <div
                                            className={`update-khata-book-image-placeholder ${
                                                logoSrc ? 'has-image' : ''
                                            }`}
                                            onClick={() => fileInputRef.current?.click()}
                                            title="Click to upload logo"
                                        >
                                            {logoSrc ? (
                                                <img
                                                    src={logoSrc}
                                                    alt="Business Logo"
                                                    className="update-khata-book-image"
                                                />
                                            ) : (
                                                <i className="bi bi-building" />
                                            )}
                                        </div>

                                        <div className="business-profile-details">
                                            <div className="business-profile-title-row">
                                                <span className="business-profile-name">
                                                    {formData.companyName || 'Business Profile'}
                                                </span>
                                                {formData.id > 0 && (
                                                    <span className="business-id-chip">#{formData.id}</span>
                                                )}
                                            </div>
                                            <div className="business-profile-meta">
                                                <i className="bi bi-envelope" />
                                                <span>{formData.companyEmail || 'No email'}</span>
                                                <span className="business-meta-sep">•</span>
                                                <i className="bi bi-telephone" />
                                                <span>{formData.companyNumber || 'No phone'}</span>
                                            </div>
                                            <div className="business-profile-meta">
                                                <i className="bi bi-geo-alt" />
                                                <span>{formData.companyAddress || 'No address specified'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="business-profile-right">
                                        <div className="business-metrics-group">
                                            <div className="business-metric-box category">
                                                <span className="business-metric-label">Category:</span>
                                                <span className="business-metric-value">{categoryLabel}</span>
                                            </div>
                                            <div className="business-metric-box type">
                                                <span className="business-metric-label">Type:</span>
                                                <span className="business-metric-value">{typeLabel}</span>
                                            </div>
                                            <div className="business-metric-box logo-action">
                                                <span className="business-metric-label">Brand Logo:</span>
                                                <button
                                                    type="button"
                                                    className="business-inline-btn"
                                                    onClick={() => fileInputRef.current?.click()}
                                                >
                                                    <i className="bi bi-camera" />
                                                    <span>{logoSrc ? 'Change' : 'Upload'}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        className="update-khata-book-hidden-file-input"
                                        accept="image/*"
                                        onChange={handleImageSelect}
                                    />
                                </div>
                            )}

                            {/* Business Info Section */}
                            {showBusinessSection && (
                                <div className="update-khata-book-section">
                                    <div className="update-khata-book-section-header">
                                        <h2 className="update-khata-book-section-title">
                                            <i className="bi bi-building" />
                                            Business Info
                                        </h2>
                                        <span className="update-khata-book-section-chip">
                                            Contact &amp; Classification
                                        </span>
                                    </div>

                                    <div className="update-khata-book-form-grid">
                                        <div className="update-khata-book-form-group">
                                            <label className="update-khata-book-label required">
                                                Company Name
                                            </label>
                                            <input
                                                type="text"
                                                name="companyName"
                                                value={formData.companyName}
                                                onChange={handleInputChange}
                                                className="update-khata-book-input"
                                                placeholder="Enter company name"
                                            />
                                        </div>

                                        <div className="update-khata-book-form-group">
                                            <label className="update-khata-book-label">
                                                Company Number
                                            </label>
                                            <input
                                                type="tel"
                                                name="companyNumber"
                                                value={formData.companyNumber}
                                                onChange={handleInputChange}
                                                className="update-khata-book-input"
                                                placeholder="e.g. 9800000000"
                                            />
                                        </div>

                                        <div className="update-khata-book-form-group">
                                            <label className="update-khata-book-label">
                                                Company Address
                                            </label>
                                            <input
                                                type="text"
                                                name="companyAddress"
                                                value={formData.companyAddress}
                                                onChange={handleInputChange}
                                                className="update-khata-book-input"
                                                placeholder="Business address"
                                            />
                                        </div>

                                        <div className="update-khata-book-form-group">
                                            <label className="update-khata-book-label">
                                                Company Email
                                            </label>
                                            <input
                                                type="email"
                                                name="companyEmail"
                                                value={formData.companyEmail}
                                                onChange={handleInputChange}
                                                className="update-khata-book-input"
                                                placeholder="business@example.com"
                                            />
                                        </div>

                                        <div className="update-khata-book-form-group">
                                            <label className="update-khata-book-label">
                                                Business Category
                                            </label>
                                            <select
                                                name="businessCategory"
                                                value={formData.businessCategory}
                                                onChange={handleInputChange}
                                                className="update-khata-book-select"
                                            >
                                                <option value="0">Retail</option>
                                                <option value="1">Wholesale</option>
                                                <option value="2">Manufacturing</option>
                                                <option value="3">Service</option>
                                            </select>
                                        </div>

                                        <div className="update-khata-book-form-group">
                                            <label className="update-khata-book-label">
                                                Business Type
                                            </label>
                                            <select
                                                name="businessType"
                                                value={formData.businessType}
                                                onChange={handleInputChange}
                                                className="update-khata-book-select"
                                            >
                                                <option value="0">Sole Proprietorship</option>
                                                <option value="1">Partnership</option>
                                                <option value="2">Corporation</option>
                                                <option value="3">LLC</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Financial Info Section */}
                            {showFinancialSection && (
                                <div className="update-khata-book-section">
                                    <div className="update-khata-book-section-header">
                                        <h2 className="update-khata-book-section-title">
                                            <i className="bi bi-cash-stack" />
                                            Financial &amp; Compliance Info
                                        </h2>
                                        <span className="update-khata-book-section-chip">
                                            {enabledComplianceCount} Active
                                        </span>
                                    </div>

                                    <div className="update-khata-book-checkbox-group">
                                        <label
                                            className={`update-khata-book-checkbox-label ${
                                                formData.taxVat ? 'checked' : ''
                                            }`}
                                        >
                                            <div className="checkbox-left">
                                                <input
                                                    type="checkbox"
                                                    name="taxVat"
                                                    checked={formData.taxVat}
                                                    onChange={handleInputChange}
                                                />
                                                <i className="bi bi-receipt" />
                                                <span>Tax/VAT Registration</span>
                                            </div>
                                            <span className="checkbox-status-badge">
                                                {formData.taxVat ? 'ENABLED' : 'OFF'}
                                            </span>
                                        </label>

                                        <label
                                            className={`update-khata-book-checkbox-label ${
                                                formData.bookAccount ? 'checked' : ''
                                            }`}
                                        >
                                            <div className="checkbox-left">
                                                <input
                                                    type="checkbox"
                                                    name="bookAccount"
                                                    checked={formData.bookAccount}
                                                    onChange={handleInputChange}
                                                />
                                                <i className="bi bi-journal-text" />
                                                <span>Book A/C Accounting</span>
                                            </div>
                                            <span className="checkbox-status-badge">
                                                {formData.bookAccount ? 'ENABLED' : 'OFF'}
                                            </span>
                                        </label>

                                        <label
                                            className={`update-khata-book-checkbox-label ${
                                                formData.kyc ? 'checked' : ''
                                            }`}
                                        >
                                            <div className="checkbox-left">
                                                <input
                                                    type="checkbox"
                                                    name="kyc"
                                                    checked={formData.kyc}
                                                    onChange={handleInputChange}
                                                />
                                                <i className="bi bi-shield-check" />
                                                <span>KYC Verification</span>
                                            </div>
                                            <span className="checkbox-status-badge">
                                                {formData.kyc ? 'ENABLED' : 'OFF'}
                                            </span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            {/* Sticky Bottom-Right Save Button */}
                            <button
                                type="submit"
                                className="update-khata-book-save-button"
                                disabled={isSubmitting}
                            >
                                <i
                                    className={`bi ${
                                        isSubmitting ? 'bi-arrow-clockwise spin' : 'bi-check2-circle'
                                    }`}
                                />
                                <span>{isSubmitting ? 'Updating...' : 'Update Business'}</span>
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default BusinessSetting;
