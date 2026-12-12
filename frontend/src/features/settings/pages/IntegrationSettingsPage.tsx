import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  FormCheck,
  FormAlert,
  FormButton,
  FormActions,
  fieldClass,
} from '@/components/form/FormPage';
import ConfirmationModal from '@/components/ConfirmationModal';
import { usePermission } from '@/core/rbac/usePermission';
import { getRelativeTime } from '@/utils/relativeTime';
import {
  ApiAuthType,
  IntegrationCategory,
  IntegrationConfig,
  SaveIntegrationConfigPayload,
  TestIntegrationConfigResult,
  createIntegrationConfig,
  deleteIntegrationConfig,
  fetchIntegrationConfigs,
  setDefaultIntegration,
  testIntegrationConfig,
  toggleIntegrationActive,
  updateIntegrationConfig,
} from '@/features/services/integrationSettingService';
import '@/styles/IntegrationSettings.css';

interface ConfigFormState {
  name: string;
  provider: string;
  endpointUrl: string;
  authType: ApiAuthType;
  apiKey: string;
  apiSecret: string;
  token: string;
  username: string;
  password: string;
  senderId: string;
  replyTo: string;
  smtpHost: string;
  smtpPort: string;
  useTls: boolean;
  httpMethod: string;
  headersJson: string;
  testTarget: string;
  sampleMessage: string;
  isActive: boolean;
  isDefault: boolean;
  notes: string;
}

const TAB_INFO: Record<
  IntegrationCategory,
  {
    label: string;
    icon: string;
    bannerTitle: string;
    bannerSubtitle: string;
    addLabel: string;
    emptyTitle: string;
  }
> = {
  API: {
    label: 'API Settings',
    icon: 'bi-key-fill',
    bannerTitle: 'Third-Party API Credentials',
    bannerSubtitle:
      'Configure any external API with keys, secrets, bearer tokens, basic authentication credentials, and custom headers.',
    addLabel: 'Add API Config',
    emptyTitle: 'No API Configurations Found',
  },
  SMS: {
    label: 'SMS Settings',
    icon: 'bi-chat-dots-fill',
    bannerTitle: 'SMS Gateway Configurations',
    bannerSubtitle:
      'Manage SMS partners with sender/form ID, auth token, gateway API URL, and test SMS delivery.',
    addLabel: 'Add SMS Gateway',
    emptyTitle: 'No SMS Gateways Configured',
  },
  GMAIL: {
    label: 'Gmail Notification',
    icon: 'bi-envelope-at-fill',
    bannerTitle: 'Gmail Notification Senders',
    bannerSubtitle:
      'Configure your own Gmail address and App Password credentials for sending system and user email notifications.',
    addLabel: 'Add Gmail Sender',
    emptyTitle: 'No Gmail Senders Configured',
  },
};

const createEmptyForm = (category: IntegrationCategory): ConfigFormState => ({
  name: '',
  provider: category === 'GMAIL' ? 'Gmail SMTP' : category === 'SMS' ? '' : 'REST API',
  endpointUrl: '',
  authType: category === 'API' ? 'API_KEY' : category === 'SMS' ? 'BEARER_TOKEN' : 'BASIC_AUTH',
  apiKey: '',
  apiSecret: '',
  token: '',
  username: '',
  password: '',
  senderId: '',
  replyTo: '',
  smtpHost: 'smtp.gmail.com',
  smtpPort: '587',
  useTls: true,
  httpMethod: category === 'SMS' ? 'POST' : 'GET',
  headersJson: '',
  testTarget: '',
  sampleMessage: '',
  isActive: true,
  isDefault: false,
  notes: '',
});

const toFormState = (cfg: IntegrationConfig): ConfigFormState => ({
  name: cfg.name || '',
  provider: cfg.provider || '',
  endpointUrl: cfg.endpointUrl || '',
  authType: (cfg.authType as ApiAuthType) || 'API_KEY',
  apiKey: '',
  apiSecret: '',
  token: '',
  username: cfg.username || '',
  password: '',
  senderId: cfg.senderId || '',
  replyTo: cfg.replyTo || '',
  smtpHost: cfg.smtpHost || 'smtp.gmail.com',
  smtpPort: cfg.smtpPort ? String(cfg.smtpPort) : '587',
  useTls: cfg.useTls !== false,
  httpMethod: cfg.httpMethod || (cfg.category === 'SMS' ? 'POST' : 'GET'),
  headersJson: cfg.headersJson || '',
  testTarget: cfg.testTarget || '',
  sampleMessage: cfg.sampleMessage || '',
  isActive: cfg.isActive !== false,
  isDefault: Boolean(cfg.isDefault),
  notes: cfg.notes || '',
});

const AUTH_LABELS: Record<string, string> = {
  API_KEY: 'API Key / Secret',
  BEARER_TOKEN: 'Bearer Token',
  BASIC_AUTH: 'User & Password',
  OAUTH2: 'OAuth 2.0 Client',
  CUSTOM_HEADERS: 'Custom Headers',
  NONE: 'No Auth',
};

export const IntegrationSettingsPage: React.FC = () => {
  const { hasPermission, hasModule, isSuperAdmin } = usePermission();

  const canCreate = isSuperAdmin || hasPermission('integrationSettings:create') || hasModule('integrationSettings');
  const canEdit = isSuperAdmin || hasPermission('integrationSettings:update') || hasModule('integrationSettings');
  const canDelete = isSuperAdmin || hasPermission('integrationSettings:delete') || hasModule('integrationSettings');
  const canTest = isSuperAdmin || hasPermission('integrationSettings:test') || canEdit || canCreate;

  const [activeTab, setActiveTab] = useState<IntegrationCategory>('API');
  const [configs, setConfigs] = useState<IntegrationConfig[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'default'>('all');

  // View Modal
  const [viewingConfig, setViewingConfig] = useState<IntegrationConfig | null>(null);
  const [viewTestResult, setViewTestResult] = useState<TestIntegrationConfigResult | null>(null);
  const [testingView, setTestingView] = useState<boolean>(false);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingConfig, setEditingConfig] = useState<IntegrationConfig | null>(null);
  const [form, setForm] = useState<ConfigFormState>(() => createEmptyForm('API'));
  const [modalError, setModalError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [testingForm, setTestingForm] = useState<boolean>(false);
  const [formTestResult, setFormTestResult] = useState<TestIntegrationConfigResult | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  // Delete Modal
  const [deletingConfig, setDeletingConfig] = useState<IntegrationConfig | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchIntegrationConfigs();
      setConfigs(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load integration configurations';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfigs();
  }, [loadConfigs]);

  const countsByCategory = useMemo(() => {
    const counts: Record<IntegrationCategory, number> = { API: 0, SMS: 0, GMAIL: 0 };
    configs.forEach((c) => {
      if (c.category in counts) counts[c.category]++;
    });
    return counts;
  }, [configs]);

  const tabConfigs = useMemo(
    () => configs.filter((c) => c.category === activeTab),
    [activeTab, configs]
  );

  const stats = useMemo(() => {
    const total = tabConfigs.length;
    const active = tabConfigs.filter((c) => c.isActive).length;
    const defaultCfg = tabConfigs.find((c) => c.isDefault);
    return {
      total,
      active,
      inactive: total - active,
      defaultName: defaultCfg?.name || 'None',
    };
  }, [tabConfigs]);

  const filteredConfigs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tabConfigs.filter((c) => {
      if (statusFilter === 'active' && !c.isActive) return false;
      if (statusFilter === 'inactive' && c.isActive) return false;
      if (statusFilter === 'default' && !c.isDefault) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.provider || '').toLowerCase().includes(q) ||
        (c.endpointUrl || '').toLowerCase().includes(q) ||
        (c.username || '').toLowerCase().includes(q) ||
        (c.senderId || '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, statusFilter, tabConfigs]);

  const toggleSecretVisibility = (key: string) => {
    setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleOpenAdd = () => {
    setEditingConfig(null);
    setForm(createEmptyForm(activeTab));
    setModalError('');
    setFormTestResult(null);
    setShowSecrets({});
    setModalOpen(true);
  };

  const handleOpenEdit = (cfg: IntegrationConfig) => {
    setEditingConfig(cfg);
    setForm(toFormState(cfg));
    setModalError('');
    setFormTestResult(null);
    setShowSecrets({});
    setModalOpen(true);
  };

  const handleOpenView = (cfg: IntegrationConfig) => {
    setViewTestResult(null);
    setViewingConfig(cfg);
  };

  const buildSavePayload = (): SaveIntegrationConfigPayload => ({
    id: editingConfig?.id ?? null,
    category: editingConfig?.category || activeTab,
    name: form.name.trim(),
    provider: form.provider.trim() || undefined,
    endpointUrl: form.endpointUrl.trim() || undefined,
    authType: form.authType,
    apiKey: form.apiKey.trim() || undefined,
    apiSecret: form.apiSecret.trim() || undefined,
    token: form.token.trim() || undefined,
    username: form.username.trim() || undefined,
    password: form.password.trim() || undefined,
    senderId: form.senderId.trim() || undefined,
    replyTo: form.replyTo.trim() || undefined,
    smtpHost: form.smtpHost.trim() || undefined,
    smtpPort: form.smtpPort ? Number(form.smtpPort) : undefined,
    useTls: form.useTls,
    httpMethod: form.httpMethod || undefined,
    headersJson: form.headersJson.trim() || undefined,
    testTarget: form.testTarget.trim() || undefined,
    sampleMessage: form.sampleMessage.trim() || undefined,
    isActive: form.isActive,
    isDefault: form.isDefault,
    notes: form.notes.trim() || undefined,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const cat = editingConfig?.category || activeTab;

    if (!form.name.trim()) {
      setModalError(
        cat === 'SMS'
          ? 'SMS Partner Name is required.'
          : cat === 'GMAIL'
          ? 'Sender Configuration Name is required.'
          : 'API Configuration Name is required.'
      );
      return;
    }

    if (cat === 'SMS') {
      if (!form.senderId.trim()) {
        setModalError('Form / Sender ID is required for SMS Settings.');
        return;
      }
      if (!form.endpointUrl.trim()) {
        setModalError('SMS API URL is required.');
        return;
      }
      if (!editingConfig && !form.token.trim()) {
        setModalError('Auth Token is required for new SMS Gateway.');
        return;
      }
    }

    if (cat === 'GMAIL') {
      if (!form.username.trim()) {
        setModalError('Gmail address is required.');
        return;
      }
      if (!editingConfig && !form.password.trim()) {
        setModalError('Gmail App Password is required.');
        return;
      }
    }

    if (cat === 'API' && !form.endpointUrl.trim()) {
      setModalError('API Endpoint URL is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = buildSavePayload();
      if (editingConfig) {
        await updateIntegrationConfig(editingConfig.id, payload);
        toast.success(`${TAB_INFO[cat].label} configuration updated`);
      } else {
        await createIntegrationConfig(payload);
        toast.success(`${TAB_INFO[cat].label} configuration created`);
      }
      setModalOpen(false);
      await loadConfigs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration';
      setModalError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTestFromForm = async () => {
    setTestingForm(true);
    setFormTestResult(null);
    setModalError('');
    try {
      const cat = editingConfig?.category || activeTab;
      const result = await testIntegrationConfig({
        id: editingConfig?.id ?? null,
        category: cat,
        provider: form.provider.trim() || undefined,
        endpointUrl: form.endpointUrl.trim() || undefined,
        authType: form.authType,
        apiKey: form.apiKey.trim() || undefined,
        apiSecret: form.apiSecret.trim() || undefined,
        token: form.token.trim() || undefined,
        username: form.username.trim() || undefined,
        password: form.password.trim() || undefined,
        senderId: form.senderId.trim() || undefined,
        replyTo: form.replyTo.trim() || undefined,
        smtpHost: form.smtpHost.trim() || undefined,
        smtpPort: form.smtpPort ? Number(form.smtpPort) : undefined,
        useTls: form.useTls,
        httpMethod: form.httpMethod || undefined,
        headersJson: form.headersJson.trim() || undefined,
        testTarget: form.testTarget.trim() || undefined,
        sampleMessage: form.sampleMessage.trim() || undefined,
      });
      setFormTestResult(result);
      if (result.success) toast.success(result.message);
      else toast.error(result.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Test failed';
      setFormTestResult({ success: false, message: msg });
      toast.error(msg);
    } finally {
      setTestingForm(false);
    }
  };

  const handleTestFromView = async (cfg: IntegrationConfig) => {
    setTestingView(true);
    setViewTestResult(null);
    try {
      const res = await testIntegrationConfig({
        id: cfg.id,
        category: cfg.category,
      });
      setViewTestResult(res);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Test failed';
      setViewTestResult({ success: false, message: msg });
      toast.error(msg);
    } finally {
      setTestingView(false);
    }
  };

  const handleToggleActive = async (cfg: IntegrationConfig) => {
    try {
      const updated = await toggleIntegrationActive(cfg.id);
      toast.success(updated.isActive ? `${cfg.name} activated` : `${cfg.name} deactivated`);
      setViewingConfig(updated);
      await loadConfigs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to toggle status');
    }
  };

  const handleSetDefault = async (cfg: IntegrationConfig) => {
    try {
      const updated = await setDefaultIntegration(cfg.id);
      toast.success(`${cfg.name} set as default ${TAB_INFO[cfg.category].label}`);
      setViewingConfig(updated);
      await loadConfigs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to set default');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingConfig) return;
    setDeleting(true);
    try {
      await deleteIntegrationConfig(deletingConfig.id);
      toast.success(`"${deletingConfig.name}" deleted`);
      setDeletingConfig(null);
      setViewingConfig(null);
      await loadConfigs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete configuration');
    } finally {
      setDeleting(false);
    }
  };

  const tabMeta = TAB_INFO[activeTab];
  const activeModalCategory = editingConfig?.category || activeTab;

  return (
    <ListPageLayout>
      {/* Top 3 Category Tabs */}
      <div className="int-tabs-bar" role="tablist" aria-label="Integration Setting Sections">
        {(['API', 'SMS', 'GMAIL'] as IntegrationCategory[]).map((tab) => {
          const info = TAB_INFO[tab];
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`int-tab-btn ${activeTab === tab ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(tab);
                setSearchQuery('');
                setStatusFilter('all');
              }}
            >
              <i className={`bi ${info.icon}`} />
              <span>{info.label}</span>
              <span className="int-tab-count">{countsByCategory[tab]}</span>
            </button>
          );
        })}
      </div>

      {/* Section Guidance Banner */}
      <div className="int-banner">
        <div>
          <h2 className="int-banner-title">
            <i className={`bi ${tabMeta.icon} text-primary`} />
            {tabMeta.bannerTitle}
          </h2>
          <p className="int-banner-sub">{tabMeta.bannerSubtitle}</p>
        </div>
      </div>

      <ListToolbar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={
          activeTab === 'SMS'
            ? 'Search partner name, sender/form, URL...'
            : activeTab === 'GMAIL'
            ? 'Search label, Gmail address, sender name...'
            : 'Search API name, provider, URL, username...'
        }
        selects={[
          {
            kind: 'filter',
            value: statusFilter,
            onChange: (v) => setStatusFilter(v as typeof statusFilter),
            title: 'Filter configurations',
            options: [
              { value: 'all', label: `All (${stats.total})` },
              { value: 'active', label: `Active (${stats.active})` },
              { value: 'inactive', label: `Inactive (${stats.inactive})` },
              { value: 'default', label: 'Default Only' },
            ],
          },
        ]}
        actions={
          <ListToolbarButton
            icon="bi-arrow-clockwise"
            label="Refresh"
            variant="secondary"
            onClick={() => void loadConfigs()}
            disabled={loading}
          />
        }
      />

      <ListStats
        items={[
          {
            label: 'Total Configs',
            value: stats.total,
            icon: tabMeta.icon,
            tone: 'blue',
            sub: `${tabMeta.label} profiles`,
            onClick: () => setStatusFilter('all'),
            active: statusFilter === 'all',
          },
          {
            label: 'Active Configs',
            value: stats.active,
            icon: 'bi-check-circle',
            tone: 'green',
            sub: `${stats.inactive} inactive`,
            onClick: () => setStatusFilter(statusFilter === 'active' ? 'all' : 'active'),
            active: statusFilter === 'active',
          },
          {
            label: 'Default Profile',
            value: stats.defaultName,
            icon: 'bi-star-fill',
            tone: 'amber',
            sub: 'Primary active selection',
            onClick: () => setStatusFilter(statusFilter === 'default' ? 'all' : 'default'),
            active: statusFilter === 'default',
          },
        ]}
      />

      <ListError message={error} onDismiss={() => setError('')} />

      {loading ? (
        <ListLoading label={`Loading ${tabMeta.label}...`} />
      ) : filteredConfigs.length === 0 ? (
        <ListEmpty
          icon={activeTab === 'SMS' ? '💬' : activeTab === 'GMAIL' ? '✉️' : '🔌'}
          title={tabMeta.emptyTitle}
          message={`Click "+ ${tabMeta.addLabel}" to add your first ${tabMeta.label.toLowerCase()} configuration.`}
        />
      ) : (
        <div className="int-list-wrap">
          <ListContainer>
            {filteredConfigs.map((cfg) => {
              const primaryLine =
                cfg.category === 'GMAIL'
                  ? `${cfg.username || 'No Gmail'}${
                      cfg.senderId ? ` • From: ${cfg.senderId}` : ''
                    }`
                  : cfg.category === 'SMS'
                  ? `From: ${cfg.senderId || 'N/A'}${
                      cfg.endpointUrl ? ` • ${cfg.endpointUrl}` : ''
                    }`
                  : `${cfg.endpointUrl || 'No endpoint URL'}${
                      cfg.username ? ` • User: ${cfg.username}` : ''
                    }`;

              const rightTopLabel =
                cfg.category === 'GMAIL'
                  ? 'SMTP:'
                  : cfg.category === 'SMS'
                  ? 'Method:'
                  : 'Auth:';
              const rightTopValue =
                cfg.category === 'GMAIL'
                  ? `${cfg.smtpHost || 'smtp.gmail.com'}:${cfg.smtpPort || 587}`
                  : cfg.category === 'SMS'
                  ? cfg.httpMethod || 'POST'
                  : AUTH_LABELS[cfg.authType || 'API_KEY'] || cfg.authType || 'API Key';

              return (
                <ListCard
                  key={cfg.id}
                  onClick={() => handleOpenView(cfg)}
                  tooltip="Click to view, test, edit, or delete configuration"
                  muted={!cfg.isActive}
                  avatar={<ListAvatar name={cfg.name} icon={tabMeta.icon} />}
                  title={cfg.name}
                  idBadge={`CFG-${cfg.id}`}
                  badges={
                    <>
                      {cfg.isDefault && (
                        <ListBadge tone="amber" title="Default configuration for this channel">
                          <i className="bi bi-star-fill" /> Default
                        </ListBadge>
                      )}
                      {cfg.provider && <ListBadge tone="blue">{cfg.provider}</ListBadge>}
                    </>
                  }
                  meta={[
                    {
                      icon:
                        cfg.category === 'GMAIL'
                          ? 'bi-envelope'
                          : cfg.category === 'SMS'
                          ? 'bi-link-45deg'
                          : 'bi-globe',
                      text: primaryLine,
                    },
                    {
                      icon: 'bi-clock',
                      text: getRelativeTime(cfg.updatedAt || cfg.createdAt, 'Recently'),
                    },
                  ]}
                  right={
                    <div className="int-metrics-group">
                      <div className="int-metric-box auth-box">
                        <span className="int-metric-label">{rightTopLabel}</span>
                        <span className="int-metric-value">{rightTopValue}</span>
                      </div>
                      <div
                        className={`int-metric-box ${
                          cfg.isActive ? 'status-box' : 'inactive-box'
                        }`}
                      >
                        <span className="int-metric-label">Status:</span>
                        <span className="int-metric-value">
                          {cfg.isActive ? 'Active' : 'Inactive'}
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

      {canCreate && (
        <ListAddButton label={tabMeta.addLabel} onClick={handleOpenAdd} title={tabMeta.addLabel} />
      )}

      {/* View Configuration Details Modal */}
      <FormModal
        isOpen={Boolean(viewingConfig)}
        onClose={() => setViewingConfig(null)}
        width="lg"
        icon={viewingConfig ? TAB_INFO[viewingConfig.category].icon : 'bi-plug'}
        title={viewingConfig?.name || 'Configuration Details'}
        subtitle={
          viewingConfig
            ? `CFG-${viewingConfig.id} • ${TAB_INFO[viewingConfig.category].label} • ${
                viewingConfig.isActive ? 'Active' : 'Inactive'
              }`
            : undefined
        }
      >
        {viewingConfig && (
          <div className="int-detail-wrap">
            <div className="int-detail-grid">
              <div className="int-detail-item">
                <span className="int-detail-label">Channel</span>
                <span className="int-detail-value">
                  {TAB_INFO[viewingConfig.category].label}
                </span>
              </div>
              <div className="int-detail-item">
                <span className="int-detail-label">Status</span>
                <span className="int-detail-value">
                  {viewingConfig.isActive ? 'Active' : 'Inactive'}
                  {viewingConfig.isDefault ? ' (Default)' : ''}
                </span>
              </div>

              {viewingConfig.provider && (
                <div className="int-detail-item">
                  <span className="int-detail-label">Provider / Type</span>
                  <span className="int-detail-value">{viewingConfig.provider}</span>
                </div>
              )}

              {viewingConfig.category !== 'GMAIL' && (
                <div className="int-detail-item full">
                  <span className="int-detail-label">
                    {viewingConfig.category === 'SMS' ? 'SMS API URL' : 'Endpoint URL'}
                  </span>
                  <span className="int-detail-value mono">
                    {viewingConfig.endpointUrl || 'Not set'}
                  </span>
                </div>
              )}

              {viewingConfig.category === 'API' && (
                <>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Auth Method</span>
                    <span className="int-detail-value">
                      {AUTH_LABELS[viewingConfig.authType || 'API_KEY'] || viewingConfig.authType}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">HTTP Method</span>
                    <span className="int-detail-value">{viewingConfig.httpMethod || 'GET'}</span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">API Key / Client ID</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.maskedApiKey || 'Not configured'}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">API Secret</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.maskedApiSecret || 'Not configured'}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Bearer / Access Token</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.maskedToken || 'Not configured'}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Auth Username / Password</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.username
                        ? `${viewingConfig.username} / ${
                            viewingConfig.maskedPassword || 'No password'
                          }`
                        : 'Not configured'}
                    </span>
                  </div>
                  {viewingConfig.headersJson && (
                    <div className="int-detail-item full">
                      <span className="int-detail-label">Custom Headers JSON</span>
                      <span className="int-detail-value mono">{viewingConfig.headersJson}</span>
                    </div>
                  )}
                </>
              )}

              {viewingConfig.category === 'SMS' && (
                <>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Form / Sender ID</span>
                    <span className="int-detail-value">{viewingConfig.senderId || 'Not set'}</span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Auth Token</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.maskedToken || 'Not configured'}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Test Recipient / Message</span>
                    <span className="int-detail-value">
                      {viewingConfig.testTarget || '—'} ·{' '}
                      {viewingConfig.sampleMessage || 'No sample SMS'}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">HTTP Method</span>
                    <span className="int-detail-value">{viewingConfig.httpMethod || 'POST'}</span>
                  </div>
                </>
              )}

              {viewingConfig.category === 'GMAIL' && (
                <>
                  <div className="int-detail-item">
                    <span className="int-detail-label">Gmail Address</span>
                    <span className="int-detail-value">{viewingConfig.username || 'Not set'}</span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">App Password</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.maskedPassword || 'Not configured'}
                    </span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">From Display Name</span>
                    <span className="int-detail-value">{viewingConfig.senderId || 'Default'}</span>
                  </div>
                  <div className="int-detail-item">
                    <span className="int-detail-label">SMTP Host &amp; Port</span>
                    <span className="int-detail-value mono">
                      {viewingConfig.smtpHost || 'smtp.gmail.com'}:
                      {viewingConfig.smtpPort || 587} (
                      {viewingConfig.useTls !== false ? 'TLS/STARTTLS' : 'Plain'})
                    </span>
                  </div>
                  {viewingConfig.replyTo && (
                    <div className="int-detail-item">
                      <span className="int-detail-label">Reply-To</span>
                      <span className="int-detail-value">{viewingConfig.replyTo}</span>
                    </div>
                  )}
                  {viewingConfig.testTarget && (
                    <div className="int-detail-item">
                      <span className="int-detail-label">Default Test Email</span>
                      <span className="int-detail-value">{viewingConfig.testTarget}</span>
                    </div>
                  )}
                </>
              )}

              {viewingConfig.notes && (
                <div className="int-detail-item full">
                  <span className="int-detail-label">Notes</span>
                  <span className="int-detail-value">{viewingConfig.notes}</span>
                </div>
              )}
            </div>

            {viewTestResult && (
              <div className={`int-test-result ${viewTestResult.success ? 'ok' : 'fail'}`}>
                <strong>
                  <i
                    className={`bi ${
                      viewTestResult.success ? 'bi-check-circle-fill' : 'bi-x-octagon-fill'
                    } me-1`}
                  />
                  {viewTestResult.message}
                  {viewTestResult.latencyMs !== undefined && viewTestResult.latencyMs !== null
                    ? ` (${viewTestResult.latencyMs} ms)`
                    : ''}
                </strong>
                {viewTestResult.details && (
                  <pre className="int-test-snippet">{viewTestResult.details}</pre>
                )}
              </div>
            )}

            <div className="int-detail-footer">
              {canTest && (
                <FormButton
                  variant="light"
                  onClick={() => void handleTestFromView(viewingConfig)}
                  disabled={testingView}
                >
                  <i className="bi bi-play-circle" />{' '}
                  {testingView ? 'Testing...' : viewingConfig.category === 'GMAIL' ? 'Send Test Mail' : 'Test Connection'}
                </FormButton>
              )}

              {canEdit && !viewingConfig.isDefault && (
                <FormButton
                  variant="light"
                  onClick={() => void handleSetDefault(viewingConfig)}
                >
                  <i className="bi bi-star" /> Set Default
                </FormButton>
              )}

              {canEdit && (
                <FormButton
                  variant="light"
                  onClick={() => void handleToggleActive(viewingConfig)}
                >
                  <i className={`bi ${viewingConfig.isActive ? 'bi-pause-circle' : 'bi-check-circle'}`} />{' '}
                  {viewingConfig.isActive ? 'Deactivate' : 'Activate'}
                </FormButton>
              )}

              {canDelete && (
                <FormButton
                  variant="danger"
                  onClick={() => setDeletingConfig(viewingConfig)}
                >
                  <i className="bi bi-trash" /> Delete
                </FormButton>
              )}

              {canEdit && (
                <FormButton
                  variant="primary"
                  onClick={() => {
                    const target = viewingConfig;
                    setViewingConfig(null);
                    handleOpenEdit(target);
                  }}
                >
                  <i className="bi bi-pencil-square" /> Edit
                </FormButton>
              )}
            </div>
          </div>
        )}
      </FormModal>

      {/* Add / Edit Configuration Modal */}
      <FormModal
        isOpen={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        closeOnBackdrop={!saving}
        width="lg"
        icon={TAB_INFO[activeModalCategory].icon}
        title={`${editingConfig ? 'Edit' : 'Add'} ${TAB_INFO[activeModalCategory].label}`}
        subtitle={
          editingConfig
            ? 'Leave secret/password fields blank to keep existing stored credentials.'
            : TAB_INFO[activeModalCategory].bannerSubtitle
        }
      >
        <form onSubmit={handleSave} noValidate>
          <FormAlert type="error" onDismiss={() => setModalError('')}>
            {modalError}
          </FormAlert>

          {/* API SETTINGS FORM */}
          {activeModalCategory === 'API' && (
            <>
              <FormSection title="API Endpoint & Authentication" icon="bi-key">
                <FormGrid columns={2}>
                  <FormField label="Configuration Name" required htmlFor="apiName">
                    <input
                      id="apiName"
                      type="text"
                      className={fieldClass.input}
                      placeholder="e.g., Shipping Webhook, ERP Sync API"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </FormField>
                  <FormField label="Provider / Category" htmlFor="apiProvider">
                    <input
                      id="apiProvider"
                      type="text"
                      className={fieldClass.input}
                      placeholder="e.g., REST API, Payment, Webhook, Courier"
                      value={form.provider}
                      onChange={(e) => setForm({ ...form, provider: e.target.value })}
                    />
                  </FormField>
                  <FormField label="API Endpoint URL" required span="full" htmlFor="apiEndpoint">
                    <input
                      id="apiEndpoint"
                      type="url"
                      className={fieldClass.input}
                      placeholder="https://api.example.com/v1"
                      value={form.endpointUrl}
                      onChange={(e) => setForm({ ...form, endpointUrl: e.target.value })}
                      required
                    />
                  </FormField>
                  <FormField label="Authentication Type" htmlFor="apiAuthType">
                    <select
                      id="apiAuthType"
                      className={fieldClass.select}
                      value={form.authType}
                      onChange={(e) => setForm({ ...form, authType: e.target.value as ApiAuthType })}
                    >
                      <option value="API_KEY">API Key &amp; Secret</option>
                      <option value="BEARER_TOKEN">Bearer Token</option>
                      <option value="BASIC_AUTH">Basic Auth (Username &amp; Password)</option>
                      <option value="OAUTH2">OAuth 2.0 Client Credentials</option>
                      <option value="CUSTOM_HEADERS">Custom Headers JSON</option>
                      <option value="NONE">No Authentication</option>
                    </select>
                  </FormField>
                  <FormField label="Test HTTP Method" htmlFor="apiMethod">
                    <select
                      id="apiMethod"
                      className={fieldClass.select}
                      value={form.httpMethod}
                      onChange={(e) => setForm({ ...form, httpMethod: e.target.value })}
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                    </select>
                  </FormField>
                </FormGrid>
              </FormSection>

              <FormSection title="Secrets, Keys, Tokens & Auth User" icon="bi-shield-lock">
                <FormGrid columns={2}>
                  <FormField
                    label="API Key / Client ID"
                    hint={editingConfig?.hasApiKey ? `Stored: ${editingConfig.maskedApiKey}` : undefined}
                  >
                    <div className="int-secret-wrap">
                      <input
                        type={showSecrets.apiKey ? 'text' : 'password'}
                        className={fieldClass.input}
                        placeholder={editingConfig?.hasApiKey ? 'Leave blank to keep stored key' : 'Enter API Key or Client ID'}
                        value={form.apiKey}
                        onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                      />
                      <button
                        type="button"
                        className="int-secret-toggle"
                        onClick={() => toggleSecretVisibility('apiKey')}
                      >
                        <i className={`bi ${showSecrets.apiKey ? 'bi-eye-slash' : 'bi-eye'}`} />
                      </button>
                    </div>
                  </FormField>

                  <FormField
                    label="API Secret / Client Secret"
                    hint={editingConfig?.hasApiSecret ? `Stored: ${editingConfig.maskedApiSecret}` : undefined}
                  >
                    <div className="int-secret-wrap">
                      <input
                        type={showSecrets.apiSecret ? 'text' : 'password'}
                        className={fieldClass.input}
                        placeholder={editingConfig?.hasApiSecret ? 'Leave blank to keep stored secret' : 'Enter API Secret'}
                        value={form.apiSecret}
                        onChange={(e) => setForm({ ...form, apiSecret: e.target.value })}
                      />
                      <button
                        type="button"
                        className="int-secret-toggle"
                        onClick={() => toggleSecretVisibility('apiSecret')}
                      >
                        <i className={`bi ${showSecrets.apiSecret ? 'bi-eye-slash' : 'bi-eye'}`} />
                      </button>
                    </div>
                  </FormField>

                  <FormField
                    label="Bearer / Access Token"
                    span="full"
                    hint={editingConfig?.hasToken ? `Stored: ${editingConfig.maskedToken}` : undefined}
                  >
                    <div className="int-secret-wrap">
                      <input
                        type={showSecrets.token ? 'text' : 'password'}
                        className={fieldClass.input}
                        placeholder={editingConfig?.hasToken ? 'Leave blank to keep stored token' : 'Enter Bearer / API token'}
                        value={form.token}
                        onChange={(e) => setForm({ ...form, token: e.target.value })}
                      />
                      <button
                        type="button"
                        className="int-secret-toggle"
                        onClick={() => toggleSecretVisibility('token')}
                      >
                        <i className={`bi ${showSecrets.token ? 'bi-eye-slash' : 'bi-eye'}`} />
                      </button>
                    </div>
                  </FormField>

                  <FormField label="Auth Username" htmlFor="apiUsername">
                    <input
                      id="apiUsername"
                      type="text"
                      className={fieldClass.input}
                      placeholder="Basic Auth username (optional)"
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                    />
                  </FormField>

                  <FormField
                    label="Auth Password"
                    hint={editingConfig?.hasPassword ? `Stored: ${editingConfig.maskedPassword}` : undefined}
                  >
                    <div className="int-secret-wrap">
                      <input
                        type={showSecrets.password ? 'text' : 'password'}
                        className={fieldClass.input}
                        placeholder={editingConfig?.hasPassword ? 'Leave blank to keep stored password' : 'Basic Auth password'}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                      />
                      <button
                        type="button"
                        className="int-secret-toggle"
                        onClick={() => toggleSecretVisibility('password')}
                      >
                        <i className={`bi ${showSecrets.password ? 'bi-eye-slash' : 'bi-eye'}`} />
                      </button>
                    </div>
                  </FormField>

                  <FormField label="Custom Headers (JSON)" span="full" htmlFor="apiHeaders">
                    <textarea
                      id="apiHeaders"
                      rows={2}
                      className={fieldClass.textarea}
                      placeholder='{"X-Custom-Header": "value"}'
                      value={form.headersJson}
                      onChange={(e) => setForm({ ...form, headersJson: e.target.value })}
                    />
                  </FormField>
                </FormGrid>
              </FormSection>
            </>
          )}

          {/* SMS SETTINGS FORM (matching AddSMS requirements) */}
          {activeModalCategory === 'SMS' && (
            <FormSection title="SMS Gateway Details" icon="bi-chat-dots">
              <FormGrid columns={2}>
                <FormField label="SMS Partner Name" required htmlFor="smsPartnerName">
                  <input
                    id="smsPartnerName"
                    type="text"
                    className={fieldClass.input}
                    placeholder="e.g., Sparrow SMS, Aakash SMS, Twilio"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </FormField>

                <FormField label="Form / Sender ID" required htmlFor="smsForm">
                  <input
                    id="smsForm"
                    type="text"
                    className={fieldClass.input}
                    placeholder="Enter form / sender ID (e.g., KhataBook)"
                    value={form.senderId}
                    onChange={(e) => setForm({ ...form, senderId: e.target.value })}
                    required
                  />
                </FormField>

                <FormField
                  label="Token"
                  required={!editingConfig}
                  hint={editingConfig?.hasToken ? `Stored: ${editingConfig.maskedToken}` : undefined}
                >
                  <div className="int-secret-wrap">
                    <input
                      type={showSecrets.token ? 'text' : 'password'}
                      className={fieldClass.input}
                      placeholder={editingConfig?.hasToken ? 'Leave blank to keep stored token' : 'Enter SMS gateway token'}
                      value={form.token}
                      onChange={(e) => setForm({ ...form, token: e.target.value })}
                      required={!editingConfig}
                    />
                    <button
                      type="button"
                      className="int-secret-toggle"
                      onClick={() => toggleSecretVisibility('token')}
                    >
                      <i className={`bi ${showSecrets.token ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                  </div>
                </FormField>

                <FormField label="Request Method" htmlFor="smsMethod">
                  <select
                    id="smsMethod"
                    className={fieldClass.select}
                    value={form.httpMethod}
                    onChange={(e) => setForm({ ...form, httpMethod: e.target.value })}
                  >
                    <option value="POST">POST (JSON Payload)</option>
                    <option value="GET">GET</option>
                  </select>
                </FormField>

                <FormField label="SMS API URL" required span="full" htmlFor="smsApiUrl">
                  <input
                    id="smsApiUrl"
                    type="url"
                    className={fieldClass.input}
                    placeholder="https://api.smsprovider.com/v2/sms"
                    value={form.endpointUrl}
                    onChange={(e) => setForm({ ...form, endpointUrl: e.target.value })}
                    required
                  />
                </FormField>

                <FormField label="Test Mobile Number" htmlFor="smsTestPhone">
                  <input
                    id="smsTestPhone"
                    type="tel"
                    className={fieldClass.input}
                    placeholder="98XXXXXXXX"
                    value={form.testTarget}
                    onChange={(e) => setForm({ ...form, testTarget: e.target.value })}
                  />
                </FormField>

                <FormField label="Test SMS Message" htmlFor="smsTestText">
                  <input
                    id="smsTestText"
                    type="text"
                    className={fieldClass.input}
                    placeholder="Enter test SMS message"
                    value={form.sampleMessage}
                    onChange={(e) => setForm({ ...form, sampleMessage: e.target.value })}
                  />
                </FormField>
              </FormGrid>
            </FormSection>
          )}

          {/* GMAIL NOTIFICATION SETTINGS FORM */}
          {activeModalCategory === 'GMAIL' && (
            <FormSection title="Gmail SMTP Notification Credentials" icon="bi-envelope-at">
              <FormGrid columns={2}>
                <FormField label="Configuration Label" required htmlFor="gmailLabel">
                  <input
                    id="gmailLabel"
                    type="text"
                    className={fieldClass.input}
                    placeholder="e.g., Primary Notifications Gmail"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </FormField>

                <FormField label="Sender Display Name" htmlFor="gmailFromName">
                  <input
                    id="gmailFromName"
                    type="text"
                    className={fieldClass.input}
                    placeholder="e.g., KhataBook Alerts"
                    value={form.senderId}
                    onChange={(e) => setForm({ ...form, senderId: e.target.value })}
                  />
                </FormField>

                <FormField label="Gmail Address" required htmlFor="gmailAddress">
                  <input
                    id="gmailAddress"
                    type="email"
                    className={fieldClass.input}
                    placeholder="yourbusiness@gmail.com"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    required
                  />
                </FormField>

                <FormField
                  label="Gmail App Password"
                  required={!editingConfig}
                  hint={
                    editingConfig?.hasPassword
                      ? `Stored: ${editingConfig.maskedPassword}`
                      : 'Use 16-character Google App Password'
                  }
                >
                  <div className="int-secret-wrap">
                    <input
                      type={showSecrets.password ? 'text' : 'password'}
                      className={fieldClass.input}
                      placeholder={
                        editingConfig?.hasPassword
                          ? 'Leave blank to keep stored password'
                          : 'xxxx xxxx xxxx xxxx'
                      }
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      required={!editingConfig}
                    />
                    <button
                      type="button"
                      className="int-secret-toggle"
                      onClick={() => toggleSecretVisibility('password')}
                    >
                      <i className={`bi ${showSecrets.password ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                  </div>
                </FormField>

                <FormField label="SMTP Host" htmlFor="gmailHost">
                  <input
                    id="gmailHost"
                    type="text"
                    className={fieldClass.input}
                    value={form.smtpHost}
                    onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
                  />
                </FormField>

                <FormField label="SMTP Port" htmlFor="gmailPort">
                  <select
                    id="gmailPort"
                    className={fieldClass.select}
                    value={form.smtpPort}
                    onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
                  >
                    <option value="587">587 (STARTTLS — Recommended)</option>
                    <option value="465">465 (SSL / TLS)</option>
                  </select>
                </FormField>

                <FormField label="Reply-To Email (Optional)" htmlFor="gmailReplyTo">
                  <input
                    id="gmailReplyTo"
                    type="email"
                    className={fieldClass.input}
                    placeholder="support@yourbusiness.com"
                    value={form.replyTo}
                    onChange={(e) => setForm({ ...form, replyTo: e.target.value })}
                  />
                </FormField>

                <FormField label="Test Recipient Email" htmlFor="gmailTestTo">
                  <input
                    id="gmailTestTo"
                    type="email"
                    className={fieldClass.input}
                    placeholder="recipient@example.com (defaults to sender Gmail)"
                    value={form.testTarget}
                    onChange={(e) => setForm({ ...form, testTarget: e.target.value })}
                  />
                </FormField>

                <FormField span="full">
                  <FormCheck
                    id="gmailUseTls"
                    checked={form.useTls}
                    onChange={(val) => setForm({ ...form, useTls: val })}
                    label="Use TLS / STARTTLS encryption"
                  />
                </FormField>
              </FormGrid>
            </FormSection>
          )}

          {/* Shared Activation & Notes */}
          <FormSection title="Activation & Notes" icon="bi-sliders">
            <FormGrid columns={2}>
              <FormField>
                <FormCheck
                  id="cfgActive"
                  checked={form.isActive}
                  onChange={(val) => setForm({ ...form, isActive: val })}
                  label="Active configuration"
                />
              </FormField>
              <FormField>
                <FormCheck
                  id="cfgDefault"
                  checked={form.isDefault}
                  onChange={(val) => setForm({ ...form, isDefault: val })}
                  label={`Set as default ${TAB_INFO[activeModalCategory].label}`}
                />
              </FormField>
              <FormField label="Notes / Remarks" span="full" htmlFor="cfgNotes">
                <input
                  id="cfgNotes"
                  type="text"
                  className={fieldClass.input}
                  placeholder="Optional usage notes or environment details..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </FormField>
            </FormGrid>
          </FormSection>

          {formTestResult && (
            <div className={`int-test-result ${formTestResult.success ? 'ok' : 'fail'} mb-3`}>
              <strong>
                <i
                  className={`bi ${
                    formTestResult.success ? 'bi-check-circle-fill' : 'bi-x-octagon-fill'
                  } me-1`}
                />
                {formTestResult.message}
              </strong>
              {formTestResult.details && (
                <pre className="int-test-snippet">{formTestResult.details}</pre>
              )}
            </div>
          )}

          <FormActions
            onCancel={() => setModalOpen(false)}
            saving={saving}
            submitLabel={editingConfig ? 'Save Changes' : 'Save Configuration'}
            extra={
              canTest && (
                <FormButton
                  variant="light"
                  onClick={() => void handleTestFromForm()}
                  disabled={testingForm || saving}
                >
                  <i className="bi bi-play-circle" />{' '}
                  {testingForm
                    ? 'Testing...'
                    : activeModalCategory === 'GMAIL'
                    ? 'Send Test Mail'
                    : 'Test Connection'}
                </FormButton>
              )
            }
          />
        </form>
      </FormModal>

      {/* Delete Confirmation Modal */}
      {deletingConfig && (
        <ConfirmationModal
          isOpen={Boolean(deletingConfig)}
          onClose={() => !deleting && setDeletingConfig(null)}
          onConfirm={() => void handleConfirmDelete()}
          title="Delete Configuration"
          message={`Delete "${deletingConfig.name}" (${TAB_INFO[deletingConfig.category].label})? This action cannot be undone.`}
          confirmText={deleting ? 'Deleting...' : 'Delete'}
          cancelText="Cancel"
          type="danger"
          confirmDisabled={deleting}
        />
      )}
    </ListPageLayout>
  );
};

export default IntegrationSettingsPage;
