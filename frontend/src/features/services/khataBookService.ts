import {apiService} from "@/infrastructure/utils/ApiService";
import {PermissionResponse} from "@/core/auth/types";


export interface UserBasedAllMember {
  id: number;
  referenceMemberId: number;
  organizationName: string;
  organizationContactNumber: string;
  organizationAddress: string;
  organizationEmail: string;
  organizationType: string;
  panVatNumber: string;
  branch: string;
  notes: string;
  createdAt: string;
  createdBy?: string;
  updatedAt: string;
  updatedBy?: string;
  editable?: boolean;
  deletable?: boolean;
  currentSelected?: boolean;
  lockReason?: string | null;
}


export interface UserInfo {
  id: number;
  userId: string;
  userName: string;
  email: string;
  enabled: string;
  imagePath: string;
  subscriptionType: string;
  subscriptionStartDate: string;
  subscriptionEndDate: string;
  isSubscriptionActive: boolean;
  hasUsedTrial: boolean;
  permissionResponse?: PermissionResponse | PermissionResponse[];
  subscriptionStatus: string;
  permission: string[];
  role: string;
  ownKhataBookOnly?: boolean;
}

export interface TokenFlushResponse {
  token: string;
  message: string;
  userInfo: UserInfo;
}


export interface GetSelectedMember {
  id: number;
  refMemberId: number;
  organizationName: string;
  organizationContactNumber: string;
  organizationAddress: string;
  organizationEmail: string;
  organizationType: string;
  panVatNumber: string;
  branch: string;
  notes: string;
  createdAt: string;
  updatedAt: string;

}


interface RestResponse<T> {
  code: number;
  message: string;
  data: T;
  error?: string;
}

export interface CreateKhatBookRequest{
  organizationName:string;
  organizationPhoneNumber?:string;
  organizationEmail?:string;
  panVatNumber?:string;
  branch?:string;
  organizationType?:string;
  organizationAddress:string;
  notes?:string;
  userName: string;
  gmail: string;
  phoneNumber?: string;
  password: string;
  role: string;
}

export interface CreateKhataBookResponse{
  id?: number;
  userId: number;
  gmail: string;
  userName: string;
  organizationName: string;
  memberId?:string;
  ownKhataBookOnly?: boolean;
  message:string;
  success?:boolean;
  errorMessage?:string;
}

export async function createNewKhataBook(formData: CreateKhatBookRequest): Promise<CreateKhataBookResponse | undefined>{
  const res= await apiService.post<RestResponse<CreateKhataBookResponse>>(
      'api/v1/user/member-onboarding',
      formData,
      {
        headers:{
          ...getAuthHeaders()
        },
      }
  );
  if(res?.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    const rawMsg =
      res?.response?.data?.errorMessage ||
      (res?.response?.message && res.response.message !== 'SUCCESS' ? res.response.message : '') ||
      res?.error ||
      'Failed to create KhataBook';
    const cleaned = rawMsg.replace(/^Error on Controller::\s*/i, '').trim();
    throw new Error(cleaned || 'Failed to create KhataBook');
  }

  return res?.response?.data;
}


function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const getKhataBooks = async (): Promise<UserBasedAllMember[]> => {
  try {
    const res= await apiService.get<RestResponse<UserBasedAllMember[]>>(
        'api/v1/member/user-all-member',
        {
          headers:{
            ...getAuthHeaders()
          },
        }
    );
    if(res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
      // toast("Failed to create KhataBook")
      throw  Error("Failed to fetch KhataBook")
    }

    return res?.response?.data;
  } catch (error) {
    console.error('Error fetching KhataBooks:', error);
    // Return empty array if API call fails
    return [];
  }
};

// Helper functions to manage full-screen loading overlay directly in DOM
const showFullPageLoader = () => {
  if (document.getElementById('khata-global-loader')) return;

  const overlay = document.createElement('div');
  overlay.id = 'khata-global-loader';
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: rgba(0, 0, 0, 0.7);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    z-index: 99999;
    color: #ffffff;
    font-family: sans-serif;
  `;

  overlay.innerHTML = `
    <div class="spinner-border text-primary" role="status" style="width: 3rem; height: 3rem;">
      <span class="visually-hidden">Loading...</span>
    </div>
    <p style="margin-top: 1rem; font-weight: 600; font-size: 1.1rem;">Switching KhataBook, please wait...</p>
  `;

  document.body.appendChild(overlay);
};

const hideFullPageLoader = () => {
  const overlay = document.getElementById('khata-global-loader');
  if (overlay) {
    overlay.remove();
  }
};

// In-memory cache for selected KhataBook with 60s TTL
let selectedKhataBookCache: { data: UserBasedAllMember; timestamp: number } | null = null;
const SELECTED_KHATABOOK_TTL_MS = 60000;

export const invalidateSelectedKhataBookCache = (): void => {
  selectedKhataBookCache = null;
};

export async function switchKhataBook(memberId: number, refMember: number) {
  showFullPageLoader();
  let refMemberId = refMember == null ? 0 : refMember
  try {
    const res = await apiService.get<RestResponse<TokenFlushResponse>>(
        'api/v1/user/flush-token',
        {
          headers: {
            ...getAuthHeaders(),
          },
          params: {
            memberId,
            refMemberId,
          },
        }
    );
    if(res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
      // toast("Failed to create KhataBook")
      throw  Error("Failed to flush token ")
    }

    const newToken = res?.response?.data?.token;

    if (newToken) {
      // Remove old token and store the new token
      localStorage.removeItem('authToken');
      localStorage.setItem('authToken', newToken);
    }
    invalidateSelectedKhataBookCache();
    window.location.reload();
    return res?.response?.data;
  } catch (error) {
    hideFullPageLoader();
    console.error('Error switching KhataBook:', error);
    throw error;
  }
}

export async function getSelectedKhataBook(forceRefresh: boolean = false): Promise<UserBasedAllMember> {
  const now = Date.now();
  if (!forceRefresh && selectedKhataBookCache && now - selectedKhataBookCache.timestamp < SELECTED_KHATABOOK_TTL_MS) {
    return selectedKhataBookCache.data;
  }

  try {
    const res = await apiService.get<RestResponse<UserBasedAllMember>>(
        'api/v1/member/selected-member',
        {
          headers: {
            ...getAuthHeaders(),
          },
        }
    );

    if (res.error) {
      throw new Error('Failed to fetch selected khatabook/member');
    }

    const selectedKhataBook = res?.response?.data;

    // If the selected KhataBook is null or undefined, throw an error
    if (!selectedKhataBook || !selectedKhataBook.id) {
      throw new Error('Selected KhataBook is null or undefined');
    }

    selectedKhataBookCache = { data: selectedKhataBook, timestamp: Date.now() };
    return selectedKhataBook;
  } catch (error) {
    console.error('Error getting selected KhataBook:', error);
    throw error;
  }
} 

export interface UpdateSelectedKhataBookRequest {
  organizationName: string;
  organizationContactNumber?: string;
  organizationEmail?: string;
  panVatNumber?: string;
  branch?: string;
  organizationType?: string;
  organizationAddress: string;
  notes?: string;
}

/**
 * Updates the business profile of the organization selected in the current token.
 * The backend scopes this to the token's memberId (PUT api/v1/member/selected-member).
 */
export async function updateSelectedKhataBook(
  data: UpdateSelectedKhataBookRequest
): Promise<UserBasedAllMember> {
  const res = await apiService.put<RestResponse<UserBasedAllMember>>(
      'api/v1/member/selected-member',
      data,
      {
        headers: {
          ...getAuthHeaders(),
        },
      }
  );

  if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    throw new Error(res?.response?.message || res.error || 'Failed to update business information');
  }

  const updated = res.response.data;
  selectedKhataBookCache = { data: updated, timestamp: Date.now() };
  if (updated?.organizationName) {
    localStorage.setItem('companyName', updated.organizationName);
  }
  return updated;
}

export interface UpdateOwnKhataBookRequest {
  organizationName: string;
  organizationContactNumber?: string;
  organizationEmail?: string;
  panVatNumber?: string;
  branch?: string;
  organizationType?: string;
  organizationAddress: string;
  notes?: string;
}

export interface DeleteOwnKhataBookResponse {
  id: number;
  message: string;
}

/**
 * Updates an Own KhataBook created via "Create Your Own KhataBook" from its parent organization.
 * Backend enforces that root orgs (refMemberId == 0) and active-inside-itself orgs cannot be edited.
 */
export async function updateOwnKhataBook(
  id: number,
  data: UpdateOwnKhataBookRequest
): Promise<UserBasedAllMember> {
  const res = await apiService.put<RestResponse<UserBasedAllMember>>(
    `api/v1/member/own-khatabook/${id}`,
    data,
    {
      headers: {
        ...getAuthHeaders(),
      },
    }
  );

  if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    throw new Error(res?.response?.message || res.error || 'Failed to update Own KhataBook');
  }

  invalidateSelectedKhataBookCache();
  return res.response.data;
}

/**
 * Deletes an Own KhataBook created via "Create Your Own KhataBook" from its parent organization.
 * Backend enforces that root orgs (refMemberId == 0) and active-inside-itself orgs cannot be deleted.
 */
export async function deleteOwnKhataBook(id: number): Promise<DeleteOwnKhataBookResponse> {
  const res = await apiService.delete<RestResponse<DeleteOwnKhataBookResponse>>(
    `api/v1/member/own-khatabook/${id}`,
    {
      headers: {
        ...getAuthHeaders(),
      },
    }
  );

  if (res.error || res?.response?.code !== 0 || res?.response?.message !== 'SUCCESS') {
    throw new Error(res?.response?.message || res.error || 'Failed to delete Own KhataBook');
  }

  invalidateSelectedKhataBookCache();
  return res.response.data;
}