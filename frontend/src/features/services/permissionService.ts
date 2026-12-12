import { apiService } from "@/infrastructure/utils/ApiService";

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface PermissionGroup {
  module: string;
  moduleDisplayName?: string;
  permissions: string[];
  permissionDisplayNames?: Record<string, string>;
}

export interface RolePermission {
  module: string;
  moduleDisplayName?: string;
  permissions: string[];
  permissionDisplayNames?: Record<string, string>;
}

export type RoleStatus = 'ACTIVE' | 'INACTIVE';

export interface Role {
  id: number;
  name: string;
  description: string;
  status: string;
  roleOrder?: number;
  createdAt?: string;
  updatedAt?: string;
  permissions: RolePermission[];
  /** Users currently assigned to this role. */
  userCount?: number;
  /** Whether the current user may edit, delete or (de)activate this role. */
  editable?: boolean;
  /** Why the role is read-only, when editable is false. */
  lockReason?: string | null;
}

export interface AddRoleRequest {
  name: string;
  description: string;
  permissions: RolePermission[];
}

export interface UpdateRoleRequest {
  id: number;
  name: string;
  description: string;
  permissions: RolePermission[];
}

export interface RoleMutationResult {
  id: number;
  message: string;
}

interface RestResponse<T> {
  code: number;
  message: string;
  data: T;
  error?: string;
}

/** Returns data on success; otherwise throws with the backend's own message. */
function unwrap<T>(res: { error?: string; response?: RestResponse<T> }, fallback: string): T {
  if (res?.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    throw new Error(res?.response?.message || res?.error || fallback);
  }
  return res.response.data;
}

// Permissions the current user may grant (all of them for Super Admin, otherwise their own)
export async function fetchAvailablePermissions(): Promise<PermissionGroup[]> {
  const res = await apiService.get<RestResponse<PermissionGroup[]>>(
      'api/v1/permission/list',
      { headers: getAuthHeaders() }
  );
  return res?.response?.data || [];
}

// Fetch all roles with their assigned permissions and role orders
export async function fetchRoles(): Promise<Role[]> {
  const res = await apiService.get<RestResponse<Role[]>>(
      'api/v1/role/list',
      { headers: getAuthHeaders() }
  );
  return res?.response?.data || [];
}

export async function addRole(payload: AddRoleRequest): Promise<RoleMutationResult> {
  const res = await apiService.post<RestResponse<RoleMutationResult>>(
      'api/v1/role/add',
      payload,
      { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Role could not be added');
}

export async function updateRole(payload: UpdateRoleRequest): Promise<RoleMutationResult> {
  const res = await apiService.put<RestResponse<RoleMutationResult>>(
      `api/v1/role/${payload.id}`,
      payload,
      { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Role could not be updated');
}

export async function updateRoleStatus(roleId: number, status: RoleStatus): Promise<RoleMutationResult> {
  const res = await apiService.put<RestResponse<RoleMutationResult>>(
      `api/v1/role/${roleId}/status`,
      { status },
      { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Role status could not be changed');
}

export async function deleteRole(roleId: number): Promise<RoleMutationResult> {
  const res = await apiService.delete<RestResponse<RoleMutationResult>>(
      `api/v1/role/${roleId}`,
      { headers: getAuthHeaders() }
  );
  return unwrap(res, 'Role could not be deleted');
}
