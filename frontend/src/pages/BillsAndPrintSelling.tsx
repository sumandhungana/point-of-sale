import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Sidebar } from '@/components/Sidebar';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import {
  BillPrintSettings,
  BillTemplateType,
  FontScaleType,
  OrientationType,
  PaperSizeType,
  PrinterModeType,
  defaultBillPrintSettings,
  fetchBillPrintSettings,
  resetBillPrintSettings,
  saveBillPrintSettings,
} from '@/features/services/billPrintSettingService';
import { printInvoiceDirectly } from '@/features/inventoryManagement/utils/printInvoice';
import logoFallback from '@/assets/logo.png';
import '../styles/BillsAndPrintSelling.css';

type SettingsTab = 'template' | 'header' | 'layout' | 'footer';

export const BillsAndPrintSelling: React.FC = () => {
  const { formatCurrency } = useAppSettings();
  const { hasPermission, hasModule, isSuperAdmin } = usePermission();

  const canEdit =
    isSuperAdmin ||
    hasPermission('billsAndPrintSettings:update') ||
    hasModule('billsAndPrintSettings');
  const canReset =
    isSuperAdmin ||
    hasPermission('billsAndPrintSettings:reset') ||
    canEdit;

  const [activeTab, setActiveTab] = useState<SettingsTab>('template');
  const [settings, setSettings] = useState<BillPrintSettings>(() => ({
    ...defaultBillPrintSettings,
    companyName:
      localStorage.getItem('organizationName') ||
      localStorage.getItem('companyName') ||
      'KhataBook Store',
  }));
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchBillPrintSettings();
      setSettings(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load Bills & Print settings';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEdit) {
      toast.error('You do not have permission to update Bills & Print settings.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await saveBillPrintSettings(settings);
      setSettings(saved);
      toast.success('Bills & Print settings saved successfully!');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save Bills & Print settings';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!canReset) return;
    setResetting(true);
    setError('');
    try {
      const defaults = await resetBillPrintSettings();
      setSettings(defaults);
      toast.success('Bills & Print settings reset to defaults');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to reset Bills & Print settings';
      setError(msg);
      toast.error(msg);
    } finally {
      setResetting(false);
    }
  };

  const handleTestPrint = () => {
    printInvoiceDirectly(
      {
        type: 'SALES',
        invoiceNumber: 'SAMPLE-001',
        date: new Date().toISOString().split('T')[0],
        partyName: 'Sample Customer',
        partyType: 'Retail Buyer',
        paymentMode: 'CASH',
        remarks: 'Sample test print from Bills & Print Settings',
        createdBy: 'Admin',
        items: [
          {
            name: 'Sample Inventory Item A',
            category: 'General',
            quantity: 2,
            unitPrice: 500,
            taxPercentage: 13,
            totalAmount: 1130,
          },
          {
            name: 'Sample Service Item B',
            category: 'Services',
            quantity: 1,
            unitPrice: 350,
            taxPercentage: 0,
            totalAmount: 350,
          },
        ],
        subtotal: 1350,
        taxTotal: 130,
        grandTotal: 1480,
      },
      settings
    );
  };

  const previewTitle =
    settings.activeTemplate === 'THERMAL'
      ? settings.thermalBill || 'Thermal Receipt'
      : settings.activeTemplate === 'BASIC'
      ? settings.basicBill || 'Standard Bill'
      : settings.premiumBill || 'Tax Invoice';

  const isThermalPreview =
    settings.printerType === 'THERMAL' ||
    settings.activeTemplate === 'THERMAL' ||
    settings.paperSize === '80mm' ||
    settings.paperSize === '58mm';

  const resolvedCompanyName =
    settings.companyName ||
    localStorage.getItem('organizationName') ||
    localStorage.getItem('companyName') ||
    'KhataBook Store';

  return (
    <div className="bps-layout-root">
      <Sidebar />
      <div className="bps-page-wrapper">
        <div className="bps-container">
          {/* Header */}
          <header className="bps-header">
            <div className="bps-header-left">
              <div className="bps-icon-badge" aria-hidden="true">
                <i className="bi bi-printer-fill" />
              </div>
              <div>
                <h1 className="bps-title">Bills &amp; Print Settings</h1>
                <p className="bps-subtitle">
                  Configure invoice templates, printer formats, company branding, signatures, and print paper layout
                </p>
              </div>
            </div>

            <div className="bps-header-actions">
              <button
                type="button"
                className="bps-btn"
                onClick={handleTestPrint}
                title="Preview print using current settings"
              >
                <i className="bi bi-printer" />
                <span>Print Sample Bill</span>
              </button>
              {canReset && (
                <button
                  type="button"
                  className="bps-btn"
                  onClick={() => void handleReset()}
                  disabled={resetting || loading}
                >
                  <i className="bi bi-arrow-counterclockwise" />
                  <span>{resetting ? 'Resetting...' : 'Reset Defaults'}</span>
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="bps-btn is-primary"
                  onClick={() => void handleSave()}
                  disabled={saving || loading}
                >
                  <i className="bi bi-check2-circle" />
                  <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                </button>
              )}
            </div>
          </header>

          {error && (
            <div className="alert alert-danger py-2 px-3 mb-0" role="alert">
              <i className="bi bi-exclamation-triangle-fill me-2" />
              {error}
            </div>
          )}

          {loading ? (
            <div className="bps-card text-center py-5 text-muted">
              <div className="spinner-border spinner-border-sm me-2" role="status" />
              Loading bills &amp; print configuration...
            </div>
          ) : (
            <div className="bps-main-grid">
              {/* Left Designer Tabs */}
              <div>
                <div className="bps-tabs-bar" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'template'}
                    className={`bps-tab-btn ${activeTab === 'template' ? 'active' : ''}`}
                    onClick={() => setActiveTab('template')}
                  >
                    <i className="bi bi-receipt" />
                    <span>Template &amp; Printer</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'header'}
                    className={`bps-tab-btn ${activeTab === 'header' ? 'active' : ''}`}
                    onClick={() => setActiveTab('header')}
                  >
                    <i className="bi bi-building" />
                    <span>Company Header</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'layout'}
                    className={`bps-tab-btn ${activeTab === 'layout' ? 'active' : ''}`}
                    onClick={() => setActiveTab('layout')}
                  >
                    <i className="bi bi-arrows-fullscreen" />
                    <span>Page &amp; Typography</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'footer'}
                    className={`bps-tab-btn ${activeTab === 'footer' ? 'active' : ''}`}
                    onClick={() => setActiveTab('footer')}
                  >
                    <i className="bi bi-pen" />
                    <span>Footer &amp; Terms</span>
                  </button>
                </div>

                <form onSubmit={handleSave} className="bps-card">
                  {/* TAB 1: Template & Printer */}
                  {activeTab === 'template' && (
                    <>
                      <h3 className="bps-section-title">
                        <i className="bi bi-layout-text-window text-primary" /> Active Bill Template
                      </h3>
                      <div className="bps-template-cards">
                        {(
                          [
                            {
                              key: 'PREMIUM' as BillTemplateType,
                              name: 'Premium Bill',
                              desc: 'Full tax invoice with header grid, tax column & signature',
                            },
                            {
                              key: 'THERMAL' as BillTemplateType,
                              name: 'Thermal Bill',
                              desc: 'Compact 58mm / 80mm POS receipt roll layout',
                            },
                            {
                              key: 'BASIC' as BillTemplateType,
                              name: 'Basic Bill',
                              desc: 'Minimal clean bill without extra decorations',
                            },
                          ]
                        ).map((tpl) => (
                          <button
                            key={tpl.key}
                            type="button"
                            className={`bps-template-card ${
                              settings.activeTemplate === tpl.key ? 'active' : ''
                            }`}
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                activeTemplate: tpl.key,
                                printerType: tpl.key === 'THERMAL' ? 'THERMAL' : prev.printerType,
                              }))
                            }
                          >
                            <strong>
                              {tpl.name}
                              {settings.activeTemplate === tpl.key && (
                                <i className="bi bi-check-circle-fill text-primary" />
                              )}
                            </strong>
                            <span>{tpl.desc}</span>
                          </button>
                        ))}
                      </div>

                      <div className="bps-form-grid-3">
                        <div className="bps-field">
                          <label className="bps-label">Premium Bill Title</label>
                          <input
                            type="text"
                            className="bps-input"
                            value={settings.premiumBill}
                            onChange={(e) =>
                              setSettings({ ...settings, premiumBill: e.target.value })
                            }
                            placeholder="Tax Invoice"
                          />
                        </div>
                        <div className="bps-field">
                          <label className="bps-label">Thermal Bill Title</label>
                          <input
                            type="text"
                            className="bps-input"
                            value={settings.thermalBill}
                            onChange={(e) =>
                              setSettings({ ...settings, thermalBill: e.target.value })
                            }
                            placeholder="Thermal Receipt"
                          />
                        </div>
                        <div className="bps-field">
                          <label className="bps-label">Basic Bill Title</label>
                          <input
                            type="text"
                            className="bps-input"
                            value={settings.basicBill}
                            onChange={(e) =>
                              setSettings({ ...settings, basicBill: e.target.value })
                            }
                            placeholder="Standard Bill"
                          />
                        </div>
                      </div>

                      <h3 className="bps-section-title mt-1">
                        <i className="bi bi-printer text-primary" /> Printer Profile &amp; Custom Notes
                      </h3>
                      <div className="bps-field">
                        <label className="bps-label">Active Printer Mode</label>
                        <select
                          className="bps-select"
                          value={settings.printerType}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              printerType: e.target.value as PrinterModeType,
                            })
                          }
                        >
                          <option value="REGULAR">Regular Printer (A4 / A5 / Letter)</option>
                          <option value="THERMAL">Thermal POS Printer (80mm / 58mm)</option>
                        </select>
                      </div>

                      <div>
                        <label className="bps-label d-block mb-2">
                          Regular Printer Header / Custom Lines
                        </label>
                        <div className="bps-form-grid-3">
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Header note 1 (e.g., GST/VAT Registered)"
                            value={settings.regularPrinterField1}
                            onChange={(e) =>
                              setSettings({ ...settings, regularPrinterField1: e.target.value })
                            }
                          />
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Header note 2 (e.g., Branch Code)"
                            value={settings.regularPrinterField2}
                            onChange={(e) =>
                              setSettings({ ...settings, regularPrinterField2: e.target.value })
                            }
                          />
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Footer note (e.g., Subject to Jurisdiction)"
                            value={settings.regularPrinterField3}
                            onChange={(e) =>
                              setSettings({ ...settings, regularPrinterField3: e.target.value })
                            }
                          />
                        </div>
                      </div>

                      <div>
                        <label className="bps-label d-block mb-2">
                          Thermal Printer Header / Footer Lines
                        </label>
                        <div className="bps-form-grid-3">
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Receipt header note"
                            value={settings.thermalPrinterField1}
                            onChange={(e) =>
                              setSettings({ ...settings, thermalPrinterField1: e.target.value })
                            }
                          />
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Greeting footer (e.g., Thank you!)"
                            value={settings.thermalPrinterField2}
                            onChange={(e) =>
                              setSettings({ ...settings, thermalPrinterField2: e.target.value })
                            }
                          />
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Extra thermal line"
                            value={settings.thermalPrinterField3}
                            onChange={(e) =>
                              setSettings({ ...settings, thermalPrinterField3: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* TAB 2: Company Info & Header */}
                  {activeTab === 'header' && (
                    <>
                      <h3 className="bps-section-title">
                        <i className="bi bi-building text-primary" /> Company Branding on Bills
                      </h3>
                      <div className="bps-form-grid">
                        <div className="bps-field">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showCompanyName">Show Company Name</label>
                            <input
                              id="showCompanyName"
                              type="checkbox"
                              checked={settings.showCompanyName}
                              onChange={(e) =>
                                setSettings({ ...settings, showCompanyName: e.target.checked })
                              }
                            />
                          </div>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Company / Store Name"
                            value={settings.companyName}
                            onChange={(e) =>
                              setSettings({ ...settings, companyName: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showCompanyLogo">Show Company Logo</label>
                            <input
                              id="showCompanyLogo"
                              type="checkbox"
                              checked={settings.showCompanyLogo}
                              onChange={(e) =>
                                setSettings({ ...settings, showCompanyLogo: e.target.checked })
                              }
                            />
                          </div>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Logo image URL (optional, defaults to store logo)"
                            value={settings.companyLogo}
                            onChange={(e) =>
                              setSettings({ ...settings, companyLogo: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showAddress">Show Address</label>
                            <input
                              id="showAddress"
                              type="checkbox"
                              checked={settings.showAddress}
                              onChange={(e) =>
                                setSettings({ ...settings, showAddress: e.target.checked })
                              }
                            />
                          </div>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Business Street / City"
                            value={settings.address}
                            onChange={(e) =>
                              setSettings({ ...settings, address: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showEmail">Show Email</label>
                            <input
                              id="showEmail"
                              type="checkbox"
                              checked={settings.showEmail}
                              onChange={(e) =>
                                setSettings({ ...settings, showEmail: e.target.checked })
                              }
                            />
                          </div>
                          <input
                            type="email"
                            className="bps-input"
                            placeholder="billing@business.com"
                            value={settings.email}
                            onChange={(e) =>
                              setSettings({ ...settings, email: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showPhone">Show Phone</label>
                            <input
                              id="showPhone"
                              type="checkbox"
                              checked={settings.showPhone}
                              onChange={(e) =>
                                setSettings({ ...settings, showPhone: e.target.checked })
                              }
                            />
                          </div>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="98XXXXXXXX"
                            value={settings.phone}
                            onChange={(e) =>
                              setSettings({ ...settings, phone: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showPanVat">Show PAN / VAT #</label>
                            <input
                              id="showPanVat"
                              type="checkbox"
                              checked={settings.showPanVat}
                              onChange={(e) =>
                                setSettings({ ...settings, showPanVat: e.target.checked })
                              }
                            />
                          </div>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="PAN / VAT / Tax Registration No."
                            value={settings.panVat}
                            onChange={(e) =>
                              setSettings({ ...settings, panVat: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* TAB 3: Page Layout & Typography */}
                  {activeTab === 'layout' && (
                    <>
                      <h3 className="bps-section-title">
                        <i className="bi bi-arrows-fullscreen text-primary" /> Paper Size, Orientation &amp; Text Scaling
                      </h3>
                      <div className="bps-form-grid">
                        <div className="bps-field">
                          <label className="bps-label">Paper Size</label>
                          <select
                            className="bps-select"
                            value={settings.paperSize}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                paperSize: e.target.value as PaperSizeType,
                              })
                            }
                          >
                            <option value="a4">A4 (210 × 297 mm)</option>
                            <option value="a5">A5 (148 × 210 mm)</option>
                            <option value="letter">Letter (8.5 × 11 in)</option>
                            <option value="80mm">Thermal 80mm Roll</option>
                            <option value="58mm">Thermal 58mm Roll</option>
                          </select>
                        </div>

                        <div className="bps-field">
                          <label className="bps-label">Orientation</label>
                          <select
                            className="bps-select"
                            value={settings.orientation}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                orientation: e.target.value as OrientationType,
                              })
                            }
                          >
                            <option value="portrait">Portrait</option>
                            <option value="landscape">Landscape</option>
                          </select>
                        </div>

                        <div className="bps-field">
                          <label className="bps-label">Company Header Font Size</label>
                          <select
                            className="bps-select"
                            value={settings.companyTextSize}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                companyTextSize: e.target.value as FontScaleType,
                              })
                            }
                          >
                            <option value="small">Small</option>
                            <option value="medium">Medium</option>
                            <option value="large">Large</option>
                          </select>
                        </div>

                        <div className="bps-field">
                          <label className="bps-label">Invoice Body &amp; Tax Font Size</label>
                          <select
                            className="bps-select"
                            value={settings.invoiceTextSize}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                invoiceTextSize: e.target.value as FontScaleType,
                              })
                            }
                          >
                            <option value="small">Small</option>
                            <option value="medium">Medium</option>
                            <option value="large">Large</option>
                          </select>
                        </div>
                      </div>

                      <h3 className="bps-section-title mt-1">
                        <i className="bi bi-sliders text-primary" /> Invoice Visibility Options
                      </h3>
                      <div className="bps-form-grid-3">
                        <div className="bps-toggle-row">
                          <label htmlFor="showTaxBreakdown">Show Tax / VAT</label>
                          <input
                            id="showTaxBreakdown"
                            type="checkbox"
                            checked={settings.showTaxBreakdown}
                            onChange={(e) =>
                              setSettings({ ...settings, showTaxBreakdown: e.target.checked })
                            }
                          />
                        </div>
                        <div className="bps-toggle-row">
                          <label htmlFor="showPaymentMode">Show Payment Mode</label>
                          <input
                            id="showPaymentMode"
                            type="checkbox"
                            checked={settings.showPaymentMode}
                            onChange={(e) =>
                              setSettings({ ...settings, showPaymentMode: e.target.checked })
                            }
                          />
                        </div>
                        <div className="bps-toggle-row">
                          <label htmlFor="showCustomerDetails">Show Party Info</label>
                          <input
                            id="showCustomerDetails"
                            type="checkbox"
                            checked={settings.showCustomerDetails}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                showCustomerDetails: e.target.checked,
                              })
                            }
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* TAB 4: Footer, Signature & Terms */}
                  {activeTab === 'footer' && (
                    <>
                      <h3 className="bps-section-title">
                        <i className="bi bi-pen text-primary" /> Signatures &amp; Terms
                      </h3>
                      <div className="bps-form-grid">
                        <div className="bps-field full">
                          <div className="bps-toggle-row">
                            <label htmlFor="showAuthorizedSignature">
                              Include Signature Section on Printed Invoices
                            </label>
                            <input
                              id="showAuthorizedSignature"
                              type="checkbox"
                              checked={settings.showAuthorizedSignature}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  showAuthorizedSignature: e.target.checked,
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="bps-field">
                          <label className="bps-label">Authorized Signatory Label</label>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Authorized Signatory"
                            value={settings.authorizedSignatureText}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                authorizedSignatureText: e.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="bps-field">
                          <label className="bps-label">Counter / Customer Signature Label</label>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="Customer / Receiver Signature"
                            value={settings.changeSignature}
                            onChange={(e) =>
                              setSettings({ ...settings, changeSignature: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field full">
                          <div className="bps-toggle-row mb-1">
                            <label htmlFor="showTerms">Show Terms &amp; Conditions Box</label>
                            <input
                              id="showTerms"
                              type="checkbox"
                              checked={settings.showTermsAndConditions}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  showTermsAndConditions: e.target.checked,
                                })
                              }
                            />
                          </div>
                          <textarea
                            rows={4}
                            className="bps-textarea"
                            placeholder="Enter invoice terms and conditions (one per line)..."
                            value={settings.termsAndConditions}
                            onChange={(e) =>
                              setSettings({ ...settings, termsAndConditions: e.target.value })
                            }
                          />
                        </div>

                        <div className="bps-field full">
                          <label className="bps-label">Footer Disclaimer Line</label>
                          <input
                            type="text"
                            className="bps-input"
                            placeholder="System Generated Document | Thank you!"
                            value={settings.footerDisclaimer}
                            onChange={(e) =>
                              setSettings({ ...settings, footerDisclaimer: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    </>
                  )}
                </form>
              </div>

              {/* Right Live Preview */}
              <aside className="bps-preview-panel" aria-label="Live Invoice Preview">
                <div className="bps-preview-head">
                  <h3>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#38bdf8',
                        display: 'inline-block',
                      }}
                    />
                    Live Bill Preview
                  </h3>
                  <span className="bps-preview-pill">
                    {settings.paperSize.toUpperCase()} · {settings.orientation.toUpperCase()}
                  </span>
                </div>

                <div
                  className={`bps-paper-mock ${isThermalPreview ? 'is-thermal' : ''} size-${
                    settings.invoiceTextSize
                  }`}
                >
                  <div className="bps-mock-header">
                    <div>
                      {settings.showCompanyLogo && (
                        <img
                          src={settings.companyLogo || logoFallback}
                          alt="Store Logo"
                          style={{ height: 28, marginBottom: 4, objectFit: 'contain' }}
                        />
                      )}
                      {settings.showCompanyName && (
                        <h4 className={`bps-mock-company-name txt-${settings.companyTextSize}`}>
                          {resolvedCompanyName}
                        </h4>
                      )}
                      <div className="bps-mock-sub">
                        {settings.showAddress && settings.address && <div>{settings.address}</div>}
                        {(settings.showPhone || settings.showEmail) && (
                          <div>
                            {settings.showPhone && settings.phone ? settings.phone : ''}
                            {settings.showPhone &&
                            settings.phone &&
                            settings.showEmail &&
                            settings.email
                              ? ' · '
                              : ''}
                            {settings.showEmail && settings.email ? settings.email : ''}
                          </div>
                        )}
                        {settings.showPanVat && settings.panVat && (
                          <div>PAN/VAT: {settings.panVat}</div>
                        )}
                        {isThermalPreview
                          ? settings.thermalPrinterField1 && <div>{settings.thermalPrinterField1}</div>
                          : settings.regularPrinterField1 && <div>{settings.regularPrinterField1}</div>}
                      </div>
                    </div>

                    <div style={{ textAlign: isThermalPreview ? 'center' : 'right' }}>
                      <strong style={{ color: '#021861', fontSize: 13 }}>
                        {previewTitle.toUpperCase()}
                      </strong>
                      <div style={{ fontSize: 11, color: '#255dce', fontWeight: 700 }}>
                        #INV-2026-001
                      </div>
                      {settings.showPaymentMode && (
                        <div style={{ fontSize: 10.5, color: '#64748b' }}>Mode: CASH</div>
                      )}
                    </div>
                  </div>

                  {settings.showCustomerDetails && (
                    <div
                      style={{
                        fontSize: 11.5,
                        background: '#f8fafc',
                        padding: '6px 8px',
                        borderRadius: 6,
                        marginBottom: 8,
                      }}
                    >
                      <strong>Customer:</strong> Walk-In Buyer
                    </div>
                  )}

                  <table className="bps-mock-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th className="num">Qty</th>
                        {settings.showTaxBreakdown && <th className="num">Tax</th>}
                        <th className="num">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Wireless Mouse</td>
                        <td className="num">2</td>
                        {settings.showTaxBreakdown && <td className="num">13%</td>}
                        <td className="num">{formatCurrency(1130)}</td>
                      </tr>
                      <tr>
                        <td>USB-C Hub</td>
                        <td className="num">1</td>
                        {settings.showTaxBreakdown && <td className="num">—</td>}
                        <td className="num">{formatCurrency(350)}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div style={{ textAlign: 'right', fontWeight: 800, fontSize: 13 }}>
                    Grand Total: {formatCurrency(1480)}
                  </div>

                  <div className="bps-mock-footer">
                    {settings.showTermsAndConditions && settings.termsAndConditions && (
                      <div style={{ fontSize: 10.5, color: '#475569', whiteSpace: 'pre-line' }}>
                        <strong>Terms:</strong>
                        {'\n'}
                        {settings.termsAndConditions}
                      </div>
                    )}

                    {settings.showAuthorizedSignature && (
                      <div className="bps-mock-sigs">
                        <div className="bps-mock-sig-line">
                          {settings.changeSignature || 'Customer Signature'}
                        </div>
                        <div className="bps-mock-sig-line">
                          {settings.authorizedSignatureText || 'Authorized Signatory'}
                        </div>
                      </div>
                    )}

                    {(settings.footerDisclaimer ||
                      (isThermalPreview
                        ? settings.thermalPrinterField2
                        : settings.regularPrinterField3)) && (
                      <div
                        style={{
                          textAlign: 'center',
                          fontSize: 10,
                          color: '#64748b',
                          marginTop: 4,
                        }}
                      >
                        {isThermalPreview && settings.thermalPrinterField2
                          ? settings.thermalPrinterField2
                          : !isThermalPreview && settings.regularPrinterField3
                          ? settings.regularPrinterField3
                          : settings.footerDisclaimer}
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BillsAndPrintSelling;
