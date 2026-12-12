// src/core/rbac/ProtectedRoute.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/core/auth/AuthContext';
import { usePermission } from './usePermission';
import { AccessDenied } from '@/shared/components/AccessDenied';

interface ProtectedRouteProps {
    children: React.ReactNode;
    requiredModule?: string;
    requiredModules?: string[];
    requiredPermissions?: string[];
    requiredAnyPermissions?: string[];
    requiredRoleOrder?: number;
    maxRoleOrder?: number;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
    children,
    requiredModule,
    requiredModules,
    requiredPermissions = [],
    requiredAnyPermissions = [],
    requiredRoleOrder,
    maxRoleOrder,
}) => {
    const { isAuthenticated, isLoading } = useAuth();
    const { hasModule, hasAllPermissions, hasAnyPermission, userRoleOrder } = usePermission();

    if (isLoading) {
        return <div className="text-center p-5">Loading context...</div>;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    // Check Role Order authorization (e.g. requiredRoleOrder={1} for Super Admin)
    if (requiredRoleOrder !== undefined && userRoleOrder !== requiredRoleOrder) {
        return (
            <AccessDenied
                title="Super Admin Access Required"
                message="Only users with Super Admin role (Role Order = 1) can access this module."
            />
        );
    }

    if (maxRoleOrder !== undefined && userRoleOrder > maxRoleOrder) {
        return (
            <AccessDenied
                title="Admin Access Required"
                message="Your role does not have permission to access this configuration section."
            />
        );
    }

    // Check Modules authorization
    if (requiredModules && requiredModules.length > 0 && !requiredModules.some((m) => hasModule(m))) {
        return <AccessDenied requiredModule={requiredModules.join(' or ')} />;
    }

    // Check single Module authorization
    if (requiredModule && !hasModule(requiredModule)) {
        return <AccessDenied requiredModule={requiredModule} />;
    }

    // Check Action/Permission authorization
    if (requiredPermissions.length > 0 && !hasAllPermissions(requiredPermissions)) {
        return (
            <AccessDenied
                title="Permission Required"
                message="Your role does not have the required permissions for this action."
            />
        );
    }

    // Check Any Permission authorization
    if (requiredAnyPermissions.length > 0 && !hasAnyPermission(requiredAnyPermissions)) {
        return (
            <AccessDenied
                title="Permission Required"
                message="Your role does not have the required permissions for this action."
            />
        );
    }

    return <>{children}</>;
};
