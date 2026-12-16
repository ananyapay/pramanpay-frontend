import { useState, useEffect, useCallback, useRef, useMemo, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users, Search, UserPlus, CheckCircle2, XCircle, Clock,
  MoreVertical, Pencil, Edit, GitBranch, ShieldAlert, ShieldCheck, KeyRound, LogIn, Settings2, Upload,
  Ban, Store, UserCheck, UserX, Wallet, Loader2, ArrowRight, ArrowLeft, RefreshCw, Zap,
  Lock, Unlock, AlertTriangle, Coins, Eye, EyeOff, Copy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { apiFetch } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import { uploadFileToBackend, toFileUrl } from "@/services/files";
import {
  SearchableCombobox,
  type ComboboxOption,
  type ComboboxSuggestion,
} from "@/components/ui/searchable-combobox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import { StaffPermissionsDialog } from "@/components/dashboards/StaffPermissionsDialog";
import { usePermissions } from "@/hooks/usePermissions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Trash2 } from "lucide-react";

type AppRole = "admin" | "super_distributor" | "master_distributor" | "distributor" | "retailer";

interface UserRow {
  id: string;
  user_id: string;
  full_name: string;
  phone: string | null;
  business_name: string | null;
  kyc_status: string;
  status: string;
  parent_id: string | null;
  created_at: string;
  role?: AppRole;
  walletBalance?: number;
  qrWalletBalance?: number;
  eWalletBalance?: number;
  adminHoldBalance?: number;
  disabledServices?: string[];
  uid?: string;
  email?: string;
  password?: string | null;
  aadhaarNumber?: string | null;
  panNumber?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankIfsc?: string | null;
  bankAccountHolder?: string | null;
  settlementType?: string;
  t1Balance?: number;
  aadhaarImagePath?: string | null;
  panImagePath?: string | null;
  kycDocuments?: Array<{
    id: string;
    docType: string;
    filePath: string;
    fileName: string;
    status: string;
  }>;
}

const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Admin",
  super_distributor: "Super Distributor",
  master_distributor: "Master Distributor",
  distributor: "Distributor",
  retailer: "Retailer",
};

const ROLE_LEVEL: Record<string, number> = {
  admin: 1, super_distributor: 2, master_distributor: 3, distributor: 4, retailer: 5,
};

const CREATABLE_ROLES: { value: AppRole; label: string }[] = [
  { value: "super_distributor", label: "Super Distributor" },
  { value: "master_distributor", label: "Master Distributor" },
  { value: "distributor", label: "Distributor" },
  { value: "retailer", label: "Retailer" },
];

const kycBadge: Record<string, { icon: typeof CheckCircle2; className: string }> = {
  verified: { icon: CheckCircle2, className: "text-success" },
  pending: { icon: Clock, className: "text-warning" },
  rejected: { icon: XCircle, className: "text-destructive" },
};

interface ServiceToggle {
  service_key: string;
  service_label: string;
  is_enabled: boolean;
  user_disabled: boolean;
}

const MASTER_SERVICES_CONFIG = [
  { key: "payout", label: "Payout Service" },
  { key: "co_pg1", label: "CO PG1" },
  { key: "cs_pg2", label: "CS PG2" },
  { key: "cc_bill_pay", label: "Credit Card Bill Pay" },
  { key: "upi_qr", label: "UPI QR Collection" },
  { key: "aeps", label: "AEPS Service" },
  { key: "bbps", label: "BBPS QR" },
  { key: "bbps_ab", label: "BBPS AB" },
  { key: "pos", label: "POS Terminal" },
];

export default function DashboardUsers() {
  const { user: currentUser, role: myRole } = useAuth();
  const { hasPermission, isAdmin: isGlobalAdmin } = usePermissions();
  const { toast } = useToast();
  const isAdmin = myRole === "admin";
  const canManage = myRole ? ROLE_LEVEL[myRole] < 5 : false;
  const isMasterAdmin = currentUser?.isMasterAdmin;
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [processing, setProcessing] = useState(false);
  const [impersonating, setImpersonating] = useState(false);
  const [walletTotals, setWalletTotals] = useState<Record<string, number>>({});

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formBusiness, setFormBusiness] = useState("");
  const [formRole, setFormRole] = useState<AppRole | "">("");
  const [formParent, setFormParent] = useState("admin");
  // KYC fields
  const [formAadhaar, setFormAadhaar] = useState("");
  const [formPan, setFormPan] = useState("");
  const [formAadhaarFile, setFormAadhaarFile] = useState<File | null>(null);
  const [formAadhaarBackFile, setFormAadhaarBackFile] = useState<File | null>(null);
  const [formPanFile, setFormPanFile] = useState<File | null>(null);
  // Bank fields
  const [formBankName, setFormBankName] = useState("");
  const [formBankAcct, setFormBankAcct] = useState("");
  const [formBankIfsc, setFormBankIfsc] = useState("");
  const [formBankHolder, setFormBankHolder] = useState("");
  const [formPassbookFile, setFormPassbookFile] = useState<File | null>(null);

  const aadhaarInputRef = useRef<HTMLInputElement>(null);
  const aadhaarBackInputRef = useRef<HTMLInputElement>(null);
  const panInputRef = useRef<HTMLInputElement>(null);
  const passbookInputRef = useRef<HTMLInputElement>(null);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editBusiness, setEditBusiness] = useState("");
  const [editPan, setEditPan] = useState("");
  const [editAadhaar, setEditAadhaar] = useState("");
  const [editBankName, setEditBankName] = useState("");
  const [editBankAccount, setEditBankAccount] = useState("");
  const [editBankIfsc, setEditBankIfsc] = useState("");
  const [editBankHolder, setEditBankHolder] = useState("");
  const [showAdvancedKyc, setShowAdvancedKyc] = useState(false);
  const [selectedPreviewImg, setSelectedPreviewImg] = useState<{ title: string; url: string } | null>(null);
  const [editPassword, setEditPassword] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);

  // Map / Remap Upline dialog states
  const [mapOpen, setMapOpen] = useState(false);
  const [mapUser, setMapUser] = useState<UserRow | null>(null);
  const [mapSelectedParent, setMapSelectedParent] = useState<string>("admin");
  const [confirmMapOpen, setConfirmMapOpen] = useState(false);
  const [mappingLoading, setMappingLoading] = useState(false);

  // Change role dialog
  const [roleOpen, setRoleOpen] = useState(false);
  const [roleUser, setRoleUser] = useState<UserRow | null>(null);
  const [newRole, setNewRole] = useState<AppRole | "">("");

  // Reset password dialog
  const [resetOpen, setResetOpen] = useState(false);
  const [resetUser, setResetUser] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");

  // Service management dialog
  const [serviceOpen, setServiceOpen] = useState(false);
  const [serviceUser, setServiceUser] = useState<UserRow | null>(null);
  const [serviceToggles, setServiceToggles] = useState<ServiceToggle[]>([]);
  const [togglingService, setTogglingService] = useState<string | null>(null);
  
  // Delete dialog
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserRow | null>(null);

  // Permissions dialog
  const [permsOpen, setPermsOpen] = useState(false);
  const [permsUser, setPermsUser] = useState<UserRow | null>(null);
  const [permsData, setPermsData] = useState<any>(null);

  // Wallet Adjustment dialog
  const [walletAdjOpen, setWalletAdjOpen] = useState(false);
  const [walletAdjUser, setWalletAdjUser] = useState<UserRow | null>(null);
  const [walletAdjType, setWalletAdjType] = useState<"Debit" | "Credit">("Credit");
  const [walletAdjTargetWallet, setWalletAdjTargetWallet] = useState<"main" | "qr">("main");
  const [walletAdjAmount, setWalletAdjAmount] = useState("");
  const [walletAdjRemark, setWalletAdjRemark] = useState("");
  const [walletAdjStep, setWalletAdjStep] = useState<"input" | "review">("input");
  const [adjustingWallet, setAdjustingWallet] = useState(false);
  const [myWalletBalance, setMyWalletBalance] = useState<number>(0);

  // Admin Hold / Unhold Wallet dialog state
  const [holdWalletOpen, setHoldWalletOpen] = useState(false);
  const [holdWalletUser, setHoldWalletUser] = useState<UserRow | null>(null);
  const [holdWalletTab, setHoldWalletTab] = useState<"hold" | "unhold">("hold");
  const [holdAmountInput, setHoldAmountInput] = useState("");
  const [holdReasonInput, setHoldReasonInput] = useState("");
  const [unholdAmountInput, setUnholdAmountInput] = useState("");
  const [unholdReasonInput, setUnholdReasonInput] = useState("");
  const [activeHoldsList, setActiveHoldsList] = useState<any[]>([]);
  const [loadingHoldsList, setLoadingHoldsList] = useState(false);
  const [processingHoldAction, setProcessingHoldAction] = useState(false);

  // Globally enabled services from Service Management
  const [enabledServices, setEnabledServices] = useState<{ id: string; serviceKey: string; serviceLabel: string }[]>([]);

  // Master service controls state
  const [masterControls, setMasterControls] = useState<Record<string, boolean>>({});
  const [togglingMasterKey, setTogglingMasterKey] = useState<string | null>(null);

  // Settlement type confirmation state (shared for bulk and per-user changes)
  type SettlementConfirmState =
    | { scope: "bulk"; nextType: "T0" | "T1" }
    | { scope: "single"; user: UserRow; nextType: "T0" | "T1" }
    | null;
  const [settlementConfirm, setSettlementConfirm] = useState<SettlementConfirmState>(null);
  const [updatingSettlement, setUpdatingSettlement] = useState(false);

  const settlementSummary = useMemo(() => {
    const nonAdmin = users.filter((u) => u.role !== "admin");
    const total = nonAdmin.length;
    const t1Count = nonAdmin.filter((u) => u.settlementType === "T1").length;
    const t0Count = total - t1Count;
    return {
      total,
      t0Count,
      t1Count,
      allT0: total > 0 && t0Count === total,
      allT1: total > 0 && t1Count === total,
    };
  }, [users]);

  const handleConfirmSettlementChange = async (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!settlementConfirm) return;
    setUpdatingSettlement(true);
    try {
      if (settlementConfirm.scope === "bulk") {
        const { nextType } = settlementConfirm;
        await apiFetch("/settlements/update-all-user-settlement-type", {
          method: "POST",
          body: JSON.stringify({
            settlementType: nextType,
            isT0Enabled: nextType === "T0",
          }),
        });
        setUsers((prev) => prev.map((usr) => ({ ...usr, settlementType: nextType })));
        toast({
          title: `Bulk Settlement Updated (${nextType === "T1" ? "T+1" : "T0"})`,
          description: `All users are now on ${nextType === "T0" ? "T0 (Instant Settlement)" : "T+1 (Held, Released 11:30 AM)"}.`,
        });
      } else {
        const { user: targetUser, nextType } = settlementConfirm;
        await apiFetch("/settlements/update-user-settlement-type", {
          method: "POST",
          body: JSON.stringify({
            targetUserId: targetUser.user_id,
            settlementType: nextType,
            isT0Enabled: nextType === "T0",
          }),
        });
        setUsers((prev) =>
          prev.map((usr) =>
            usr.user_id === targetUser.user_id ? { ...usr, settlementType: nextType } : usr
          )
        );
        toast({
          title: "Settlement Mode Updated",
          description: `${targetUser.full_name} is now on ${nextType === "T1" ? "T+1" : "T0"} mode (${nextType === "T0" ? "Instant Settlement" : "T+1 Held, Released 11:30 AM"}).`,
        });
      }
      setSettlementConfirm(null);
    } catch (err: any) {
      toast({
        title: "Failed to update settlement mode",
        description: err.message || "Could not update settlement mode",
        variant: "destructive",
      });
    } finally {
      setUpdatingSettlement(false);
    }
  };

  const fetchEnabledServices = useCallback(async () => {
    try {
      const res = await apiFetch("/service-config");
      if (Array.isArray(res)) {
        const active = res
          .filter((s: any) => s.isEnabled === true || s.is_enabled === true)
          .map((s: any) => ({
            id: s.id,
            serviceKey: s.serviceKey || s.service_key,
            serviceLabel: s.serviceLabel || s.service_label,
          }));
        setEnabledServices(active);
      }
    } catch (e) {
      console.warn("Failed to fetch service configs:", e);
    }
  }, []);

  // Sync Master controls based on user states
  useEffect(() => {
    if (users.length > 0 && enabledServices.length > 0) {
      const nonAdminUsers = users.filter((u) => u.role !== "admin");
      if (nonAdminUsers.length > 0) {
        setMasterControls((prev) => {
          const next = { ...prev };
          enabledServices.forEach((srv) => {
            const allDisabled = nonAdminUsers.every((u) => u.disabledServices?.includes(srv.serviceKey));
            next[srv.serviceKey] = !allDisabled;
          });
          return next;
        });
      }
    }
  }, [users, enabledServices]);

  const handleMasterToggle = async (serviceKey: string, currentEnabled: boolean) => {
    const nextState = !currentEnabled;
    setTogglingMasterKey(serviceKey);

    // Optimistic UI update for Master Controls
    setMasterControls((prev) => ({ ...prev, [serviceKey]: nextState }));

    // Optimistic UI update for all users in table (uncheck or check table checkboxes)
    setUsers((prev) =>
      prev.map((user) => {
        const currentDisabled = user.disabledServices || [];
        const newDisabled = nextState
          ? currentDisabled.filter((k) => k !== serviceKey)
          : [...new Set([...currentDisabled, serviceKey])];
        return { ...user, disabledServices: newDisabled };
      })
    );

    try {
      await apiFetch("/users/bulk-toggle-service", {
        method: "POST",
        body: JSON.stringify({ service_key: serviceKey, is_enabled: nextState }),
      });
      const svcLabel = enabledServices.find((s) => s.serviceKey === serviceKey)?.serviceLabel || serviceKey.toUpperCase();
      toast({
        title: `${svcLabel} ${nextState ? "Enabled for All" : "Disabled for All"}`,
        description: nextState
          ? `All users now have access to ${svcLabel}.`
          : `All users disabled for ${svcLabel}. You can still selectively enable specific users in the table below.`,
      });
    } catch (err: any) {
      // Revert optimistic update
      setMasterControls((prev) => ({ ...prev, [serviceKey]: currentEnabled }));
      toast({
        title: "Bulk Toggle Failed",
        description: err.message || "Failed to update service across users",
        variant: "destructive",
      });
      fetchUsers();
    } finally {
      setTogglingMasterKey(null);
    }
  };

  const handleRestoreServices = async () => {
    try {
      await apiFetch("/service-config/restore-all", { method: "POST" });
      await fetchEnabledServices();
      await fetchUsers();
      toast({
        title: "Services Restored",
        description: "All standard services active in Service Management.",
      });
    } catch (e: any) {
      toast({ title: "Sync Error", description: e.message, variant: "destructive" });
    }
  };

  useEffect(() => {
    fetchEnabledServices();
    const handleServicesUpdated = () => {
      fetchEnabledServices();
    };
    window.addEventListener("PramanPay_services_updated", handleServicesUpdated);
    return () => window.removeEventListener("PramanPay_services_updated", handleServicesUpdated);
  }, [fetchEnabledServices]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/users");
      if (data) {
        const merged: UserRow[] = (data || []).map((u: any) => ({
          ...u,
          id: u.id,
          user_id: u.userId,
          full_name: u.fullName,
          business_name: u.businessName,
          kyc_status: u.kycStatus,
          status: u.status,
          parent_id: u.parentId,
          created_at: u.createdAt,
          role: u.role,
          walletBalance: u.walletBalance,
          qrWalletBalance: u.qrWalletBalance ?? u.eWalletBalance ?? 0,
          eWalletBalance: u.eWalletBalance ?? u.qrWalletBalance ?? 0,
          adminHoldBalance: Number(u.adminHoldBalance || 0),
          disabledServices: u.disabledServices || [],
          uid: u.uid,
          email: u.email,
          settlementType: u.settlementType || "T0",
          t1Balance: u.t1Balance || 0,
          aadhaarImagePath: u.aadhaarImagePath || null,
          panImagePath: u.panImagePath || null,
          kycDocuments: u.kycDocuments || [],
        }));

        merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setUsers(merged);

        // Compute wallet totals by role
        const totals: Record<string, number> = { total: 0, super_distributor: 0, master_distributor: 0, distributor: 0, retailer: 0 };
        merged.forEach((u) => {
          const bal = Number(u.walletBalance || 0);
          totals.total += bal;
          if (u.role) totals[u.role] = (totals[u.role] || 0) + bal;
        });
        setWalletTotals(totals);
      }
    } catch (err: any) {
      console.error("Error fetching users:", err);
      toast({ title: "Fetch Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [myRole]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // Roles that the currently logged-in user is allowed to create or assign
  const availableCreatableRoles = useMemo(() => {
    if (!myRole) return [];
    if (isAdmin) return CREATABLE_ROLES;
    const myLevel = ROLE_LEVEL[myRole] || 5;
    return CREATABLE_ROLES.filter((r) => ROLE_LEVEL[r.value] > myLevel);
  }, [myRole, isAdmin]);

  // Compute eligible parent users for user creation
  const eligibleParentUsers = useMemo(() => {
    // Role hierarchy rank:
    // admin (0) > super_distributor (1) > master_distributor (2) > distributor (3) > retailer (4)
    const ROLE_RANK: Record<string, number> = {
      admin: 0,
      super_distributor: 1,
      master_distributor: 2,
      distributor: 3,
      retailer: 4,
    };

    const targetRank = formRole ? ROLE_RANK[formRole] ?? 4 : 4;

    return users.filter((u) => {
      if (u.status !== "active") return false;
      const uRank = u.role ? ROLE_RANK[u.role] ?? 99 : 99;
      // If a role is selected, parent must be strictly higher in rank (lower rank number)
      if (formRole) {
        return uRank < targetRank;
      }
      return ["super_distributor", "master_distributor", "distributor"].includes(u.role || "");
    });
  }, [formRole, users]);

  const parentComboboxOptions: ComboboxOption[] = useMemo(() => {
    const list: ComboboxOption[] = [
      {
        value: "admin",
        label: "Direct under Admin (Top Level)",
        badge: "Admin",
        sublabel: "No parent upline • Direct Root Partner under Admin",
        searchTerms: ["admin", "direct", "top level", "direct under admin", "root"],
      },
    ];

    eligibleParentUsers.forEach((u) => {
      const roleLabel = u.role ? ROLE_LABELS[u.role] || u.role : "User";
      list.push({
        value: u.id,
        label: u.full_name || u.user_id,
        badge: roleLabel,
        sublabel: `Phone: ${u.phone || "N/A"} • ${u.business_name || "Personal"} • Role: ${roleLabel}`,
        searchTerms: [
          u.full_name || "",
          u.phone || "",
          u.business_name || "",
          u.role || "",
          roleLabel,
          u.user_id || "",
        ],
      });
    });

    return list;
  }, [eligibleParentUsers]);

  const parentSuggestions: ComboboxSuggestion[] = useMemo(() => {
    const suggestions: ComboboxSuggestion[] = [
      { value: "admin", label: "👑 Direct under Admin", shortName: "Admin" },
    ];

    eligibleParentUsers.slice(0, 4).forEach((u) => {
      suggestions.push({
        value: u.id,
        label: `${u.full_name} (${ROLE_LABELS[u.role!] || u.role})`,
        shortName: (u.full_name || "").split(" ")[0],
      });
    });

    return suggestions;
  }, [eligibleParentUsers]);

  const selectedParentUser = useMemo(() => {
    if (!formParent || formParent === "admin") return null;
    return users.find((u) => u.id === formParent || u.user_id === formParent) || null;
  }, [formParent, users]);

  const invokeManageUser = async (action: string, target_user_id: string, extra: Record<string, any> = {}) => {
    setProcessing(true);
    try {
      // These actions can now be handled by the Express backend
      const res = await apiFetch("/users/manage", {
        method: "POST",
        body: JSON.stringify({ action, target_user_id, ...extra }),
      });
      toast({ title: "Success", description: res.message || "Action completed." });

      fetchUsers();
      return true;
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
      return false;
    } finally {
      setProcessing(false);
    }
  };

  const uploadDocImage = async (userId: string, file: File, docType: string): Promise<string | null> => {
    try {
      const uploaded = await uploadFileToBackend(file, `user-documents/${userId}/${docType}`);
      return uploaded?.filePath || null;
    } catch (error) {
      console.error("Upload error:", error);
      return null;
    }
  };

  const handleCreate = async () => {
    // ─── 1. Strict Validation: Basic Information ───
    if (!formName.trim()) {
      toast({ title: "Missing Name", description: "Full Name is required.", variant: "destructive" });
      return;
    }
    const cleanEmail = formEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast({ title: "Invalid Email", description: "A valid email address is required.", variant: "destructive" });
      return;
    }
    if (!formPassword || formPassword.length < 6) {
      toast({ title: "Password Required", description: "Password must be at least 6 characters.", variant: "destructive" });
      return;
    }
    const cleanPhone = formPhone.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      toast({ title: "Invalid Phone", description: "10-digit mobile number is mandatory.", variant: "destructive" });
      return;
    }
    if (!formBusiness.trim()) {
      toast({ title: "Missing Business Name", description: "Business / Shop Name is mandatory.", variant: "destructive" });
      return;
    }
    if (!formRole) {
      toast({ title: "Missing Role", description: "Please select a Role.", variant: "destructive" });
      return;
    }

    // ─── 2. Strict Validation: KYC Details & Documents ───
    const cleanAadhaar = formAadhaar.replace(/\D/g, "");
    if (cleanAadhaar.length !== 12) {
      toast({ title: "Invalid Aadhaar", description: "12-digit Aadhaar number is mandatory.", variant: "destructive" });
      return;
    }
    const cleanPan = formPan.trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      toast({ title: "Invalid PAN", description: "Valid 10-character PAN number (e.g. ABCDE1234F) is mandatory.", variant: "destructive" });
      return;
    }
    if (!formAadhaarFile) {
      toast({ title: "Missing Document", description: "Aadhaar Front photo is mandatory.", variant: "destructive" });
      return;
    }
    if (!formAadhaarBackFile) {
      toast({ title: "Missing Document", description: "Aadhaar Back photo is mandatory.", variant: "destructive" });
      return;
    }
    if (!formPanFile) {
      toast({ title: "Missing Document", description: "PAN Card document photo is mandatory.", variant: "destructive" });
      return;
    }

    // ─── 3. Strict Validation: Bank Settlement Details & Passbook ───
    if (!formBankName.trim()) {
      toast({ title: "Missing Bank Name", description: "Bank Name is mandatory.", variant: "destructive" });
      return;
    }
    if (!formBankHolder.trim()) {
      toast({ title: "Missing Account Holder", description: "Account Holder Name is mandatory.", variant: "destructive" });
      return;
    }
    if (!formBankAcct.trim() || formBankAcct.trim().length < 8) {
      toast({ title: "Missing Account Number", description: "Valid Bank Account Number is mandatory.", variant: "destructive" });
      return;
    }
    const cleanIfsc = formBankIfsc.trim().toUpperCase();
    if (!cleanIfsc || cleanIfsc.length !== 11) {
      toast({ title: "Invalid IFSC", description: "11-character Bank IFSC code (e.g. SBIN0001234) is mandatory.", variant: "destructive" });
      return;
    }
    if (!formPassbookFile) {
      toast({ title: "Missing Passbook", description: "Bank Passbook or Cancelled Cheque photo is mandatory.", variant: "destructive" });
      return;
    }

    setProcessing(true);
    try {
      // 1. Create user in database
      const res = await apiFetch("/users", {
        method: "POST",
        body: JSON.stringify({
          email: cleanEmail,
          password: formPassword,
          full_name: formName.trim(),
          phone: cleanPhone,
          business_name: formBusiness.trim(),
          role: formRole,
          parent_id: formParent === "admin" ? null : (formParent || null),
          aadhaar_number: cleanAadhaar,
          pan_number: cleanPan,
          bank_name: formBankName.trim(),
          bank_account_number: formBankAcct.trim(),
          bank_ifsc: cleanIfsc,
          bank_account_holder: formBankHolder.trim(),
        }),
      });

      const newUserId = res?.user?.id || res?.data?.user?.id;
      if (!newUserId) throw new Error("Failed to read new user id from response");

      // 2. Upload all 4 mandatory KYC documents in parallel
      const [aadhaarFrontPath, aadhaarBackPath, panPath, passbookPath] = await Promise.all([
        uploadDocImage(newUserId, formAadhaarFile, "aadhaar_front"),
        uploadDocImage(newUserId, formAadhaarBackFile, "aadhaar_back"),
        uploadDocImage(newUserId, formPanFile, "pan"),
        uploadDocImage(newUserId, formPassbookFile, "passbook"),
      ]);

      // 3. Attach documents to profile & KYC register
      await apiFetch("/users/manage", {
        method: "POST",
        body: JSON.stringify({
          action: "update_documents",
          target_user_id: newUserId,
          aadhaar_image_path: aadhaarFrontPath,
          aadhaar_back_image_path: aadhaarBackPath,
          pan_image_path: panPath,
          passbook_image_path: passbookPath,
        }),
      });

      toast({ title: "User created successfully! 🎉", description: `${formName} added as ${ROLE_LABELS[formRole as AppRole] || formRole} with all documents.` });
      setCreateOpen(false);
      resetCreateForm();
      fetchUsers();
    } catch (err: any) {
      toast({ title: "Creation Error", description: err.message, variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const resetCreateForm = () => {
    setFormEmail("");
    setFormPassword("");
    setFormName("");
    setFormPhone("");
    setFormBusiness("");
    setFormRole(availableCreatableRoles[0]?.value || "");
    setFormParent(isAdmin ? "admin" : (currentUser?.id || "admin"));
    setFormAadhaar("");
    setFormPan("");
    setFormAadhaarFile(null);
    setFormAadhaarBackFile(null);
    setFormPanFile(null);
    setFormPassbookFile(null);
    setFormBankName("");
    setFormBankAcct("");
    setFormBankIfsc("");
    setFormBankHolder("");
  };

  const handleEditSave = async () => {
    if (!editUser) return;
    const cleanEmail = editEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast({ title: "Invalid Email", description: "Please enter a valid email address.", variant: "destructive" });
      return;
    }

    const payload: Record<string, any> = {
      full_name: editName,
      phone: editPhone,
      business_name: editBusiness,
    };

    if (isAdmin && newPasswordInput.trim()) {
      if (newPasswordInput.trim().length < 6) {
        toast({ title: "Password Too Short", description: "Password must be at least 6 characters.", variant: "destructive" });
        return;
      }
      payload.new_password = newPasswordInput.trim();
    }

    // Only pass email if admin
    if (isAdmin) {
      payload.email = cleanEmail;
      payload.pan_number = editPan;
      payload.aadhaar_number = editAadhaar;
      payload.bank_name = editBankName;
      payload.bank_account_number = editBankAccount;
      payload.bank_ifsc = editBankIfsc;
      payload.bank_account_holder = editBankHolder;
    }

    const ok = await invokeManageUser("edit_profile", editUser.user_id, payload);
    if (ok) {
      const updatedPass = newPasswordInput.trim() ? newPasswordInput.trim() : editPassword;
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === editUser.user_id
            ? {
                ...u,
                full_name: editName,
                phone: editPhone,
                email: cleanEmail || u.email,
                business_name: editBusiness,
                panNumber: editPan || (u as any).panNumber,
                aadhaarNumber: editAadhaar || (u as any).aadhaarNumber,
                bankName: editBankName || (u as any).bankName,
                bankAccountNumber: editBankAccount || (u as any).bankAccountNumber,
                bankIfsc: editBankIfsc || (u as any).bankIfsc,
                bankAccountHolder: editBankHolder || (u as any).bankAccountHolder,
                password: updatedPass || u.password,
              }
            : u
        )
      );
      setEditOpen(false);
    }
  };

  const handleRoleSave = async () => {
    if (!roleUser || !newRole) return;
    const ok = await invokeManageUser("change_role", roleUser.user_id, { new_role: newRole });
    if (ok) setRoleOpen(false);
  };

  const handleResetSave = async () => {
    if (!resetUser || !newPassword) return;
    if (newPassword.length < 6) {
      toast({ title: "Weak password", description: "Min 6 characters.", variant: "destructive" });
      return;
    }
    const ok = await invokeManageUser("reset_password", resetUser.user_id, { new_password: newPassword });
    if (ok) { setResetOpen(false); setNewPassword(""); }
  };

  const handleToggleBlock = async (u: UserRow) => {
    const action = u.status === "active" ? "block" : "unblock";
    await invokeManageUser(action, u.user_id);
  };

  const handleImpersonate = async (u: UserRow) => {
    // Open window synchronously to avoid popup blocker
    const newWindow = window.open("about:blank", "_blank");
    setImpersonating(true);
    try {
      const res = await apiFetch("/users/manage", {
        method: "POST",
        body: JSON.stringify({ action: "impersonate", target_user_id: u.user_id }),
      });

      const { code, user_id } = res;
      if (!code) throw new Error("Failed to get impersonation code");

      // Set URL in the pre-opened tab (short-lived one-time code, never raw JWT)
      const params = new URLSearchParams({
        code,
        user_id: user_id || u.user_id,
        name: u.full_name || "User",
      });
      
      const impersonateUrl = `${window.location.origin}/impersonate?${params.toString()}`;
      if (newWindow) {
        newWindow.location.href = impersonateUrl;
      } else {
        // Fallback just in case
        window.open(impersonateUrl, "_blank");
      }
      
      toast({ title: `Opened ${u.full_name}'s session`, description: "A new tab has been opened with the impersonated session." });
    } catch (err: any) {
      if (newWindow) newWindow.close();
      toast({ title: "Impersonation failed", description: err.message, variant: "destructive" });
    } finally {
      setImpersonating(false);
    }
  };

  const openServiceManagement = async (u: UserRow) => {
    setServiceUser(u);
    try {
      const services = await apiFetch(`/users/${u.user_id}/services`);
      if (services) {
        setServiceToggles(services);
        setServiceOpen(true);
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleServiceToggle = async (serviceKey: string, currentlyDisabled: boolean) => {
    if (!serviceUser) return;
    setTogglingService(serviceKey);
    try {
      const ok = await invokeManageUser("toggle_service", serviceUser.user_id, {
        service_key: serviceKey,
        is_enabled: currentlyDisabled,
      });
      if (ok) {
        setServiceToggles((prev) =>
          prev.map((s) => s.service_key === serviceKey ? { ...s, user_disabled: !currentlyDisabled } : s)
        );
      }
    } finally {
      setTogglingService(null);
    }
  };

  const handleUserTableServiceToggle = async (userId: string, serviceKey: string, currentlyChecked: boolean) => {
    // Optimistically toggle service for user
    setUsers((prev) =>
      prev.map((user) => {
        if (user.user_id !== userId) return user;
        const currentDisabled = user.disabledServices || [];
        const newDisabled = currentlyChecked
          ? [...currentDisabled, serviceKey]
          : currentDisabled.filter((k) => k !== serviceKey);
        return { ...user, disabledServices: newDisabled };
      })
    );

    try {
      const ok = await invokeManageUser("toggle_service", userId, {
        service_key: serviceKey,
        is_enabled: !currentlyChecked,
      });
      if (!ok) {
        // Revert
        setUsers((prev) =>
          prev.map((user) => {
            if (user.user_id !== userId) return user;
            const currentDisabled = user.disabledServices || [];
            const reverted = !currentlyChecked
              ? [...currentDisabled, serviceKey]
              : currentDisabled.filter((k) => k !== serviceKey);
            return { ...user, disabledServices: reverted };
          })
        );
      }
    } catch {
      // Revert on exception
      setUsers((prev) =>
        prev.map((user) => {
          if (user.user_id !== userId) return user;
          const currentDisabled = user.disabledServices || [];
          const reverted = !currentlyChecked
            ? [...currentDisabled, serviceKey]
            : currentDisabled.filter((k) => k !== serviceKey);
          return { ...user, disabledServices: reverted };
        })
      );
    }
  };

  const openEdit = (u: UserRow) => {
    setEditUser(u);
    setEditName(u.full_name || "");
    setEditPhone(u.phone || "");
    setEditEmail(u.email || "");
    setEditBusiness(u.business_name || "");
    setEditPan((u as any).panNumber || (u as any).pan_number || "");
    setEditAadhaar((u as any).aadhaarNumber || (u as any).aadhaar_number || "");
    setEditBankName((u as any).bankName || (u as any).bank_name || "");
    setEditBankAccount((u as any).bankAccountNumber || (u as any).bank_account_number || "");
    setEditBankIfsc((u as any).bankIfsc || (u as any).bank_ifsc || "");
    setEditBankHolder((u as any).bankAccountHolder || (u as any).bank_account_holder || "");
    setShowAdvancedKyc(false);

    // Password view & update state (admin only)
    setEditPassword(u.password || "");
    setNewPasswordInput("");
    setShowPassword(false);
    setShowNewPassword(false);

    if (isAdmin && !u.password) {
      setLoadingPassword(true);
      apiFetch(`/api/users/${u.user_id}/password`)
        .then((res: any) => {
          if (res?.success && res.password) {
            setEditPassword(res.password);
            setUsers((prev) =>
              prev.map((usr) => (usr.user_id === u.user_id ? { ...usr, password: res.password } : usr))
            );
          }
        })
        .catch(() => {})
        .finally(() => setLoadingPassword(false));
    }

    setEditOpen(true);
  };


  // ─── Map User Upline Logic ──────────────────────────────────────────
  const openMapDialog = (u: UserRow) => {
    setMapUser(u);
    setMapSelectedParent(u.parent_id || "admin");
    setMapOpen(true);
  };

  const eligibleMapParents = useMemo(() => {
    if (!mapUser || !mapUser.role) return [];
    const targetLevel = ROLE_LEVEL[mapUser.role] || 5;

    // Filter candidate parents: must have strictly higher hierarchy rank (lower number)
    return users.filter((u) => {
      if (u.user_id === mapUser.user_id || u.id === mapUser.id) return false;
      if (!u.role) return false;
      const uLevel = ROLE_LEVEL[u.role] || 99;
      return uLevel < targetLevel;
    });
  }, [mapUser, users]);

  const handleTriggerConfirmMap = () => {
    if (!mapUser) return;
    const currentParent = mapUser.parent_id || "admin";
    if (mapSelectedParent === currentParent) {
      toast({
        title: "No Change",
        description: "Selected upline is already the current upline of this user.",
      });
      return;
    }
    setConfirmMapOpen(true);
  };

  const handleExecuteRemap = async () => {
    if (!mapUser) return;
    setMappingLoading(true);
    try {
      const ok = await invokeManageUser("remap_parent", mapUser.user_id, {
        new_parent_id: mapSelectedParent,
      });
      if (ok) {
        const newParentIdVal = mapSelectedParent === "admin" ? null : mapSelectedParent;
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === mapUser.user_id
              ? { ...u, parent_id: newParentIdVal }
              : u
          )
        );
        setConfirmMapOpen(false);
        setMapOpen(false);
      }
    } finally {
      setMappingLoading(false);
    }
  };

    const openRoleChange = (u: UserRow) => {
    setRoleUser(u);
    setNewRole(u.role || "");
    setRoleOpen(true);
  };

  const openReset = (u: UserRow) => {
    setResetUser(u);
    setNewPassword("");
    setResetOpen(true);
  };

  const openPerms = (u: UserRow) => {
    setPermsUser(u);
    // The fetchUsers call already brings permissions for admins (from staff.ts)
    // We need to find the correct entry or fetch it. 
    // In our case, the 'users' array contains the full row, let's see if permissions are there
    const fullUser = users.find(user => user.user_id === u.user_id);
    setPermsData((fullUser as any)?.permissions || {});
    setPermsOpen(true);
  };

  const handleDeleteClick = (u: UserRow) => {
    setUserToDelete(u);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    const ok = await invokeManageUser("delete", userToDelete.user_id);
    if (ok) setDeleteDialogOpen(false);
  };

  const openWalletAdj = (u: UserRow) => {
    setWalletAdjUser(u);
    setWalletAdjType("Credit");
    setWalletAdjTargetWallet("main");
    setWalletAdjAmount("");
    setWalletAdjRemark("");
    setWalletAdjStep("input");
    setWalletAdjOpen(true);
    if (!isAdmin) {
      apiFetch("/wallet").then((res: any) => {
        if (res && typeof res.balance === "number") {
          setMyWalletBalance(Number(res.balance));
        }
      }).catch(() => {});
    }
  };

  const handleWalletAdjReview = () => {
    if (!walletAdjUser) return;
    const amt = Number(walletAdjAmount);
    if (!amt || isNaN(amt) || amt <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount greater than 0.",
        variant: "destructive",
      });
      return;
    }
    if (!isAdmin) {
      if (amt > myWalletBalance) {
        toast({
          title: "Insufficient Balance",
          description: `You only have ₹${myWalletBalance.toLocaleString("en-IN")} available in your main wallet. Cannot transfer ₹${amt.toLocaleString("en-IN")}.`,
          variant: "destructive",
        });
        return;
      }
    } else {
      const current = walletAdjTargetWallet === "qr"
        ? Number(walletAdjUser.qrWalletBalance || walletAdjUser.eWalletBalance || 0)
        : Number(walletAdjUser.walletBalance || 0);
      if (walletAdjType === "Debit" && amt > current) {
        toast({
          title: "Insufficient Balance",
          description: `Cannot debit ₹${amt.toLocaleString("en-IN")}. Current user ${walletAdjTargetWallet === "qr" ? "QR" : "Main"} Wallet balance is ₹${current.toLocaleString("en-IN")}.`,
          variant: "destructive",
        });
        return;
      }
    }
    setWalletAdjStep("review");
  };

  const handleWalletAdjConfirm = async () => {
    if (!walletAdjUser) return;
    const amt = Number(walletAdjAmount);
    if (!amt || isNaN(amt) || amt <= 0) return;

    setAdjustingWallet(true);
    try {
      const res = await apiFetch("/wallet/adjust", {
        method: "POST",
        body: JSON.stringify({
          target_user_id: walletAdjUser.user_id,
          type: walletAdjType.toLowerCase(),
          wallet_type: walletAdjTargetWallet,
          amount: amt,
          remark: walletAdjRemark.trim() || undefined,
        }),
      });

      const isQr = walletAdjTargetWallet === "qr";
      const currentTargetBal = isQr
        ? Number(walletAdjUser.qrWalletBalance || walletAdjUser.eWalletBalance || 0)
        : Number(walletAdjUser.walletBalance || 0);

      const updatedBalance = Number(
        res.newBalance !== undefined
          ? res.newBalance
          : walletAdjType === "Credit"
          ? currentTargetBal + amt
          : currentTargetBal - amt
      );

      toast({
        title: `${isQr ? "QR Wallet" : "Main Wallet"} Adjusted Successfully`,
        description: `₹${amt.toLocaleString("en-IN")} ${walletAdjType === "Credit" ? "credited to" : "debited from"} ${walletAdjUser.full_name || walletAdjUser.user_id} (${isQr ? "QR Wallet" : "Main Wallet"}). New balance: ₹${updatedBalance.toLocaleString("en-IN")}`,
      });

      // Update local state row immediately so table reflects change
      setUsers((prev) =>
        prev.map((u) => {
          if (u.user_id !== walletAdjUser.user_id) return u;
          return isQr
            ? { ...u, qrWalletBalance: updatedBalance, eWalletBalance: updatedBalance }
            : { ...u, walletBalance: updatedBalance };
        })
      );

      if (!isAdmin) {
        setMyWalletBalance((prev) => Math.max(0, prev - amt));
      }

      setWalletAdjOpen(false);
      fetchUsers();
      window.dispatchEvent(new Event("PramanPay_wallet_updated"));
    } catch (err: any) {
      toast({
        title: "Adjustment Failed",
        description: err.message || "Failed to adjust user wallet",
        variant: "destructive",
      });
    } finally {
      setAdjustingWallet(false);
    }
  };

  const fetchActiveHoldsList = async (targetUserId: string) => {
    setLoadingHoldsList(true);
    try {
      const res = await apiFetch(`/users/${targetUserId}/wallet-holds`);
      if (res && res.success) {
        setActiveHoldsList(res.activeHolds || []);
        setHoldWalletUser((prev) =>
          prev && prev.user_id === targetUserId
            ? {
                ...prev,
                walletBalance: res.availableBalance,
                adminHoldBalance: res.totalHeld,
              }
            : prev
        );
      }
    } catch (err: any) {
      console.warn("Failed to fetch wallet holds list:", err.message);
    } finally {
      setLoadingHoldsList(false);
    }
  };

  const openHoldWalletDialog = (u: UserRow) => {
    setHoldWalletUser(u);
    setHoldAmountInput("");
    setHoldReasonInput("");
    setUnholdAmountInput("");
    setUnholdReasonInput("");
    setHoldWalletTab(Number(u.adminHoldBalance || 0) > 0 ? "unhold" : "hold");
    setHoldWalletOpen(true);
    fetchActiveHoldsList(u.user_id);
  };

  const handleExecuteHold = async () => {
    if (!holdWalletUser) return;
    const amt = Number(holdAmountInput);
    if (!amt || isNaN(amt) || amt <= 0) {
      toast({
        title: "Invalid Hold Amount",
        description: "Please enter a valid amount greater than ₹0 to hold.",
        variant: "destructive",
      });
      return;
    }
    const available = Number(holdWalletUser.walletBalance || 0);
    if (amt > available) {
      toast({
        title: "Exceeds Available Balance",
        description: `Cannot hold ₹${amt.toLocaleString("en-IN")}. Current available Main Wallet balance is ₹${available.toLocaleString("en-IN")}.`,
        variant: "destructive",
      });
      return;
    }
    if (!holdReasonInput.trim()) {
      toast({
        title: "Reason Required",
        description: "Please provide a reason or remark for placing this wallet hold.",
        variant: "destructive",
      });
      return;
    }

    setProcessingHoldAction(true);
    try {
      const res = await apiFetch("/users/wallet-hold", {
        method: "POST",
        body: JSON.stringify({
          target_user_id: holdWalletUser.user_id,
          amount: amt,
          reason: holdReasonInput.trim(),
        }),
      });

      const newBal = Number(res.newBalance ?? (available - amt));
      const newHeld = Number(res.adminHoldBalance ?? (Number(holdWalletUser.adminHoldBalance || 0) + amt));

      toast({
        title: "Wallet Hold Placed 🔒",
        description: `₹${amt.toLocaleString("en-IN")} held from ${holdWalletUser.full_name || holdWalletUser.user_id}'s Main Wallet. Remaining Available: ₹${newBal.toLocaleString("en-IN")}.`,
      });

      // Update local states immediately
      setHoldWalletUser((prev) =>
        prev ? { ...prev, walletBalance: newBal, adminHoldBalance: newHeld } : prev
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === holdWalletUser.user_id
            ? { ...u, walletBalance: newBal, adminHoldBalance: newHeld }
            : u
        )
      );

      setHoldAmountInput("");
      setHoldReasonInput("");
      fetchActiveHoldsList(holdWalletUser.user_id);
      window.dispatchEvent(new Event("PramanPay_wallet_updated"));
    } catch (err: any) {
      toast({
        title: "Failed to Place Hold",
        description: err.message || "Failed to hold user wallet funds",
        variant: "destructive",
      });
    } finally {
      setProcessingHoldAction(false);
    }
  };

  const handleExecuteUnhold = async (holdId?: string, customAmount?: number) => {
    if (!holdWalletUser) return;
    const amtToUnhold = customAmount !== undefined ? customAmount : Number(unholdAmountInput);

    if (!holdId && (!amtToUnhold || isNaN(amtToUnhold) || amtToUnhold <= 0)) {
      toast({
        title: "Invalid Unhold Amount",
        description: "Please enter a valid amount greater than ₹0 to unhold.",
        variant: "destructive",
      });
      return;
    }

    const totalHeld = Number(holdWalletUser.adminHoldBalance || 0);
    if (!holdId && amtToUnhold > totalHeld) {
      toast({
        title: "Exceeds Held Balance",
        description: `Cannot unhold ₹${amtToUnhold.toLocaleString("en-IN")}. Total active admin hold is ₹${totalHeld.toLocaleString("en-IN")}.`,
        variant: "destructive",
      });
      return;
    }

    setProcessingHoldAction(true);
    try {
      const res = await apiFetch("/users/wallet-unhold", {
        method: "POST",
        body: JSON.stringify({
          target_user_id: holdWalletUser.user_id,
          hold_id: holdId,
          amount: holdId ? undefined : amtToUnhold,
          reason: unholdReasonInput.trim() || undefined,
        }),
      });

      const newBal = Number(res.newBalance);
      const newHeld = Number(res.adminHoldBalance);

      toast({
        title: "Wallet Funds Unheld 🔓",
        description: `Funds successfully released back to ${holdWalletUser.full_name || holdWalletUser.user_id}'s Main Wallet. Available: ₹${newBal.toLocaleString("en-IN")}.`,
      });

      // Update local states immediately
      setHoldWalletUser((prev) =>
        prev ? { ...prev, walletBalance: newBal, adminHoldBalance: newHeld } : prev
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === holdWalletUser.user_id
            ? { ...u, walletBalance: newBal, adminHoldBalance: newHeld }
            : u
        )
      );

      setUnholdAmountInput("");
      setUnholdReasonInput("");
      fetchActiveHoldsList(holdWalletUser.user_id);
      window.dispatchEvent(new Event("PramanPay_wallet_updated"));
    } catch (err: any) {
      toast({
        title: "Failed to Unhold Funds",
        description: err.message || "Failed to release wallet hold",
        variant: "destructive",
      });
    } finally {
      setProcessingHoldAction(false);
    }
  };

  const filtered = users.filter((u) => {
    if (u.role === "admin") return false;
    const q = searchInput.toLowerCase();
    const matchesSearch = !q || u.full_name?.toLowerCase().includes(q) || u.phone?.toLowerCase().includes(q) ||
      u.business_name?.toLowerCase().includes(q) || u.role?.toLowerCase().includes(q) || u.uid?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
    const matchesRole = filterRole === "all" || u.role === filterRole;
    const matchesStatus = filterStatus === "all" || u.status === filterStatus;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const canManageUser = (u: UserRow) => {
    if (!myRole || !u.role) return false;
    if (u.user_id === currentUser?.id) return false;
    if (isAdmin) return true;
    return ROLE_LEVEL[myRole] < ROLE_LEVEL[u.role];
  };

  const formatINR = (v: number) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;



  const handleCardClick = (roleFilter: string) => {
    setFilterRole(filterRole === roleFilter ? "all" : roleFilter);
  };

  const statsCards = [
    { label: "Total Users", value: users.length, sub: formatINR(walletTotals.total || 0), icon: Users, color: "text-primary bg-primary/10", filterKey: "all" },
    ...(isAdmin ? [{ label: "Super Distributors", value: users.filter(u => u.role === "super_distributor").length, sub: formatINR(walletTotals.super_distributor || 0), icon: ShieldCheck, color: "text-chart-1 bg-chart-1/10", filterKey: "super_distributor" }] : []),
    ...(myRole && ROLE_LEVEL[myRole] <= 2 ? [{ label: "Master Distributors", value: users.filter(u => u.role === "master_distributor").length, sub: formatINR(walletTotals.master_distributor || 0), icon: ShieldAlert, color: "text-chart-3 bg-chart-3/10", filterKey: "master_distributor" }] : []),
    ...(myRole && ROLE_LEVEL[myRole] <= 3 ? [{ label: "Distributors", value: users.filter(u => u.role === "distributor").length, sub: formatINR(walletTotals.distributor || 0), icon: UserPlus, color: "text-destructive bg-destructive/10", filterKey: "distributor" }] : []),
    { label: "Retailers", value: users.filter(u => u.role === "retailer").length, sub: formatINR(walletTotals.retailer || 0), icon: Store, color: "text-chart-2 bg-chart-2/10", filterKey: "retailer" },
    { label: "Active", value: users.filter((u) => u.status === "active").length, sub: null, icon: UserCheck, color: "text-success bg-success/10", filterKey: "_active" },
    { label: "Deactivated", value: users.filter((u) => u.status !== "active").length, sub: null, icon: UserX, color: "text-warning bg-warning/10", filterKey: "_deactivated" },
  ];

  const handleSearch = () => {
    setSearch(searchInput);
  };

  const handleClear = () => {
    setSearchInput("");
    setSearch("");
    setFilterRole("all");
    setFilterStatus("all");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-primary p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Users className="w-7 h-7 text-primary-foreground" />
          <div>
            <h1 className="text-2xl font-heading font-bold text-primary-foreground">User Management</h1>
            <p className="text-sm text-primary-foreground/70 mt-0.5">Manage all registered users, distributors & retailers</p>
          </div>
        </div>
        {(isAdmin ? (isMasterAdmin || hasPermission("can_create_users")) : canManage) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            className="bg-primary-foreground/10 border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/20"
          >
            <UserPlus className="w-4 h-4 mr-1.5" /> Add New User
          </Button>
        )}
      </div>



      {/* Stats Cards */}
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))" }}>
        {statsCards.map((stat) => {
          const isActive = (stat.filterKey === "_active" && filterStatus === "active") ||
            (stat.filterKey === "_deactivated" && filterStatus === "blocked") ||
            (stat.filterKey !== "_active" && stat.filterKey !== "_deactivated" && filterRole === stat.filterKey && stat.filterKey !== "all");
          return (
            <div
              key={stat.label}
              onClick={() => {
                if (stat.filterKey === "_active") {
                  setFilterStatus(filterStatus === "active" ? "all" : "active");
                } else if (stat.filterKey === "_deactivated") {
                  setFilterStatus(filterStatus === "blocked" ? "all" : "blocked");
                } else {
                  handleCardClick(stat.filterKey);
                }
              }}
              className={`rounded-xl bg-gradient-card border p-4 text-center cursor-pointer transition-all hover:shadow-md ${isActive ? "border-primary ring-2 ring-primary/30" : "border-border"}`}
            >
              <div className={`w-9 h-9 rounded-full ${stat.color} flex items-center justify-center mx-auto mb-2`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">{stat.label}</p>
              <p className="text-xl font-heading font-bold text-foreground mt-1">{loading ? "..." : stat.value}</p>
              {stat.sub && <p className="text-[10px] text-muted-foreground mt-0.5">{loading ? "..." : stat.sub}</p>}
            </div>
          );
        })}
      </div>

      {/* Main Content Area matching screenshot format */}
      <div className="bg-card rounded-md shadow-sm overflow-hidden border border-border">
        {/* Top Header */}
        <div className="p-4 border-b border-border bg-muted/30 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">All Users</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchUsers();
              fetchEnabledServices();
            }}
            className="gap-1.5 h-8 text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>

        {/* Master Service Controls (Bulk Enable / Disable All Users) */}
        {isAdmin && (
          <div className="p-5 border-b border-border bg-muted/20 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-xs font-bold tracking-wider uppercase text-foreground">
                MASTER SERVICE CONTROLS (BULK ENABLE / DISABLE ALL USERS)
              </h3>
            </div>
            <p className="text-xs text-muted-foreground">
              Click the toggle switch on any service to bulk toggle for all users. Individual user checkboxes can still be customized in the table below.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
              {enabledServices.length === 0 ? (
                <div className="text-xs text-muted-foreground italic col-span-full py-2">
                  No services are currently active in Service Management. Go to Service Management to enable services.
                </div>
              ) : (
                enabledServices.map((svc) => {
                  const isEnabled = masterControls[svc.serviceKey] !== false;
                  const isToggling = togglingMasterKey === svc.serviceKey;
                  return (
                    <div
                      key={svc.serviceKey}
                      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                        isEnabled
                          ? "bg-emerald-500/[0.04] border-emerald-500/20 hover:border-emerald-500/40"
                          : "bg-muted/30 border-border hover:border-border/80"
                      }`}
                    >
                      <div className="space-y-1 pr-2">
                        <div className="text-sm font-semibold text-foreground tracking-tight leading-none">
                          {svc.serviceLabel}
                        </div>
                        <div
                          className={`text-[11px] font-medium leading-none ${
                            isEnabled ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-muted-foreground"
                          }`}
                        >
                          {isEnabled ? "Enabled for All" : "Disabled for All"}
                        </div>
                      </div>
                      <Switch
                        checked={isEnabled}
                        disabled={isToggling}
                        onCheckedChange={() => handleMasterToggle(svc.serviceKey, isEnabled)}
                        className="data-[state=checked]:bg-emerald-500"
                      />
                    </div>
                  );
                })
              )}
            </div>

            {/* Bulk Settlement Type Control (All Users) */}
            <div className="pt-4 mt-2 border-t border-border/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  <h4 className="text-xs font-bold tracking-wider uppercase text-foreground">
                    BULK SETTLEMENT TYPE CONTROL (ALL USERS)
                  </h4>
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-semibold ${
                      settlementSummary.allT1
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : settlementSummary.allT0
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {settlementSummary.total === 0
                      ? "No Users"
                      : settlementSummary.allT0
                      ? "All on T0 (Instant)"
                      : settlementSummary.allT1
                      ? "All on T+1 (Held)"
                      : `Mixed: ${settlementSummary.t0Count} T0 • ${settlementSummary.t1Count} T+1`}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Turn ON T0 (Instant Settlement) or T+1 (Held, Released 11:30 AM) for all users at once. Individual user modes can still be changed below.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Button
                  type="button"
                  size="sm"
                  variant={settlementSummary.allT0 ? "default" : "outline"}
                  disabled={updatingSettlement || settlementSummary.total === 0}
                  onClick={() => setSettlementConfirm({ scope: "bulk", nextType: "T0" })}
                  className="h-8 text-xs font-semibold rounded-lg gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Turn ON T0 for All</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={settlementSummary.allT1 ? "default" : "outline"}
                  disabled={updatingSettlement || settlementSummary.total === 0}
                  onClick={() => setSettlementConfirm({ scope: "bulk", nextType: "T1" })}
                  className={`h-8 text-xs font-semibold rounded-lg gap-1.5 ${
                    settlementSummary.allT1
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Turn ON T+1 for All</span>
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="p-4 border-b border-border flex flex-wrap items-end gap-4">
          <div className="space-y-1 flex-1 min-w-[250px] max-w-sm">
            <Label className="text-xs text-muted-foreground">Search Users</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Name, email, username or mobile..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="h-9"
              />
              <Button onClick={handleSearch} className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground px-6">
                Search
              </Button>
            </div>
          </div>
          <div className="space-y-1 w-[120px]">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1 w-[140px]">
            <Label className="text-xs text-muted-foreground">Role</Label>
            <Select value={filterRole} onValueChange={setFilterRole}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="super_distributor">Super Dist.</SelectItem>
                <SelectItem value="master_distributor">Master Dist.</SelectItem>
                <SelectItem value="distributor">Distributor</SelectItem>
                <SelectItem value="retailer">Retailer</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <span>Page 1 of 1</span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" className="h-8 px-2" disabled>Prev</Button>
              <Button variant="outline" size="sm" className="h-8 px-2" disabled>Next</Button>
            </div>
          </div>
        </div>

        {/* Table */}
        <TableScrollContainer>
          {loading ? (
            <div className="p-10 text-center text-muted-foreground">Loading users...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground">No users found.</div>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground">UID</th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground">USER</th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground">ROLE</th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground">WALLET</th>
                  <th className="text-left py-3 px-4 font-semibold text-muted-foreground min-w-[220px]">SERVICES</th>
                  <th className="text-center py-3 px-4 font-semibold text-muted-foreground">KYC</th>
                  <th className="text-right py-3 px-4 font-semibold text-muted-foreground">QUICK ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((u, i) => {
                  const isSelf = u.user_id === currentUser?.id;
                  const canManageThis = canManageUser(u);
                  return (
                    <tr key={u.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-4 px-4 align-top">
                        <span className="font-mono font-bold text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-md border border-primary/20">
                          {u.uid || `PP${String(i + 1).padStart(4, "0")}`}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="font-semibold text-foreground text-sm">{u.full_name || "—"}</div>
                        <div className="text-muted-foreground mt-1 tracking-wider">{u.phone ? `*******${u.phone.slice(-4)}` : "—"}</div>
                        <div className="text-muted-foreground mt-0.5 text-[11px] font-mono">{u.email || u.uid}</div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <Badge variant="secondary" className="bg-blue-50 text-blue-600 border-blue-100 hover:bg-blue-50 font-normal">
                          {u.role ? ROLE_LABELS[u.role] : "No Role"}
                        </Badge>
                        {(() => {
                          const parentUser = u.parent_id ? users.find((p) => p.id === u.parent_id || p.user_id === u.parent_id) : null;
                          return (
                            <div className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1.5 flex-wrap">
                              <span className="font-medium text-muted-foreground text-[10px] uppercase">Upline:</span>
                              {parentUser ? (
                                <span className="font-semibold text-foreground bg-secondary/80 px-1.5 py-0.5 rounded text-[10px] border border-border">
                                  {parentUser.full_name} ({ROLE_LABELS[parentUser.role!] || parentUser.role})
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-[10px] italic">Direct under Admin</span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                          <span className="font-semibold text-sm">{formatINR(u.walletBalance || 0)}</span>
                          <Button variant="outline" size="sm" onClick={() => openWalletAdj(u)} className="h-6 px-2 text-[10px] border-yellow-400 text-yellow-600 hover:bg-yellow-50 rounded-full flex gap-1">
                            <Wallet className="w-3 h-3" /> Wallet
                          </Button>
                          {isAdmin && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openHoldWalletDialog(u)}
                              className={cn(
                                "h-6 px-2 text-[10px] rounded-full flex gap-1 font-semibold transition-all",
                                Number(u.adminHoldBalance || 0) > 0
                                  ? "border-rose-400 text-rose-600 bg-rose-50/70 hover:bg-rose-100"
                                  : "border-slate-300 text-slate-600 hover:bg-slate-50"
                              )}
                              title="Admin Wallet Hold & Unhold"
                            >
                              <Lock className="w-3 h-3 text-rose-500" />
                              {Number(u.adminHoldBalance || 0) > 0 ? `Held: ${formatINR(u.adminHoldBalance || 0)}` : "Hold"}
                            </Button>
                          )}
                        </div>
                        {Number(u.adminHoldBalance || 0) > 0 && (
                          <div className="text-[10px] text-rose-600 font-bold flex items-center gap-1 mb-1.5 bg-rose-50/80 dark:bg-rose-950/40 px-1.5 py-0.5 rounded border border-rose-200/60 w-fit">
                            <Lock className="w-2.5 h-2.5 text-rose-500" /> Locked: {formatINR(u.adminHoldBalance || 0)}
                          </div>
                        )}
                        {isAdmin ? (
                          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground uppercase tracking-wider">
                            <span className={u.settlementType === "T1" ? "text-muted-foreground text-[10px]" : "font-bold text-primary text-[10px]"}>T0</span>
                            <Switch
                              className="scale-75 data-[state=checked]:bg-emerald-600"
                              checked={u.settlementType === "T1"}
                              disabled={!canManageThis || updatingSettlement}
                              onCheckedChange={(checked) => {
                                const nextType = checked ? "T1" : "T0";
                                setSettlementConfirm({ scope: "single", user: u, nextType });
                              }}
                            />
                            <span className={u.settlementType === "T1" ? "font-bold text-emerald-600 text-[10px]" : "text-muted-foreground text-[10px]"}>T+1</span>
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-[10px] font-semibold">
                            {u.settlementType === "T1" ? "T+1" : "T0"}
                          </Badge>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top">
                        {enabledServices.length === 0 ? (
                          <div className="text-[10px] text-muted-foreground italic">
                            No services enabled in Service Management
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px] font-medium text-muted-foreground min-w-[180px] max-w-[320px]">
                            {enabledServices.map((srv) => {
                              const isServiceActiveForUser = !u.disabledServices?.includes(srv.serviceKey);
                              return (
                                <label
                                  key={srv.serviceKey}
                                  className={`flex items-center gap-1.5 select-none ${
                                    isAdmin && canManageThis ? "cursor-pointer hover:text-foreground" : "cursor-default opacity-85"
                                  }`}
                                  title={`${srv.serviceLabel}: ${isServiceActiveForUser ? "Enabled" : "Disabled"}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isServiceActiveForUser}
                                    disabled={!isAdmin || !canManageThis}
                                    onChange={() => handleUserTableServiceToggle(u.user_id, srv.serviceKey, isServiceActiveForUser)}
                                    className="rounded border-border text-primary focus:ring-primary/40 h-3 w-3 cursor-pointer disabled:cursor-not-allowed shrink-0"
                                  />
                                  <span className="truncate max-w-[110px] text-[10px]" title={srv.serviceLabel}>
                                    {srv.serviceLabel}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-center">
                        {u.kyc_status === "verified" || u.kyc_status === "approved" ? (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-600 border-emerald-200">KYC Approved ✓</Badge>
                        ) : u.kyc_status === "pending" ? (
                          <Link to="/dashboard/kyc" title="Click to review pending KYC in KYC Approvals">
                            <Badge variant="outline" className="bg-amber-50 text-amber-600 border-amber-200 animate-pulse cursor-pointer hover:bg-amber-100">
                              KYC Pending ⏳
                            </Badge>
                          </Link>
                        ) : u.kyc_status === "rejected" ? (
                          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">KYC Rejected</Badge>
                        ) : (
                          <Badge variant="outline" className="bg-yellow-50 text-yellow-600 border-yellow-200">KYC Not Done</Badge>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => canManageThis && openEdit(u)} 
                            className="text-primary hover:text-primary/80 transition-colors p-1 rounded hover:bg-primary/10" 
                            disabled={!canManageThis} 
                            title="Edit User Details"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => openHoldWalletDialog(u)}
                              className={cn(
                                "px-2.5 py-1 rounded transition-colors flex items-center gap-1.5 text-xs font-semibold border shadow-2xs",
                                Number(u.adminHoldBalance || 0) > 0
                                  ? "text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 border-rose-200"
                                  : "text-slate-600 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 border-slate-200"
                              )}
                              title="Hold or Unhold User Main Wallet"
                            >
                              <Lock className="w-3.5 h-3.5 text-rose-500" />
                              <span>{Number(u.adminHoldBalance || 0) > 0 ? "Held" : "Hold"}</span>
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              onClick={() => openMapDialog(u)}
                              className="text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 px-2.5 py-1 rounded transition-colors flex items-center gap-1.5 text-xs font-semibold border border-indigo-200/60 shadow-2xs"
                              title="Map User Under Upline Distributor"
                            >
                              <GitBranch className="w-3.5 h-3.5" />
                              <span>Map</span>
                            </button>
                          )}
                          {canManageThis && (
                            <button 
                              className={`font-medium flex items-center gap-1 border px-2 py-1 rounded transition-colors text-xs ${
                                u.is_active !== false
                                  ? "text-red-500 hover:text-red-600 border-red-200 hover:bg-red-50"
                                  : "text-emerald-600 hover:text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                              }`}
                              onClick={() => invokeManageUser(u.is_active !== false ? "block" : "unblock", u.user_id)}
                            >
                              {u.is_active !== false ? "Disable" : "Enable"}
                            </button>
                          )}
                        </div>
                        
                        {/* We still keep the dropdown for advanced admin actions that aren't in the new UI */}
                        {canManageThis && isAdmin && (
                          <div className="mt-3 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-6 text-[10px] text-muted-foreground">More options</Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleImpersonate(u)} disabled={impersonating}>
                                  <LogIn className="w-4 h-4 mr-2" /> Login as User
                                </DropdownMenuItem>
                                {isAdmin && (
                                  <DropdownMenuItem onClick={() => openHoldWalletDialog(u)} className="text-rose-600 font-semibold cursor-pointer">
                                    <Lock className="w-4 h-4 mr-2 text-rose-600" /> Hold / Unhold Wallet
                                  </DropdownMenuItem>
                                )}
                                {isAdmin && (
                                  <DropdownMenuItem onClick={() => openMapDialog(u)}>
                                    <GitBranch className="w-4 h-4 mr-2 text-indigo-600" /> Map User Upline
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => openRoleChange(u)}>
                                  <ShieldAlert className="w-4 h-4 mr-2" /> Change Role
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openReset(u)}>
                                  <KeyRound className="w-4 h-4 mr-2" /> Reset Password
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDeleteClick(u)} className="text-destructive">
                                  <Trash2 className="w-4 h-4 mr-2" /> Delete User
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </TableScrollContainer>
      </div>

      <StaffPermissionsDialog
        open={permsOpen}
        onOpenChange={setPermsOpen}
        userId={permsUser?.user_id || ""}
        userName={permsUser?.full_name || ""}
        initialPermissions={permsData}
        onUpdate={fetchUsers}
      />

      {/* Create User Dialog */}
      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) resetCreateForm(); }}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New User</DialogTitle>
            <DialogDescription>Add a new user with KYC documents and bank details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 mt-2">
            {/* Basic Info */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
                <span className="text-[11px] font-semibold text-destructive bg-destructive/10 px-2 py-0.5 rounded">All Fields Mandatory *</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Full Name *</Label>
                  <Input placeholder="Rajesh Kumar" value={formName} onChange={(e) => setFormName(e.target.value)} maxLength={100} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Email Address (Login ID) *</Label>
                  <Input type="email" placeholder="user@example.com" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} maxLength={255} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Password *</Label>
                  <Input type="password" placeholder="Min 6 characters" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Mobile Number *</Label>
                  <Input placeholder="10-digit mobile number" value={formPhone} onChange={(e) => setFormPhone(e.target.value.replace(/\D/g, ""))} maxLength={10} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Business / Shop Name *</Label>
                  <Input placeholder="e.g. Sharma Telecom" value={formBusiness} onChange={(e) => setFormBusiness(e.target.value)} maxLength={200} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Role *</Label>
                  <Select value={formRole} onValueChange={(v) => { setFormRole(v as AppRole); }}>
                    <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
                    <SelectContent>{availableCreatableRoles.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>

              {/* ─── SELECT PARENT / DOWNLINE SECTION ─── */}
              {isAdmin ? (
                <div className="mt-4 p-4 rounded-xl border bg-muted/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-primary" />
                        Select Parent / Downline of (kiske andar ye user banega)
                      </Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Search and select the upline parent distributor this user belongs to, or assign directly under Admin.
                      </p>
                    </div>
                    {formParent && formParent !== "admin" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFormParent("admin")}
                        className="text-xs text-muted-foreground hover:text-foreground h-7"
                      >
                        Reset to Admin
                      </Button>
                    )}
                  </div>

                  <SearchableCombobox
                    options={parentComboboxOptions}
                    value={formParent || "admin"}
                    onChange={(val) => setFormParent(val)}
                    placeholder="Search parent by name, phone, email, or role..."
                    searchPlaceholder="Type name, phone, email, or role to search..."
                    emptyText="No matching parent found."
                    suggestions={parentSuggestions}
                    suggestionsTitle="Quick Suggestions"
                  />

                  {/* Selected Parent Preview Card */}
                  {selectedParentUser ? (
                    <div className="flex items-center justify-between p-2.5 rounded-lg border bg-background text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold uppercase">
                          {selectedParentUser.full_name?.charAt(0) || "U"}
                        </div>
                        <div>
                          <div className="font-semibold text-foreground">{selectedParentUser.full_name}</div>
                          <div className="text-muted-foreground">
                            Phone: {selectedParentUser.phone || "N/A"} • ID: {selectedParentUser.user_id.slice(0, 8)}...
                          </div>
                        </div>
                      </div>
                      <Badge variant="secondary" className="capitalize text-[11px]">
                        {ROLE_LABELS[selectedParentUser.role!] || selectedParentUser.role}
                      </Badge>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-background/50 p-2 rounded-lg border">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>This user will report <strong>Directly to Admin</strong> (Level 1 root account under Admin).</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 p-3.5 rounded-xl border border-primary/20 bg-primary/5 flex items-center gap-3">
                  <Store className="w-5 h-5 text-primary shrink-0" />
                  <div className="text-xs text-muted-foreground">
                    This user will automatically be created under your direct retailer network (<strong className="text-foreground">{currentUser?.name || "your account"}</strong>).
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* KYC Details */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-foreground">KYC Documents & Numbers</h3>
                <span className="text-[11px] font-semibold text-destructive bg-destructive/10 px-2 py-0.5 rounded">All Mandatory *</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Aadhaar Number (12 Digits) *</Label>
                  <Input placeholder="XXXX XXXX XXXX" value={formAadhaar} onChange={(e) => setFormAadhaar(e.target.value.replace(/[^0-9\s]/g, ""))} maxLength={14} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">PAN Number (10 Digits) *</Label>
                  <Input placeholder="ABCDE1234F" value={formPan} onChange={(e) => setFormPan(e.target.value.toUpperCase())} maxLength={10} required className="font-mono uppercase" />
                </div>

                {/* Aadhaar Front */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center justify-between">
                    <span>Aadhaar Front Photo *</span>
                    {formAadhaarFile && <span className="text-[10px] text-emerald-600 font-semibold">✓ Attached</span>}
                  </Label>
                  <input ref={aadhaarInputRef} type="file" accept="image/*,.pdf" className="hidden"
                    onChange={(e) => setFormAadhaarFile(e.target.files?.[0] || null)} />
                  <Button type="button" variant="outline" className={`w-full justify-start text-xs ${formAadhaarFile ? "border-emerald-500 bg-emerald-50/20 text-emerald-700 font-medium" : "text-muted-foreground"}`} onClick={() => aadhaarInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" /> {formAadhaarFile ? formAadhaarFile.name : "Upload Aadhaar Front *"}
                  </Button>
                </div>

                {/* Aadhaar Back */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center justify-between">
                    <span>Aadhaar Back Photo *</span>
                    {formAadhaarBackFile && <span className="text-[10px] text-emerald-600 font-semibold">✓ Attached</span>}
                  </Label>
                  <input ref={aadhaarBackInputRef} type="file" accept="image/*,.pdf" className="hidden"
                    onChange={(e) => setFormAadhaarBackFile(e.target.files?.[0] || null)} />
                  <Button type="button" variant="outline" className={`w-full justify-start text-xs ${formAadhaarBackFile ? "border-emerald-500 bg-emerald-50/20 text-emerald-700 font-medium" : "text-muted-foreground"}`} onClick={() => aadhaarBackInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" /> {formAadhaarBackFile ? formAadhaarBackFile.name : "Upload Aadhaar Back *"}
                  </Button>
                </div>

                {/* PAN Card Photo */}
                <div className="space-y-2 sm:col-span-2">
                  <Label className="text-xs font-semibold flex items-center justify-between">
                    <span>PAN Card Document Photo *</span>
                    {formPanFile && <span className="text-[10px] text-emerald-600 font-semibold">✓ Attached</span>}
                  </Label>
                  <input ref={panInputRef} type="file" accept="image/*,.pdf" className="hidden"
                    onChange={(e) => setFormPanFile(e.target.files?.[0] || null)} />
                  <Button type="button" variant="outline" className={`w-full justify-start text-xs ${formPanFile ? "border-emerald-500 bg-emerald-50/20 text-emerald-700 font-medium" : "text-muted-foreground"}`} onClick={() => panInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" /> {formPanFile ? formPanFile.name : "Upload PAN Card Document *"}
                  </Button>
                </div>
              </div>
            </div>

            <Separator />

            {/* Bank Details & Passbook */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-foreground">Bank Settlement Details</h3>
                <span className="text-[11px] font-semibold text-destructive bg-destructive/10 px-2 py-0.5 rounded">All Mandatory *</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Bank Name *</Label>
                  <Input placeholder="e.g. State Bank of India" value={formBankName} onChange={(e) => setFormBankName(e.target.value)} maxLength={100} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Account Holder Name *</Label>
                  <Input placeholder="Name as per bank records" value={formBankHolder} onChange={(e) => setFormBankHolder(e.target.value)} maxLength={100} required />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Bank Account Number *</Label>
                  <Input placeholder="Account number" value={formBankAcct} onChange={(e) => setFormBankAcct(e.target.value)} maxLength={25} required className="font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">IFSC Code (11 Digits) *</Label>
                  <Input placeholder="SBIN0001234" value={formBankIfsc} onChange={(e) => setFormBankIfsc(e.target.value.toUpperCase())} maxLength={11} required className="font-mono uppercase" />
                </div>

                {/* Passbook / Cheque Photo */}
                <div className="space-y-2 sm:col-span-2">
                  <Label className="text-xs font-semibold flex items-center justify-between">
                    <span>Bank Passbook / Cancelled Cheque Photo *</span>
                    {formPassbookFile && <span className="text-[10px] text-emerald-600 font-semibold">✓ Attached</span>}
                  </Label>
                  <input ref={passbookInputRef} type="file" accept="image/*,.pdf" className="hidden"
                    onChange={(e) => setFormPassbookFile(e.target.files?.[0] || null)} />
                  <Button type="button" variant="outline" className={`w-full justify-start text-xs ${formPassbookFile ? "border-emerald-500 bg-emerald-50/20 text-emerald-700 font-medium" : "text-muted-foreground"}`} onClick={() => passbookInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" /> {formPassbookFile ? formPassbookFile.name : "Upload Passbook / Cancelled Cheque *"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={processing}><UserPlus className="w-4 h-4 mr-1.5" />{processing ? "Creating..." : "Create User"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit User Details Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-lg font-bold text-foreground">
                Edit User Details
              </DialogTitle>
              {editUser?.uid && (
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold border border-primary/20">
                  {editUser.uid}
                </span>
              )}
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Modify account credentials, phone, and profile information for {editUser?.full_name}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* User Meta Summary */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/40 border border-border/60 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-muted-foreground">Role:</span>
                <Badge variant="outline" className="font-semibold text-xs">
                  {editUser?.role ? ROLE_LABELS[editUser.role] : "User"}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-muted-foreground">Status:</span>
                <span className={`font-semibold uppercase text-[10px] px-2 py-0.5 rounded-full ${editUser?.status === "active" ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20" : "bg-red-500/10 text-red-600 border border-red-500/20"}`}>
                  {editUser?.status || "Active"}
                </span>
              </div>
            </div>

            {/* Core Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">User Full Name *</Label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="e.g. John Doe"
                  maxLength={100}
                  className="h-10 rounded-lg text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Mobile Number *</Label>
                <Input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  maxLength={15}
                  className="h-10 rounded-lg text-sm"
                />
              </div>
            </div>

            {/* Email Address (Admin Controlled) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Email Address (Login ID) *</Label>
                {isAdmin ? (
                  <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                    Admin Controlled
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground italic">
                    Admin only
                  </span>
                )}
              </div>
              <Input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="user@example.com"
                disabled={!isAdmin}
                className={`h-10 rounded-lg text-sm ${!isAdmin ? "bg-muted cursor-not-allowed opacity-75" : ""}`}
              />
              {!isAdmin && (
                <p className="text-[11px] text-muted-foreground">
                  Only platform administrators have permission to edit email addresses.
                </p>
              )}
            </div>

            {/* Business / Shop Name */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Business / Shop Name</Label>
              <Input
                value={editBusiness}
                onChange={(e) => setEditBusiness(e.target.value)}
                placeholder="e.g. Acme Payments"
                maxLength={200}
                className="h-10 rounded-lg text-sm"
              />
            </div>

            {/* User Account Password (Admin Only View & Update) */}
            {isAdmin && (
              <div className="space-y-3 p-3.5 rounded-xl bg-primary/5 border border-primary/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-primary" />
                    <Label className="text-xs font-semibold text-primary">User Account Password</Label>
                  </div>
                  <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-md border border-primary/20">
                    Admin Exclusive
                  </span>
                </div>

                {/* Current / Stored Password */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Current Password</Label>
                  <div className="relative flex items-center">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={editPassword || ""}
                      readOnly
                      placeholder={loadingPassword ? "Loading password..." : "No password saved yet (use field below to set)"}
                      className="h-9 font-mono text-xs pr-20 bg-background/80"
                    />
                    <div className="absolute right-1.5 flex items-center gap-1">
                      {editPassword && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            navigator.clipboard.writeText(editPassword);
                            toast({ title: "Copied!", description: "User password copied to clipboard." });
                          }}
                          title="Copy Password"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword(!showPassword)}
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Update to New Password */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">Update Password (Optional)</Label>
                  <div className="relative flex items-center">
                    <Input
                      type={showNewPassword ? "text" : "password"}
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="Leave blank to keep unchanged"
                      className="h-9 font-mono text-xs pr-9"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1.5 h-7 w-7 text-muted-foreground hover:text-foreground"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      title={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    Enter a new password (min 6 characters) if you wish to overwrite the user's password now.
                  </p>
                </div>
              </div>
            )}

            {/* Optional KYC / Bank Details Collapsible (Admin Only) */}
            {isAdmin && (
              <div className="pt-2 border-t border-border/50">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAdvancedKyc(!showAdvancedKyc)}
                  className="w-full justify-between h-9 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/40 rounded-lg"
                >
                  <span>Edit KYC & Bank Settlement Info (Optional)</span>
                  <span>{showAdvancedKyc ? "▲ Hide" : "▼ Show"}</span>
                </Button>

                {showAdvancedKyc && (
                  <div className="mt-3 p-3.5 rounded-xl bg-secondary/30 border border-border/60 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">PAN Number</Label>
                        <Input
                          value={editPan}
                          onChange={(e) => setEditPan(e.target.value.toUpperCase())}
                          placeholder="ABCDE1234F"
                          maxLength={10}
                          className="h-9 font-mono uppercase text-xs rounded-lg"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Aadhaar Number</Label>
                        <Input
                          value={editAadhaar}
                          onChange={(e) => setEditAadhaar(e.target.value)}
                          placeholder="12-digit Aadhaar"
                          maxLength={14}
                          className="h-9 font-mono text-xs rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Bank Name</Label>
                        <Input
                          value={editBankName}
                          onChange={(e) => setEditBankName(e.target.value)}
                          placeholder="e.g. HDFC Bank"
                          className="h-9 text-xs rounded-lg"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Account Holder Name</Label>
                        <Input
                          value={editBankHolder}
                          onChange={(e) => setEditBankHolder(e.target.value)}
                          placeholder="As per passbook"
                          className="h-9 text-xs rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Bank Account Number</Label>
                        <Input
                          value={editBankAccount}
                          onChange={(e) => setEditBankAccount(e.target.value)}
                          placeholder="Account number"
                          className="h-9 font-mono text-xs rounded-lg"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Bank IFSC Code</Label>
                        <Input
                          value={editBankIfsc}
                          onChange={(e) => setEditBankIfsc(e.target.value.toUpperCase())}
                          placeholder="e.g. HDFC0001234"
                          maxLength={11}
                          className="h-9 font-mono uppercase text-xs rounded-lg"
                        />
                      </div>
                    </div>

                    {/* View-Only Uploaded KYC Documents Section */}
                    <div className="pt-2 border-t border-border/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-primary" /> Uploaded KYC Documents (View-Only)
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {editUser?.kyc_status ? `KYC: ${editUser.kyc_status.toUpperCase()}` : "Pending"}
                        </span>
                      </div>

                      {(() => {
                        const docsToShow: Array<{ label: string; url: string | null; type: string }> = [];

                        // 1. Check direct profile columns
                        const aadhaarDirect = editUser?.aadhaarImagePath || (editUser as any)?.aadhaar_image_path;
                        const panDirect = editUser?.panImagePath || (editUser as any)?.pan_image_path;

                        if (aadhaarDirect) {
                          docsToShow.push({ label: "Aadhaar Card (Front)", url: toFileUrl(aadhaarDirect), type: "Aadhaar" });
                        }
                        if (panDirect) {
                          docsToShow.push({ label: "PAN Card", url: toFileUrl(panDirect), type: "PAN" });
                        }

                        // 2. Check kycDocuments relation
                        if (Array.isArray(editUser?.kycDocuments)) {
                          editUser?.kycDocuments.forEach((doc) => {
                            const docUrl = toFileUrl(doc.filePath);
                            const alreadyAdded = docsToShow.some((d) => d.url === docUrl);
                            if (docUrl && !alreadyAdded) {
                              const niceLabel =
                                doc.fileName ||
                                (doc.docType.includes("aadhaar_back")
                                  ? "Aadhaar Card (Back)"
                                  : doc.docType.includes("aadhaar")
                                  ? "Aadhaar Card"
                                  : doc.docType.includes("pan")
                                  ? "PAN Card"
                                  : doc.docType.includes("passbook")
                                  ? "Bank Passbook"
                                  : doc.docType.replace(/_/g, " ").toUpperCase());
                              docsToShow.push({ label: niceLabel, url: docUrl, type: doc.docType });
                            }
                          });
                        }

                        if (docsToShow.length === 0) {
                          return (
                            <div className="py-3 px-4 rounded-lg bg-muted/40 border border-dashed border-border text-center text-xs text-muted-foreground">
                              No KYC documents uploaded yet by this user.
                            </div>
                          );
                        }

                        return (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                            {docsToShow.map((doc, idx) => (
                              <div
                                key={idx}
                                className="group relative rounded-lg border border-border bg-card p-2 hover:border-primary/50 transition-all flex flex-col justify-between"
                              >
                                <div>
                                  <div className="w-full h-24 rounded-md overflow-hidden bg-muted/50 border border-border/50 flex items-center justify-center mb-1.5 relative">
                                    {doc.url?.toLowerCase().endsWith(".pdf") ? (
                                      <div className="flex flex-col items-center justify-center p-2 text-muted-foreground">
                                        <span className="font-mono text-xs font-bold text-rose-500">PDF</span>
                                        <span className="text-[10px] truncate max-w-[90px]">Document</span>
                                      </div>
                                    ) : (
                                      <img
                                        src={doc.url || ""}
                                        alt={doc.label}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = "none";
                                        }}
                                      />
                                    )}
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        className="h-7 text-[11px] gap-1 px-2.5 font-semibold shadow-sm"
                                        onClick={() => setSelectedPreviewImg({ title: doc.label, url: doc.url! })}
                                      >
                                        <Eye className="w-3.5 h-3.5" /> View
                                      </Button>
                                    </div>
                                  </div>
                                  <p className="text-[11px] font-semibold text-foreground truncate" title={doc.label}>
                                    {doc.label}
                                  </p>
                                </div>
                                <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                                  <span className="truncate">{doc.type}</span>
                                  <a
                                    href={doc.url || "#"}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-primary hover:underline font-semibold"
                                  >
                                    Open ↗
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border/60">
            <Button variant="outline" onClick={() => setEditOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button
              onClick={handleEditSave}
              disabled={processing}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg h-9 text-xs shadow-sm"
            >
              {processing ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Document View Preview Dialog (View-Only) */}
      <Dialog open={!!selectedPreviewImg} onOpenChange={(o) => !o && setSelectedPreviewImg(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-5 bg-card border border-border shadow-2xl rounded-2xl">
          <DialogHeader className="flex flex-row items-center justify-between pb-2 border-b border-border/60">
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Eye className="w-4 h-4 text-primary" /> {selectedPreviewImg?.title || "Document Preview"} (View-Only)
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-auto flex items-center justify-center p-2 min-h-[350px] max-h-[65vh] bg-muted/20 rounded-xl">
            {selectedPreviewImg?.url?.toLowerCase().endsWith(".pdf") ? (
              <iframe
                src={selectedPreviewImg.url}
                title="Document PDF"
                className="w-full h-[60vh] rounded-lg border border-border"
              />
            ) : (
              <img
                src={selectedPreviewImg?.url || ""}
                alt="Document Preview"
                className="max-w-full max-h-[60vh] object-contain rounded-lg shadow-sm"
              />
            )}
          </div>
          <div className="flex justify-between items-center pt-3 border-t border-border/60">
            <a
              href={selectedPreviewImg?.url || "#"}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-primary hover:underline font-semibold"
            >
              Open in new tab ↗
            </a>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedPreviewImg(null)}
              className="h-8 rounded-lg text-xs"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change Role Dialog */}
      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change Role</DialogTitle>
            <DialogDescription>Change {roleUser?.full_name}'s role. Current: <Badge variant="secondary" className="text-xs ml-1">{roleUser?.role ? ROLE_LABELS[roleUser.role] : "—"}</Badge></DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>New Role</Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as AppRole)}>
                <SelectTrigger><SelectValue placeholder="Select new role" /></SelectTrigger>
                <SelectContent>{availableCreatableRoles.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <p className="text-xs text-destructive">⚠️ Changing roles may affect the user's hierarchy and fund transfer permissions.</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRoleOpen(false)}>Cancel</Button>
              <Button onClick={handleRoleSave} disabled={processing}>{processing ? "Saving..." : "Change Role"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>Set a new password for {resetUser?.full_name}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>New Password</Label>
              <Input type="password" placeholder="Min 6 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
              <Button onClick={handleResetSave} disabled={processing}><KeyRound className="w-4 h-4 mr-1.5" />{processing ? "Resetting..." : "Reset Password"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Services Dialog */}
      <Dialog open={serviceOpen} onOpenChange={setServiceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Services</DialogTitle>
            <DialogDescription>Enable or disable individual services for {serviceUser?.full_name}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 mt-2 max-h-[400px] overflow-y-auto">
            {serviceToggles.map((s) => (
              <div key={s.service_key}
                className={`flex items-center justify-between p-3 rounded-lg border ${!s.is_enabled ? "opacity-50" : s.user_disabled ? "border-destructive/30 bg-destructive/5" : "border-border"}`}>
                <div>
                  <p className="text-sm font-medium text-foreground">{s.service_label}</p>
                  {!s.is_enabled && <p className="text-[10px] text-destructive">Globally disabled by admin</p>}
                </div>
                <Switch
                  checked={s.is_enabled && !s.user_disabled}
                  disabled={!isAdmin || !s.is_enabled || togglingService === s.service_key}
                  onCheckedChange={() => handleServiceToggle(s.service_key, s.user_disabled)}
                />
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete User Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the account for <span className="font-bold text-foreground">{userToDelete?.full_name}</span>. 
              All their profile data, wallet, and settings will be removed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={processing}
            >
              {processing ? "Deleting..." : "Permanently Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Wallet Adjustment Dialog */}
      <Dialog 
        open={walletAdjOpen} 
        onOpenChange={(open) => {
          if (!adjustingWallet) {
            setWalletAdjOpen(open);
            if (!open) setWalletAdjStep("input");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary" />
              {!isAdmin ? "Downline Wallet Credit" : walletAdjStep === "review" ? `Confirm Wallet ${walletAdjType}` : "Wallet Adjustment"}
            </DialogTitle>
            <DialogDescription>
              {walletAdjUser?.full_name} ({walletAdjUser?.role}) • ID: <span className="font-mono text-xs">{walletAdjUser?.user_id}</span>
            </DialogDescription>
          </DialogHeader>

          {walletAdjStep === "input" ? (
            <div className="space-y-4 mt-2">
              {!isAdmin ? (
                <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">Your Available Wallet:</span>
                    <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400 font-mono">{formatINR(myWalletBalance)}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">This credit will be deducted from your main wallet and transferred directly to your downline.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Adjustment Type</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button 
                      type="button"
                      variant="outline" 
                      className={`flex items-center justify-center font-medium ${walletAdjType === 'Credit' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-semibold' : ''}`}
                      onClick={() => setWalletAdjType('Credit')}
                    >
                      <div className={`w-3 h-3 rounded-full mr-2 border ${walletAdjType === 'Credit' ? 'border-emerald-600 bg-emerald-600 border-2' : 'border-muted-foreground'}`} />
                      Credit (+)
                    </Button>
                    <Button 
                      type="button"
                      variant="outline" 
                      className={`flex items-center justify-center font-medium ${walletAdjType === 'Debit' ? 'bg-red-500/10 border-red-500 text-red-600 dark:text-red-400 font-semibold' : ''}`}
                      onClick={() => setWalletAdjType('Debit')}
                    >
                      <div className={`w-3 h-3 rounded-full mr-2 border ${walletAdjType === 'Debit' ? 'border-red-600 bg-red-600 border-2' : 'border-muted-foreground'}`} />
                      Debit (-)
                    </Button>
                  </div>
                </div>
              )}
              
              {/* Select Target Wallet (Main Wallet vs QR Wallet) */}
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Select Wallet to Adjust</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className={`flex items-center justify-between p-2.5 h-auto text-left border ${
                      walletAdjTargetWallet === "main"
                        ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary/30"
                        : "border-border hover:bg-muted/50"
                    }`}
                    onClick={() => setWalletAdjTargetWallet("main")}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold">Main Wallet</div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        Bal: {formatINR(walletAdjUser?.walletBalance || 0)}
                      </div>
                    </div>
                    <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      walletAdjTargetWallet === "main" ? "border-primary bg-primary text-white" : "border-muted-foreground"
                    }`}>
                      {walletAdjTargetWallet === "main" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    className={`flex items-center justify-between p-2.5 h-auto text-left border ${
                      walletAdjTargetWallet === "qr"
                        ? "border-primary bg-primary/10 text-primary font-semibold ring-1 ring-primary/30"
                        : "border-border hover:bg-muted/50"
                    }`}
                    onClick={() => setWalletAdjTargetWallet("qr")}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold">QR Wallet</div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        Bal: {formatINR(walletAdjUser?.qrWalletBalance || walletAdjUser?.eWalletBalance || 0)}
                      </div>
                    </div>
                    <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      walletAdjTargetWallet === "qr" ? "border-primary bg-primary text-white" : "border-muted-foreground"
                    }`}>
                      {walletAdjTargetWallet === "qr" && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                  </Button>
                </div>
              </div>

              <div className="space-y-1 p-3 bg-muted/50 rounded-lg border border-border/50">
                <div className="text-xs text-muted-foreground">
                  Current {walletAdjTargetWallet === "qr" ? "QR Wallet" : "Main Wallet"} Balance
                </div>
                <div className="font-bold text-xl text-foreground">
                  {formatINR(
                    walletAdjTargetWallet === "qr"
                      ? (walletAdjUser?.qrWalletBalance || walletAdjUser?.eWalletBalance || 0)
                      : (walletAdjUser?.walletBalance || 0)
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Amount (₹)</Label>
                <Input 
                  type="number" 
                  min="1"
                  step="any"
                  placeholder="e.g. 10000" 
                  value={walletAdjAmount} 
                  onChange={e => setWalletAdjAmount(e.target.value)} 
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <Label>Remark / Reason (Optional)</Label>
                <textarea 
                  className="w-full flex min-h-[70px] rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="e.g. Manual fund allocation, payment adjustment..."
                  value={walletAdjRemark}
                  onChange={e => setWalletAdjRemark(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setWalletAdjOpen(false)}>Cancel</Button>
                <Button 
                  onClick={handleWalletAdjReview} 
                  className={walletAdjType === 'Debit' ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-primary hover:bg-primary/90 text-primary-foreground'}
                >
                  Review {walletAdjType}
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          ) : (
            /* STEP 2: REVIEW & CONFIRM SCREEN */
            <div className="space-y-4 mt-2">
              <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Adjustment Summary</div>
                
                <div className="flex justify-between items-center text-sm py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Target User:</span>
                  <span className="font-medium">{walletAdjUser?.full_name || walletAdjUser?.user_id}</span>
                </div>

                <div className="flex justify-between items-center text-sm py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Wallet Type:</span>
                  <span className="font-semibold text-primary">
                    {walletAdjTargetWallet === "qr" ? "QR Wallet" : "Main Wallet"}
                  </span>
                </div>

                <div className="flex justify-between items-center text-sm py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Current Balance:</span>
                  <span className="font-semibold">
                    {formatINR(
                      walletAdjTargetWallet === "qr"
                        ? (walletAdjUser?.qrWalletBalance || walletAdjUser?.eWalletBalance || 0)
                        : (walletAdjUser?.walletBalance || 0)
                    )}
                  </span>
                </div>

                <div className="flex justify-between items-center text-sm py-1 border-b border-border/50">
                  <span className="text-muted-foreground">Adjustment ({walletAdjType}):</span>
                  <span className={`font-bold ${walletAdjType === 'Credit' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {walletAdjType === 'Credit' ? '+' : '-'} {formatINR(Number(walletAdjAmount) || 0)}
                  </span>
                </div>

                {!isAdmin && (
                  <div className="flex justify-between items-center text-sm py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Your Balance After Transfer:</span>
                    <span className="font-mono font-semibold text-emerald-600">
                      {formatINR(Math.max(0, myWalletBalance - (Number(walletAdjAmount) || 0)))}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center text-base py-1 font-bold">
                  <span>New {walletAdjTargetWallet === "qr" ? "QR Wallet" : "Main Wallet"} Balance:</span>
                  <span className="text-primary font-mono text-lg">
                    {formatINR(
                      walletAdjType === 'Credit'
                        ? ((walletAdjTargetWallet === "qr"
                            ? (Number(walletAdjUser?.qrWalletBalance || walletAdjUser?.eWalletBalance || 0))
                            : Number(walletAdjUser?.walletBalance || 0)) + (Number(walletAdjAmount) || 0))
                        : ((walletAdjTargetWallet === "qr"
                            ? (Number(walletAdjUser?.qrWalletBalance || walletAdjUser?.eWalletBalance || 0))
                            : Number(walletAdjUser?.walletBalance || 0)) - (Number(walletAdjAmount) || 0))
                    )}
                  </span>
                </div>

                {walletAdjRemark && (
                  <div className="text-xs text-muted-foreground pt-1 border-t border-border/50">
                    <span className="font-medium text-foreground">Remark:</span> {walletAdjRemark}
                  </div>
                )}
              </div>

              <div className="flex justify-between gap-2 pt-2">
                <Button 
                  variant="outline" 
                  disabled={adjustingWallet}
                  onClick={() => setWalletAdjStep("input")}
                >
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Back to Edit
                </Button>
                <Button 
                  onClick={handleWalletAdjConfirm} 
                  disabled={adjustingWallet}
                  className={walletAdjType === 'Debit' ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}
                >
                  {adjustingWallet ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Applying {walletAdjType}...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-1" />
                      Confirm & {walletAdjType}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── MAP USER UPLINE DIALOG ─── */}
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="w-[95vw] max-w-lg rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-2xl">
          <DialogHeader className="text-left space-y-1">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600">
                  <GitBranch className="w-5 h-5" />
                </div>
                <span>Map User Upline / Hierarchy</span>
              </DialogTitle>
              {mapUser?.uid && (
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold border border-primary/20">
                  {mapUser.uid}
                </span>
              )}
            </div>
            <DialogDescription className="text-xs text-muted-foreground">
              Reassign {mapUser?.full_name}'s upline parent distributor or map directly under Admin.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-3">
            {/* Target User Info */}
            <div className="p-3.5 rounded-xl bg-secondary/40 border border-border/60 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-foreground">{mapUser?.full_name}</div>
                  <div className="text-xs text-muted-foreground">{mapUser?.phone || "No phone"} • {mapUser?.email}</div>
                </div>
                <Badge variant="outline" className="font-semibold text-xs capitalize">
                  {mapUser?.role ? ROLE_LABELS[mapUser.role] : "User"}
                </Badge>
              </div>

              <div className="pt-2 border-t border-border/40 text-xs flex items-center justify-between">
                <span className="text-muted-foreground font-medium">Current Upline:</span>
                <span className="font-semibold text-foreground">
                  {(() => {
                    const currentP = mapUser?.parent_id ? users.find((p) => p.id === mapUser.parent_id || p.user_id === mapUser.parent_id) : null;
                    return currentP ? `${currentP.full_name} (${ROLE_LABELS[currentP.role!] || currentP.role})` : "👑 Direct under Admin (Root)";
                  })()}
                </span>
              </div>
            </div>

            {/* Select New Upline */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-foreground">
                Select New Upline / Parent *
              </Label>
              <Select value={mapSelectedParent} onValueChange={setMapSelectedParent}>
                <SelectTrigger className="h-11 rounded-lg text-sm bg-background border-border">
                  <SelectValue placeholder="Choose new upline parent" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  <SelectItem value="admin" className="font-medium text-amber-600 dark:text-amber-400">
                    👑 Direct under Admin (Root Level - No Parent Upline)
                  </SelectItem>
                  {eligibleMapParents.map((parent) => (
                    <SelectItem key={parent.id} value={parent.id} className="text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{parent.full_name}</span>
                        <span className="text-xs text-muted-foreground">({ROLE_LABELS[parent.role!] || parent.role})</span>
                        <span className="text-[11px] font-mono text-muted-foreground">• {parent.phone}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Note: Only higher-ranking roles are eligible as uplines for a {mapUser?.role ? ROLE_LABELS[mapUser.role] : "user"}.
              </p>
            </div>

            {/* Visual Hierarchy Flow */}
            <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/40 text-xs">
              <div className="font-semibold text-indigo-700 dark:text-indigo-300 mb-1">Hierarchy Preview:</div>
              <div className="flex items-center gap-2 font-mono text-xs flex-wrap">
                <span className="px-2 py-0.5 rounded bg-background font-semibold border border-border">
                  {mapSelectedParent === "admin"
                    ? "Admin"
                    : (users.find((p) => p.id === mapSelectedParent || p.user_id === mapSelectedParent)?.full_name || "New Upline")}
                </span>
                <span className="text-indigo-500 font-bold">➔</span>
                <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-300/40">
                  {mapUser?.full_name} ({mapUser?.role ? ROLE_LABELS[mapUser.role] : "User"})
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border/60">
            <Button variant="outline" onClick={() => setMapOpen(false)} className="rounded-lg h-9 text-xs">
              Cancel
            </Button>
            <Button
              onClick={handleTriggerConfirmMap}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg h-9 text-xs shadow-sm gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Proceed to Map</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── CONFIRMATION POPUP FOR MAPPING ─── */}
      <AlertDialog open={confirmMapOpen} onOpenChange={setConfirmMapOpen}>
        <AlertDialogContent className="w-[95vw] max-w-md rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-2xl">
          <AlertDialogHeader>
            <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 mb-2">
              <GitBranch className="w-5 h-5" />
            </div>
            <AlertDialogTitle className="text-lg font-bold text-foreground">
              Confirm Hierarchy Remapping
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed space-y-2">
              <div>
                Are you sure you want to map <strong className="text-foreground">{mapUser?.full_name}</strong> ({mapUser?.role ? ROLE_LABELS[mapUser.role] : "User"}) under:
              </div>
              <div className="p-2.5 rounded-lg bg-secondary/60 border border-border font-medium text-foreground text-xs my-2">
                {mapSelectedParent === "admin"
                  ? "👑 Direct under Admin (Root Level)"
                  : (() => {
                      const sel = users.find((p) => p.id === mapSelectedParent || p.user_id === mapSelectedParent);
                      return sel ? `${sel.full_name} (${ROLE_LABELS[sel.role!] || sel.role}) • ${sel.phone}` : mapSelectedParent;
                    })()}
              </div>
              <div className="text-amber-600 dark:text-amber-400 font-medium">
                ⚠️ All future commission margin distribution, downline hierarchy reports, and upline tracking will route through this new parent immediately.
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel disabled={mappingLoading} className="rounded-lg text-xs h-9">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleExecuteRemap}
              disabled={mappingLoading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs h-9 shadow-sm"
            >
              {mappingLoading ? "Mapping..." : "Yes, Confirm Mapping"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── CONFIRMATION POPUP FOR SETTLEMENT TYPE UPDATE (BULK & INDIVIDUAL) ─── */}
      <AlertDialog
        open={Boolean(settlementConfirm)}
        onOpenChange={(open) => {
          if (!open && !updatingSettlement) {
            setSettlementConfirm(null);
          }
        }}
      >
        <AlertDialogContent className="w-[95vw] max-w-md rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-2xl">
          <AlertDialogHeader>
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 mb-2">
              <Clock className="w-5 h-5" />
            </div>
            <AlertDialogTitle className="text-lg font-bold text-foreground">
              {settlementConfirm?.scope === "bulk"
                ? "Confirm Bulk Settlement Mode Update"
                : "Confirm User Settlement Mode Change"}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="text-xs text-muted-foreground leading-relaxed space-y-2.5 pt-1">
                {settlementConfirm?.scope === "bulk" ? (
                  <>
                    <p>
                      Are you sure you want to switch <strong className="text-foreground">ALL users</strong> to{" "}
                      <strong className="text-foreground">
                        {settlementConfirm.nextType === "T1"
                          ? "T+1 (Next-Day Hold, Released 11:30 AM)"
                          : "T0 (Instant Settlement)"}
                      </strong>
                      ?
                    </p>
                    <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-medium">
                      This will update the settlement mode for every user ({settlementSummary.total} non-admin users). You can still change any specific user individually afterwards.
                    </div>
                  </>
                ) : settlementConfirm?.scope === "single" ? (
                  <>
                    <p>
                      Are you sure you want to change{" "}
                      <strong className="text-foreground">{settlementConfirm.user.full_name}</strong>
                      {settlementConfirm.user.uid ? ` (${settlementConfirm.user.uid})` : ""}&apos;s settlement mode to{" "}
                      <strong className="text-foreground">
                        {settlementConfirm.nextType === "T1"
                          ? "T+1 (Next-Day Hold, Released 11:30 AM)"
                          : "T0 (Instant Settlement)"}
                      </strong>
                      ?
                    </p>
                    <div className="p-2.5 rounded-lg bg-secondary/60 border border-border text-foreground font-medium">
                      Current Mode: {settlementConfirm.user.settlementType === "T1" ? "T+1" : "T0"} ➔ New Mode:{" "}
                      {settlementConfirm.nextType === "T1" ? "T+1" : "T0"}
                    </div>
                  </>
                ) : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 gap-2">
            <AlertDialogCancel disabled={updatingSettlement} className="rounded-lg text-xs h-9">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmSettlementChange}
              disabled={updatingSettlement}
              className={`text-white font-semibold rounded-lg text-xs h-9 shadow-sm ${
                settlementConfirm?.nextType === "T1"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-primary hover:bg-primary/90"
              }`}
            >
              {updatingSettlement
                ? "Updating..."
                : `Yes, Switch to ${settlementConfirm?.nextType === "T1" ? "T+1" : "T0"}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── ADMIN WALLET HOLD & UNHOLD DIALOG ─── */}
      <Dialog open={holdWalletOpen} onOpenChange={setHoldWalletOpen}>
        <DialogContent className="w-[95vw] max-w-lg rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-2xl">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  Manage Wallet Hold (Lock / Unlock Funds)
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Hold funds from merchant&apos;s usable balance or release previously held funds.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {/* User Details & Balances Banner */}
          <div className="mt-3 p-3.5 rounded-xl bg-secondary/50 border border-border/70 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-sm text-foreground block">
                  {holdWalletUser?.full_name || "Merchant"}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {holdWalletUser?.phone || "No phone"} • {holdWalletUser?.uid || "N/A"}
                </span>
              </div>
              <Badge variant="secondary" className="font-semibold text-[11px] capitalize">
                {holdWalletUser?.role ? ROLE_LABELS[holdWalletUser.role] : "Merchant"}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60">
              <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60">
                <div className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                  Available Main Balance
                </div>
                <div className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {formatINR(holdWalletUser?.walletBalance || 0)}
                </div>
                <div className="text-[9px] text-emerald-600/80 mt-0.5">Usable by merchant</div>
              </div>

              <div className="p-2.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60">
                <div className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" /> Currently Held by Admin
                </div>
                <div className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                  {formatINR(holdWalletUser?.adminHoldBalance || 0)}
                </div>
                <div className="text-[9px] text-rose-600/80 mt-0.5">Locked from any transactions</div>
              </div>
            </div>
          </div>

          {/* Action Tabs */}
          <Tabs
            value={holdWalletTab}
            onValueChange={(v) => setHoldWalletTab(v as "hold" | "unhold")}
            className="mt-2"
          >
            <TabsList className="grid grid-cols-2 w-full h-10 p-1 bg-secondary/80">
              <TabsTrigger value="hold" className="text-xs font-bold gap-1.5 data-[state=active]:bg-rose-600 data-[state=active]:text-white">
                <Lock className="w-3.5 h-3.5" />
                Hold Wallet Funds
              </TabsTrigger>
              <TabsTrigger value="unhold" className="text-xs font-bold gap-1.5 data-[state=active]:bg-emerald-600 data-[state=active]:text-white">
                <Unlock className="w-3.5 h-3.5" />
                Unhold / Release ({activeHoldsList.length})
              </TabsTrigger>
            </TabsList>

            {/* ─── TAB 1: HOLD FUNDS ─── */}
            <TabsContent value="hold" className="space-y-3.5 pt-3">
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed flex gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Strict Lock:</strong> Held amount is immediately deducted from usable Main Wallet. The user will <strong>NOT</strong> be able to use this money for payouts, bills, recharge, or fund transfers until unheld.
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold">Amount to Hold (₹) *</Label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-2.5 text-sm font-bold text-muted-foreground">₹</span>
                  <Input
                    type="number"
                    placeholder="Enter amount to hold"
                    value={holdAmountInput}
                    onChange={(e) => setHoldAmountInput(e.target.value)}
                    className="pl-7 font-mono font-bold text-sm"
                    max={Number(holdWalletUser?.walletBalance || 0)}
                    disabled={processingHoldAction}
                  />
                </div>

                {/* Quick percentage pills */}
                <div className="flex gap-1.5 mt-2">
                  {[25, 50, 75, 100].map((pct) => (
                    <Button
                      key={pct}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px] px-2.5 font-semibold text-muted-foreground hover:text-foreground"
                      disabled={processingHoldAction || Number(holdWalletUser?.walletBalance || 0) <= 0}
                      onClick={() => {
                        const maxBal = Number(holdWalletUser?.walletBalance || 0);
                        const calculated = Math.round(((maxBal * pct) / 100) * 100) / 100;
                        setHoldAmountInput(String(calculated));
                      }}
                    >
                      {pct === 100 ? "100% (Hold All)" : `${pct}%`}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold">Reason for Hold *</Label>
                <Input
                  placeholder="e.g. Account audit, Dispute hold, Security compliance, etc."
                  value={holdReasonInput}
                  onChange={(e) => setHoldReasonInput(e.target.value)}
                  className="mt-1 text-xs"
                  disabled={processingHoldAction}
                />
              </div>

              {Number(holdAmountInput) > 0 && (
                <div className="p-3 rounded-xl bg-secondary/60 border border-border/80 text-xs space-y-1.5">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Current Available:</span>
                    <span className="font-mono font-semibold">{formatINR(holdWalletUser?.walletBalance || 0)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>Hold Amount:</span>
                    <span className="font-mono">-{formatINR(Number(holdAmountInput))}</span>
                  </div>
                  <div className="flex justify-between font-bold text-foreground pt-1 border-t border-border/60">
                    <span>Remaining Usable Balance:</span>
                    <span className="font-mono text-emerald-600">
                      {formatINR(Math.max(0, Number(holdWalletUser?.walletBalance || 0) - Number(holdAmountInput)))}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setHoldWalletOpen(false)}
                  disabled={processingHoldAction}
                  className="h-9 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleExecuteHold}
                  disabled={
                    processingHoldAction ||
                    !holdAmountInput ||
                    Number(holdAmountInput) <= 0 ||
                    Number(holdAmountInput) > Number(holdWalletUser?.walletBalance || 0) ||
                    !holdReasonInput.trim()
                  }
                  className="bg-rose-600 hover:bg-rose-700 text-white font-semibold h-9 text-xs gap-1.5"
                >
                  {processingHoldAction ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Holding Funds...
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      Confirm & Place Hold
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>

            {/* ─── TAB 2: UNHOLD / RELEASE FUNDS ─── */}
            <TabsContent value="unhold" className="space-y-3.5 pt-3">
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed flex gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Instant Credit:</strong> Unheld funds are immediately credited back into merchant&apos;s usable Main Wallet balance.
                </div>
              </div>

              {/* Active Holds List */}
              <div>
                <Label className="text-xs font-semibold block mb-1.5">
                  Active Admin Holds ({activeHoldsList.length})
                </Label>
                {loadingHoldsList ? (
                  <div className="p-4 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Loading holds...
                  </div>
                ) : activeHoldsList.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                    No active admin wallet holds found for this merchant.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                    {activeHoldsList.map((h: any) => (
                      <div
                        key={h.id}
                        className="p-2.5 rounded-xl bg-card border border-border/80 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-rose-600 font-mono text-sm">
                            {formatINR(Number(h.amount))}
                          </div>
                          <div className="text-[10.5px] text-foreground font-medium truncate max-w-[220px]">
                            {String(h.reason || "").replace(/^ADMIN_WALLET_HOLD:\s*/i, "")}
                          </div>
                          <div className="text-[9.5px] text-muted-foreground mt-0.5">
                            {new Date(h.createdAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        </div>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleExecuteUnhold(h.id, Number(h.amount))}
                          disabled={processingHoldAction}
                          className="h-8 text-[11px] font-bold border-emerald-500 text-emerald-600 hover:bg-emerald-50 gap-1 rounded-lg"
                        >
                          <Unlock className="w-3 h-3" /> Release
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Or Unhold Custom Amount */}
              {Number(holdWalletUser?.adminHoldBalance || 0) > 0 && (
                <div className="pt-2 border-t border-border/60 space-y-3">
                  <div>
                    <Label className="text-xs font-semibold">Or Unhold Specific Amount (₹)</Label>
                    <div className="relative mt-1">
                      <span className="absolute left-3 top-2.5 text-sm font-bold text-muted-foreground">₹</span>
                      <Input
                        type="number"
                        placeholder="Enter amount to unhold"
                        value={unholdAmountInput}
                        onChange={(e) => setUnholdAmountInput(e.target.value)}
                        className="pl-7 font-mono font-bold text-sm"
                        max={Number(holdWalletUser?.adminHoldBalance || 0)}
                        disabled={processingHoldAction}
                      />
                    </div>

                    {/* Quick percentage pills */}
                    <div className="flex gap-1.5 mt-2">
                      {[25, 50, 75, 100].map((pct) => (
                        <Button
                          key={pct}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px] px-2.5 font-semibold text-muted-foreground hover:text-foreground"
                          disabled={processingHoldAction || Number(holdWalletUser?.adminHoldBalance || 0) <= 0}
                          onClick={() => {
                            const maxHeld = Number(holdWalletUser?.adminHoldBalance || 0);
                            const calculated = Math.round(((maxHeld * pct) / 100) * 100) / 100;
                            setUnholdAmountInput(String(calculated));
                          }}
                        >
                          {pct === 100 ? "100% (Unhold All)" : `${pct}%`}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label className="text-xs font-semibold">Release Remark (Optional)</Label>
                    <Input
                      placeholder="e.g. Audit cleared, Verified successfully, etc."
                      value={unholdReasonInput}
                      onChange={(e) => setUnholdReasonInput(e.target.value)}
                      className="mt-1 text-xs"
                      disabled={processingHoldAction}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setHoldWalletOpen(false)}
                      disabled={processingHoldAction}
                      className="h-9 text-xs"
                    >
                      Close
                    </Button>
                    <Button
                      onClick={() => handleExecuteUnhold(undefined, Number(unholdAmountInput))}
                      disabled={
                        processingHoldAction ||
                        !unholdAmountInput ||
                        Number(unholdAmountInput) <= 0 ||
                        Number(unholdAmountInput) > Number(holdWalletUser?.adminHoldBalance || 0)
                      }
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-9 text-xs gap-1.5"
                    >
                      {processingHoldAction ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Releasing Funds...
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          Confirm & Unhold
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

    </div>
  );
}
