import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from '@/components/Navbar';
import { Sidebar } from '@/components/Sidebar';
import { toast } from 'react-toastify';
import { useAppSettings } from '@/context/AppSettingsContext';
import { usePermission } from '@/core/rbac/usePermission';
import { getAllOrganization, GetAllMember } from '@/features/services/organizationService';
import { getKhataBooks, getSelectedKhataBook, UserBasedAllMember } from '@/features/services/khataBookService';
import {
  SubscriptionModule,
  MultiModuleBundle,
  OrganizationSubscription,
  getSubscriptionModules,
  saveSubscriptionModules,
  getMultiModuleBundles,
  saveMultiModuleBundles,
  getSubscriptionForOrganization,
  saveOrganizationSubscription,
  getAllOrganizationSubscriptions,
  calculateSubscriptionFees,
  resetSubscriptionSystemDefaults,
} from '@/features/services/subscriptionService';
import '../styles/OrganizationSubscriptionSetting.css';

interface OrgOption {
  id: number;
  name: string;
  type?: string;
  branch?: string;
}

export const OrganizationSubscriptionSetting: React.FC = () => {
  const { formatCurrency } = useAppSettings();
  const { userRoleOrder, isSuperAdminRole } = usePermission();

  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'plan' | 'modules_pricing' | 'bundles' | 'all_orgs'>('plan');

  // Organizations list & active selection
  const [organizations, setOrganizations] = useState<OrgOption[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Master Settings State
  const [modules, setModules] = useState<SubscriptionModule[]>([]);
  const [bundles, setBundles] = useState<MultiModuleBundle[]>([]);
  const [allOrgSubs, setAllOrgSubs] = useState<Record<string, OrganizationSubscription>>({});

  // Active Organization Subscription Form State
  const [currentSub, setCurrentSub] = useState<OrganizationSubscription | null>(null);

  // Category filter for individual modules list
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  // Modal State for Adding/Editing Multi-Module Shared Bundle
  const [showBundleModal, setShowBundleModal] = useState(false);
  const [editingBundle, setEditingBundle] = useState<MultiModuleBundle | null>(null);
  const [bundleFormData, setBundleFormData] = useState({
    id: '',
    name: '',
    description: '',
    moduleIds: [] as string[],
    sharedChargeMonthly: 500,
    sharedChargeYearly: 5000,
    badge: 'Custom',
  });

  // Modal State for Editing Module Base Price
  const [editingModule, setEditingModule] = useState<SubscriptionModule | null>(null);

  // Load Initial Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const storedModules = getSubscriptionModules();
      const storedBundles = getMultiModuleBundles();
      const storedAllSubs = getAllOrganizationSubscriptions();
      setModules(storedModules);
      setBundles(storedBundles);
      setAllOrgSubs(storedAllSubs);

      // Fetch organizations
      const [allOrgsData, userMembersData, activeMember] = await Promise.all([
        getAllOrganization().catch(() => [] as GetAllMember[]),
        getKhataBooks().catch(() => [] as UserBasedAllMember[]),
        getSelectedKhataBook().catch(() => null),
      ]);

      const orgMap = new Map<number, OrgOption>();

      if (Array.isArray(allOrgsData)) {
        allOrgsData.forEach((org) => {
          if (org.id) {
            orgMap.set(org.id, {
              id: org.id,
              name: org.organizationName || `Org #${org.id}`,
              type: org.organizationType,
              branch: org.branch,
            });
          }
        });
      }

      if (Array.isArray(userMembersData)) {
        userMembersData.forEach((m) => {
          if (m.id && !orgMap.has(m.id)) {
            orgMap.set(m.id, {
              id: m.id,
              name: m.organizationName || `Member #${m.id}`,
              type: m.organizationType,
              branch: m.branch,
            });
          }
        });
      }

      const orgList = Array.from(orgMap.values());
      setOrganizations(orgList);

      // Determine initial active organization ID
      const cachedOrgId = Number(localStorage.getItem('selectedKhataBookId'));
      const initialId =
        activeMember?.id ||
        (cachedOrgId && orgMap.has(cachedOrgId) ? cachedOrgId : orgList[0]?.id || 1);

      setSelectedOrgId(initialId);
      const activeOrgName = orgMap.get(initialId)?.name || localStorage.getItem('companyName') || `Organization #${initialId}`;
      const sub = getSubscriptionForOrganization(initialId, activeOrgName);
      setCurrentSub(sub);
    } catch (err) {
      console.error('Failed to load subscription settings:', err);
      toast.error('Failed to load organization subscription settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // When selected organization changes
  const handleOrgChange = (newOrgId: number) => {
    setSelectedOrgId(newOrgId);
    const org = organizations.find((o) => o.id === newOrgId);
    const sub = getSubscriptionForOrganization(newOrgId, org?.name);
    setCurrentSub(sub);
  };

  // Real-time calculation of subscription fees
  const calculation = useMemo(() => {
    if (!currentSub) return null;
    return calculateSubscriptionFees(
      currentSub.subscribedModuleIds,
      currentSub.subscribedBundleIds,
      currentSub.billingCycle,
      currentSub.discountType,
      currentSub.discountValue,
      currentSub.taxPercent,
      modules,
      bundles
    );
  }, [currentSub, modules, bundles]);

  // Update total in currentSub when calculation changes
  useEffect(() => {
    if (calculation && currentSub && currentSub.totalAmount !== calculation.netPayableAmount) {
      setCurrentSub((prev) =>
        prev
          ? {
              ...prev,
              totalAmount: calculation.netPayableAmount,
              dueAmount: Math.max(0, calculation.netPayableAmount - prev.paidAmount),
            }
          : null
      );
    }
  }, [calculation]);

  // Toggle module subscription for active organization
  const handleToggleModule = (moduleId: string) => {
    if (!currentSub) return;
    const exists = currentSub.subscribedModuleIds.includes(moduleId);
    const updated = exists
      ? currentSub.subscribedModuleIds.filter((id) => id !== moduleId)
      : [...currentSub.subscribedModuleIds, moduleId];

    setCurrentSub({
      ...currentSub,
      subscribedModuleIds: updated,
    });
  };

  // Toggle multi-module shared charge bundle
  const handleToggleBundle = (bundle: MultiModuleBundle) => {
    if (!currentSub) return;
    const isSubscribed = currentSub.subscribedBundleIds.includes(bundle.id);

    if (isSubscribed) {
      // Deactivate bundle
      setCurrentSub({
        ...currentSub,
        subscribedBundleIds: currentSub.subscribedBundleIds.filter((id) => id !== bundle.id),
      });
      toast.info(`Removed ${bundle.name} shared bundle.`);
    } else {
      // Activate bundle & ensure all included modules are also marked subscribed
      const updatedModuleIds = Array.from(
        new Set([...currentSub.subscribedModuleIds, ...bundle.moduleIds])
      );
      setCurrentSub({
        ...currentSub,
        subscribedBundleIds: [...currentSub.subscribedBundleIds, bundle.id],
        subscribedModuleIds: updatedModuleIds,
      });
      toast.success(`Activated ${bundle.name}! All ${bundle.moduleIds.length} modules covered under shared charge.`);
    }
  };

  // Save current subscription
  const handleSaveSubscription = () => {
    if (!currentSub) return;
    setSaving(true);
    try {
      saveOrganizationSubscription(currentSub);
      setAllOrgSubs(getAllOrganizationSubscriptions());
      toast.success(`Subscription updated for ${currentSub.organizationName}!`);
    } catch (err) {
      console.error('Failed to save subscription:', err);
      toast.error('Failed to save subscription');
    } finally {
      setSaving(false);
    }
  };

  // Save module pricing updates
  const handleSaveModulePrice = (updatedMod: SubscriptionModule) => {
    const updatedList = modules.map((m) => (m.id === updatedMod.id ? updatedMod : m));
    setModules(updatedList);
    saveSubscriptionModules(updatedList);
    setEditingModule(null);
    toast.success(`Pricing updated for ${updatedMod.name}`);
  };

  // Open modal to add or edit multi-module bundle
  const handleOpenBundleModal = (bundleToEdit?: MultiModuleBundle) => {
    if (bundleToEdit) {
      setEditingBundle(bundleToEdit);
      setBundleFormData({
        id: bundleToEdit.id,
        name: bundleToEdit.name,
        description: bundleToEdit.description,
        moduleIds: [...bundleToEdit.moduleIds],
        sharedChargeMonthly: bundleToEdit.sharedChargeMonthly,
        sharedChargeYearly: bundleToEdit.sharedChargeYearly,
        badge: bundleToEdit.badge || 'Custom',
      });
    } else {
      setEditingBundle(null);
      setBundleFormData({
        id: `bundle_custom_${Date.now()}`,
        name: '',
        description: '',
        moduleIds: [],
        sharedChargeMonthly: 500,
        sharedChargeYearly: 5000,
        badge: 'Custom Bundle',
      });
    }
    setShowBundleModal(true);
  };

  // Save new or edited bundle
  const handleSaveBundleModal = () => {
    if (!bundleFormData.name.trim()) {
      toast.error('Bundle name is required');
      return;
    }
    if (bundleFormData.moduleIds.length < 2) {
      toast.error('A multi-module bundle must contain at least 2 modules sharing the charge.');
      return;
    }

    const newBundle: MultiModuleBundle = {
      id: editingBundle ? editingBundle.id : bundleFormData.id,
      name: bundleFormData.name.trim(),
      description: bundleFormData.description.trim(),
      moduleIds: bundleFormData.moduleIds,
      sharedChargeMonthly: Number(bundleFormData.sharedChargeMonthly) || 0,
      sharedChargeYearly: Number(bundleFormData.sharedChargeYearly) || 0,
      badge: bundleFormData.badge.trim() || undefined,
      isCustom: true,
    };

    let updatedList: MultiModuleBundle[];
    if (editingBundle) {
      updatedList = bundles.map((b) => (b.id === editingBundle.id ? newBundle : b));
    } else {
      updatedList = [...bundles, newBundle];
    }

    setBundles(updatedList);
    saveMultiModuleBundles(updatedList);
    setShowBundleModal(false);
    toast.success(`Saved multi-module bundle: ${newBundle.name}`);
  };

  // Delete bundle
  const handleDeleteBundle = (bundleId: string) => {
    if (window.confirm('Are you sure you want to delete this shared charge bundle?')) {
      const updated = bundles.filter((b) => b.id !== bundleId);
      setBundles(updated);
      saveMultiModuleBundles(updated);
      toast.info('Bundle removed.');
    }
  };

  // Reset all to system defaults
  const handleResetDefaults = () => {
    if (window.confirm('Reset all module prices and multi-module shared charge bundles to original system defaults?')) {
      resetSubscriptionSystemDefaults();
      setModules(getSubscriptionModules());
      setBundles(getMultiModuleBundles());
      toast.info('Subscription defaults restored.');
    }
  };

  // Filtered individual modules by category
  const filteredModules = useMemo(() => {
    if (selectedCategory === 'ALL') return modules;
    return modules.filter((m) => m.category === selectedCategory);
  }, [modules, selectedCategory]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    modules.forEach((m) => set.add(m.category));
    return ['ALL', ...Array.from(set)];
  }, [modules]);

  const selectedOrg = organizations.find((o) => o.id === selectedOrgId);

  // Restriction Guard: Only Super Admin (Role Order = 1) can access this module
  if (!isSuperAdminRole && userRoleOrder !== 1) {
    return (
      <div className="org-sub-layout-root">
        <Sidebar />
        <Navbar />
        <main className="org-sub-container" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
          <div
            style={{
              maxWidth: '520px',
              margin: '0 auto',
              background: '#ffffff',
              padding: '2.5rem',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2rem',
                margin: '0 auto 1.25rem',
              }}
            >
              <i className="bi bi-shield-lock-fill" />
            </div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
              Super Admin Access Required
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Only users with <strong>Super Admin</strong> role (Role Order = 1) can access the Organization Subscription module.
            </p>
            <button
              type="button"
              className="btn-primary-sub"
              style={{ padding: '0.6rem 1.5rem', margin: '0 auto' }}
              onClick={() => {
                window.location.href = '/dashboard';
              }}
            >
              <i className="bi bi-arrow-left me-1" /> Return to Dashboard
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="org-sub-layout-root">
      <Sidebar />
      <Navbar />

      <main className="org-sub-container">
        {/* Page Header */}
        <div className="org-sub-header">
          <div className="org-sub-title-wrap">
            <h1>
              <i className="bi bi-credit-card-2-front-fill" />
              Organization Subscription Setting
            </h1>
            <p className="org-sub-subtitle">
              Manage module-wise subscription rates, multi-module shared charge packages, and active plan billing
              {selectedOrg ? ` for ${selectedOrg.name}${selectedOrg.branch ? ` (${selectedOrg.branch})` : ''}` : ''}.
            </p>
          </div>

          <div className="org-sub-header-actions">
            {/* Organization Dropdown */}
            <div className="org-selector-box" title="Select Organization to configure">
              <label>Organization:</label>
              <select
                className="org-selector-select"
                value={selectedOrgId}
                onChange={(e) => handleOrgChange(Number(e.target.value))}
                disabled={loading}
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} {org.branch ? `(${org.branch})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn-outline-sub"
              onClick={handleResetDefaults}
              title="Reset system pricing defaults"
              disabled={loading}
            >
              <i className="bi bi-arrow-counterclockwise" /> Defaults
            </button>

            <button
              type="button"
              className="btn-primary-sub"
              onClick={handleSaveSubscription}
              disabled={saving || loading}
            >
              <i className="bi bi-check2-circle" /> {saving ? 'Saving...' : 'Save Subscription'}
            </button>
          </div>
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: '1rem', color: '#64748b' }}>
            <span className="spinner-border spinner-border-sm me-2" role="status" />
            Loading subscription data...
          </div>
        )}

        {/* Top Overview Stat Cards */}
        {currentSub && (
          <div className="org-sub-stats-grid">
            <div className="org-stat-card">
              <div className="org-stat-icon blue">
                <i className="bi bi-shield-check" />
              </div>
              <div className="org-stat-info">
                <span className="org-stat-label">Current Plan</span>
                <div className="org-stat-value">
                  {currentSub.planTier}
                  <span className={`status-pill ${currentSub.status.toLowerCase()}`}>
                    {currentSub.status}
                  </span>
                </div>
              </div>
            </div>

            <div className="org-stat-card">
              <div className="org-stat-icon green">
                <i className="bi bi-boxes" />
              </div>
              <div className="org-stat-info">
                <span className="org-stat-label">Active Modules</span>
                <div className="org-stat-value">
                  {currentSub.subscribedModuleIds.length} / {modules.length}
                </div>
              </div>
            </div>

            <div className="org-stat-card">
              <div className="org-stat-icon purple">
                <i className="bi bi-collection-fill" />
              </div>
              <div className="org-stat-info">
                <span className="org-stat-label">Shared Bundles</span>
                <div className="org-stat-value">
                  {currentSub.subscribedBundleIds.length} Active
                </div>
              </div>
            </div>

            <div className="org-stat-card">
              <div className="org-stat-icon amber">
                <i className="bi bi-cash-stack" />
              </div>
              <div className="org-stat-info">
                <span className="org-stat-label">Total Fee ({currentSub.billingCycle})</span>
                <div className="org-stat-value">
                  {formatCurrency(currentSub.totalAmount)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="org-sub-tabs">
          <button
            type="button"
            className={`org-sub-tab-btn ${activeTab === 'plan' ? 'active' : ''}`}
            onClick={() => setActiveTab('plan')}
          >
            <i className="bi bi-sliders2" />
            Plan & Module Subscription
          </button>

          <button
            type="button"
            className={`org-sub-tab-btn ${activeTab === 'bundles' ? 'active' : ''}`}
            onClick={() => setActiveTab('bundles')}
          >
            <i className="bi bi-collection-play" />
            Multi-Module Shared Bundles
            <span className="tab-pill-counter">{bundles.length}</span>
          </button>

          <button
            type="button"
            className={`org-sub-tab-btn ${activeTab === 'modules_pricing' ? 'active' : ''}`}
            onClick={() => setActiveTab('modules_pricing')}
          >
            <i className="bi bi-currency-dollar" />
            Module-Wise Price List
            <span className="tab-pill-counter">{modules.length}</span>
          </button>

          <button
            type="button"
            className={`org-sub-tab-btn ${activeTab === 'all_orgs' ? 'active' : ''}`}
            onClick={() => setActiveTab('all_orgs')}
          >
            <i className="bi bi-buildings" />
            All Organizations Overview
          </button>
        </div>

        {/* TAB 1: Plan & Module Subscription */}
        {activeTab === 'plan' && currentSub && calculation && (
          <div className="org-sub-content-grid">
            {/* Main Column */}
            <div className="org-sub-main-col">
              {/* SECTION: Multi-Module Shared Charge Bundles */}
              <div className="sub-section-card">
                <div className="sub-section-title-wrap">
                  <div>
                    <h3>
                      <i className="bi bi-stars" />
                      Multi-Module Shared Charge Bundles
                    </h3>
                    <p className="sub-section-hint">
                      Multiple modules grouped under a single shared charge instead of charging each separately.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-outline-sub"
                    style={{ fontSize: '0.78rem', padding: '0.35rem 0.75rem' }}
                    onClick={() => handleOpenBundleModal()}
                  >
                    <i className="bi bi-plus-circle" /> New Bundle
                  </button>
                </div>

                <div className="bundles-grid">
                  {bundles.map((bundle) => {
                    const isSubscribed = currentSub.subscribedBundleIds.includes(bundle.id);
                    const isYearly = currentSub.billingCycle === 'Yearly';
                    const sharedPrice = isYearly ? bundle.sharedChargeYearly : bundle.sharedChargeMonthly;

                    // Calculate original sum of modules in this bundle
                    const origSum = bundle.moduleIds.reduce((sum, mId) => {
                      const mod = modules.find((m) => m.id === mId);
                      return sum + (mod ? (isYearly ? mod.defaultYearlyCharge : mod.defaultMonthlyCharge) : 0);
                    }, 0);
                    const savings = Math.max(0, origSum - sharedPrice);

                    return (
                      <div
                        key={bundle.id}
                        className={`bundle-card ${isSubscribed ? 'subscribed' : ''}`}
                      >
                        {bundle.badge && <div className="bundle-top-badge">{bundle.badge}</div>}

                        <div className="bundle-header">
                          <h4>{bundle.name}</h4>
                          <p className="bundle-desc">{bundle.description}</p>
                        </div>

                        <div className="bundle-modules-included">
                          {bundle.moduleIds.map((mId) => {
                            const mod = modules.find((m) => m.id === mId);
                            return (
                              <span key={mId} className="module-chip">
                                <i className={`bi ${mod?.icon || 'bi-check'}`} />
                                {mod?.name || mId}
                              </span>
                            );
                          })}
                        </div>

                        <div className="bundle-pricing-wrap">
                          <div className="bundle-price-box">
                            <span className="bundle-price-label">Shared Charge:</span>
                            <div className="bundle-price-val">
                              {formatCurrency(sharedPrice)}
                              <span>/{isYearly ? 'yr' : 'mo'}</span>
                            </div>
                            {savings > 0 && (
                              <span className="bundle-savings-tag">
                                Save {formatCurrency(savings)} (vs. separate)
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            className="bundle-action-btn"
                            onClick={() => handleToggleBundle(bundle)}
                          >
                            {isSubscribed ? (
                              <>
                                <i className="bi bi-check-circle-fill me-1" /> Active
                              </>
                            ) : (
                              <>
                                <i className="bi bi-plus me-1" /> Add Bundle
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION: Individual Modules Selection */}
              <div className="sub-section-card">
                <div className="sub-section-title-wrap">
                  <div>
                    <h3>
                      <i className="bi bi-grid-fill" />
                      Module-Wise Selection & Status
                    </h3>
                    <p className="sub-section-hint">
                      Select specific individual modules. Modules covered by an active bundle are charged under the shared bundle price.
                    </p>
                  </div>

                  {/* Category Filter Pills */}
                  <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`notif-tab ${selectedCategory === cat ? 'active' : ''}`}
                        style={{ fontSize: '0.74rem', padding: '4px 8px' }}
                        onClick={() => setSelectedCategory(cat)}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="modules-selection-grid">
                  {filteredModules.map((mod) => {
                    const isSelected = currentSub.subscribedModuleIds.includes(mod.id);
                    const isCovered = calculation.coveredByBundleModuleIds.includes(mod.id);
                    const isYearly = currentSub.billingCycle === 'Yearly';
                    const charge = isYearly ? mod.defaultYearlyCharge : mod.defaultMonthlyCharge;

                    return (
                      <div
                        key={mod.id}
                        className={`module-card-item ${isSelected ? 'selected' : ''} ${
                          isCovered ? 'covered-by-bundle' : ''
                        }`}
                      >
                        <div>
                          <div className="module-card-top">
                            <div className="module-info-left">
                              <div className="module-avatar-icon">
                                <i className={`bi ${mod.icon}`} />
                              </div>
                              <div>
                                <h5 className="module-title-h5">{mod.name}</h5>
                                <span className="module-category-pill">{mod.category}</span>
                              </div>
                            </div>

                            <label className="switch-wrap" title={isCovered ? 'Covered by shared bundle' : 'Toggle module'}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleModule(mod.id)}
                              />
                              <span className="switch-slider" />
                            </label>
                          </div>

                          <p className="module-card-desc">{mod.description}</p>
                        </div>

                        <div className="module-card-footer">
                          {isCovered ? (
                            <span className="covered-bundle-badge">
                              <i className="bi bi-link-45deg" /> Shared Bundle
                            </span>
                          ) : (
                            <span className="module-charge-rate">
                              {formatCurrency(charge)}
                              <small style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                /{isYearly ? 'yr' : 'mo'}
                              </small>
                            </span>
                          )}

                          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: isSelected ? '#16a34a' : '#94a3b8' }}>
                            {isSelected ? 'Enabled' : 'Disabled'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Side Column: Checkout / Invoice & Settings */}
            <div className="org-sub-side-col">
              {/* Plan Configuration Card */}
              <div className="sub-section-card">
                <div className="checkout-header">
                  <h4>Subscription Terms</h4>
                  <p className="sub-section-hint">Plan validity & billing cycle</p>
                </div>

                <div className="sub-form-group">
                  <label>Plan Tier</label>
                  <select
                    className="sub-form-select"
                    value={currentSub.planTier}
                    onChange={(e) =>
                      setCurrentSub({
                        ...currentSub,
                        planTier: e.target.value as OrganizationSubscription['planTier'],
                      })
                    }
                  >
                    <option value="Starter">Starter Plan</option>
                    <option value="Professional">Professional Plan</option>
                    <option value="Enterprise">Enterprise Plan</option>
                    <option value="Custom">Custom Plan</option>
                  </select>
                </div>

                <div className="sub-form-group">
                  <label>Billing Cycle</label>
                  <select
                    className="sub-form-select"
                    value={currentSub.billingCycle}
                    onChange={(e) =>
                      setCurrentSub({
                        ...currentSub,
                        billingCycle: e.target.value as OrganizationSubscription['billingCycle'],
                      })
                    }
                  >
                    <option value="Monthly">Monthly (1 Month)</option>
                    <option value="Quarterly">Quarterly (3 Months)</option>
                    <option value="Half-Yearly">Half-Yearly (6 Months)</option>
                    <option value="Yearly">Yearly (12 Months - Best Value)</option>
                  </select>
                </div>

                <div className="sub-form-group">
                  <label>Subscription Status</label>
                  <select
                    className="sub-form-select"
                    value={currentSub.status}
                    onChange={(e) =>
                      setCurrentSub({
                        ...currentSub,
                        status: e.target.value as OrganizationSubscription['status'],
                      })
                    }
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TRIAL">TRIAL</option>
                    <option value="GRACE_PERIOD">GRACE PERIOD</option>
                    <option value="EXPIRED">EXPIRED</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <div className="sub-form-group">
                    <label>Start Date</label>
                    <input
                      type="date"
                      className="sub-form-input"
                      value={currentSub.startDate}
                      onChange={(e) => setCurrentSub({ ...currentSub, startDate: e.target.value })}
                    />
                  </div>
                  <div className="sub-form-group">
                    <label>End Date</label>
                    <input
                      type="date"
                      className="sub-form-input"
                      value={currentSub.endDate}
                      onChange={(e) => setCurrentSub({ ...currentSub, endDate: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#334155' }}>
                    Auto-Renew Plan
                  </span>
                  <label className="switch-wrap">
                    <input
                      type="checkbox"
                      checked={currentSub.autoRenew}
                      onChange={(e) => setCurrentSub({ ...currentSub, autoRenew: e.target.checked })}
                    />
                    <span className="switch-slider" />
                  </label>
                </div>
              </div>

              {/* Checkout Calculation Breakdown Card */}
              <div className="checkout-summary-card">
                <div className="checkout-header">
                  <h4>Payment Charge Summary</h4>
                  <p className="sub-section-hint">Calculated based on module & shared bundle rates</p>
                </div>

                {/* Shared Bundles Breakdown */}
                {calculation.bundleCharges.length > 0 && (
                  <div style={{ marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px dashed #e2e8f0' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                      Shared Bundle Charges ({calculation.bundleCharges.length})
                    </div>
                    {calculation.bundleCharges.map((bc) => (
                      <div key={bc.bundleId} className="calc-line-item">
                        <span>{bc.bundleName}</span>
                        <span>{formatCurrency(bc.sharedCharge)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Individual Modules Breakdown */}
                {calculation.individualModuleCharges.length > 0 && (
                  <div style={{ marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px dashed #e2e8f0' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', marginBottom: '0.35rem' }}>
                      Individual Modules ({calculation.individualModuleCharges.length})
                    </div>
                    {calculation.individualModuleCharges.map((mc) => (
                      <div key={mc.moduleId} className="calc-line-item">
                        <span>{mc.moduleName}</span>
                        <span>{formatCurrency(mc.charge)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Gross Amount */}
                <div className="calc-line-item">
                  <span>Gross Total</span>
                  <span>{formatCurrency(calculation.grossAmount)}</span>
                </div>

                {/* Bundle Savings Highlight */}
                {calculation.totalSavings > 0 && (
                  <div className="calc-line-item savings">
                    <span>
                      <i className="bi bi-gift-fill me-1" />
                      Shared Bundle Savings
                    </span>
                    <span>-{formatCurrency(calculation.totalSavings)}</span>
                  </div>
                )}

                {/* Discount Setting */}
                <div style={{ margin: '0.6rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', minWidth: '65px' }}>
                    Discount:
                  </label>
                  <select
                    className="sub-form-select"
                    style={{ width: '85px', padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                    value={currentSub.discountType}
                    onChange={(e) =>
                      setCurrentSub({
                        ...currentSub,
                        discountType: e.target.value as 'PERCENT' | 'FLAT',
                      })
                    }
                  >
                    <option value="PERCENT">% Off</option>
                    <option value="FLAT">Flat Rs.</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    className="sub-form-input"
                    style={{ padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                    value={currentSub.discountValue}
                    onChange={(e) =>
                      setCurrentSub({
                        ...currentSub,
                        discountValue: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </div>

                {/* Tax / VAT */}
                <div style={{ margin: '0.6rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', minWidth: '65px' }}>
                    VAT / Tax (%):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="sub-form-input"
                    style={{ padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                    value={currentSub.taxPercent}
                    onChange={(e) =>
                      setCurrentSub({
                        ...currentSub,
                        taxPercent: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </div>

                {/* Net Total Payable */}
                <div className="calc-line-item total">
                  <span>Net Payable Amount</span>
                  <span style={{ color: '#2563eb' }}>
                    {formatCurrency(calculation.netPayableAmount)}
                  </span>
                </div>

                {/* Payment Details */}
                <div style={{ marginTop: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '0.75rem' }}>
                  <div className="sub-form-group">
                    <label>Payment Mode</label>
                    <select
                      className="sub-form-select"
                      value={currentSub.paymentMode}
                      onChange={(e) =>
                        setCurrentSub({
                          ...currentSub,
                          paymentMode: e.target.value as OrganizationSubscription['paymentMode'],
                        })
                      }
                    >
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cash">Cash</option>
                      <option value="Online / QR">Online / QR</option>
                      <option value="eSewa">eSewa</option>
                      <option value="Khalti">Khalti</option>
                      <option value="Cheque">Cheque</option>
                    </select>
                  </div>

                  <div className="sub-form-group">
                    <label>Payment Status</label>
                    <select
                      className="sub-form-select"
                      value={currentSub.paymentStatus}
                      onChange={(e) =>
                        setCurrentSub({
                          ...currentSub,
                          paymentStatus: e.target.value as OrganizationSubscription['paymentStatus'],
                        })
                      }
                    >
                      <option value="PAID">PAID</option>
                      <option value="PENDING">PENDING</option>
                      <option value="PARTIAL">PARTIAL</option>
                      <option value="OVERDUE">OVERDUE</option>
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <div className="sub-form-group">
                      <label>Paid Amount</label>
                      <input
                        type="number"
                        min="0"
                        className="sub-form-input"
                        value={currentSub.paidAmount}
                        onChange={(e) => {
                          const paid = Number(e.target.value) || 0;
                          setCurrentSub({
                            ...currentSub,
                            paidAmount: paid,
                            dueAmount: Math.max(0, currentSub.totalAmount - paid),
                          });
                        }}
                      />
                    </div>
                    <div className="sub-form-group">
                      <label>Due Balance</label>
                      <input
                        type="number"
                        readOnly
                        className="sub-form-input"
                        style={{ background: '#f8fafc', color: currentSub.dueAmount > 0 ? '#dc2626' : '#16a34a', fontWeight: 700 }}
                        value={currentSub.dueAmount}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-primary-sub"
                    style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem', padding: '0.65rem' }}
                    onClick={handleSaveSubscription}
                    disabled={saving}
                  >
                    <i className="bi bi-save" /> {saving ? 'Saving...' : 'Save & Activate Plan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Multi-Module Shared Bundles Manager */}
        {activeTab === 'bundles' && (
          <div className="sub-section-card">
            <div className="sub-section-title-wrap">
              <div>
                <h3>
                  <i className="bi bi-collection-fill" />
                  Multi-Module Shared Charge Bundles
                </h3>
                <p className="sub-section-hint">
                  Configure packages where multiple modules are bundled together under a unified shared price.
                </p>
              </div>

              <button
                type="button"
                className="btn-primary-sub"
                onClick={() => handleOpenBundleModal()}
              >
                <i className="bi bi-plus-lg" /> Create New Shared Bundle
              </button>
            </div>

            <div className="sub-table-responsive">
              <table className="sub-table">
                <thead>
                  <tr>
                    <th>Bundle Name</th>
                    <th>Included Modules (Shared Charge)</th>
                    <th>Shared Monthly</th>
                    <th>Shared Yearly</th>
                    <th>Badge / Tag</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bundles.map((bundle) => (
                    <tr key={bundle.id}>
                      <td>
                        <strong>{bundle.name}</strong>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{bundle.description}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {bundle.moduleIds.map((mId) => {
                            const mod = modules.find((m) => m.id === mId);
                            return (
                              <span key={mId} className="module-chip">
                                {mod?.name || mId}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td>
                        <strong>{formatCurrency(bundle.sharedChargeMonthly)}</strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}> / mo</span>
                      </td>
                      <td>
                        <strong>{formatCurrency(bundle.sharedChargeYearly)}</strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}> / yr</span>
                      </td>
                      <td>
                        {bundle.badge ? (
                          <span className="status-pill active">{bundle.badge}</span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>
                      <td>
                        <span className={`status-pill ${bundle.isCustom ? 'trial' : 'active'}`}>
                          {bundle.isCustom ? 'Custom' : 'System Default'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-outline-sub"
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.76rem', marginRight: '0.4rem' }}
                          onClick={() => handleOpenBundleModal(bundle)}
                          title="Edit shared bundle"
                        >
                          <i className="bi bi-pencil" /> Edit
                        </button>
                        {bundle.isCustom && (
                          <button
                            type="button"
                            className="btn-outline-sub"
                            style={{ padding: '0.3rem 0.6rem', fontSize: '0.76rem', color: '#dc2626' }}
                            onClick={() => handleDeleteBundle(bundle.id)}
                            title="Delete bundle"
                          >
                            <i className="bi bi-trash" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Module-Wise Price List Manager */}
        {activeTab === 'modules_pricing' && (
          <div className="sub-section-card">
            <div className="sub-section-title-wrap">
              <div>
                <h3>
                  <i className="bi bi-tag-fill" />
                  Module-Wise Individual Price List
                </h3>
                <p className="sub-section-hint">
                  Set the base monthly and yearly payment charge for each individual module.
                </p>
              </div>

              <button
                type="button"
                className="btn-outline-sub"
                onClick={handleResetDefaults}
              >
                <i className="bi bi-arrow-counterclockwise" /> Reset Default Rates
              </button>
            </div>

            <div className="sub-table-responsive">
              <table className="sub-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Category</th>
                    <th>Monthly Rate</th>
                    <th>Yearly Rate</th>
                    <th>Subscribable</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {modules.map((mod) => (
                    <tr key={mod.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <div className="module-avatar-icon">
                            <i className={`bi ${mod.icon}`} />
                          </div>
                          <div>
                            <strong>{mod.name}</strong>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{mod.description}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="module-chip">{mod.category}</span>
                      </td>
                      <td>
                        <strong>{formatCurrency(mod.defaultMonthlyCharge)}</strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}> / month</span>
                      </td>
                      <td>
                        <strong>{formatCurrency(mod.defaultYearlyCharge)}</strong>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}> / year</span>
                      </td>
                      <td>
                        <label className="switch-wrap">
                          <input
                            type="checkbox"
                            checked={mod.isEnabled}
                            onChange={(e) => {
                              const updated = modules.map((m) =>
                                m.id === mod.id ? { ...m, isEnabled: e.target.checked } : m
                              );
                              setModules(updated);
                              saveSubscriptionModules(updated);
                            }}
                          />
                          <span className="switch-slider" />
                        </label>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-outline-sub"
                          style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
                          onClick={() => setEditingModule({ ...mod })}
                        >
                          <i className="bi bi-pencil" /> Edit Rate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: All Organizations Overview */}
        {activeTab === 'all_orgs' && (
          <div className="sub-section-card">
            <div className="sub-section-title-wrap">
              <div>
                <h3>
                  <i className="bi bi-buildings-fill" />
                  All Organizations Subscription Status
                </h3>
                <p className="sub-section-hint">
                  Overview of all registered member stores, subscribed modules, and billing status.
                </p>
              </div>
            </div>

            <div className="sub-table-responsive">
              <table className="sub-table">
                <thead>
                  <tr>
                    <th>Organization / Branch</th>
                    <th>Plan Tier</th>
                    <th>Cycle</th>
                    <th>Modules & Bundles</th>
                    <th>Total Charge</th>
                    <th>Status</th>
                    <th>Valid Till</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {organizations.map((org) => {
                    const sub = allOrgSubs[String(org.id)] || getSubscriptionForOrganization(org.id, org.name);
                    return (
                      <tr key={org.id}>
                        <td>
                          <strong>{org.name}</strong>
                          {org.branch && (
                            <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                              Branch: {org.branch} {org.type ? `• ${org.type}` : ''}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="status-pill active">{sub.planTier}</span>
                        </td>
                        <td>{sub.billingCycle}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <span className="module-chip">
                              {sub.subscribedModuleIds.length} Modules
                            </span>
                            {sub.subscribedBundleIds.length > 0 && (
                              <span className="status-pill trial">
                                {sub.subscribedBundleIds.length} Bundles
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <strong>{formatCurrency(sub.totalAmount)}</strong>
                        </td>
                        <td>
                          <span className={`status-pill ${sub.status.toLowerCase()}`}>
                            {sub.status}
                          </span>
                        </td>
                        <td>{sub.endDate || '-'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn-primary-sub"
                            style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                            onClick={() => {
                              setSelectedOrgId(org.id);
                              setCurrentSub(sub);
                              setActiveTab('plan');
                            }}
                          >
                            <i className="bi bi-sliders2 me-1" /> Configure
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* MODAL: Create / Edit Multi-Module Shared Charge Bundle */}
      {showBundleModal && (
        <div className="sub-modal-backdrop" onClick={() => setShowBundleModal(false)}>
          <div className="sub-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="sub-modal-header">
              <h3>
                <i className="bi bi-collection-play me-2" />
                {editingBundle ? 'Edit Multi-Module Shared Bundle' : 'New Multi-Module Shared Charge Bundle'}
              </h3>
              <button
                type="button"
                className="sub-modal-close-btn"
                onClick={() => setShowBundleModal(false)}
              >
                &times;
              </button>
            </div>

            <div className="sub-modal-body">
              <div className="sub-form-group">
                <label>Bundle Name *</label>
                <input
                  type="text"
                  className="sub-form-input"
                  placeholder="e.g., Retail Billing & Stock Pack"
                  value={bundleFormData.name}
                  onChange={(e) => setBundleFormData({ ...bundleFormData, name: e.target.value })}
                />
              </div>

              <div className="sub-form-group">
                <label>Description</label>
                <input
                  type="text"
                  className="sub-form-input"
                  placeholder="Brief description of included capabilities"
                  value={bundleFormData.description}
                  onChange={(e) => setBundleFormData({ ...bundleFormData, description: e.target.value })}
                />
              </div>

              <div className="sub-form-group">
                <label>Select Modules Sharing This Charge (Pick at least 2) *</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.4rem', maxHeight: '180px', overflowY: 'auto', border: '1px solid #e2e8f0', padding: '0.5rem', borderRadius: '6px' }}>
                  {modules.map((m) => {
                    const isChecked = bundleFormData.moduleIds.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          padding: '3px 6px',
                          borderRadius: '4px',
                          background: isChecked ? '#eff6ff' : 'transparent',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setBundleFormData({
                                ...bundleFormData,
                                moduleIds: [...bundleFormData.moduleIds, m.id],
                              });
                            } else {
                              setBundleFormData({
                                ...bundleFormData,
                                moduleIds: bundleFormData.moduleIds.filter((id) => id !== m.id),
                              });
                            }
                          }}
                        />
                        <span>{m.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="sub-form-group">
                  <label>Shared Charge (Monthly) *</label>
                  <input
                    type="number"
                    min="0"
                    className="sub-form-input"
                    value={bundleFormData.sharedChargeMonthly}
                    onChange={(e) =>
                      setBundleFormData({
                        ...bundleFormData,
                        sharedChargeMonthly: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <div className="sub-form-group">
                  <label>Shared Charge (Yearly) *</label>
                  <input
                    type="number"
                    min="0"
                    className="sub-form-input"
                    value={bundleFormData.sharedChargeYearly}
                    onChange={(e) =>
                      setBundleFormData({
                        ...bundleFormData,
                        sharedChargeYearly: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>

              <div className="sub-form-group">
                <label>Badge Label (Optional)</label>
                <input
                  type="text"
                  className="sub-form-input"
                  placeholder="e.g., Best Value, Popular, Special Offer"
                  value={bundleFormData.badge}
                  onChange={(e) => setBundleFormData({ ...bundleFormData, badge: e.target.value })}
                />
              </div>
            </div>

            <div className="sub-modal-footer">
              <button
                type="button"
                className="btn-outline-sub"
                onClick={() => setShowBundleModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary-sub"
                onClick={handleSaveBundleModal}
              >
                Save Shared Bundle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Edit Individual Module Price */}
      {editingModule && (
        <div className="sub-modal-backdrop" onClick={() => setEditingModule(null)}>
          <div className="sub-modal-box" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <div className="sub-modal-header">
              <h3>Edit Module Pricing: {editingModule.name}</h3>
              <button
                type="button"
                className="sub-modal-close-btn"
                onClick={() => setEditingModule(null)}
              >
                &times;
              </button>
            </div>

            <div className="sub-modal-body">
              <div className="sub-form-group">
                <label>Monthly Charge Rate (Rs.)</label>
                <input
                  type="number"
                  min="0"
                  className="sub-form-input"
                  value={editingModule.defaultMonthlyCharge}
                  onChange={(e) =>
                    setEditingModule({
                      ...editingModule,
                      defaultMonthlyCharge: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>

              <div className="sub-form-group">
                <label>Yearly Charge Rate (Rs.)</label>
                <input
                  type="number"
                  min="0"
                  className="sub-form-input"
                  value={editingModule.defaultYearlyCharge}
                  onChange={(e) =>
                    setEditingModule({
                      ...editingModule,
                      defaultYearlyCharge: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>

              <div className="sub-form-group">
                <label>Description</label>
                <input
                  type="text"
                  className="sub-form-input"
                  value={editingModule.description}
                  onChange={(e) =>
                    setEditingModule({
                      ...editingModule,
                      description: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            <div className="sub-modal-footer">
              <button
                type="button"
                className="btn-outline-sub"
                onClick={() => setEditingModule(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary-sub"
                onClick={() => handleSaveModulePrice(editingModule)}
              >
                Update Price
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganizationSubscriptionSetting;
