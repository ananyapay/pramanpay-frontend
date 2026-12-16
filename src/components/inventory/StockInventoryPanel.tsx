import { useState, useEffect, useCallback, useMemo, type FormEvent, type ChangeEvent } from "react";
import {
  Plus,
  Upload,
  Building2,
  Users,
  UserMinus,
  RefreshCw,
  Clock,
  Search,
  Check,
  User,
  Link as LinkIcon,
  Unlink,
  Eye,
  Trash2,
  Download,
  Power,
  QrCode,
  Smartphone,
  Radio,
  ImagePlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import { uploadFileToBackend, toFileUrl, resolveQrImageSrc } from "@/services/files";

export type InventoryMode = "pos" | "qr" | "soundbox";

export interface InventoryUserOption {
  userId: string;
  fullName: string;
  phone: string;
  businessName?: string | null;
  role: string;
}

interface AssignedUserSummary {
  userId: string;
  fullName: string;
  phone: string;
  businessName?: string | null;
  assignedAt?: string | null;
}

interface StockItem {
  id: string;
  code: string; // qrId or serialNumber
  companyName: string | null;
  label: string | null;
  extra: string | null; // vpa or terminalId
  merchantId: string | null;
  imageUrl: string | null;
  isActive: boolean;
  status: "available" | "assigned";
  assignedUserId: string | null;
  assignedAt: string | null;
  createdAt: string;
  assignedUser?: AssignedUserSummary | null;
  assignedUsers?: AssignedUserSummary[];
}

interface CompanyStat {
  id: string | null;
  name: string;
  total: number;
  active: number;
  inactive: number;
  assigned: number;
  available: number;
}

interface StockStats {
  total: number;
  active: number;
  inactive: number;
  assigned: number;
  available: number;
  companiesCount: number;
}

interface ModeConfig {
  category: "POS" | "QR" | "SOUNDBOX";
  stockTitle: string;
  addButtonLabel: string;
  addModalTitle: string;
  addModalDesc: string;
  totalLabel: string;
  itemNoun: string;
  idFieldLabel: string;
  idPlaceholder: string;
  labelFieldLabel: string;
  labelPlaceholder: string;
  extraFieldLabel: string;
  extraPlaceholder: string;
  listEndpoint: string;
  bulkEndpoint: string;
  assignEndpoint: string;
  unassignEndpoint: string;
  statusEndpoint: (id: string) => string;
  deleteEndpoint: (id: string) => string;
  csvHeader: string;
  csvSample: string;
  icon: typeof Smartphone;
}

const MODE_CONFIG: Record<InventoryMode, ModeConfig> = {
  pos: {
    category: "POS",
    stockTitle: "POS Stock",
    addButtonLabel: "Add New Machine",
    addModalTitle: "Add New POS Machine",
    addModalDesc: "Register a new POS terminal into inventory stock.",
    totalLabel: "Total Machines",
    itemNoun: "Machine",
    idFieldLabel: "Serial Number",
    idPlaceholder: "e.g. SN992831 or POS10001",
    labelFieldLabel: "Label / Display Name",
    labelPlaceholder: "e.g. PAX A910",
    extraFieldLabel: "TID (Terminal ID) (Optional)",
    extraPlaceholder: "e.g. TID884920",
    listEndpoint: "/inventory/devices/pos",
    bulkEndpoint: "/inventory/devices/pos/bulk",
    assignEndpoint: "/inventory/devices/pos/assign",
    unassignEndpoint: "/inventory/devices/pos/unassign",
    statusEndpoint: (id) => `/inventory/devices/pos/${id}/status`,
    deleteEndpoint: (id) => `/inventory/devices/pos/${id}`,
    csvHeader: "serialNumber,companyName,tid,mid",
    csvSample: "SN10001,PAX,TID1001,MID88001\nSN10002,Ingenico,TID1002,MID88002",
    icon: Smartphone,
  },
  qr: {
    category: "QR",
    stockTitle: "QR Stock",
    addButtonLabel: "Add New QR",
    addModalTitle: "Add New QR to Inventory",
    addModalDesc: "Register a new UPI QR code into inventory stock.",
    totalLabel: "Total QRs",
    itemNoun: "QR",
    idFieldLabel: "QR Identifier (ID)",
    idPlaceholder: "e.g. PPQR1001 or QRABCD1234",
    labelFieldLabel: "Label / Display Name",
    labelPlaceholder: "e.g. Counter Standee #1",
    extraFieldLabel: "VPA / UPI ID (Optional)",
    extraPlaceholder: "e.g. pramanpay.store@bank",
    listEndpoint: "/inventory/qr",
    bulkEndpoint: "/inventory/qr/bulk",
    assignEndpoint: "/inventory/qr/assign",
    unassignEndpoint: "/inventory/qr/unassign",
    statusEndpoint: (id) => `/inventory/qr/${id}/status`,
    deleteEndpoint: (id) => `/inventory/qr/${id}`,
    csvHeader: "qrId,companyName,label,vpa",
    csvSample: "PPQR1001,Paytm,Counter Standee #1,store1@paytm\nPPQR1002,PhonePe,Desk QR #2,store2@ybl",
    icon: QrCode,
  },
  soundbox: {
    category: "SOUNDBOX",
    stockTitle: "SoundBox Stock",
    addButtonLabel: "Add New SoundBox",
    addModalTitle: "Add New SoundBox Device",
    addModalDesc: "Register a new 4G SoundBox device into inventory stock.",
    totalLabel: "Total SoundBoxes",
    itemNoun: "SoundBox",
    idFieldLabel: "Device Serial Number",
    idPlaceholder: "e.g. SBX10001",
    labelFieldLabel: "Model / Display Name",
    labelPlaceholder: "e.g. 4G Smart Audio Box",
    extraFieldLabel: "SIM / Device ID (Optional)",
    extraPlaceholder: "e.g. SIM899100",
    listEndpoint: "/inventory/devices/soundbox",
    bulkEndpoint: "/inventory/devices/soundbox/bulk",
    assignEndpoint: "/inventory/devices/soundbox/assign",
    unassignEndpoint: "/inventory/devices/soundbox/unassign",
    statusEndpoint: (id) => `/inventory/devices/soundbox/${id}/status`,
    deleteEndpoint: (id) => `/inventory/devices/soundbox/${id}`,
    csvHeader: "serialNumber,companyName,label,terminalId",
    csvSample: "SBX10001,MoreFun,4G Audio Box,SIM1001\nSBX10002,PAX,Smart SoundBox,SIM1002",
    icon: Radio,
  },
};

function normalizeItem(raw: any, mode: InventoryMode): StockItem {
  const assignedUsers: AssignedUserSummary[] = Array.isArray(raw.assignedUsers)
    ? raw.assignedUsers
    : raw.assignedUser
    ? [raw.assignedUser]
    : [];

  return {
    id: raw.id,
    code: mode === "qr" ? raw.qrId : raw.serialNumber,
    companyName: raw.companyName || null,
    label: raw.label || null,
    extra: mode === "qr" ? raw.vpa || null : raw.terminalId || null,
    merchantId: mode === "qr" ? null : raw.merchantId || null,
    imageUrl: mode === "qr" ? raw.imageUrl || null : null,
    isActive: raw.isActive !== undefined ? Boolean(raw.isActive) : true,
    status: raw.status === "assigned" || assignedUsers.length > 0 ? "assigned" : "available",
    assignedUserId: raw.assignedUserId || null,
    assignedAt: raw.assignedAt || null,
    createdAt: raw.createdAt,
    assignedUser: raw.assignedUser || assignedUsers[0] || null,
    assignedUsers,
  };
}

function parseBulkLines(rawText: string, mode: InventoryMode) {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  // Skip CSV header row if present
  const firstLower = lines[0].toLowerCase();
  const startIndex =
    firstLower.startsWith("serialnumber") ||
    firstLower.startsWith("qrid") ||
    firstLower.startsWith("id,") ||
    firstLower.startsWith("serial,")
      ? 1
      : 0;

  return lines.slice(startIndex).map((line) => {
    const parts = line.split(/[,\t;]+/).map((p) => p.trim());
    const code = parts[0] || "";
    const companyName = parts[1] || undefined;

    if (mode === "qr") {
      return { qrId: code, companyName, label: parts[2] || undefined, vpa: parts[3] || undefined };
    }
    if (mode === "pos") {
      return { serialNumber: code, companyName, terminalId: parts[2] || undefined, merchantId: parts[3] || undefined };
    }
    return { serialNumber: code, companyName, label: parts[2] || undefined, terminalId: parts[3] || undefined };
  }).filter((row) => (mode === "qr" ? Boolean((row as any).qrId) : Boolean((row as any).serialNumber)));
}

interface StockInventoryPanelProps {
  mode: InventoryMode;
  usersList: InventoryUserOption[];
}

export default function StockInventoryPanel({ mode, usersList }: StockInventoryPanelProps) {
  const cfg = MODE_CONFIG[mode];
  const { toast } = useToast();

  const [items, setItems] = useState<StockItem[]>([]);
  const [companies, setCompanies] = useState<CompanyStat[]>([]);
  const [stats, setStats] = useState<StockStats>({
    total: 0,
    active: 0,
    inactive: 0,
    assigned: 0,
    available: 0,
    companiesCount: 0,
  });
  const [loading, setLoading] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Add Single Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addCode, setAddCode] = useState("");
  const [addCompanySelect, setAddCompanySelect] = useState<string>("__none__");
  const [addCustomCompany, setAddCustomCompany] = useState("");
  const [addLabel, setAddLabel] = useState("");
  const [addExtra, setAddExtra] = useState("");
  const [addMerchantId, setAddMerchantId] = useState("");
  const [addQrImageUrl, setAddQrImageUrl] = useState("");
  const [uploadingQrImg, setUploadingQrImg] = useState(false);
  const [addIsActive, setAddIsActive] = useState(true);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Bulk Upload Modal
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkCompanySelect, setBulkCompanySelect] = useState<string>("__none__");
  const [bulkCustomCompany, setBulkCustomCompany] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [bulkIsActive, setBulkIsActive] = useState(true);
  const [submittingBulk, setSubmittingBulk] = useState(false);

  // Company Names Modal
  const [isCompanyOpen, setIsCompanyOpen] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [submittingCompany, setSubmittingCompany] = useState(false);

  // Assign Modal
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedAssignIds, setSelectedAssignIds] = useState<string[]>([]);
  const [assignItemSearch, setAssignItemSearch] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [assignToAllUsers, setAssignToAllUsers] = useState(false);
  const [assignSettlementMode, setAssignSettlementMode] = useState<"T0" | "T1">("T0");
  const [userSearchText, setUserSearchText] = useState("");
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Unassign Modal (bulk / modal flow) & Confirm (single row or single user on shared QR)
  const [isUnassignOpen, setIsUnassignOpen] = useState(false);
  const [selectedUnassignIds, setSelectedUnassignIds] = useState<string[]>([]);
  const [unassignSearch, setUnassignSearch] = useState("");
  const [submittingUnassign, setSubmittingUnassign] = useState(false);
  const [confirmUnassignTarget, setConfirmUnassignTarget] = useState<{
    item: StockItem;
    userId?: string;
    userName?: string;
  } | null>(null);

  // View QR + Delete Confirm
  const [viewQrItem, setViewQrItem] = useState<StockItem | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<StockItem | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const todayFormatted = useMemo(() => {
    const now = new Date();
    return {
      weekday: now.toLocaleDateString("en-US", { weekday: "long" }),
      date: now.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    };
  }, []);

  const fetchStock = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (companyFilter !== "all") params.set("company", companyFilter);
      const qs = params.toString() ? `?${params.toString()}` : "";

      const res = await apiFetch(`${cfg.listEndpoint}${qs}`);
      if (res && res.success) {
        setItems((res.items || []).map((row: any) => normalizeItem(row, mode)));
        setCompanies(res.companies || []);
        if (res.stats) setStats(res.stats);
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || `Failed to load ${cfg.stockTitle}`,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [cfg.listEndpoint, cfg.stockTitle, companyFilter, mode, statusFilter, toast]);

  useEffect(() => {
    fetchStock();
  }, [fetchStock]);

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(
      (item) =>
        item.code.toLowerCase().includes(q) ||
        (item.companyName && item.companyName.toLowerCase().includes(q)) ||
        (item.label && item.label.toLowerCase().includes(q)) ||
        (item.extra && item.extra.toLowerCase().includes(q)) ||
        (item.merchantId && item.merchantId.toLowerCase().includes(q)) ||
        (item.assignedUser?.fullName && item.assignedUser.fullName.toLowerCase().includes(q)) ||
        (item.assignedUser?.phone && item.assignedUser.phone.includes(q)) ||
        (item.assignedUsers &&
          item.assignedUsers.some(
            (au) => au.fullName.toLowerCase().includes(q) || (au.phone && au.phone.includes(q))
          ))
    );
  }, [items, searchQuery]);

  const availableItemsForAssign = useMemo(() => {
    const base =
      mode === "qr"
        ? items.filter((i) => i.isActive)
        : items.filter((i) => i.status === "available" && i.isActive);
    if (!assignItemSearch.trim()) return base;
    const q = assignItemSearch.toLowerCase();
    return base.filter(
      (i) =>
        i.code.toLowerCase().includes(q) ||
        (i.companyName && i.companyName.toLowerCase().includes(q)) ||
        (i.label && i.label.toLowerCase().includes(q))
    );
  }, [items, assignItemSearch, mode]);

  const assignedPairsForUnassign = useMemo(() => {
    const pairs: Array<{
      key: string;
      itemId: string;
      code: string;
      companyName: string | null;
      userId: string;
      userName: string;
      phone: string;
    }> = [];

    for (const item of items) {
      if (mode === "qr" && item.assignedUsers && item.assignedUsers.length > 0) {
        for (const au of item.assignedUsers) {
          pairs.push({
            key: `${item.id}::${au.userId}`,
            itemId: item.id,
            code: item.code,
            companyName: item.companyName,
            userId: au.userId,
            userName: au.fullName,
            phone: au.phone || "—",
          });
        }
      } else if (item.status === "assigned") {
        pairs.push({
          key: item.id,
          itemId: item.id,
          code: item.code,
          companyName: item.companyName,
          userId: item.assignedUser?.userId || "",
          userName: item.assignedUser?.fullName || "User",
          phone: item.assignedUser?.phone || "—",
        });
      }
    }

    if (!unassignSearch.trim()) return pairs;
    const q = unassignSearch.toLowerCase();
    return pairs.filter(
      (p) =>
        p.code.toLowerCase().includes(q) ||
        (p.companyName && p.companyName.toLowerCase().includes(q)) ||
        p.userName.toLowerCase().includes(q) ||
        p.phone.includes(q)
    );
  }, [items, mode, unassignSearch]);

  const filteredUsers = useMemo(() => {
    if (!userSearchText.trim()) return usersList;
    const q = userSearchText.toLowerCase();
    return usersList.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.phone.includes(q) ||
        (u.businessName && u.businessName.toLowerCase().includes(q))
    );
  }, [usersList, userSearchText]);

  const parsedBulkRows = useMemo(() => parseBulkLines(bulkText, mode), [bulkText, mode]);

  const handleQrImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingQrImg(true);
    try {
      const res = await uploadFileToBackend(file, "qr-inventory");
      const uploadedPath = res?.filePath || res?.publicUrl || "";
      if (!uploadedPath) throw new Error("Failed to get uploaded image path");
      setAddQrImageUrl(uploadedPath);
      toast({ title: "QR Image Uploaded", description: "Optional QR image attached." });
    } catch (err: any) {
      toast({ title: "Upload Failed", description: err.message || "Could not upload image", variant: "destructive" });
    } finally {
      setUploadingQrImg(false);
    }
  };

  // ─── Add Single ────────────────────────────────────────────────────────────
  const handleAddSingle = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = addCode.trim();
    if (!cleanCode) {
      toast({ title: "Validation Error", description: `${cfg.idFieldLabel} is required`, variant: "destructive" });
      return;
    }

    const resolvedCompany =
      addCompanySelect === "__custom__"
        ? addCustomCompany.trim()
        : addCompanySelect === "__none__"
        ? ""
        : addCompanySelect;

    setSubmittingAdd(true);
    try {
      const payload =
        mode === "qr"
          ? {
              qrId: cleanCode,
              companyName: resolvedCompany || undefined,
              label: addLabel.trim() || "Store QR",
              vpa: addExtra.trim() || undefined,
              imageUrl: addQrImageUrl || undefined,
              isActive: addIsActive,
            }
          : mode === "pos"
          ? {
              serialNumber: cleanCode,
              companyName: resolvedCompany || undefined,
              terminalId: addExtra.trim() || undefined,
              merchantId: addMerchantId.trim() || undefined,
              isActive: addIsActive,
            }
          : {
              serialNumber: cleanCode,
              companyName: resolvedCompany || undefined,
              label: addLabel.trim() || undefined,
              terminalId: addExtra.trim() || undefined,
              isActive: addIsActive,
            };

      const res = await apiFetch(cfg.listEndpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      toast({ title: "Success", description: res?.message || `${cfg.itemNoun} added successfully.` });
      setAddCode("");
      setAddCompanySelect("__none__");
      setAddCustomCompany("");
      setAddLabel("");
      setAddExtra("");
      setAddMerchantId("");
      setAddQrImageUrl("");
      setAddIsActive(true);
      setIsAddOpen(false);
      fetchStock();
    } catch (err: any) {
      toast({ title: "Failed to Add", description: err.message, variant: "destructive" });
    } finally {
      setSubmittingAdd(false);
    }
  };

  // ─── Bulk Upload ───────────────────────────────────────────────────────────
  const handleCsvFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBulkText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDownloadSampleCsv = () => {
    const csvContent = `${cfg.csvHeader}\n${cfg.csvSample}\n`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${mode}_inventory_sample.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (parsedBulkRows.length === 0) {
      toast({ title: "Empty Upload", description: "Please upload a CSV or paste valid rows first.", variant: "destructive" });
      return;
    }

    const defaultCompanyName =
      bulkCompanySelect === "__custom__"
        ? bulkCustomCompany.trim()
        : bulkCompanySelect === "__none__"
        ? undefined
        : bulkCompanySelect;

    setSubmittingBulk(true);
    try {
      const res = await apiFetch(cfg.bulkEndpoint, {
        method: "POST",
        body: JSON.stringify({
          items: parsedBulkRows,
          defaultCompanyName,
          isActive: bulkIsActive,
        }),
      });

      toast({
        title: "Bulk Upload Complete",
        description: res?.message || `Uploaded ${res?.createdCount ?? parsedBulkRows.length} items.`,
      });
      setBulkText("");
      setBulkCompanySelect("__none__");
      setBulkCustomCompany("");
      setIsBulkOpen(false);
      fetchStock();
    } catch (err: any) {
      toast({ title: "Bulk Upload Failed", description: err.message, variant: "destructive" });
    } finally {
      setSubmittingBulk(false);
    }
  };

  // ─── Company Names ─────────────────────────────────────────────────────────
  const handleAddCompany = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newCompanyName.trim();
    if (!clean) return;

    setSubmittingCompany(true);
    try {
      const res = await apiFetch("/inventory/companies", {
        method: "POST",
        body: JSON.stringify({ category: cfg.category, name: clean }),
      });
      toast({ title: "Company Added", description: res?.message || `${clean} saved.` });
      setNewCompanyName("");
      fetchStock();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmittingCompany(false);
    }
  };

  const handleDeleteCompany = async (companyId: string, name: string) => {
    try {
      const res = await apiFetch(`/inventory/companies/${companyId}`, { method: "DELETE" });
      toast({ title: "Deleted", description: res?.message || `Company ${name} removed.` });
      if (companyFilter.toLowerCase() === name.toLowerCase()) {
        setCompanyFilter("all");
      }
      fetchStock();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  // ─── Assign To User ────────────────────────────────────────────────────────
  const openAssignModal = (preselectedItem?: StockItem) => {
    setSelectedAssignIds(preselectedItem ? [preselectedItem.id] : []);
    setAssignItemSearch("");
    setSelectedUserIds([]);
    setAssignToAllUsers(false);
    setAssignSettlementMode("T0");
    setUserSearchText("");
    setIsAssignOpen(true);
  };

  const toggleAssignId = (id: string) => {
    setSelectedAssignIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAssignUserId = (uId: string) => {
    if (mode === "qr") {
      setSelectedUserIds((prev) => (prev.includes(uId) ? prev.filter((x) => x !== uId) : [...prev, uId]));
    } else {
      setSelectedUserIds([uId]);
    }
  };

  const handleConfirmAssign = async () => {
    if (selectedAssignIds.length === 0) {
      toast({ title: "Select Stock", description: `Select at least one active ${cfg.itemNoun}.`, variant: "destructive" });
      return;
    }
    if (!assignToAllUsers && selectedUserIds.length === 0) {
      toast({ title: "Select User", description: "Please choose at least one user or select 'Assign to All Users'.", variant: "destructive" });
      return;
    }

    setSubmittingAssign(true);
    try {
      const payload =
        mode === "qr"
          ? {
              ids: selectedAssignIds,
              userIds: assignToAllUsers ? [] : selectedUserIds,
              assignToAll: assignToAllUsers,
              settlementMode: assignSettlementMode,
            }
          : { ids: selectedAssignIds, userId: selectedUserIds[0] };

      const res = await apiFetch(cfg.assignEndpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast({ title: "Assigned Successfully", description: res?.message || "Stock assigned to user(s)." });
      setIsAssignOpen(false);
      setSelectedAssignIds([]);
      setSelectedUserIds([]);
      setAssignToAllUsers(false);
      fetchStock();
    } catch (err: any) {
      toast({ title: "Assign Failed", description: err.message, variant: "destructive" });
    } finally {
      setSubmittingAssign(false);
    }
  };

  // ─── Unassign User ─────────────────────────────────────────────────────────
  const openBulkUnassignModal = () => {
    setSelectedUnassignIds([]);
    setUnassignSearch("");
    setIsUnassignOpen(true);
  };

  const toggleUnassignId = (key: string) => {
    setSelectedUnassignIds((prev) => (prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]));
  };

  const handleConfirmBulkUnassign = async () => {
    if (selectedUnassignIds.length === 0) {
      toast({ title: "Select Stock", description: `Select at least one assigned ${cfg.itemNoun}.`, variant: "destructive" });
      return;
    }

    setSubmittingUnassign(true);
    try {
      const bodyPayload =
        mode === "qr"
          ? {
              assignments: selectedUnassignIds.map((key) => {
                const [qrInventoryId, userId] = key.split("::");
                return { qrInventoryId, userId };
              }),
            }
          : { ids: selectedUnassignIds };

      const res = await apiFetch(cfg.unassignEndpoint, {
        method: "POST",
        body: JSON.stringify(bodyPayload),
      });
      toast({ title: "Unassigned", description: res?.message || "Updated assignment(s)." });
      setIsUnassignOpen(false);
      setSelectedUnassignIds([]);
      fetchStock();
    } catch (err: any) {
      toast({ title: "Unassign Failed", description: err.message, variant: "destructive" });
    } finally {
      setSubmittingUnassign(false);
    }
  };

  const handleConfirmSingleUnassign = async () => {
    if (!confirmUnassignTarget) return;
    setSubmittingUnassign(true);
    try {
      const payload =
        mode === "qr" && confirmUnassignTarget.userId
          ? { qrInventoryId: confirmUnassignTarget.item.id, userId: confirmUnassignTarget.userId }
          : { ids: [confirmUnassignTarget.item.id] };

      const res = await apiFetch(cfg.unassignEndpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast({
        title: "Unassigned",
        description: res?.message || `${confirmUnassignTarget.item.code} unassigned.`,
      });
      setConfirmUnassignTarget(null);
      fetchStock();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmittingUnassign(false);
    }
  };

  // ─── Toggle Active / Inactive & Delete ─────────────────────────────────────
  const handleToggleActive = async (item: StockItem) => {
    const nextActive = !item.isActive;
    try {
      const res = await apiFetch(cfg.statusEndpoint(item.id), {
        method: "PATCH",
        body: JSON.stringify({ isActive: nextActive }),
      });
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, isActive: nextActive } : x)));
      toast({ title: "Status Updated", description: res?.message || `${item.code} is now ${nextActive ? "Active" : "Inactive"}.` });
      fetchStock();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeletingItem(true);
    try {
      const res = await apiFetch(cfg.deleteEndpoint(confirmDeleteItem.id), { method: "DELETE" });
      toast({ title: "Deleted", description: res?.message || `${confirmDeleteItem.code} deleted.` });
      setConfirmDeleteItem(null);
      fetchStock();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setDeletingItem(false);
    }
  };

  const companyNames = useMemo(() => companies.map((c) => c.name), [companies]);

  return (
    <div className="space-y-6">
      {/* ─── TOP ACTION BAR (White & Purple Site Theme) ───────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-9 px-3.5 rounded-lg gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{cfg.addButtonLabel}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsBulkOpen(true)}
            className="text-xs h-9 px-3 rounded-lg gap-1.5 font-medium border-border hover:border-primary/40 hover:bg-primary/5"
          >
            <Upload className="w-3.5 h-3.5 text-primary" />
            <span>Bulk Upload</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsCompanyOpen(true)}
            className="text-xs h-9 px-3 rounded-lg gap-1.5 font-medium border-border hover:border-primary/40 hover:bg-primary/5"
          >
            <Building2 className="w-3.5 h-3.5 text-primary" />
            <span>Company Names</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openAssignModal()}
            className="text-xs h-9 px-3 rounded-lg gap-1.5 font-medium border-border hover:border-primary/40 hover:bg-primary/5"
          >
            <Users className="w-3.5 h-3.5 text-primary" />
            <span>Assign To User</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openBulkUnassignModal}
            className="text-xs h-9 px-3 rounded-lg gap-1.5 font-medium border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            <UserMinus className="w-3.5 h-3.5" />
            <span>Unassign User</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchStock}
            disabled={loading}
            className="text-xs h-9 px-3 rounded-lg gap-1.5 font-medium border-border hover:border-primary/40 hover:bg-primary/5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-primary ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs">
          <Clock className="w-4 h-4 text-primary shrink-0" />
          <div className="leading-tight">
            <div className="font-semibold text-foreground">{todayFormatted.weekday}</div>
            <div className="text-[10px] text-muted-foreground">{todayFormatted.date}</div>
          </div>
        </div>
      </div>

      {/* ─── STOCK OVERVIEW CARDS (Site Theme) ────────────────────────────────── */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-foreground tracking-tight">{cfg.stockTitle}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Companies */}
          <Card className="border-primary/25 bg-card shadow-sm">
            <CardContent className="p-5 flex flex-col justify-between min-h-[132px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Companies</p>
                  <p className="text-3xl font-bold text-foreground mt-2 tracking-tight">{stats.companiesCount}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setIsCompanyOpen(true)}
                  className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 hover:bg-primary/20 text-[11px] font-semibold text-primary transition-colors"
                >
                  View Company Names
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Total Machines / QRs */}
          <Card className="border-border bg-card shadow-sm">
            <CardContent className="p-5 flex flex-col justify-between min-h-[132px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{cfg.totalLabel}</p>
                  <p className="text-3xl font-bold text-primary mt-2 tracking-tight">{stats.total}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <cfg.icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">Current inventory</p>
            </CardContent>
          </Card>

          {/* Card 3: Total Active */}
          <Card className="border-emerald-500/25 bg-emerald-500/[0.03] shadow-sm">
            <CardContent className="p-5 flex flex-col justify-between min-h-[132px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Active</p>
                  <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-2 tracking-tight">{stats.active}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">
                Ready for assignment ({stats.available} unassigned • {stats.assigned} assigned)
              </p>
            </CardContent>
          </Card>

          {/* Card 4: Total Inactive */}
          <Card className="border-rose-500/25 bg-rose-500/[0.03] shadow-sm">
            <CardContent className="p-5 flex flex-col justify-between min-h-[132px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Inactive</p>
                  <p className="text-3xl font-bold text-rose-600 dark:text-rose-400 mt-2 tracking-tight">{stats.inactive}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Power className="w-5 h-5" />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">Currently unavailable</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ─── FILTERS & SEARCH BAR ─────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "all", label: "All" },
            { key: "active", label: "Active" },
            { key: "inactive", label: "Inactive" },
            { key: "available", label: "Available" },
            { key: "assigned", label: "Assigned" },
          ].map(({ key, label }) => (
            <Button
              key={key}
              type="button"
              variant={statusFilter === key ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter(key)}
              className="text-xs h-8"
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={companyFilter} onValueChange={setCompanyFilter}>
            <SelectTrigger className="w-44 h-8 text-xs">
              <SelectValue placeholder="All Companies" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">All Companies</SelectItem>
              {companyNames.map((name) => (
                <SelectItem key={name} value={name} className="text-xs">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={`Search ${cfg.itemNoun} ID, company, user...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
        </div>
      </div>

      {/* ─── STOCK TABLE ──────────────────────────────────────────────────────── */}
      <Card className="border-border shadow-xs">
        <TableScrollContainer>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                {mode === "qr" && <th className="py-3.5 px-4">QR CODE</th>}
                <th className="py-3.5 px-4">{mode === "qr" ? "QR ID & DETAILS" : mode === "pos" ? "SERIAL NO. & TID / MID" : "SERIAL NO. & MODEL"}</th>
                <th className="py-3.5 px-4">COMPANY</th>
                <th className="py-3.5 px-4">ASSIGNED USER</th>
                <th className="py-3.5 px-4">ASSIGNED DATE</th>
                <th className="py-3.5 px-4">STOCK STATUS</th>
                <th className="py-3.5 px-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={mode === "qr" ? 7 : 6} className="py-12 text-center text-muted-foreground">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                    Loading {cfg.stockTitle}...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={mode === "qr" ? 7 : 6} className="py-12 text-center text-muted-foreground">
                    No {cfg.itemNoun.toLowerCase()} records found. Use <strong>+ {cfg.addButtonLabel}</strong> or <strong>Bulk Upload</strong> to add stock.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-muted/20 transition-colors">
                    {mode === "qr" && (
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          onClick={() => setViewQrItem(item)}
                          className="w-10 h-10 rounded-lg bg-white border border-border p-1 cursor-pointer hover:border-primary transition-all flex items-center justify-center shadow-xs"
                        >
                          <img
                            src={resolveQrImageSrc(item.imageUrl, item.code)}
                            alt="QR"
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fallbackApplied) return;
                              img.dataset.fallbackApplied = "1";
                              img.onerror = null;
                              img.src = "/api/qr/image/DEFAULT_PRAMANPAY_QR";
                            }}
                          />
                        </div>
                      </td>
                    )}

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-mono font-bold text-foreground">{item.code}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {mode === "pos"
                          ? [item.extra ? `TID: ${item.extra}` : null, item.merchantId ? `MID: ${item.merchantId}` : null]
                              .filter(Boolean)
                              .join(" • ") || "POS Terminal"
                          : [item.label, item.extra].filter(Boolean).join(" • ") || (mode === "qr" ? "Store Counter QR" : "Standard Device")}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {item.companyName ? (
                        <Badge variant="outline" className="text-[11px] font-medium">
                          {item.companyName}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {mode === "qr" && item.assignedUsers && item.assignedUsers.length > 0 ? (
                        <div className="space-y-1">
                          {item.assignedUsers.map((au) => (
                            <div
                              key={au.userId}
                              className="inline-flex items-center gap-1.5 mr-1.5 mb-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-[11px]"
                            >
                              <User className="w-3 h-3 text-primary shrink-0" />
                              <span className="font-semibold text-foreground">{au.fullName}</span>
                              {au.phone && <span className="font-mono text-muted-foreground">({au.phone})</span>}
                              <button
                                type="button"
                                title={`Unassign ${au.fullName}`}
                                onClick={() =>
                                  setConfirmUnassignTarget({ item, userId: au.userId, userName: au.fullName })
                                }
                                className="text-muted-foreground hover:text-destructive ml-0.5"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : item.assignedUser ? (
                        <div>
                          <p className="font-semibold text-foreground flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-primary" />
                            {item.assignedUser.fullName}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono">
                            {item.assignedUser.phone}
                          </p>
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground border-dashed text-[11px]">
                          Unassigned / Pool
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-muted-foreground whitespace-nowrap">
                      {item.assignedAt
                        ? new Date(item.assignedAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge
                          className={`text-[10px] font-semibold ${
                            item.isActive
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-semibold ${
                            item.status === "assigned"
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-border text-muted-foreground"
                          }`}
                        >
                          {item.status === "assigned" ? "Assigned" : "Available"}
                        </Badge>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {(mode === "qr" || item.status === "available") && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={!item.isActive}
                            onClick={() => openAssignModal(item)}
                            className="h-7 px-2.5 text-xs bg-primary text-primary-foreground gap-1"
                          >
                            <LinkIcon className="w-3 h-3" />
                            {mode === "qr" && item.status === "assigned" ? "+ Assign" : "Assign"}
                          </Button>
                        )}
                        {item.status === "assigned" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmUnassignTarget({ item })}
                            className="h-7 px-2.5 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 gap-1"
                          >
                            <Unlink className="w-3 h-3" />
                            {mode === "qr" && (item.assignedUsers?.length || 0) > 1 ? "Unassign All" : "Unassign"}
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title={item.isActive ? "Mark Inactive" : "Mark Active"}
                          onClick={() => handleToggleActive(item)}
                          className={`h-7 w-7 p-0 ${
                            item.isActive ? "text-emerald-600 hover:text-amber-600" : "text-rose-500 hover:text-emerald-600"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </Button>

                        {mode === "qr" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setViewQrItem(item)}
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteItem(item)}
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </TableScrollContainer>
      </Card>

      {/* ─── ADD SINGLE MODAL ─────────────────────────────────────────────────── */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">{cfg.addModalTitle}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">{cfg.addModalDesc}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSingle} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                {cfg.idFieldLabel} <span className="text-destructive">*</span>
              </Label>
              <Input
                placeholder={cfg.idPlaceholder}
                value={addCode}
                onChange={(e) => setAddCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                className="font-mono text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Company Name</Label>
              <Select value={addCompanySelect} onValueChange={setAddCompanySelect}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Select company" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__" className="text-xs">None / Unspecified</SelectItem>
                  {companyNames.map((name) => (
                    <SelectItem key={name} value={name} className="text-xs">
                      {name}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom__" className="text-xs font-semibold text-primary">
                    + Type New Company Name
                  </SelectItem>
                </SelectContent>
              </Select>
              {addCompanySelect === "__custom__" && (
                <Input
                  placeholder="Enter new company name (e.g. PAX / Paytm)"
                  value={addCustomCompany}
                  onChange={(e) => setAddCustomCompany(e.target.value)}
                  className="text-xs mt-1.5"
                />
              )}
            </div>

            {mode !== "pos" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{cfg.labelFieldLabel}</Label>
                <Input
                  placeholder={cfg.labelPlaceholder}
                  value={addLabel}
                  onChange={(e) => setAddLabel(e.target.value)}
                  className="text-xs"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{cfg.extraFieldLabel}</Label>
              <Input
                placeholder={cfg.extraPlaceholder}
                value={addExtra}
                onChange={(e) => setAddExtra(e.target.value)}
                className="font-mono text-xs"
              />
            </div>

            {mode === "pos" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">MID (Merchant ID) (Optional)</Label>
                <Input
                  placeholder="e.g. MID880012"
                  value={addMerchantId}
                  onChange={(e) => setAddMerchantId(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            )}

            {mode === "qr" && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Upload QR Image (Optional)</Label>
                <div className="flex items-center gap-3 flex-wrap">
                  <Label
                    htmlFor="qr-image-upload"
                    className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-medium"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-primary" />
                    <span>{uploadingQrImg ? "Uploading..." : "Choose Image"}</span>
                  </Label>
                  <input
                    id="qr-image-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleQrImageUpload}
                    disabled={uploadingQrImg}
                    className="hidden"
                  />
                  {addQrImageUrl && (
                    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/20 px-2 py-1">
                      <img
                        src={toFileUrl(addQrImageUrl) || ""}
                        alt="Uploaded QR"
                        className="w-8 h-8 rounded object-contain bg-white border border-border"
                      />
                      <span className="text-[11px] text-emerald-600 font-medium">Attached</span>
                      <button
                        type="button"
                        onClick={() => setAddQrImageUrl("")}
                        className="text-muted-foreground hover:text-destructive"
                        title="Remove image"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-xs font-semibold text-foreground">Active Stock</p>
                <p className="text-[11px] text-muted-foreground">Ready for user assignment</p>
              </div>
              <Switch checked={addIsActive} onCheckedChange={setAddIsActive} />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submittingAdd || uploadingQrImg || !addCode.trim()}>
                {submittingAdd ? "Adding..." : `Add ${cfg.itemNoun}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── BULK UPLOAD MODAL ────────────────────────────────────────────────── */}
      <Dialog open={isBulkOpen} onOpenChange={setIsBulkOpen}>
        <DialogContent className="max-w-lg p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Bulk Upload {cfg.stockTitle}</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Upload a CSV file or paste multiple rows. Format: <code className="font-mono">{cfg.csvHeader}</code> (or just one ID per line).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleBulkUpload} className="space-y-4 mt-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Label
                  htmlFor={`bulk-csv-${mode}`}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-medium"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose CSV File</span>
                </Label>
                <input
                  id={`bulk-csv-${mode}`}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvFileChange}
                  className="hidden"
                />
              </div>

              <Button type="button" variant="ghost" size="sm" onClick={handleDownloadSampleCsv} className="text-xs gap-1.5">
                <Download className="w-3.5 h-3.5" />
                Download Sample CSV
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Default Company (Used if row omits company)</Label>
              <Select value={bulkCompanySelect} onValueChange={setBulkCompanySelect}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Optional default company" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__" className="text-xs">None</SelectItem>
                  {companyNames.map((name) => (
                    <SelectItem key={name} value={name} className="text-xs">
                      {name}
                    </SelectItem>
                  ))}
                  <SelectItem value="__custom__" className="text-xs font-semibold text-primary">
                    + Type New Company Name
                  </SelectItem>
                </SelectContent>
              </Select>
              {bulkCompanySelect === "__custom__" && (
                <Input
                  placeholder="Enter new company name"
                  value={bulkCustomCompany}
                  onChange={(e) => setBulkCustomCompany(e.target.value)}
                  className="text-xs mt-1.5"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">CSV Rows / Serial List</Label>
                <span className="text-[11px] font-medium text-primary">
                  {parsedBulkRows.length} valid row(s) detected
                </span>
              </div>
              <textarea
                rows={6}
                placeholder={`${cfg.csvHeader}\n${cfg.csvSample}`}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-xs font-semibold text-foreground">Mark Uploaded Items Active</p>
                <p className="text-[11px] text-muted-foreground">Make stock immediately ready for assignment</p>
              </div>
              <Switch checked={bulkIsActive} onCheckedChange={setBulkIsActive} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsBulkOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submittingBulk || parsedBulkRows.length === 0}>
                {submittingBulk ? "Uploading..." : `Upload ${parsedBulkRows.length} ${cfg.itemNoun}(s)`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── COMPANY NAMES MODAL ──────────────────────────────────────────────── */}
      <Dialog open={isCompanyOpen} onOpenChange={setIsCompanyOpen}>
        <DialogContent className="max-w-md p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">{cfg.stockTitle} — Company Names</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Manage manufacturer or partner company names for {cfg.stockTitle.toLowerCase()}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddCompany} className="flex items-center gap-2 mt-2">
            <Input
              placeholder={mode === "qr" ? "e.g. Paytm / PhonePe / Yes Bank" : "e.g. PAX / Ingenico / Verifone"}
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              className="text-xs flex-1"
            />
            <Button type="submit" size="sm" disabled={submittingCompany || !newCompanyName.trim()} className="text-xs">
              {submittingCompany ? "Adding..." : "Add"}
            </Button>
          </form>

          <div className="border border-border rounded-xl max-h-64 overflow-y-auto divide-y divide-border mt-2">
            {companies.length === 0 ? (
              <p className="text-xs text-center text-muted-foreground py-8">
                No companies registered yet. Add one above.
              </p>
            ) : (
              companies.map((c) => (
                <div key={c.name} className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-foreground">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Total: {c.total} • Active: {c.active} • Inactive: {c.inactive}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setCompanyFilter(c.name);
                        setIsCompanyOpen(false);
                      }}
                      className="h-7 px-2 text-[11px]"
                    >
                      Filter
                    </Button>
                    {c.id && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteCompany(c.id!, c.name)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── ASSIGN TO USER MODAL ─────────────────────────────────────────────── */}
      <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
        <DialogContent className="max-w-lg p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Assign {cfg.itemNoun} to User</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Select available active {cfg.itemNoun.toLowerCase()}(s) and choose a merchant/retailer.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">
                  1. Select {mode === "qr" ? "Active QR(s)" : `Available ${cfg.itemNoun}(s)`}
                </Label>
                <span className="text-[11px] font-semibold text-primary">
                  {selectedAssignIds.length} selected
                </span>
              </div>
              <Input
                placeholder={`Filter ${cfg.itemNoun.toLowerCase()} by ID or company...`}
                value={assignItemSearch}
                onChange={(e) => setAssignItemSearch(e.target.value)}
                className="text-xs h-8"
              />
              <div className="border border-border rounded-xl p-1.5 max-h-40 overflow-y-auto divide-y divide-border/50 bg-muted/20">
                {availableItemsForAssign.length === 0 ? (
                  <p className="text-xs text-center text-muted-foreground py-4">
                    No active {mode === "qr" ? "QR codes" : `unassigned ${cfg.itemNoun.toLowerCase()}s`} available.
                  </p>
                ) : (
                  availableItemsForAssign.map((item) => {
                    const checked = selectedAssignIds.includes(item.id);
                    const assignedCount = item.assignedUsers?.length || (item.assignedUser ? 1 : 0);
                    return (
                      <div
                        key={item.id}
                        onClick={() => toggleAssignId(item.id)}
                        className={`p-2 rounded-lg cursor-pointer transition-colors flex items-center justify-between ${
                          checked ? "bg-primary/15 border border-primary/40" : "hover:bg-muted"
                        }`}
                      >
                        <div>
                          <p className="text-xs font-mono font-bold text-foreground">{item.code}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {[
                              item.companyName,
                              item.label,
                              mode === "qr" && assignedCount > 0 ? `Assigned to ${assignedCount} user(s)` : null,
                            ]
                              .filter(Boolean)
                              .join(" • ") || "Ready for assignment"}
                          </p>
                        </div>
                        {checked && <Check className="w-4 h-4 text-primary" />}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {mode === "qr" && (
              <div className="space-y-3 p-3 bg-primary/5 border border-primary/20 rounded-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-primary" />
                      Assign to All Users
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Deploy this QR to all active retailers &amp; merchants automatically.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    id="assign-all-users"
                    checked={assignToAllUsers}
                    onChange={(e) => setAssignToAllUsers(e.target.checked)}
                    className="w-4 h-4 text-primary rounded border-border cursor-pointer focus:ring-primary"
                  />
                </div>

                <div className="pt-2 border-t border-border/50 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Settlement Mode</p>
                    <p className="text-[10px] text-muted-foreground">
                      Sets applicable rate and settlement mode for assigned users.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setAssignSettlementMode("T0")}
                      className={`px-2.5 py-0.5 rounded text-xs font-bold transition-all ${
                        assignSettlementMode === "T0"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      T0 Instant
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssignSettlementMode("T1")}
                      className={`px-2.5 py-0.5 rounded text-xs font-bold transition-all ${
                        assignSettlementMode === "T1"
                          ? "bg-amber-600 text-white shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      T1 Hold
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!assignToAllUsers && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">
                    2. Select {mode === "qr" ? "User(s) (Multi-select allowed)" : "Retailer / User"}
                  </Label>
                  {mode === "qr" && (
                    <span className="text-[11px] font-semibold text-primary">
                      {selectedUserIds.length} user(s) selected
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search user name, phone or shop..."
                    value={userSearchText}
                    onChange={(e) => setUserSearchText(e.target.value)}
                    className="pl-8 text-xs h-8"
                  />
                </div>
                <div className="border border-border rounded-xl p-1.5 max-h-40 overflow-y-auto divide-y divide-border/50 bg-muted/20">
                  {filteredUsers.length === 0 ? (
                    <p className="text-xs text-center text-muted-foreground py-4">No users found</p>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelected = selectedUserIds.includes(u.userId);
                      return (
                        <div
                          key={u.userId}
                          onClick={() => toggleAssignUserId(u.userId)}
                          className={`p-2 rounded-lg cursor-pointer transition-colors flex items-center justify-between ${
                            isSelected
                              ? "bg-primary text-primary-foreground font-semibold"
                              : "hover:bg-muted"
                          }`}
                        >
                          <div>
                            <p className="text-xs">{u.fullName}</p>
                            <p
                              className={`text-[11px] font-mono ${
                                isSelected ? "text-primary-foreground/80" : "text-muted-foreground"
                              }`}
                            >
                              {u.phone} {u.businessName ? `• ${u.businessName}` : ""}
                            </p>
                          </div>
                          {isSelected && <Check className="w-4 h-4" />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAssignOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={
                  submittingAssign ||
                  selectedAssignIds.length === 0 ||
                  (!assignToAllUsers && selectedUserIds.length === 0)
                }
                onClick={handleConfirmAssign}
              >
                {submittingAssign
                  ? "Assigning..."
                  : assignToAllUsers
                  ? `Assign to All Users (${selectedAssignIds.length} QR - ${assignSettlementMode})`
                  : `Confirm Assign (${selectedAssignIds.length} × ${selectedUserIds.length})`}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── BULK UNASSIGN MODAL ──────────────────────────────────────────────── */}
      <Dialog open={isUnassignOpen} onOpenChange={setIsUnassignOpen}>
        <DialogContent className="max-w-md p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Unassign {cfg.itemNoun} from User</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Select assigned {cfg.itemNoun.toLowerCase()} record(s) to unassign.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 mt-2">
            <Input
              placeholder="Search assigned ID or user..."
              value={unassignSearch}
              onChange={(e) => setUnassignSearch(e.target.value)}
              className="text-xs h-8"
            />
            <div className="border border-border rounded-xl p-1.5 max-h-56 overflow-y-auto divide-y divide-border/50 bg-muted/20">
              {assignedPairsForUnassign.length === 0 ? (
                <p className="text-xs text-center text-muted-foreground py-6">
                  No assigned {cfg.itemNoun.toLowerCase()}s found.
                </p>
              ) : (
                assignedPairsForUnassign.map((pair) => {
                  const checked = selectedUnassignIds.includes(pair.key);
                  return (
                    <div
                      key={pair.key}
                      onClick={() => toggleUnassignId(pair.key)}
                      className={`p-2.5 rounded-lg cursor-pointer transition-colors flex items-center justify-between ${
                        checked ? "bg-rose-500/10 border border-rose-500/40" : "hover:bg-muted"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-mono font-bold text-foreground">{pair.code}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Assigned to {pair.userName} ({pair.phone})
                        </p>
                      </div>
                      {checked && <Check className="w-4 h-4 text-rose-600" />}
                    </div>
                  );
                })
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsUnassignOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={submittingUnassign || selectedUnassignIds.length === 0}
                onClick={handleConfirmBulkUnassign}
              >
                {submittingUnassign ? "Unassigning..." : `Unassign Selected (${selectedUnassignIds.length})`}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── SINGLE UNASSIGN CONFIRMATION ─────────────────────────────────────── */}
      <AlertDialog
        open={Boolean(confirmUnassignTarget)}
        onOpenChange={(open) => !open && setConfirmUnassignTarget(null)}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Unassign {cfg.itemNoun}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmUnassignTarget?.userName ? (
                <>
                  Are you sure you want to unassign <strong className="font-mono">{confirmUnassignTarget.item.code}</strong>{" "}
                  from <strong>{confirmUnassignTarget.userName}</strong>?
                </>
              ) : (
                <>
                  Are you sure you want to unassign{" "}
                  <strong className="font-mono">{confirmUnassignTarget?.item.code}</strong> from{" "}
                  <strong>
                    {mode === "qr" && (confirmUnassignTarget?.item.assignedUsers?.length || 0) > 1
                      ? `all ${confirmUnassignTarget?.item.assignedUsers?.length} assigned users`
                      : confirmUnassignTarget?.item.assignedUser?.fullName || "User"}
                  </strong>{" "}
                  and return it to available stock?
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submittingUnassign}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmSingleUnassign} disabled={submittingUnassign}>
              {submittingUnassign ? "Unassigning..." : "Yes, Unassign"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── DELETE CONFIRMATION ──────────────────────────────────────────────── */}
      <AlertDialog open={Boolean(confirmDeleteItem)} onOpenChange={(open) => !open && setConfirmDeleteItem(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {cfg.itemNoun} from Inventory?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong className="font-mono">{confirmDeleteItem?.code}</strong> from {cfg.stockTitle}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingItem}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deletingItem}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingItem ? "Deleting..." : "Yes, Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ─── VIEW QR MODAL ────────────────────────────────────────────────────── */}
      {mode === "qr" && (
        <Dialog open={Boolean(viewQrItem)} onOpenChange={() => setViewQrItem(null)}>
          <DialogContent className="max-w-sm p-6 text-center">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">{viewQrItem?.label || "UPI QR Code"}</DialogTitle>
              <DialogDescription className="font-mono text-xs">
                ID: {viewQrItem?.code}
              </DialogDescription>
            </DialogHeader>

            {viewQrItem && (
              <div className="flex flex-col items-center space-y-4 my-3">
                <div className="p-4 bg-white rounded-2xl shadow-md border border-slate-200">
                  <img
                    src={resolveQrImageSrc(viewQrItem.imageUrl, viewQrItem.code)}
                    alt="QR Code"
                    className="w-56 h-56 object-contain"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = "1";
                      img.onerror = null;
                      img.src = "/api/qr/image/DEFAULT_PRAMANPAY_QR";
                    }}
                  />
                </div>

                {viewQrItem.extra && (
                  <p className="font-mono text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                    {viewQrItem.extra}
                  </p>
                )}

                <a
                  href={resolveQrImageSrc(viewQrItem.imageUrl, viewQrItem.code)}
                  download={`QR_${viewQrItem.code}.png`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button size="sm" variant="outline" className="gap-2 text-xs">
                    <Download className="w-4 h-4" />
                    Download Image
                  </Button>
                </a>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
