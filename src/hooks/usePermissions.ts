import { useState, useEffect } from 'react';
import { apiFetch } from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';

export interface StaffPermissions {
  id: string;
  // Section Masters
  can_manage_users: boolean;
  can_manage_finance: boolean;
  can_manage_commissions: boolean;
  can_manage_services: boolean;
  can_manage_support: boolean;
  can_manage_inventory: boolean;
  // Users
  can_create_users: boolean;
  can_edit_users: boolean;
  can_block_users: boolean;
  can_delete_users: boolean;
  can_manage_user_services: boolean;
  can_change_user_roles: boolean;
  can_reset_user_passwords: boolean;
  can_view_user_docs: boolean;
  // Finance
  can_approve_fund_requests: boolean;
  can_reject_fund_requests: boolean;
  can_manage_bank_accounts: boolean;
  can_view_transactions: boolean;
  can_perform_wallet_transfer: boolean;
  // Others
  can_manage_global_services: boolean;
  can_manage_settings: boolean;
  can_manage_security: boolean;
  can_reply_support_tickets: boolean;
  can_view_reports: boolean;
  // Inventory
  can_manage_qr_inventory: boolean;
  can_manage_pos_inventory: boolean;
  can_manage_soundbox_inventory: boolean;
}

export function usePermissions() {
  const { user, role } = useAuth();
  const [permissions, setPermissions] = useState<StaffPermissions | null>(null);
  const [loading, setLoading] = useState(true);
  const isAdmin = role === 'admin';

  useEffect(() => {
    async function fetchPermissions() {
      if (!user || role !== 'admin') {
        setLoading(false);
        return;
      }

      try {
        const data = await apiFetch(`/staff/my-permissions`);
        if (data?.permissions) {
          setPermissions(data.permissions);
        } else if (data?.is_master_admin || data?.all_allowed) {
          // Master admin gets full permissions
          const allAllowed: any = {};
          Object.keys({
            can_manage_users: true,
            can_manage_finance: true,
            can_manage_commissions: true,
            can_manage_services: true,
            can_manage_support: true,
            can_manage_inventory: true,
            can_create_users: true,
            can_edit_users: true,
            can_block_users: true,
            can_delete_users: true,
            can_manage_user_services: true,
            can_change_user_roles: true,
            can_reset_user_passwords: true,
            can_view_user_docs: true,
            can_approve_fund_requests: true,
            can_reject_fund_requests: true,
            can_manage_bank_accounts: true,
            can_view_transactions: true,
            can_perform_wallet_transfer: true,
            can_manage_global_services: true,
            can_manage_settings: true,
            can_manage_security: true,
            can_reply_support_tickets: true,
            can_view_reports: true,
            can_manage_qr_inventory: true,
            can_manage_pos_inventory: true,
            can_manage_soundbox_inventory: true,
          }).forEach(k => allAllowed[k] = true);
          setPermissions(allAllowed);
        }
      } catch (error) {
        console.error("Failed to fetch permissions:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchPermissions();
  }, [user, role]);

  const hasPermission = (perm: keyof StaffPermissions) => {
    // Master admins always have all permissions
    if (user?.isMasterAdmin) return true;
    if (!permissions) return false;
    return !!permissions[perm];
  };

  return { permissions, loading, hasPermission, isAdmin };
}
