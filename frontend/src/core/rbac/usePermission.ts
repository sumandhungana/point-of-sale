// // src/core/rbac/usePermission.ts
// import { useAuth } from '@/context/AuthContext';
//
// export const usePermission = () => {
//     const { user } = useAuth(); // UserInfo payload from login
//
//     // Extract enabled modules array
//     const userModules = user?.permissionResponse?.module
//         ? user.permissionResponse.module.split(',').map((m) => m.trim().toLowerCase())
//         : [];
//
//     // Set of permissions for fast O(1) lookup
//     const userPermissions = new Set(user?.permissionResponse?.permissions || []);
//
//     /**
//      * Check if user has access to a specific top-level module (e.g., 'organization')
//      */
//     const hasModule = (moduleName: string): boolean => {
//         return userModules.includes(moduleName.trim().toLowerCase());
//     };
//
//     /**
//      * Check if user has explicit permission (e.g., 'organization:user:active')
//      */
//     const hasPermission = (permission: string): boolean => {
//         return userPermissions.has(permission);
//     };
//
//     /**
//      * Check if user has ANY of the listed permissions
//      */
//     const hasAnyPermission = (permissions: string[]): boolean => {
//         return permissions.some((perm) => userPermissions.has(perm));
//     };
//
//     /**
//      * Check if user has ALL listed permissions
//      */
//     const hasAllPermissions = (permissions: string[]): boolean => {
//         return permissions.every((perm) => userPermissions.has(perm));
//     };
//
//     return {
//         hasModule,
//         hasPermission,
//         hasAnyPermission,
//         hasAllPermissions,
//         userModules,
//         userPermissions: Array.from(userPermissions),
//     };
// };

import { useCallback, useMemo } from 'react';
import { useAuth } from '@/core/auth/AuthContext';

export const getStoredUserData = (): any => {
    try {
        const stored = localStorage.getItem('userData');
        return stored ? JSON.parse(stored) : null;
    } catch {
        return null;
    }
};


const RESTRICTED_OWN_KHATABOOK_ONLY_PERMS = new Set([
    'ownKhataBook:onboarding',
    'ownKhataBook:switch',
    'ownKhataBook:update',
    'ownKhataBook:delete',
]);

export const isRestrictedForOwnKhataBookOnly = (permission: string): boolean => {
    const trimmed = permission.trim();
    if (!trimmed) return false;
    if (trimmed.toLowerCase().startsWith('organization:')) {
        return true;
    }
    return RESTRICTED_OWN_KHATABOOK_ONLY_PERMS.has(trimmed);
};

export const isModuleRestrictedForOwnKhataBookOnly = (moduleName: string): boolean => {
    return moduleName.trim().toLowerCase() === 'organization';
};

export const isStoredOwnKhataBookOnly = (): boolean => {
    const user = getStoredUserData();
    return Boolean(user?.ownKhataBookOnly);
};

export const hasStoredModule = (moduleName: string): boolean => {
    const user = getStoredUserData();
    if (!user) return false;
    if (Boolean(user.ownKhataBookOnly) && isModuleRestrictedForOwnKhataBookOnly(moduleName)) {
        return false;
    }

    const permData = user.permissionResponse;
    const modules: string[] = [];
    if (Array.isArray(permData)) {
        modules.push(...permData.flatMap((item: any) => (item.module ? item.module.split(',') : [])));
    } else if (typeof permData === 'object' && permData?.module) {
        modules.push(...permData.module.split(','));
    }
    return modules.map((m) => m.trim().toLowerCase()).includes(moduleName.trim().toLowerCase());
};

export const getStoredPermissions = (): Set<string> => {
    const user = getStoredUserData();
    if (!user) return new Set();
    const permData = user.permissionResponse;
    if (Array.isArray(permData)) {
        return new Set(permData.flatMap((item: any) => item.permissions || []));
    }
    if (typeof permData === 'object' && Array.isArray(permData?.permissions)) {
        return new Set(permData.permissions);
    }
    return new Set(Array.isArray(user.permissions) ? user.permissions : []);
};

export const isStoredSuperAdmin = (): boolean => {
    const user = getStoredUserData();
    if (!user || Boolean(user.ownKhataBookOnly)) return false;
    const roleOrder = getUserRoleOrder(user);
    const roleUpper = String(user?.role || '').toUpperCase();
    return roleOrder === 1 || roleUpper === 'SUPERADMIN' || roleUpper === 'ADMIN';
};

export const hasStoredPermission = (permission: string): boolean => {
    if (isStoredOwnKhataBookOnly() && isRestrictedForOwnKhataBookOnly(permission)) {
        return false;
    }
    if (isStoredSuperAdmin()) return true;
    return getStoredPermissions().has(permission);
};

export const hasStoredAnyPermission = (permissions: string[]): boolean => {
    if (isStoredOwnKhataBookOnly()) {
        const perms = getStoredPermissions();
        return permissions.some((p) => !isRestrictedForOwnKhataBookOnly(p) && perms.has(p));
    }
    if (isStoredSuperAdmin()) return true;
    const perms = getStoredPermissions();
    return permissions.some((p) => perms.has(p));
};

export const getUserRoleOrder = (user?: any): number => {
    // 1. Direct roleOrder property on user
    if (user?.roleOrder !== undefined && user?.roleOrder !== null) {
        const num = Number(user.roleOrder);
        if (!isNaN(num) && num > 0) return num;
    }
    if (user?.role_order !== undefined && user?.role_order !== null) {
        const num = Number(user.role_order);
        if (!isNaN(num) && num > 0) return num;
    }

    // 2. Check localStorage stored userData or roleOrder
    try {
        const stored = localStorage.getItem('userData');
        if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed?.roleOrder !== undefined && parsed?.roleOrder !== null) {
                const num = Number(parsed.roleOrder);
                if (!isNaN(num) && num > 0) return num;
            }
            if (parsed?.role_order !== undefined && parsed?.role_order !== null) {
                const num = Number(parsed.role_order);
                if (!isNaN(num) && num > 0) return num;
            }
        }
        const explicitOrder = localStorage.getItem('roleOrder') || localStorage.getItem('role_order');
        if (explicitOrder) {
            const num = Number(explicitOrder);
            if (!isNaN(num) && num > 0) return num;
        }
    } catch {
        // ignore
    }

    // 3. Fallback to role name string: role order 1 = Super Admin
    const roleStr = String(user?.role || '').trim();
    if (roleStr === '1') return 1;
    const upper = roleStr.toUpperCase();
    if (upper === 'SUPERADMIN' || upper === 'SUPER ADMIN' || upper === 'SUPER_ADMIN') {
        return 1;
    }
    if (upper === 'ADMIN' || roleStr === '2') {
        return 2;
    }
    return 3;
};

export const usePermission = () => {
    const { user } = useAuth();

    const { userModulesList, userPermissionsSet } = useMemo(() => {
        const modules: string[] = [];
        const permData = user?.permissionResponse;

        if (Array.isArray(permData)) {
            modules.push(
                ...permData
                    .flatMap((item) => (item.module ? item.module.split(',') : []))
                    .map((m) => m.trim().toLowerCase())
            );
        } else if (typeof permData === 'object' && permData?.module) {
            modules.push(...permData.module.split(',').map((m) => m.trim().toLowerCase()));
        }

        let perms: Set<string>;
        if (!permData) {
            perms = new Set(user?.permissions || []);
        } else if (Array.isArray(permData)) {
            perms = new Set(permData.flatMap((item) => item.permissions || []));
        } else if (typeof permData === 'object' && Array.isArray(permData.permissions)) {
            perms = new Set(permData.permissions);
        } else {
            perms = new Set(user?.permissions || []);
        }

        return { userModulesList: modules, userPermissionsSet: perms };
    }, [user]);

    const isOwnKhataBookOnly = useMemo(() => {
        if (typeof user?.ownKhataBookOnly === 'boolean') {
            return user.ownKhataBookOnly;
        }
        return Boolean(getStoredUserData()?.ownKhataBookOnly);
    }, [user]);

    const userRoleOrder = getUserRoleOrder(user);
    const isSuperAdminRole = !isOwnKhataBookOnly && userRoleOrder === 1;

    const roleUpper = String(user?.role || '').toUpperCase();
    // Role order 1 (Super Admin) holds every permission — Own KhataBook-only users never escalate globally.
    const isSuperAdmin = !isOwnKhataBookOnly && (isSuperAdminRole || roleUpper === 'SUPERADMIN' || roleUpper === 'ADMIN');

    const hasModule = useCallback(
        (moduleName: string): boolean => {
            if (isOwnKhataBookOnly && isModuleRestrictedForOwnKhataBookOnly(moduleName)) {
                return false;
            }
            if (isSuperAdmin) return true;
            return userModulesList.includes(moduleName.trim().toLowerCase());
        },
        [isOwnKhataBookOnly, isSuperAdmin, userModulesList]
    );

    const hasPermission = useCallback(
        (permission: string): boolean => {
            if (isOwnKhataBookOnly && isRestrictedForOwnKhataBookOnly(permission)) {
                return false;
            }
            if (isSuperAdmin) return true;
            return userPermissionsSet.has(permission);
        },
        [isOwnKhataBookOnly, isSuperAdmin, userPermissionsSet]
    );

    const hasAnyPermission = useCallback(
        (permissions: string[]): boolean => {
            if (isOwnKhataBookOnly) {
                return permissions.some(
                    (perm) => !isRestrictedForOwnKhataBookOnly(perm) && userPermissionsSet.has(perm)
                );
            }
            if (isSuperAdmin) return true;
            return permissions.some((perm) => userPermissionsSet.has(perm));
        },
        [isOwnKhataBookOnly, isSuperAdmin, userPermissionsSet]
    );

    const hasAllPermissions = useCallback(
        (permissions: string[]): boolean => {
            if (isOwnKhataBookOnly) {
                return permissions.every(
                    (perm) => !isRestrictedForOwnKhataBookOnly(perm) && userPermissionsSet.has(perm)
                );
            }
            if (isSuperAdmin) return true;
            return permissions.every((perm) => userPermissionsSet.has(perm));
        },
        [isOwnKhataBookOnly, isSuperAdmin, userPermissionsSet]
    );

    const userPermissionsArray = useMemo(
        () => Array.from(userPermissionsSet),
        [userPermissionsSet]
    );

    return {
        hasModule,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        isSuperAdmin,
        isSuperAdminRole,
        isOwnKhataBookOnly,
        userRoleOrder,
        userModules: userModulesList,
        userPermissions: userPermissionsArray,
    };
};