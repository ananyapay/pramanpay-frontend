import { createContext, useContext, useEffect, useState, ReactNode, useCallback, useRef } from "react";
import { AUTH_SESSION_EVENT, USER_ACTIVITY_EVENT, apiFetch, clearAuthSession, getAuthToken, getStoredUser, TOKEN_KEY, type AppAuthUser } from "@/services/api";
import type { AppRole } from "@/types/auth";

interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  phone: string | null;
  business_name: string | null;
  kyc_status: string;
  status: string;
  parent_id: string | null;
  is_master_admin: boolean;
}

export interface StaffPermissions {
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

const DEFAULT_PERMISSIONS: StaffPermissions = {
  can_manage_users: false,
  can_manage_finance: false,
  can_manage_commissions: false,
  can_manage_services: false,
  can_manage_support: false,
  can_manage_inventory: false,
  can_create_users: false,
  can_edit_users: false,
  can_block_users: false,
  can_delete_users: false,
  can_manage_user_services: false,
  can_change_user_roles: false,
  can_reset_user_passwords: false,
  can_view_user_docs: false,
  can_approve_fund_requests: false,
  can_reject_fund_requests: false,
  can_manage_bank_accounts: false,
  can_view_transactions: false,
  can_perform_wallet_transfer: false,
  can_manage_global_services: false,
  can_manage_settings: false,
  can_manage_security: false,
  can_reply_support_tickets: false,
  can_view_reports: false,
  can_manage_qr_inventory: false,
  can_manage_pos_inventory: false,
  can_manage_soundbox_inventory: false,
};

type AppSession = { access_token: string } | null;

interface AuthContextType {
  session: AppSession;
  user: AppAuthUser | null;
  profile: Profile | null;
  role: AppRole | null;
  loading: boolean;
  isMasterAdmin: boolean;
  permissions: StaffPermissions;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  walletBalance: number;
  eWalletBalance: number;
  adminHoldBalance: number;
  t1HoldBalance: number;
  settlementType: string;
  isT0Enabled: boolean;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  profile: null,
  role: null,
  loading: true,
  isMasterAdmin: false,
  permissions: DEFAULT_PERMISSIONS,
  signOut: async () => {},
  refreshProfile: async () => {},
  walletBalance: 0,
  eWalletBalance: 0,
  adminHoldBalance: 0,
  t1HoldBalance: 0,
  settlementType: "T0",
  isT0Enabled: true,
});

export const useAuth = () => useContext(AuthContext);

function normalizeProfile(p: any): Profile | null {
  if (!p) return null;
  // Backend (Prisma) returns camelCase; UI expects snake_case.
  return {
    id: p.id,
    user_id: p.user_id ?? p.userId,
    full_name: p.full_name ?? p.fullName ?? "",
    phone: p.phone ?? null,
    business_name: p.business_name ?? p.businessName ?? null,
    kyc_status: p.kyc_status ?? p.kycStatus ?? "pending",
    status: p.status ?? "active",
    parent_id: p.parent_id ?? p.parentId ?? null,
    is_master_admin: p.is_master_admin ?? p.isMasterAdmin ?? false,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AppSession>(null);
  const [user, setUser] = useState<AppAuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [permissions, setPermissions] = useState<StaffPermissions>(DEFAULT_PERMISSIONS);
  const [walletBalance, setWalletBalance] = useState(0);
  const [eWalletBalance, setEWalletBalance] = useState(0);
  const [adminHoldBalance, setAdminHoldBalance] = useState(0);
  const [t1HoldBalance, setT1HoldBalance] = useState(0);
  const [settlementType, setSettlementType] = useState<string>("T0");
  const [isT0Enabled, setIsT0Enabled] = useState<boolean>(true);

  const fetchUserData = useCallback(async () => {
    const token = getAuthToken();
    const storedUser = getStoredUser();
    if (token) setSession({ access_token: token });
    if (storedUser) setUser(storedUser);

    try {
      const data = await apiFetch("/auth/me");
      if (data.user) setUser(data.user as AppAuthUser);
      if (data.profile) {
        const normalized = normalizeProfile(data.profile);
        setProfile(normalized);
        setIsMasterAdmin(normalized?.is_master_admin === true);
      }
      setWalletBalance(data.walletBalance || 0);
      setEWalletBalance(data.eWalletBalance || 0);
      setAdminHoldBalance(data.adminHoldBalance || 0);
      setT1HoldBalance(data.t1HoldBalance || 0);
      setSettlementType(data.settlementType || "T0");
      setIsT0Enabled(data.isT0Enabled !== undefined ? Boolean(data.isT0Enabled) : true);
      setRole((data.role || null) as AppRole | null);
      if (data.permissions) {
        setPermissions(data.permissions);
      } else if (data.profile?.isMasterAdmin || data.profile?.is_master_admin) {
        const fullPerms: any = {};
        Object.keys(DEFAULT_PERMISSIONS).forEach((k) => (fullPerms[k] = true));
        setPermissions(fullPerms);
      } else {
        setPermissions(DEFAULT_PERMISSIONS);
      }
      return data;
    } catch (err: any) {
      const errMsg = String(err?.message || "").toLowerCase();
      // Only wipe session if the server explicitly confirmed that the token is expired or invalid
      const isExplicitExpired =
        errMsg.includes("jwt expired") ||
        errMsg.includes("invalid token") ||
        errMsg.includes("user not found") ||
        errMsg.includes("session expired");

      if (isExplicitExpired) {
        clearAuthSession();
        setSession(null);
        setUser(null);
        setProfile(null);
        setRole(null);
        setIsMasterAdmin(false);
        setPermissions(DEFAULT_PERMISSIONS);
        setWalletBalance(0);
        setEWalletBalance(0);
        setAdminHoldBalance(0);
        setT1HoldBalance(0);
      }
      throw err;
    }
  }, []);

  const lastActiveRef = useRef<number>(Date.now());
  const loginTimestampRef = useRef<number>(Date.now());
  const lastFetchFocusRef = useRef<number>(0);

  useEffect(() => {
    const loadSession = () => {
      // Prevent initial fetch with wrong token if we are on the impersonate page
      const isImpersonating = window.location.pathname.startsWith('/impersonate');
      if (isImpersonating && !sessionStorage.getItem(TOKEN_KEY)) {
        setLoading(false);
        return; // Let ImpersonatePage handle the session setup
      }

      const token = getAuthToken();
      const storedUser = getStoredUser();
      if (!token || !storedUser) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setRole(null);
        setIsMasterAdmin(false);
        setPermissions(DEFAULT_PERMISSIONS);
        setWalletBalance(0);
        setEWalletBalance(0);
        setAdminHoldBalance(0);
        setT1HoldBalance(0);
        setLoading(false);
        return;
      }

      // CRITICAL FIX: Reset activity and login timestamps on fresh session load
      // so idle timer never inherits stale pre-login time from when page mounted
      lastActiveRef.current = Date.now();
      loginTimestampRef.current = Date.now();

      setLoading(true);
      setSession({ access_token: token });
      setUser(storedUser);
      fetchUserData()
        .catch((err) => {
          console.warn("Session check failed (may be temporary network glitch):", err.message);
          const errMsg = String(err?.message || "").toLowerCase();
          // STRICT: Only redirect to login if token is explicitly proven invalid or expired by the auth server
          const isExplicitExpired =
            errMsg.includes("jwt expired") ||
            errMsg.includes("invalid token") ||
            errMsg.includes("session expired");

          if (isExplicitExpired) {
            clearAuthSession();
            setSession(null);
            setUser(null);
            setProfile(null);
            setRole(null);
            setIsMasterAdmin(false);
            setPermissions(DEFAULT_PERMISSIONS);
            setWalletBalance(0);
            setEWalletBalance(0);
            setAdminHoldBalance(0);
            setT1HoldBalance(0);
            window.location.replace("/login");
          }
        })
        .finally(() => setLoading(false));
    };

    window.addEventListener(AUTH_SESSION_EVENT, loadSession);
    loadSession();

    // ─── Activity Tracker for 5-Minute Inactivity Auto-Logout ───
    const recordUserActivity = () => {
      lastActiveRef.current = Date.now();
    };

    const activityEvents = [
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
      "mousemove",
      "pointerdown",
      "wheel",
    ];
    activityEvents.forEach((evt) => window.addEventListener(evt, recordUserActivity, { passive: true }));
    window.addEventListener(USER_ACTIVITY_EVENT, recordUserActivity);

    // Exact 5-Minute inactivity timeout (5 * 60 * 1000 = 300,000 ms)
    const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000;
    const inactivityInterval = setInterval(() => {
      // 1. Never check or trigger inactivity while on login or unauthenticated landing pages
      if (typeof window !== "undefined" && (window.location.pathname === "/login" || window.location.pathname === "/")) {
        lastActiveRef.current = Date.now();
        return;
      }

      if (getAuthToken()) {
        const now = Date.now();

        // 2. Strict Grace Period: Never trigger auto-logout within 5 minutes of a fresh login
        if (now - loginTimestampRef.current < INACTIVITY_TIMEOUT_MS) {
          return;
        }

        // 3. Genuine Inactivity Check: Only triggers if user has done 0 mouse/keyboard actions for 5 full minutes
        const idleTime = now - lastActiveRef.current;
        if (idleTime >= INACTIVITY_TIMEOUT_MS) {
          console.warn("[Security] User inactive for 5 minutes. Triggering automatic session expiration.");
          clearAuthSession();
          setSession(null);
          setUser(null);
          setProfile(null);
          setRole(null);
          setIsMasterAdmin(false);
          setPermissions(DEFAULT_PERMISSIONS);
          setWalletBalance(0);
          setEWalletBalance(0);
          setAdminHoldBalance(0);
          setT1HoldBalance(0);
          window.location.replace("/login");
        }
      }
    }, 10000);

    // Auto-refresh user & wallet state every 30s if logged in and tab is active
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && getAuthToken()) {
        fetchUserData().catch(() => {});
      }
    }, 30000);

    // Window focus handler: refreshes activity and user state
    const handleWindowFocus = () => {
      lastActiveRef.current = Date.now();
      const now = Date.now();
      if (now - lastFetchFocusRef.current < 20000) return;
      lastFetchFocusRef.current = now;
      if (document.visibilityState === "visible" && getAuthToken()) {
        fetchUserData().catch(() => {});
      }
    };

    window.addEventListener("focus", handleWindowFocus);
    document.addEventListener("visibilitychange", handleWindowFocus);
    window.addEventListener("PramanPay_wallet_updated", handleWindowFocus);

    return () => {
      window.removeEventListener(AUTH_SESSION_EVENT, loadSession);
      clearInterval(interval);
      clearInterval(inactivityInterval);
      activityEvents.forEach((evt) => window.removeEventListener(evt, recordUserActivity));
      window.removeEventListener(USER_ACTIVITY_EVENT, recordUserActivity);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("visibilitychange", handleWindowFocus);
      window.removeEventListener("PramanPay_wallet_updated", handleWindowFocus);
    };
  }, [fetchUserData]);

  const signOut = useCallback(async () => {
    clearAuthSession();
    setSession(null);
    setUser(null);
    setProfile(null);
    setRole(null);
    setIsMasterAdmin(false);
    setPermissions(DEFAULT_PERMISSIONS);
    setWalletBalance(0);
    setEWalletBalance(0);
    setAdminHoldBalance(0);
    setT1HoldBalance(0);
    window.location.replace("/login");
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!getAuthToken()) return;
    await fetchUserData();
  }, [fetchUserData]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role,
        loading,
        isMasterAdmin,
        permissions,
        signOut,
        refreshProfile,
        walletBalance,
        eWalletBalance,
        adminHoldBalance,
        t1HoldBalance,
        settlementType,
        isT0Enabled,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
