import { apiService } from '@/infrastructure/utils/ApiService';

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

interface RestResponse<T> {
  code: number;
  message: string;
  data: T;
  error?: string;
}

export type IntegrationCategory = 'API' | 'SMS' | 'GMAIL';

export type ApiAuthType =
  | 'API_KEY'
  | 'BEARER_TOKEN'
  | 'BASIC_AUTH'
  | 'OAUTH2'
  | 'CUSTOM_HEADERS'
  | 'NONE';

export interface IntegrationConfig {
  id: number;
  memberId?: number;
  category: IntegrationCategory;
  name: string;
  provider?: string | null;
  endpointUrl?: string | null;
  authType?: string | null;
  maskedApiKey?: string | null;
  maskedApiSecret?: string | null;
  maskedToken?: string | null;
  username?: string | null;
  maskedPassword?: string | null;
  hasApiKey?: boolean;
  hasApiSecret?: boolean;
  hasToken?: boolean;
  hasPassword?: boolean;
  senderId?: string | null;
  replyTo?: string | null;
  smtpHost?: string | null;
  smtpPort?: number | null;
  useTls?: boolean | null;
  httpMethod?: string | null;
  headersJson?: string | null;
  testTarget?: string | null;
  sampleMessage?: string | null;
  isActive: boolean;
  isDefault: boolean;
  notes?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SaveIntegrationConfigPayload {
  id?: number | null;
  category: IntegrationCategory;
  name: string;
  provider?: string;
  endpointUrl?: string;
  authType?: string;
  apiKey?: string;
  apiSecret?: string;
  token?: string;
  username?: string;
  password?: string;
  senderId?: string;
  replyTo?: string;
  smtpHost?: string;
  smtpPort?: number;
  useTls?: boolean;
  httpMethod?: string;
  headersJson?: string;
  testTarget?: string;
  sampleMessage?: string;
  isActive?: boolean;
  isDefault?: boolean;
  notes?: string;
}

export interface TestIntegrationConfigPayload {
  id?: number | null;
  category: IntegrationCategory;
  provider?: string;
  endpointUrl?: string;
  authType?: string;
  apiKey?: string;
  apiSecret?: string;
  token?: string;
  username?: string;
  password?: string;
  senderId?: string;
  replyTo?: string;
  smtpHost?: string;
  smtpPort?: number;
  useTls?: boolean;
  httpMethod?: string;
  headersJson?: string;
  testTarget?: string;
  sampleMessage?: string;
}

export interface TestIntegrationConfigResult {
  success: boolean;
  statusCode?: number | null;
  latencyMs?: number | null;
  message: string;
  details?: string | null;
}

function unwrap<T>(res: { error?: string; response?: RestResponse<T> }, fallback: string): T {
  if (res?.error) throw new Error(res.error);
  const body = res?.response;
  if (!body || body.code !== 0) {
    throw new Error(body?.message || fallback);
  }
  return body.data;
}

export async function fetchIntegrationConfigs(
  category?: IntegrationCategory
): Promise<IntegrationConfig[]> {
  const path = category
    ? `api/v1/integrations?category=${encodeURIComponent(category)}`
    : 'api/v1/integrations';
  const res = await apiService.get<RestResponse<IntegrationConfig[]>>(path, {
    headers: getAuthHeaders(),
  });
  return unwrap(res, 'Failed to load integration configurations') || [];
}

export async function createIntegrationConfig(
  payload: SaveIntegrationConfigPayload
): Promise<IntegrationConfig> {
  const res = await apiService.post<RestResponse<IntegrationConfig>>(
    'api/v1/integrations',
    payload,
    { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Failed to create configuration');
}

export async function updateIntegrationConfig(
  id: number,
  payload: SaveIntegrationConfigPayload
): Promise<IntegrationConfig> {
  const res = await apiService.put<RestResponse<IntegrationConfig>>(
    `api/v1/integrations/${id}`,
    payload,
    { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Failed to update configuration');
}

export async function toggleIntegrationActive(id: number): Promise<IntegrationConfig> {
  const res = await apiService.put<RestResponse<IntegrationConfig>>(
    `api/v1/integrations/${id}/toggle-active`,
    {},
    { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Failed to update configuration status');
}

export async function setDefaultIntegration(id: number): Promise<IntegrationConfig> {
  const res = await apiService.put<RestResponse<IntegrationConfig>>(
    `api/v1/integrations/${id}/set-default`,
    {},
    { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Failed to set default configuration');
}

export async function deleteIntegrationConfig(
  id: number
): Promise<{ message: string; id: number }> {
  const res = await apiService.delete<RestResponse<{ message: string; id: number }>>(
    `api/v1/integrations/${id}`,
    { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Failed to delete configuration');
}

export async function testIntegrationConfig(
  payload: TestIntegrationConfigPayload
): Promise<TestIntegrationConfigResult> {
  const res = await apiService.post<RestResponse<TestIntegrationConfigResult>>(
    'api/v1/integrations/test',
    payload,
    { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Connection test failed');
}
