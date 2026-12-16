import { Navigate, useLocation } from "react-router-dom";
import { useAuth, type StaffPermissions } from "@/contexts/AuthContext";
import { getAuthToken } from "@/services/api";
import type { AppRole } from "@/types/auth";

export function isInventoryOnlyStaffAdmin(
  role: AppRole | null | undefined,
  isMasterAdmin: boolean,
  permissions?: Partial<StaffPermissions> | null
): boolean {
  if (role !== "admin" || isMasterAdmin || !permissions?.can_manage_inventory) {
    return false;
  }
  return (
    !permissions.can_manage_users &&
    !permissions.can_manage_finance &&
    !permissions.can_manage_commissions &&
    !permissions.can_manage_services &&
    !permissions.can_manage_support &&
    !permissions.can_manage_settings &&
    !permissions.can_manage_security &&
    !permissions.can_view_reports
  );
}

const ROLE_HIERARCHY: Record<AppRole, number> = {
  admin: 1,
  super_distributor: 2,
  master_distributor: 3,
  distributor: 4,
  retailer: 5,
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: AppRole[];
  minRole?: AppRole;
  requiredPermission?: keyof StaffPermissions;
  masterOnly?: boolean;
}

export default function ProtectedRoute({
  children,
  allowedRoles,
  minRole,
  requiredPermission,
  masterOnly,
}: ProtectedRouteProps) {
  const { session, role, isMasterAdmin, permissions, loading } = useAuth();
  const location = useLocation();
  const token = getAuthToken();

  // If loading, or if valid token exists in storage but AuthContext session/role state is still populating:
  if (loading || (token && (!session || !role))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!token || !session || !role) {
    return <Navigate to="/login" replace />;
  }

  // 1. Strict Admin Route Guard: Non-admins can NEVER access /admin or admin-only modules
  const isAdminModule =
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/dashboard/admin") ||
    location.pathname.includes("/staff-management") ||
    location.pathname.includes("/service-management") ||
    location.pathname.includes("/security") ||
    location.pathname.includes("/system-logs") ||
    location.pathname.includes("/settings");

  if (isAdminModule && role !== "admin") {
    return <Navigate to="/unauthorized" replace />;
  }

  // 2. Strict User Management Guard: Retailers can NEVER access User Management
  if (location.pathname.includes("/users") && role === "retailer") {
    return <Navigate to="/unauthorized" replace />;
  }

  // 3. Strict Staff Route Guard: Only staff / admin can access /staff
  if (location.pathname.startsWith("/staff") && role !== "admin") {
    return <Navigate to="/unauthorized" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (minRole && ROLE_HIERARCHY[role] > ROLE_HIERARCHY[minRole]) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (masterOnly && (role !== "admin" || !isMasterAdmin)) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (
    isInventoryOnlyStaffAdmin(role, isMasterAdmin, permissions) &&
    location.pathname.startsWith("/dashboard") &&
    location.pathname !== "/dashboard" &&
    !location.pathname.startsWith("/dashboard/inventory")
  ) {
    return <Navigate to="/dashboard/inventory" replace />;
  }

  if (role === "admin" && !isMasterAdmin && requiredPermission && !permissions?.[requiredPermission]) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}
