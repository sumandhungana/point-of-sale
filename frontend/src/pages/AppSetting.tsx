import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Sidebar } from '@/components/Sidebar';
import Navbar from '../components/Navbar';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import { AppSettings } from '@/features/services/appSettingService';
import { toast } from 'react-toastify';
import '../styles/AppSetting.css';

type SettingCategory = 'all' | 'theme' | 'branding' | 'regional' | 'preview';

export const AppSetting: React.FC = () => {
  const { settings, saveSettings, resetSettings, updateSettings, loading: contextLoading } = useAppSettings();
  const { hasPermission } = usePermission();

  const canUpdate = hasPermission('appSettings:update');
  const canReset = hasPermission('appSettings:reset');

  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<SettingCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [formData, setFormData] = useState<AppSettings>(settings);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);
  const loginBgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFormData(settings);
  }, [settings]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    updateSettings({ [name]: value });
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoPath' | 'faviconPath' | 'loginBgPath'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image size must be less than 2MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setFormData((prev) => ({
        ...prev,
        [field]: result,
      }));
      toast.success(`${field.replace('Path', '')} uploaded for preview`);
    };
    reader.onerror = () => {
      toast.error('Failed to read image file');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = (field: 'logoPath' | 'faviconPath' | 'loginBgPath') => {
    setFormData((prev) => ({
      ...prev,
      [field]: null,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUpdate) {
      toast.error('You do not have permission to modify App Settings');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await saveSettings(formData);
      toast.success('App settings saved and applied successfully!');
    } catch (err) {
      console.error('Error saving settings:', err);
      const errMsg = err instanceof Error ? err.message : 'An error occurred while saving settings';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!canReset) {
      toast.error('You do not have permission to reset App Settings');
      return;
    }

    if (!window.confirm('Are you sure you want to reset all App Settings to system defaults?')) {
      return;
    }

    setResetting(true);
    setError(null);

    try {
      const resetData = await resetSettings();
      setFormData(resetData);
      toast.success('App settings reset to defaults successfully!');
    } catch (err) {
      console.error('Error resetting settings:', err);
      const errMsg = err instanceof Error ? err.message : 'Failed to reset settings';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setResetting(false);
    }
  };

  const uploadedAssetCount = useMemo(() => {
    return [formData.logoPath, formData.faviconPath, formData.loginBgPath].filter(Boolean).length;
  }, [formData.logoPath, formData.faviconPath, formData.loginBgPath]);

  const sampleFormattedCurrency = useMemo(() => {
    const sampleNum =
      formData.numberFormat === '1.234,56'
        ? '1.234,56'
        : formData.numberFormat === '1234.56'
        ? '1234.56'
        : '1,234.56';
    return formData.currencyPosition === 'after'
      ? `${sampleNum} ${formData.currency || 'रु'}`
      : `${formData.currency || 'रु'} ${sampleNum}`;
  }, [formData.numberFormat, formData.currencyPosition, formData.currency]);

  const matchesSearch = (keywords: string) => {
    if (!searchQuery.trim()) return true;
    return keywords.toLowerCase().includes(searchQuery.toLowerCase().trim());
  };

  const showSideMenuSection =
    (activeCategory === 'all' || activeCategory === 'theme') &&
    matchesSearch('side menu gradient font hover background color theme');
  const showTopMenuSection =
    (activeCategory === 'all' || activeCategory === 'theme') &&
    matchesSearch('top navbar menu background font color theme');
  const showWorkspaceSection =
    (activeCategory === 'all' || activeCategory === 'theme') &&
    matchesSearch('app workspace background foreground color theme');
  const showBrandingSection =
    (activeCategory === 'all' || activeCategory === 'branding') &&
    matchesSearch('branding assets logo favicon login background image upload');
  const showRegionalSection =
    (activeCategory === 'all' || activeCategory === 'regional') &&
    matchesSearch('general regional currency symbol position date time number format language');
  const showPreviewSection =
    (activeCategory === 'all' || activeCategory === 'preview' || activeCategory === 'regional') &&
    matchesSearch('live theme currency preview sidebar top menu financial format');

  const anySectionVisible =
    showSideMenuSection ||
    showTopMenuSection ||
    showWorkspaceSection ||
    showBrandingSection ||
    showRegionalSection ||
    showPreviewSection;

  return (
    <div className="app-setting-page-wrapper">
      <Navbar />
      <Sidebar />
      <div className="app-setting-container">
        <div className="app-setting-main">
          {error && (
            <div className="app-setting-error-banner">
              <span>
                <i className="bi bi-exclamation-triangle-fill me-2" />
                {error}
              </span>
              <button
                type="button"
                className="app-setting-error-close"
                onClick={() => setError(null)}
              >
                &times;
              </button>
            </div>
          )}

          {!canUpdate && (
            <div className="app-setting-readonly-banner" role="alert">
              <i className="bi bi-shield-lock-fill" />
              <div>
                <strong>Read-Only Access:</strong> You can view current settings, but modifying them requires administrator privileges.
              </div>
            </div>
          )}

          {/* Top 3 Clickable Gradient Summary Boxes */}
          <div className="app-setting-summary-container">
            <div
              className={`app-setting-summary-box theme ${activeCategory === 'theme' ? 'active-filter' : ''}`}
              onClick={() => setActiveCategory(activeCategory === 'theme' ? 'all' : 'theme')}
              title="Filter Theme & Color settings"
            >
              <div className="app-setting-summary-title-row">
                <span className="app-setting-summary-title">Theme &amp; Colors</span>
                {activeCategory === 'theme' && (
                  <span className="app-setting-summary-active-pill">Active</span>
                )}
              </div>
              <div className="app-setting-swatch-row">
                <span className="swatch-dot" style={{ backgroundColor: formData.sideMenuBgColor }} />
                <span className="swatch-dot" style={{ backgroundColor: formData.topMenuBgColor }} />
                <span className="swatch-dot" style={{ backgroundColor: formData.appBgColor }} />
                <span className="app-setting-summary-value-inline">3 Surfaces</span>
              </div>
              <span className="app-setting-summary-count-sub">
                Sidebar, Top Navbar &amp; Workspace
              </span>
            </div>

            <div
              className={`app-setting-summary-box branding ${
                activeCategory === 'branding' ? 'active-filter' : ''
              }`}
              onClick={() => setActiveCategory(activeCategory === 'branding' ? 'all' : 'branding')}
              title="Filter Brand Logo & Asset settings"
            >
              <div className="app-setting-summary-title-row">
                <span className="app-setting-summary-title">Branding Assets</span>
                {activeCategory === 'branding' && (
                  <span className="app-setting-summary-active-pill">Active</span>
                )}
              </div>
              <span className="app-setting-summary-value">{uploadedAssetCount} / 3 Custom</span>
              <span className="app-setting-summary-count-sub">Logo, Favicon &amp; Login Background</span>
            </div>

            <div
              className={`app-setting-summary-box regional ${
                activeCategory === 'regional' ? 'active-filter' : ''
              }`}
              onClick={() => setActiveCategory(activeCategory === 'regional' ? 'all' : 'regional')}
              title="Filter Currency, Date & Locale settings"
            >
              <div className="app-setting-summary-title-row">
                <span className="app-setting-summary-title">Currency &amp; Locale</span>
                {activeCategory === 'regional' && (
                  <span className="app-setting-summary-active-pill">Active</span>
                )}
              </div>
              <span className="app-setting-summary-value">{sampleFormattedCurrency}</span>
              <span className="app-setting-summary-count-sub">
                {formData.dateFormat} • {formData.language}
              </span>
            </div>
          </div>

          {/* Unified Fluid Toolbar */}
          <div className="app-setting-toolbar">
            <button
              type="button"
              className="app-setting-toolbar-btn app-setting-all-btn"
              onClick={() => {
                setActiveCategory('all');
                setSearchQuery('');
              }}
            >
              <i className="bi bi-sliders2" />
              <span>App Settings</span>
            </button>

            <div className="app-setting-toolbar-search">
              <div className="app-setting-toolbar-search-input-wrap">
                <i className="bi bi-search app-setting-search-icon" />
                <input
                  type="text"
                  placeholder="Search colors, logo, currency, date format, language..."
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

              <div className="app-setting-toolbar-search-selects-wrap">
                <i className="bi bi-funnel app-setting-search-sort-icon" />
                <select
                  value={activeCategory}
                  onChange={(e) => setActiveCategory(e.target.value as SettingCategory)}
                  title="Filter setting sections"
                >
                  <option value="all">All Sections</option>
                  <option value="theme">Theme &amp; Colors</option>
                  <option value="branding">Branding &amp; Assets</option>
                  <option value="regional">Currency &amp; Locale</option>
                  <option value="preview">Live Preview</option>
                </select>
              </div>
            </div>

            {canReset && (
              <button
                type="button"
                className="app-setting-toolbar-btn app-setting-reset-btn"
                onClick={handleReset}
                disabled={resetting || saving || contextLoading}
                title="Reset all App Settings to defaults"
              >
                <i className={`bi bi-arrow-counterclockwise ${resetting ? 'spin' : ''}`} />
                <span>{resetting ? 'Resetting...' : 'Reset Defaults'}</span>
              </button>
            )}

            <div className="app-setting-toolbar-info">
              <div className="app-setting-status-highlight">
                <i className={`bi ${canUpdate ? 'bi-pencil-square' : 'bi-lock'}`} />
                <span>{canUpdate ? 'Editable' : 'Read-Only'}</span>
              </div>
            </div>
          </div>

          {!anySectionVisible ? (
            <div className="app-setting-empty">
              No setting sections match &quot;{searchQuery}&quot;. Clear the search filter to view all settings.
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {/* Section 1: Side Menu Style */}
              {showSideMenuSection && (
                <div className="app-setting-section">
                  <div className="app-setting-section-header">
                    <h2 className="app-setting-section-title">
                      <i className="bi bi-layout-sidebar-inset" />
                      Side Menu Style
                    </h2>
                    <span className="app-setting-section-chip">Sidebar Gradient &amp; Typography</span>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-palette" />
                        Side Menu Gradient Start
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="sideMenuBgColor"
                          value={formData.sideMenuBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="sideMenuBgColor"
                          value={formData.sideMenuBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-palette-fill" />
                        Side Menu Gradient End
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="sideMenuBgEndColor"
                          value={formData.sideMenuBgEndColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="sideMenuBgEndColor"
                          value={formData.sideMenuBgEndColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-type" />
                        Side Menu Font Color
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="sideMenuFontColor"
                          value={formData.sideMenuFontColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="sideMenuFontColor"
                          value={formData.sideMenuFontColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-type-bold" />
                        Side Menu Hover Font Color
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="sideMenuHoverFontColor"
                          value={formData.sideMenuHoverFontColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="sideMenuHoverFontColor"
                          value={formData.sideMenuHoverFontColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-highlighter" />
                        Side Menu Hover Background
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="sideMenuHoverBgColor"
                          value={formData.sideMenuHoverBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="sideMenuHoverBgColor"
                          value={formData.sideMenuHoverBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 2: Top Menu Bar Style */}
              {showTopMenuSection && (
                <div className="app-setting-section">
                  <div className="app-setting-section-header">
                    <h2 className="app-setting-section-title">
                      <i className="bi bi-window-dock" />
                      Top Navbar Style
                    </h2>
                    <span className="app-setting-section-chip">Header Surface &amp; Icons</span>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-palette" />
                        Top Menu Background Color
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="topMenuBgColor"
                          value={formData.topMenuBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="topMenuBgColor"
                          value={formData.topMenuBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-type" />
                        Top Menu Font Color
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="topMenuFontColor"
                          value={formData.topMenuFontColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="topMenuFontColor"
                          value={formData.topMenuFontColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 3: App Workspace Style */}
              {showWorkspaceSection && (
                <div className="app-setting-section">
                  <div className="app-setting-section-header">
                    <h2 className="app-setting-section-title">
                      <i className="bi bi-layout-text-window" />
                      App Workspace Style
                    </h2>
                    <span className="app-setting-section-chip">Canvas &amp; Text Contrast</span>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-palette" />
                        Workspace Background Color
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="appBgColor"
                          value={formData.appBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="appBgColor"
                          value={formData.appBgColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-type" />
                        Workspace Foreground Color
                      </label>
                      <div className="app-setting-color-input">
                        <input
                          type="color"
                          name="appForegroundColor"
                          value={formData.appForegroundColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-color-preview"
                        />
                        <input
                          type="text"
                          name="appForegroundColor"
                          value={formData.appForegroundColor}
                          onChange={handleInputChange}
                          disabled={!canUpdate}
                          className="app-setting-input"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 4: Branding Images (Compact List Rows with Right-Side Actions) */}
              {showBrandingSection && (
                <div className="app-setting-section">
                  <div className="app-setting-section-header">
                    <h2 className="app-setting-section-title">
                      <i className="bi bi-images" />
                      Branding &amp; Assets
                    </h2>
                    <span className="app-setting-section-chip">{uploadedAssetCount} of 3 uploaded</span>
                  </div>

                  <div className="app-setting-assets-list">
                    {/* Brand Logo */}
                    <div className="app-setting-asset-row">
                      <div className="app-setting-asset-left">
                        <div className="app-setting-image-preview">
                          {formData.logoPath ? (
                            <img src={formData.logoPath} alt="Logo preview" />
                          ) : (
                            <i className="bi bi-image" />
                          )}
                        </div>
                        <div className="app-setting-asset-meta">
                          <span className="app-setting-asset-title">Brand Logo</span>
                          <span className="app-setting-asset-sub">
                            {formData.logoPath ? 'Custom logo active' : 'Using default system logo'}
                          </span>
                        </div>
                      </div>
                      <div className="app-setting-asset-actions">
                        <div className="app-setting-metric-box status">
                          <span className="metric-lbl">Asset:</span>
                          <span className="metric-val">{formData.logoPath ? 'CUSTOM' : 'DEFAULT'}</span>
                        </div>
                        <div className="app-setting-asset-btns">
                          <button
                            type="button"
                            className="app-setting-inline-btn upload"
                            disabled={!canUpdate}
                            onClick={() => logoInputRef.current?.click()}
                          >
                            <i className="bi bi-upload" /> Choose File
                          </button>
                          {formData.logoPath && canUpdate && (
                            <button
                              type="button"
                              className="app-setting-inline-btn remove"
                              onClick={() => handleRemoveImage('logoPath')}
                              title="Remove custom logo"
                            >
                              <i className="bi bi-trash" />
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => handleImageUpload(e, 'logoPath')}
                      />
                    </div>

                    {/* Favicon */}
                    <div className="app-setting-asset-row">
                      <div className="app-setting-asset-left">
                        <div className="app-setting-image-preview">
                          {formData.faviconPath ? (
                            <img src={formData.faviconPath} alt="Favicon preview" />
                          ) : (
                            <i className="bi bi-star" />
                          )}
                        </div>
                        <div className="app-setting-asset-meta">
                          <span className="app-setting-asset-title">Browser Favicon</span>
                          <span className="app-setting-asset-sub">
                            {formData.faviconPath ? 'Custom icon active' : 'Using default browser favicon'}
                          </span>
                        </div>
                      </div>
                      <div className="app-setting-asset-actions">
                        <div className="app-setting-metric-box status">
                          <span className="metric-lbl">Asset:</span>
                          <span className="metric-val">{formData.faviconPath ? 'CUSTOM' : 'DEFAULT'}</span>
                        </div>
                        <div className="app-setting-asset-btns">
                          <button
                            type="button"
                            className="app-setting-inline-btn upload"
                            disabled={!canUpdate}
                            onClick={() => faviconInputRef.current?.click()}
                          >
                            <i className="bi bi-upload" /> Choose File
                          </button>
                          {formData.faviconPath && canUpdate && (
                            <button
                              type="button"
                              className="app-setting-inline-btn remove"
                              onClick={() => handleRemoveImage('faviconPath')}
                              title="Remove custom favicon"
                            >
                              <i className="bi bi-trash" />
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        ref={faviconInputRef}
                        type="file"
                        accept="image/*,.ico"
                        style={{ display: 'none' }}
                        onChange={(e) => handleImageUpload(e, 'faviconPath')}
                      />
                    </div>

                    {/* Login Background */}
                    <div className="app-setting-asset-row">
                      <div className="app-setting-asset-left">
                        <div className="app-setting-image-preview">
                          {formData.loginBgPath ? (
                            <img src={formData.loginBgPath} alt="Login background preview" />
                          ) : (
                            <i className="bi bi-window" />
                          )}
                        </div>
                        <div className="app-setting-asset-meta">
                          <span className="app-setting-asset-title">Login Background Image</span>
                          <span className="app-setting-asset-sub">
                            {formData.loginBgPath
                              ? 'Custom login background active'
                              : 'Using default login screen graphic'}
                          </span>
                        </div>
                      </div>
                      <div className="app-setting-asset-actions">
                        <div className="app-setting-metric-box status">
                          <span className="metric-lbl">Asset:</span>
                          <span className="metric-val">{formData.loginBgPath ? 'CUSTOM' : 'DEFAULT'}</span>
                        </div>
                        <div className="app-setting-asset-btns">
                          <button
                            type="button"
                            className="app-setting-inline-btn upload"
                            disabled={!canUpdate}
                            onClick={() => loginBgInputRef.current?.click()}
                          >
                            <i className="bi bi-upload" /> Choose File
                          </button>
                          {formData.loginBgPath && canUpdate && (
                            <button
                              type="button"
                              className="app-setting-inline-btn remove"
                              onClick={() => handleRemoveImage('loginBgPath')}
                              title="Remove custom login background"
                            >
                              <i className="bi bi-trash" />
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        ref={loginBgInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => handleImageUpload(e, 'loginBgPath')}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Section 5: General & Regional Settings */}
              {showRegionalSection && (
                <div className="app-setting-section">
                  <div className="app-setting-section-header">
                    <h2 className="app-setting-section-title">
                      <i className="bi bi-gear-wide-connected" />
                      General &amp; Regional Settings
                    </h2>
                    <span className="app-setting-section-chip">{sampleFormattedCurrency}</span>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-currency-exchange" />
                        Currency Symbol
                      </label>
                      <input
                        type="text"
                        name="currency"
                        value={formData.currency}
                        onChange={handleInputChange}
                        disabled={!canUpdate}
                        className="app-setting-input"
                        placeholder="Enter currency symbol (e.g. रु, $, €)"
                        maxLength={10}
                        required
                      />
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-arrow-left-right" />
                        Currency Position
                      </label>
                      <select
                        name="currencyPosition"
                        value={formData.currencyPosition}
                        onChange={handleInputChange}
                        disabled={!canUpdate}
                        className="app-setting-input"
                      >
                        <option value="before">Before Amount (e.g. रु 1,234.56)</option>
                        <option value="after">After Amount (e.g. 1,234.56 रु)</option>
                      </select>
                    </div>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-calendar3" />
                        Date Format
                      </label>
                      <select
                        name="dateFormat"
                        value={formData.dateFormat}
                        onChange={handleInputChange}
                        disabled={!canUpdate}
                        className="app-setting-input"
                      >
                        <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 16/10/2026)</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 10/16/2026)</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-10-16)</option>
                      </select>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-clock-history" />
                        Time Format
                      </label>
                      <select
                        name="timeFormat"
                        value={formData.timeFormat}
                        onChange={handleInputChange}
                        disabled={!canUpdate}
                        className="app-setting-input"
                      >
                        <option value="HH:mm">24 Hour (e.g. 14:30)</option>
                        <option value="hh:mm A">12 Hour (e.g. 02:30 PM)</option>
                      </select>
                    </div>
                  </div>

                  <div className="app-setting-form-row">
                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-123" />
                        Number Separator Format
                      </label>
                      <select
                        name="numberFormat"
                        value={formData.numberFormat}
                        onChange={handleInputChange}
                        disabled={!canUpdate}
                        className="app-setting-input"
                      >
                        <option value="1,234.56">Standard (1,234.56)</option>
                        <option value="1.234,56">European (1.234,56)</option>
                        <option value="1234.56">Plain (1234.56)</option>
                      </select>
                    </div>

                    <div className="app-setting-form-group">
                      <label className="app-setting-label">
                        <i className="bi bi-translate" />
                        System Language
                      </label>
                      <select
                        name="language"
                        value={formData.language}
                        onChange={handleInputChange}
                        disabled={!canUpdate}
                        className="app-setting-input"
                      >
                        <option value="English">English</option>
                        <option value="Spanish">Spanish</option>
                        <option value="French">French</option>
                        <option value="German">German</option>
                        <option value="Chinese">Chinese</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Live Preview Section */}
              {showPreviewSection && (
                <div className="app-setting-section">
                  <div className="app-setting-section-header">
                    <h2 className="app-setting-section-title">
                      <i className="bi bi-eye-fill" />
                      Live Theme &amp; Currency Preview
                    </h2>
                    <span className="app-setting-section-chip">Real-Time Simulation</span>
                  </div>

                  <div className="app-setting-preview-grid">
                    {/* Sidebar Preview */}
                    <div
                      className="app-setting-preview-card"
                      style={{
                        background: `linear-gradient(180deg, ${formData.sideMenuBgColor} 0%, ${formData.sideMenuBgEndColor} 100%)`,
                        color: formData.sideMenuFontColor,
                      }}
                    >
                      <div className="preview-title-row">
                        {formData.logoPath ? (
                          <img
                            src={formData.logoPath}
                            alt="Preview logo"
                            style={{ height: '18px', objectFit: 'contain' }}
                          />
                        ) : (
                          <i className="bi bi-grid-fill" />
                        )}
                        <span>Sidebar Preview</span>
                      </div>

                      <div
                        className="preview-pill-item"
                        style={{
                          background: formData.sideMenuHoverBgColor,
                          color: formData.sideMenuHoverFontColor,
                        }}
                      >
                        <i className="bi bi-bar-chart-fill" />
                        <span>Dashboard (Hover)</span>
                      </div>

                      <div
                        className="preview-pill-item"
                        style={{ color: formData.sideMenuFontColor }}
                      >
                        <i className="bi bi-people-fill" />
                        <span>Parties (Normal)</span>
                      </div>
                    </div>

                    {/* Top Menu Preview */}
                    <div
                      className="app-setting-preview-card light-border"
                      style={{
                        background: formData.topMenuBgColor,
                        color: formData.topMenuFontColor,
                      }}
                    >
                      <div>
                        <div className="preview-title-row">Top Menu Preview</div>
                        <div
                          className="preview-pill-item"
                          style={{
                            background: 'rgba(0,0,0,0.04)',
                            justifyContent: 'space-between',
                          }}
                        >
                          <span>Search &amp; Profile</span>
                          <i className="bi bi-bell-fill" />
                        </div>
                      </div>
                      <div className="preview-caption">Navbar text matches selection</div>
                    </div>

                    {/* Financial Display Preview */}
                    <div
                      className="app-setting-preview-card light-border"
                      style={{
                        background: formData.appBgColor,
                        color: formData.appForegroundColor,
                      }}
                    >
                      <div>
                        <div className="preview-title-row">Financial Format</div>
                        <div className="preview-currency-val">{sampleFormattedCurrency}</div>
                        <div className="preview-meta-line">
                          Date:{' '}
                          {formData.dateFormat === 'MM/DD/YYYY'
                            ? '10/16/2026'
                            : formData.dateFormat === 'YYYY-MM-DD'
                            ? '2026-10-16'
                            : '16/10/2026'}
                        </div>
                        <div className="preview-meta-line">
                          Time: {formData.timeFormat === 'hh:mm A' ? '02:30 PM' : '14:30'}
                        </div>
                      </div>
                      <span className="preview-active-badge">Active Format</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Sticky Bottom-Right Save Button */}
              {canUpdate && (
                <button
                  type="submit"
                  className="app-setting-sticky-save-btn"
                  disabled={saving || resetting || contextLoading}
                >
                  <i className={`bi ${saving ? 'bi-arrow-clockwise spin' : 'bi-check2-circle'}`} />
                  <span>{saving ? 'Saving Settings...' : 'Save App Settings'}</span>
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
