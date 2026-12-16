import { useState, useEffect, useMemo } from "react";
import {
  QrCode,
  Search,
  Plus,
  Edit,
  Trash2,
  Eye,
  CreditCard,
  Receipt,
  RefreshCw,
  SlidersHorizontal,
  ShieldCheck,
  Layers,
  Percent,
  User,
  Phone,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Landmark,
  Building2,
  Calendar,
  Clock,
  Sparkles,
  Check,
  Settings2,
  IndianRupee,
  Users,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import usePageTitle from "@/hooks/usePageTitle";
import { useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/services/api";
import { HierarchicalCardRateTable, HierarchicalCardRateItem } from "@/components/rates/HierarchicalCardRateTable";
import { HierarchicalSlabRateTable, HierarchicalSlabRateItem } from "@/components/rates/HierarchicalSlabRateTable";
import { PgGatewayToggle } from "@/components/rates/PgGatewayToggle";
import { Switch } from "@/components/ui/switch";
import { ServiceLogo } from "@/components/ServiceLogo";
import {
  fetchPgGatewayCardRates,
  savePgGatewayCardRates,
  fetchAllPgGatewayHierarchyRates,
  savePgGatewayHierarchyRate,
  notifyRatesUpdated,
  RATE_UPDATED_EVENT,
  SERVICE_RATE_META,
  type PgGatewayKey,
  fetchPosRentalCharges,
  savePosDefaultDeductionDate,
  savePosDefaultRentalRate,
  savePosUserRentalRate,
  savePosRentalChargeRule,
  deletePosRentalChargeRule,
  type PosCompanyRentalRule,
  type PosRentalConfig,
  type UserPosRentalItem,
} from "@/services/rateApi";

// ─── Interfaces ──────────────────────────────────────────────────────────────
export interface CardDefaultRate {
  id: string | number;
  method: string;
  network: string;
  cardType: string;
  classification: "Business" | "Consumer" | "Corporate" | string;
  charge: string; // Base / Non-editable rate
  newRate?: string | number | null; // Admin-set New Rate (T0)
  rateT1?: string | number | null; // Admin-set Rate T1
  status: "Active" | "Inactive";
}

export interface PayoutChargeRangeItem {
  id: string | number;
  companyName?: string;
  minAmount: number;
  maxAmount: number;
  rateType: "FLAT_FEE" | "PERCENT";
  rateValue: number; // Base / Non-editable rate
  newRate?: number | null; // Admin-set New Rate (T0)
  rateT1?: number | null; // Admin-set Rate T1
  sortOrder: number;
  status: "Active" | "Inactive";
}

export interface RoleMarginItem {
  id: string;
  roleKey: string;
  roleLabel: string;
  roleLevel: number;
  marginPercent: number;
  payoutSurcharge: number;
  status: "Active" | "Inactive";
}

export interface DbUserItem {
  id: string;
  name: string;
  email?: string;
  phone: string;
  role: string;
  walletBalance?: number;
  customPgRate?: number | null;
  customPayoutSurcharge?: number | null;
  customQrRate?: number | null;
  hasCustomCardRates?: boolean;
}

function ServiceRateDropdown({
  title,
  subtitle,
  badgeText,
  icon,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  subtitle: string;
  badgeText: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card overflow-hidden shadow-xs">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 text-left hover:bg-muted/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm sm:text-base font-bold text-foreground truncate">{title}</span>
              <Badge variant="outline" className="text-[11px] bg-primary/5 text-primary border-primary/20">
                {badgeText}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-xs font-medium text-muted-foreground">
          <span className="hidden sm:inline">{isOpen ? "Hide Rates" : "View / Edit Rates"}</span>
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-foreground" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>
      {isOpen && <div className="border-t border-border/60">{children}</div>}
    </div>
  );
}

// ─── Default Static Skeletons (Used before live API responds) ─────────────────
export const INITIAL_POS_DEFAULT_RATES: CardDefaultRate[] = [
  { id: "pos_1", method: "Card", network: "AMEX", cardType: "Credit", classification: "ANY", charge: "2.30%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_2", method: "Card", network: "DINERS CLUB", cardType: "Credit", classification: "ANY", charge: "2.30%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_3", method: "Card", network: "MASTERCARD", cardType: "Credit", classification: "ANY", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_4", method: "Card", network: "MASTERCARD", cardType: "Credit", classification: "Business", charge: "3.00%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_5", method: "Card", network: "MASTERCARD", cardType: "Credit", classification: "Classic", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_6", method: "Card", network: "MASTERCARD", cardType: "Credit", classification: "Platinum", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_7", method: "Card", network: "MASTERCARD", cardType: "Credit", classification: "Rewards", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_8", method: "Card", network: "MASTERCARD", cardType: "Prepaid", classification: "ANY", charge: "3.00%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_9", method: "Card", network: "OTHER", cardType: "Credit", classification: "ANY", charge: "4.00%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_10", method: "Card", network: "RUPAY", cardType: "Credit", classification: "ANY", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_11", method: "Card", network: "RUPAY", cardType: "Credit", classification: "Business", charge: "3.00%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_12", method: "Card", network: "RUPAY", cardType: "Credit", classification: "Classic", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_13", method: "Card", network: "RUPAY", cardType: "Credit", classification: "Platinum", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_14", method: "Card", network: "RUPAY", cardType: "Credit", classification: "Rewards", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_15", method: "Card", network: "RUPAY", cardType: "Prepaid", classification: "ANY", charge: "3.00%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_16", method: "Card", network: "VISA", cardType: "Credit", classification: "ANY", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_17", method: "Card", network: "VISA", cardType: "Credit", classification: "Business", charge: "3.00%", newRate: 3.45, rateT1: 3.25, status: "Active" },
  { id: "pos_18", method: "Card", network: "VISA", cardType: "Credit", classification: "Classic", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_19", method: "Card", network: "VISA", cardType: "Credit", classification: "Platinum", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_20", method: "Card", network: "VISA", cardType: "Credit", classification: "Rewards", charge: "1.05%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_21", method: "Card", network: "VISA", cardType: "Prepaid", classification: "ANY", charge: "3.00%", newRate: null, rateT1: null, status: "Active" },
  { id: "pos_22", method: "UPI", network: "UPI", cardType: "UPI", classification: "ANY", charge: "5.00%", newRate: null, rateT1: null, status: "Active" },
];

const INITIAL_CARD_DEFAULT_RATES: CardDefaultRate[] = [
  { id: "1", method: "CARD", network: "Any Network", cardType: "Credit", classification: "Business", charge: "2.3%", newRate: null, rateT1: null, status: "Active" },
  { id: "2", method: "CARD", network: "Any Network", cardType: "Credit", classification: "Consumer", charge: "1.24%", newRate: null, rateT1: null, status: "Active" },
  { id: "3", method: "CARD", network: "Any Network", cardType: "Credit", classification: "Corporate", charge: "2.3%", newRate: null, rateT1: null, status: "Active" },
];

const INITIAL_PAYOUT_RANGES: PayoutChargeRangeItem[] = [
  { id: "1", minAmount: 100.0, maxAmount: 1000.0, rateType: "FLAT_FEE", rateValue: 6.0, newRate: null, sortOrder: 0, status: "Active" },
  { id: "2", minAmount: 1001.0, maxAmount: 5000.0, rateType: "FLAT_FEE", rateValue: 8.0, newRate: null, sortOrder: 0, status: "Active" },
  { id: "3", minAmount: 5001.0, maxAmount: 10000.0, rateType: "FLAT_FEE", rateValue: 10.0, newRate: null, sortOrder: 0, status: "Active" },
  { id: "4", minAmount: 10001.0, maxAmount: 25000.0, rateType: "FLAT_FEE", rateValue: 12.0, newRate: null, sortOrder: 0, status: "Active" },
  { id: "5", minAmount: 25001.0, maxAmount: 50000.0, rateType: "FLAT_FEE", rateValue: 15.0, newRate: null, sortOrder: 0, status: "Active" },
  { id: "6", minAmount: 50001.0, maxAmount: 100000.0, rateType: "FLAT_FEE", rateValue: 15.0, newRate: null, sortOrder: 0, status: "Active" },
];

const INITIAL_ROLE_MARGINS: RoleMarginItem[] = [
  { id: "1", roleKey: "super_distributor", roleLabel: "Super Distributor", roleLevel: 2, marginPercent: 0.10, payoutSurcharge: 0.0, status: "Active" },
  { id: "2", roleKey: "master_distributor", roleLabel: "Master Distributor", roleLevel: 3, marginPercent: 0.20, payoutSurcharge: 0.0, status: "Active" },
  { id: "3", roleKey: "distributor", roleLabel: "Distributor", roleLevel: 4, marginPercent: 0.30, payoutSurcharge: 0.0, status: "Active" },
  { id: "4", roleKey: "retailer", roleLabel: "Retailer", roleLevel: 5, marginPercent: 0.50, payoutSurcharge: 0.0, status: "Active" },
];

export default function DashboardPOSRateSetting({ initialTab }: { initialTab?: string }) {
  usePageTitle("PramanPay | Rate Setting");
  const { toast } = useToast();
  const { role, isMasterAdmin } = useAuth();
  const isAdmin = role === "admin" || role === "super_admin" || Boolean(isMasterAdmin);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveGatewayFromUrl = (): PgGatewayKey => {
    const gw = String(searchParams.get("gateway") || "").toLowerCase();
    const svc = String(searchParams.get("service") || "").toLowerCase();
    if (gw === "pg2" || svc === "cs_pg2" || svc === "pg2") return "pg2";
    return "pg1";
  };

  const getStartingTab = () => {
    const queryTab = searchParams.get("tab");
    if (queryTab) return queryTab;
    const typeParam = String(searchParams.get("type") || "").toLowerCase().replace(/-/g, "_");
    if (typeParam === "bbps_ab" || typeParam === "bbpsab") return "bbps-ab-rates";
    if (typeParam === "bbps") return "bbps-rates";
    const svc = String(searchParams.get("service") || "").toLowerCase().replace(/-/g, "_");
    if (svc === "bbps_ab" || svc === "bbpsab") return "bbps-ab-rates";
    if (svc && SERVICE_RATE_META[svc]) return SERVICE_RATE_META[svc].tabKey;
    if (location.pathname.includes("pos-rates")) return "pos-rates";
    if (location.pathname.includes("payout-rates")) return "payout-ranges";
    if (location.pathname.includes("pg-rates")) return "default-rates";
    if (location.pathname.includes("bbps-ab-rates")) return "bbps-ab-rates";
    if (location.pathname.includes("bbps-rates")) return "bbps-rates";
    if (location.pathname.includes("cc-bill-rates")) return "cc-bill-rates";
    if (initialTab) return initialTab;
    return "pos-rates";
  };

  const [activeTab, setActiveTab] = useState(getStartingTab);
  const [pgGateway, setPgGateway] = useState<PgGatewayKey>(resolveGatewayFromUrl);
  const [searchQuery, setSearchQuery] = useState("");
  const activeServiceFocus = searchParams.get("service");

  useEffect(() => {
    setActiveTab(getStartingTab());
    setPgGateway(resolveGatewayFromUrl());
  }, [location.pathname, location.search, initialTab]);

  // 0. POS / Charge Matrix Rates state
  const [posRates, setPosRates] = useState<CardDefaultRate[]>(INITIAL_POS_DEFAULT_RATES);
  const [loadingPosRates, setLoadingPosRates] = useState(false);
  const [isPosDialogOpen, setIsPosDialogOpen] = useState(false);
  const [selectedPosRate, setSelectedPosRate] = useState<CardDefaultRate | null>(null);
  const [posFormData, setPosFormData] = useState({
    method: "Card",
    network: "VISA",
    cardType: "Credit",
    classification: "ANY",
    charge: "1.05",
    baseChargeT0: "",
    newRate: "",
    rateT1: "",
    status: "Active" as "Active" | "Inactive",
  });
  const [posCategoryFilter, setPosCategoryFilter] = useState("");

  const [allHierarchyPosRates, setAllHierarchyPosRates] = useState<Record<string, HierarchicalCardRateItem[]>>({});
  const [loadingHierarchyPos, setLoadingHierarchyPos] = useState(false);

  // 0b. POS Sub-Navigation & Rental Charges state
  const [activePosSubTab, setActivePosSubTab] = useState<"matrix" | "rental">("matrix");
  const [posRentalConfig, setPosRentalConfig] = useState<PosRentalConfig>({
    defaultDeductionDay: 5,
    defaultChargeAmount: 500,
    defaultBillingCycle: "monthly",
    companies: [],
    lastUpdated: "",
  });
  const [loadingPosRental, setLoadingPosRental] = useState(false);
  const [defaultDeductionInput, setDefaultDeductionInput] = useState("5");
  const [savingDefaultDate, setSavingDefaultDate] = useState(false);
  const [defaultRateInput, setDefaultRateInput] = useState("500");
  const [savingDefaultRate, setSavingDefaultRate] = useState(false);
  const [rentalViewMode, setRentalViewMode] = useState<"users" | "companies">("users");
  const [rentalSearchQuery, setRentalSearchQuery] = useState("");
  const [userSearchQuery, setUserSearchQuery] = useState("");

  // Rental Modal state
  const [isRentalDialogOpen, setIsRentalDialogOpen] = useState(false);
  const [selectedRentalRule, setSelectedRentalRule] = useState<PosCompanyRentalRule | null>(null);
  const [savingRentalRule, setSavingRentalRule] = useState(false);
  const [rentalFormData, setRentalFormData] = useState({
    id: "",
    companyName: "",
    chargeAmount: "500",
    deductionDay: "5",
    isCustomDate: false,
    billingCycle: "monthly" as "monthly" | "quarterly" | "yearly",
    status: "Active" as "Active" | "Inactive",
    notes: "",
  });

  // User Rental Override Modal state
  const [isUserRentalDialogOpen, setIsUserRentalDialogOpen] = useState(false);
  const [selectedUserRental, setSelectedUserRental] = useState<UserPosRentalItem | null>(null);
  const [savingUserRental, setSavingUserRental] = useState(false);
  const [userRentalFormData, setUserRentalFormData] = useState({
    targetUserId: "",
    userName: "",
    posCount: 1,
    perPosRent: "500",
    deductionDay: "5",
    isCustomRate: false,
    isCustomDate: false,
    notes: "",
  });

  const filteredRentalCompanies = useMemo(() => {
    if (!rentalSearchQuery.trim()) return posRentalConfig.companies;
    const q = rentalSearchQuery.toLowerCase();
    return posRentalConfig.companies.filter((c) =>
      c.companyName.toLowerCase().includes(q)
    );
  }, [posRentalConfig.companies, rentalSearchQuery]);

  const filteredUserRentals = useMemo(() => {
    const list = posRentalConfig.userRentals || [];
    if (!userSearchQuery.trim()) return list;
    const q = userSearchQuery.toLowerCase();
    return list.filter((u) =>
      u.userName.toLowerCase().includes(q) ||
      u.phone.includes(q) ||
      (u.businessName && u.businessName.toLowerCase().includes(q)) ||
      u.companies.some((c) => c.toLowerCase().includes(q)) ||
      u.devices.some((d) => d.serialNumber.toLowerCase().includes(q) || (d.terminalId && d.terminalId.toLowerCase().includes(q)))
    );
  }, [posRentalConfig.userRentals, userSearchQuery]);

  // 1. PG / Card Rates state
  const [cardRates, setCardRates] = useState<CardDefaultRate[]>(INITIAL_CARD_DEFAULT_RATES);
  const [loadingCardRates, setLoadingCardRates] = useState(false);
  const [isCardDialogOpen, setIsCardDialogOpen] = useState(false);
  const [selectedCardRate, setSelectedCardRate] = useState<CardDefaultRate | null>(null);
  const [cardFormData, setCardFormData] = useState({
    method: "CARD",
    network: "Any Network",
    cardType: "Credit",
    classification: "Consumer",
    charge: "1.24", // Fixed base charge
    newRate: "",    // Editable Rate T0
    rateT1: "",     // Editable Rate T1
    status: "Active" as "Active" | "Inactive",
  });

  // 2. DB QR Charge Ranges (Multi-Company & DBDK Bound)
  const [selectedQrCompany, setSelectedQrCompany] = useState<string>("DBDK");
  const [qrCompanies, setQrCompanies] = useState<string[]>(["DBDK"]);
  const [qrRanges, setQrRanges] = useState<PayoutChargeRangeItem[]>([
    { id: "qr_slab_1", companyName: "DBDK", minAmount: 1, maxAmount: 2000, rateType: "PERCENT", rateValue: 0.7, newRate: null, sortOrder: 1, status: "Active" },
    { id: "qr_slab_2", companyName: "DBDK", minAmount: 2001, maxAmount: 10000, rateType: "PERCENT", rateValue: 0.7, newRate: null, sortOrder: 2, status: "Active" },
    { id: "qr_slab_3", companyName: "DBDK", minAmount: 10001, maxAmount: 100000, rateType: "PERCENT", rateValue: 0.7, newRate: null, sortOrder: 3, status: "Active" },
  ]);
  const [loadingQrRanges, setLoadingQrRanges] = useState(false);
  const [userQrFee, setUserQrFee] = useState<string>("0.00");
  const [isQrRangeDialogOpen, setIsQrRangeDialogOpen] = useState(false);
  const [selectedQrRange, setSelectedQrRange] = useState<PayoutChargeRangeItem | null>(null);
  const [qrRangeFormData, setQrRangeFormData] = useState({
    companyName: "DBDK",
    minAmount: "1",
    maxAmount: "2000",
    rateType: "PERCENT" as "FLAT_FEE" | "PERCENT",
    rateValue: "0.70",
    newRate: "",
    rateT1: "",
    sortOrder: "0",
    status: "Active" as "Active" | "Inactive",
  });

  // Add New Company Dialog state
  const [isNewCompanyDialogOpen, setIsNewCompanyDialogOpen] = useState(false);
  const [newCompanyFormData, setNewCompanyFormData] = useState({
    companyName: "",
    minAmount: "1",
    maxAmount: "2000",
    rateType: "PERCENT" as "FLAT_FEE" | "PERCENT",
    rateValue: "0.70",
    newRate: "",
  });
  const [addingNewCompany, setAddingNewCompany] = useState(false);

  const fetchQrRanges = async (targetCompany?: string) => {
    setLoadingQrRanges(true);
    try {
      const activeComp = targetCompany || selectedQrCompany || "DBDK";
      const res = await apiFetch(`/client/qr/charge-ranges?company=${encodeURIComponent(activeComp)}`);
      if (res && res.success) {
        if (Array.isArray(res.companies) && res.companies.length > 0) {
          setQrCompanies(res.companies);
        }
        if (Array.isArray(res.ranges)) {
          setQrRanges(
            res.ranges.map((r: any) => ({
              id: r.id,
              companyName: r.companyName || activeComp,
              minAmount: Number(r.minAmount),
              maxAmount: Number(r.maxAmount),
              rateType: r.rateType || "FLAT_FEE",
              rateValue: Number(r.rateValue),
              newRate: r.newRate != null ? Number(r.newRate) : null,
              rateT1: r.rateT1 != null ? Number(r.rateT1) : null,
              sortOrder: Number(r.sortOrder || 0),
              status: r.status || "Active",
            }))
          );
        }
      }
    } catch {
      // keep fallback
    } finally {
      setLoadingQrRanges(false);
    }
  };
  
  const [payoutRanges, setPayoutRanges] = useState<PayoutChargeRangeItem[]>(INITIAL_PAYOUT_RANGES);
  const [loadingPayoutRanges, setLoadingPayoutRanges] = useState(false);
  const [isRangeDialogOpen, setIsRangeDialogOpen] = useState(false);
  const [selectedRange, setSelectedRange] = useState<PayoutChargeRangeItem | null>(null);
  const [payoutSubpage, setPayoutSubpage] = useState<"payout_ab" | "payout_qr">("payout_ab");
  const [rangeFormData, setRangeFormData] = useState({
    minAmount: "100",
    maxAmount: "1000",
    rateType: "FLAT_FEE" as "FLAT_FEE" | "PERCENT",
    rateValue: "6.00", // Fixed base charge
    newRate: "",       // Editable new rate
    sortOrder: "0",
    status: "Active" as "Active" | "Inactive",
  });

  // ─── BBPS Charge Slabs State ───────────────────────────────────────────
  const [bbpsRanges, setBbpsRanges] = useState<PayoutChargeRangeItem[]>([
    { id: "bbps_1", minAmount: 1, maxAmount: 25000, rateType: "FLAT_FEE", rateValue: 5, newRate: null, sortOrder: 0, status: "Active" },
    { id: "bbps_2", minAmount: 25001, maxAmount: 50000, rateType: "FLAT_FEE", rateValue: 10, newRate: null, sortOrder: 1, status: "Active" },
    { id: "bbps_3", minAmount: 50001, maxAmount: 100000, rateType: "FLAT_FEE", rateValue: 15, newRate: null, sortOrder: 2, status: "Active" },
    { id: "bbps_4", minAmount: 100001, maxAmount: 200000, rateType: "FLAT_FEE", rateValue: 20, newRate: null, sortOrder: 3, status: "Active" },
  ]);
  const [loadingBbpsRanges, setLoadingBbpsRanges] = useState(false);
  const [isBbpsDialogOpen, setIsBbpsDialogOpen] = useState(false);
  const [selectedBbpsRange, setSelectedBbpsRange] = useState<PayoutChargeRangeItem | null>(null);
  const [bbpsFormData, setBbpsFormData] = useState({
    minAmount: "1",
    maxAmount: "25000",
    rateType: "FLAT_FEE" as "FLAT_FEE" | "PERCENT",
    rateValue: "5.00",
    newRate: "",
    sortOrder: "0",
    status: "Active" as "Active" | "Inactive",
  });

  const fetchBbpsRanges = async () => {
    setLoadingBbpsRanges(true);
    try {
      const res = await apiFetch("/bbps/charge-ranges");
      if (res && res.success && Array.isArray(res.ranges) && res.ranges.length > 0) {
        setBbpsRanges(
          res.ranges.map((r: any) => ({
            id: r.id,
            minAmount: Number(r.minAmount),
            maxAmount: Number(r.maxAmount),
            rateType: r.rateType || "FLAT_FEE",
            rateValue: Number(r.rateValue),
            newRate: r.newRate != null ? Number(r.newRate) : null,
            sortOrder: Number(r.sortOrder || 0),
            status: r.status || "Active",
          }))
        );
      }
    } catch {
      // keep fallback
    } finally {
      setLoadingBbpsRanges(false);
    }
  };

  // ─── BBPS AB Charge Slabs State ─────────────────────────────────────────
  const [bbpsAbRanges, setBbpsAbRanges] = useState<PayoutChargeRangeItem[]>([
    { id: "bbps_ab_1", minAmount: 100, maxAmount: 50000, rateType: "FLAT_FEE", rateValue: 30, newRate: null, sortOrder: 0, status: "Active" },
    { id: "bbps_ab_2", minAmount: 50001, maxAmount: 100000, rateType: "FLAT_FEE", rateValue: 40, newRate: null, sortOrder: 1, status: "Active" },
    { id: "bbps_ab_3", minAmount: 100001, maxAmount: 150000, rateType: "FLAT_FEE", rateValue: 50, newRate: null, sortOrder: 2, status: "Active" },
    { id: "bbps_ab_4", minAmount: 150001, maxAmount: 200000, rateType: "FLAT_FEE", rateValue: 60, newRate: null, sortOrder: 3, status: "Active" },
  ]);
  const [loadingBbpsAbRanges, setLoadingBbpsAbRanges] = useState(false);
  const [isBbpsAbDialogOpen, setIsBbpsAbDialogOpen] = useState(false);
  const [selectedBbpsAbRange, setSelectedBbpsAbRange] = useState<PayoutChargeRangeItem | null>(null);
  const [bbpsAbFormData, setBbpsAbFormData] = useState({
    minAmount: "100",
    maxAmount: "50000",
    rateType: "FLAT_FEE" as "FLAT_FEE" | "PERCENT",
    rateValue: "30.00",
    newRate: "",
    sortOrder: "0",
    status: "Active" as "Active" | "Inactive",
  });

  const fetchBbpsAbRanges = async () => {
    setLoadingBbpsAbRanges(true);
    try {
      const res = await apiFetch("/client/bbps-ab/charge-ranges");
      if (res && res.success && Array.isArray(res.ranges) && res.ranges.length > 0) {
        setBbpsAbRanges(
          res.ranges.map((r: any) => ({
            id: r.id,
            minAmount: Number(r.minAmount),
            maxAmount: Number(r.maxAmount),
            rateType: r.rateType || "FLAT_FEE",
            rateValue: Number(r.rateValue),
            newRate: r.newRate != null ? Number(r.newRate) : null,
            sortOrder: Number(r.sortOrder || 0),
            status: r.status || "Active",
          }))
        );
      }
    } catch {
      // keep fallback
    } finally {
      setLoadingBbpsAbRanges(false);
    }
  };

  // ─── CC Bill Pay Charge Slabs State ────────────────────────────────────
  const [ccBillRanges, setCcBillRanges] = useState<PayoutChargeRangeItem[]>([
    { id: "cc_1", minAmount: 1000, maxAmount: 25000, rateType: "FLAT_FEE", rateValue: 12, newRate: null, sortOrder: 0, status: "Active" },
    { id: "cc_2", minAmount: 25001, maxAmount: 49999, rateType: "FLAT_FEE", rateValue: 17, newRate: null, sortOrder: 1, status: "Active" },
  ]);
  const [loadingCcBillRanges, setLoadingCcBillRanges] = useState(false);
  const [isCcBillDialogOpen, setIsCcBillDialogOpen] = useState(false);
  const [selectedCcBillRange, setSelectedCcBillRange] = useState<PayoutChargeRangeItem | null>(null);
  const [ccBillFormData, setCcBillFormData] = useState({
    minAmount: "1000",
    maxAmount: "25000",
    rateType: "FLAT_FEE" as "FLAT_FEE" | "PERCENT",
    rateValue: "12.00",
    newRate: "",
    sortOrder: "0",
    status: "Active" as "Active" | "Inactive",
  });

  // ─── KYC Verification Rates State ─────────────────────────────────────
  const [kycRatesData, setKycRatesData] = useState({
    aadhaarBaseRate: 5,
    aadhaarRetailRate: 5,
    panBaseRate: 3,
    panRetailRate: 3,
  });
  const [loadingKycRates, setLoadingKycRates] = useState(false);
  const [savingKycRates, setSavingKycRates] = useState(false);

  const fetchKycRates = async () => {
    setLoadingKycRates(true);
    try {
      const res = await apiFetch("/kyc/rates");
      if (res && res.success && res.rates) {
        setKycRatesData({
          aadhaarBaseRate: Number(res.rates.aadhaarBaseRate || 5),
          aadhaarRetailRate: Number(res.rates.aadhaarRetailRate || 5),
          panBaseRate: Number(res.rates.panBaseRate || 3),
          panRetailRate: Number(res.rates.panRetailRate || 3),
        });
      }
    } catch {
      // keep fallback
    } finally {
      setLoadingKycRates(false);
    }
  };

  const handleSaveKycRates = async () => {
    setSavingKycRates(true);
    try {
      const res = await apiFetch("/kyc/rates", {
        method: "POST",
        body: JSON.stringify({
          aadhaarRetailRate: kycRatesData.aadhaarRetailRate,
          panRetailRate: kycRatesData.panRetailRate,
        }),
      });
      if (res && res.success) {
        toast({
          title: "KYC Rates Saved ✓",
          description: "New Aadhaar and PAN verification rates have been updated successfully.",
        });
        fetchKycRates();
      } else {
        throw new Error(res?.message || "Failed to update rates");
      }
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSavingKycRates(false);
    }
  };

  const fetchCcBillRanges = async () => {
    setLoadingCcBillRanges(true);
    try {
      const res = await apiFetch("/ccbill/charge-ranges");
      if (res && res.success && Array.isArray(res.ranges) && res.ranges.length > 0) {
        setCcBillRanges(
          res.ranges.map((r: any) => ({
            id: r.id,
            minAmount: Number(r.minAmount),
            maxAmount: Number(r.maxAmount),
            rateType: r.rateType || "FLAT_FEE",
            rateValue: Number(r.rateValue),
            newRate: r.newRate != null ? Number(r.newRate) : null,
            sortOrder: Number(r.sortOrder || 0),
            status: r.status || "Active",
          }))
        );
      }
    } catch {
      // keep fallback
    } finally {
      setLoadingCcBillRanges(false);
    }
  };

  // 3. Role Margins state
  const [roleMargins, setRoleMargins] = useState<RoleMarginItem[]>(INITIAL_ROLE_MARGINS);
  const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
  const [selectedRoleMargin, setSelectedRoleMargin] = useState<RoleMarginItem | null>(null);
  const [roleFormData, setRoleFormData] = useState({
    marginPercent: "0.20",
    payoutSurcharge: "0.00",
    status: "Active" as "Active" | "Inactive",
  });

  // 4. Live Users & Overrides state (Zero mock records)
  const [users, setUsers] = useState<DbUserItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [overrides, setOverrides] = useState<any[]>([]);

  // User Custom Rate Modals
  const [selectedUser, setSelectedUser] = useState<DbUserItem | null>(null);
  const [isUserEditOpen, setIsUserEditOpen] = useState(false);
  const [isUserViewOpen, setIsUserViewOpen] = useState(false);
  const [userMarginRate, setUserMarginRate] = useState("");
  const [userPayoutFee, setUserPayoutFee] = useState("");
  const [savingUserRate, setSavingUserRate] = useState(false);
  const [userSpecificRatesData, setUserSpecificRatesData] = useState<any>(null);
  const [loadingUserSpecificRates, setLoadingUserSpecificRates] = useState(false);
  const [userPosEditRates, setUserPosEditRates] = useState<Record<string, { t0: string; t1: string }>>({});
  const [userPg1EditRates, setUserPg1EditRates] = useState<Record<string, { t0: string; t1: string }>>({});
  const [userPg2EditRates, setUserPg2EditRates] = useState<Record<string, { t0: string; t1: string }>>({});
  const [userSearchSuggestion, setUserSearchSuggestion] = useState("");
  const [userSpecificActiveTab, setUserSpecificActiveTab] = useState<"pos" | "pg1" | "pg2" | "other">("pos");

  // 5. Hierarchical Role Card Rates State (PG1 & PG2 separate)
  const [allHierarchyPg1Rates, setAllHierarchyPg1Rates] = useState<Record<string, HierarchicalCardRateItem[]>>({});
  const [loadingHierarchyPg1, setLoadingHierarchyPg1] = useState(false);
  const [allHierarchyPg2Rates, setAllHierarchyPg2Rates] = useState<Record<string, HierarchicalCardRateItem[]>>({});
  const [loadingHierarchyPg2, setLoadingHierarchyPg2] = useState(false);

  const fetchAllHierarchyPg1Rates = async () => {
    setLoadingHierarchyPg1(true);
    try {
      const res = await fetchAllPgGatewayHierarchyRates("pg1");
      if (res && res.success && res.data) {
        setAllHierarchyPg1Rates(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all PG1 hierarchy rates:", err);
    } finally {
      setLoadingHierarchyPg1(false);
    }
  };

  const fetchAllHierarchyPg2Rates = async () => {
    setLoadingHierarchyPg2(true);
    try {
      const res = await fetchAllPgGatewayHierarchyRates("pg2");
      if (res && res.success && res.data) {
        setAllHierarchyPg2Rates(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all PG2 hierarchy rates:", err);
    } finally {
      setLoadingHierarchyPg2(false);
    }
  };

  const fetchAllHierarchyRates = async (gatewayOverride?: PgGatewayKey) => {
    const gw = gatewayOverride || pgGateway;
    if (gw === "pg2") {
      await fetchAllHierarchyPg2Rates();
    } else {
      await fetchAllHierarchyPg1Rates();
    }
  };

  const handleSaveHierarchyRate = async (
    gateway: PgGatewayKey,
    roleKey: string,
    ruleId: string,
    newRateT0: number,
    newRateT1?: number | null
  ) => {
    await savePgGatewayHierarchyRate(gateway, roleKey, ruleId, newRateT0, newRateT1);
    if (gateway === "pg2") {
      await fetchAllHierarchyPg2Rates();
    } else if (gateway === "pos") {
      await fetchAllHierarchyPosRates();
    } else {
      await fetchAllHierarchyPg1Rates();
    }
  };

  // 6. Hierarchical Payout Slabs State
  const [allHierarchyPayoutRanges, setAllHierarchyPayoutRanges] = useState<Record<string, HierarchicalSlabRateItem[]>>({});
  const [allHierarchyPayoutQrRanges, setAllHierarchyPayoutQrRanges] = useState<Record<string, HierarchicalSlabRateItem[]>>({});
  const [loadingHierarchyPayout, setLoadingHierarchyPayout] = useState(false);

  const fetchAllHierarchyPayoutRanges = async () => {
    setLoadingHierarchyPayout(true);
    try {
      const [resAb, resQr] = await Promise.all([
        apiFetch("/client/payout/all-hierarchy-ranges").catch(() => null),
        apiFetch("/payout-qr/all-hierarchy-ranges").catch(() => null),
      ]);
      if (resAb && resAb.success && resAb.data) {
        setAllHierarchyPayoutRanges(resAb.data);
      }
      if (resQr && resQr.success && resQr.data) {
        setAllHierarchyPayoutQrRanges(resQr.data);
      }
    } catch (err) {
      console.warn("Could not fetch all hierarchy payout ranges:", err);
    } finally {
      setLoadingHierarchyPayout(false);
    }
  };

  const handleSaveHierarchyPayoutRange = async (roleKey: string, slabId: string, newDownlineRate: number, mode: "payout_ab" | "payout_qr" = payoutSubpage) => {
    const endpoint = mode === "payout_qr" ? "/payout-qr/hierarchy-ranges" : "/client/payout/hierarchy-ranges";
    const res = await apiFetch(endpoint, {
      method: "POST",
      body: JSON.stringify({ role: roleKey, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchAllHierarchyPayoutRanges();
    } else {
      throw new Error(res?.message || "Failed to save downline payout fee");
    }
  };

  // 7. Hierarchical UPI QR Slabs State
  const [allHierarchyQrRanges, setAllHierarchyQrRanges] = useState<Record<string, HierarchicalSlabRateItem[]>>({});
  const [loadingHierarchyQr, setLoadingHierarchyQr] = useState(false);

  const fetchAllHierarchyQrRanges = async () => {
    setLoadingHierarchyQr(true);
    try {
      const res = await apiFetch("/client/qr/all-hierarchy-ranges");
      if (res && res.success && res.data) {
        setAllHierarchyQrRanges(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all hierarchy QR ranges:", err);
    } finally {
      setLoadingHierarchyQr(false);
    }
  };

  const handleSaveHierarchyQrRange = async (roleKey: string, slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/qr/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: roleKey, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchAllHierarchyQrRanges();
    } else {
      throw new Error(res?.message || "Failed to save downline QR fee");
    }
  };

  // 8. Hierarchical BBPS Slabs State
  const [allHierarchyBbpsRanges, setAllHierarchyBbpsRanges] = useState<Record<string, HierarchicalSlabRateItem[]>>({});
  const [loadingHierarchyBbps, setLoadingHierarchyBbps] = useState(false);

  const fetchAllHierarchyBbpsRanges = async () => {
    setLoadingHierarchyBbps(true);
    try {
      const res = await apiFetch("/client/bbps/all-hierarchy-ranges");
      if (res && res.success && res.data) {
        setAllHierarchyBbpsRanges(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all hierarchy BBPS ranges:", err);
    } finally {
      setLoadingHierarchyBbps(false);
    }
  };

  const handleSaveHierarchyBbpsRange = async (roleKey: string, slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/bbps/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: roleKey, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchAllHierarchyBbpsRanges();
    } else {
      throw new Error(res?.message || "Failed to save downline BBPS fee");
    }
  };

  // 8b. Hierarchical BBPS AB Slabs State
  const [allHierarchyBbpsAbRanges, setAllHierarchyBbpsAbRanges] = useState<Record<string, HierarchicalSlabRateItem[]>>({});
  const [loadingHierarchyBbpsAb, setLoadingHierarchyBbpsAb] = useState(false);

  const fetchAllHierarchyBbpsAbRanges = async () => {
    setLoadingHierarchyBbpsAb(true);
    try {
      const res = await apiFetch("/client/bbps-ab/all-hierarchy-ranges");
      if (res && res.success && res.data) {
        setAllHierarchyBbpsAbRanges(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all hierarchy BBPS AB ranges:", err);
    } finally {
      setLoadingHierarchyBbpsAb(false);
    }
  };

  const handleSaveHierarchyBbpsAbRange = async (roleKey: string, slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/bbps-ab/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: roleKey, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchAllHierarchyBbpsAbRanges();
    } else {
      throw new Error(res?.message || "Failed to save downline BBPS AB fee");
    }
  };

  // 9. Hierarchical CC Bill Pay Slabs State
  const [allHierarchyCcBillRanges, setAllHierarchyCcBillRanges] = useState<Record<string, HierarchicalSlabRateItem[]>>({});
  const [loadingHierarchyCcBill, setLoadingHierarchyCcBill] = useState(false);

  const fetchAllHierarchyCcBillRanges = async () => {
    setLoadingHierarchyCcBill(true);
    try {
      const res = await apiFetch("/client/ccbill/all-hierarchy-ranges");
      if (res && res.success && res.data) {
        setAllHierarchyCcBillRanges(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all hierarchy CC Bill ranges:", err);
    } finally {
      setLoadingHierarchyCcBill(false);
    }
  };

  const handleSaveHierarchyCcBillRange = async (roleKey: string, slabId: string, newDownlineRate: number) => {
    const res = await apiFetch("/client/ccbill/hierarchy-ranges", {
      method: "POST",
      body: JSON.stringify({ role: roleKey, ranges: [{ slabId, downlineRate: newDownlineRate }] }),
    });
    if (res && res.success) {
      await fetchAllHierarchyCcBillRanges();
    } else {
      throw new Error(res?.message || "Failed to save downline CC Bill fee");
    }
  };

  // Service dropdown accordion state inside role hierarchy tabs
  const [openRoleServices, setOpenRoleServices] = useState<Record<string, boolean>>({});
  const toggleRoleServiceSection = (roleKey: string, serviceKey: string) => {
    const k = `${roleKey}:${serviceKey}`;
    setOpenRoleServices((prev) => ({ ...prev, [k]: !prev[k] }));
  };
  const isRoleServiceOpen = (roleKey: string, serviceKey: string) => Boolean(openRoleServices[`${roleKey}:${serviceKey}`]);

  // Load live POS charge matrix rules from backend (gateway = "pos")
  const fetchPosRates = async () => {
    setLoadingPosRates(true);
    try {
      const res = await fetchPgGatewayCardRates("pos");
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setPosRates(
          res.data.map((r: any) => ({
            id: r.id,
            method: r.method || "Card",
            network: r.network || "Any Network",
            cardType: String(r.cardType || "").toLowerCase() === "debit" ? "Credit" : (r.cardType || "Credit"),
            classification: r.classification || "ANY",
            charge: String(r.chargePercent).includes("₹") ? `${r.chargePercent}` : `${r.chargePercent}%`,
            newRate: r.newRate != null ? `${r.newRate}%` : null,
            rateT1: r.rateT1 != null ? `${r.rateT1}%` : null,
            status: r.status || "Active",
          }))
        );
      }
    } catch {
      // retain initial defaults
    } finally {
      setLoadingPosRates(false);
    }
  };

  const fetchAllHierarchyPosRates = async () => {
    setLoadingHierarchyPos(true);
    try {
      const res = await fetchAllPgGatewayHierarchyRates("pos");
      if (res && res.success && res.data) {
        setAllHierarchyPosRates(res.data);
      }
    } catch (err) {
      console.warn("Could not fetch all POS hierarchy rates:", err);
    } finally {
      setLoadingHierarchyPos(false);
    }
  };

  const handleSaveHierarchyPosRate = async (
    roleKey: string,
    ruleId: string,
    newRateT0: number,
    newRateT1?: number | null
  ) => {
    await savePgGatewayHierarchyRate("pos", roleKey, ruleId, newRateT0, newRateT1);
    await fetchAllHierarchyPosRates();
  };

  const handleOpenPosDialog = (rate?: CardDefaultRate) => {
    if (rate) {
      setSelectedPosRate(rate);
      setPosFormData({
        method: rate.method,
        network: rate.network,
        cardType: rate.cardType,
        classification: rate.classification,
        charge: String(rate.charge).replace(/[^0-9.]/g, ""),
        newRate: rate.newRate ? String(rate.newRate).replace(/[^0-9.]/g, "") : "",
        rateT1: rate.rateT1 ? String(rate.rateT1).replace(/[^0-9.]/g, "") : "",
        status: rate.status,
      });
    } else {
      setSelectedPosRate(null);
      setPosFormData({
        method: "Card",
        network: "VISA",
        cardType: "Credit",
        classification: "ANY",
        charge: "1.05",
        newRate: "",
        rateT1: "",
        status: "Active",
      });
    }
    setIsPosDialogOpen(true);
  };

  const handleSavePosRate = async () => {
    const cleanBase = parseFloat(posFormData.charge) || 1.05;
    const cleanT0 = posFormData.newRate.trim() === "" ? null : parseFloat(posFormData.newRate);
    const cleanT1 = posFormData.rateT1.trim() === "" ? null : parseFloat(posFormData.rateT1);

    let updated: CardDefaultRate[];
    if (selectedPosRate) {
      updated = posRates.map((r) =>
        r.id === selectedPosRate.id
          ? {
              ...r,
              method: posFormData.method,
              network: posFormData.network,
              cardType: posFormData.cardType,
              classification: posFormData.classification,
              charge: `${cleanBase}%`,
              newRate: cleanT0 !== null ? `${cleanT0}%` : null,
              rateT1: cleanT1 !== null ? `${cleanT1}%` : null,
              status: posFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...posRates,
        {
          id: `pos_${Date.now()}`,
          method: posFormData.method,
          network: posFormData.network,
          cardType: posFormData.cardType,
          classification: posFormData.classification,
          charge: `${cleanBase}%`,
          newRate: cleanT0 !== null ? `${cleanT0}%` : null,
          rateT1: cleanT1 !== null ? `${cleanT1}%` : null,
          status: posFormData.status,
        },
      ];
    }
    setPosRates(updated);
    setIsPosDialogOpen(false);

    try {
      await savePgGatewayCardRates(
        "pos",
        updated.map((r) => ({
          ...r,
          chargePercent: parseFloat(String(r.charge).replace(/[^0-9.]/g, "")),
          newRate: r.newRate ? parseFloat(String(r.newRate).replace(/[^0-9.]/g, "")) : null,
          rateT1: r.rateT1 ? parseFloat(String(r.rateT1).replace(/[^0-9.]/g, "")) : null,
        }))
      );
      await fetchAllHierarchyPosRates();
      toast({
        title: "Saved",
        description: "POS charge matrix & card rate rules (T0 & T1) saved & synced",
      });
    } catch {
      toast({ title: "Updated", description: "Rate saved locally" });
    }
  };

  const handleDeletePosRate = async (id: string | number) => {
    const updated = posRates.filter((r) => r.id !== id);
    setPosRates(updated);
    try {
      await savePgGatewayCardRates(
        "pos",
        updated.map((r) => ({
          ...r,
          chargePercent: parseFloat(String(r.charge).replace(/[^0-9.]/g, "")),
          newRate: r.newRate ? parseFloat(String(r.newRate).replace(/[^0-9.]/g, "")) : null,
          rateT1: r.rateT1 ? parseFloat(String(r.rateT1).replace(/[^0-9.]/g, "")) : null,
        }))
      );
      await fetchAllHierarchyPosRates();
      toast({ title: "Deleted", description: "POS charge matrix rule removed" });
    } catch {
      toast({ title: "Removed", description: "Rule removed locally" });
    }
  };

  // ─── POS Rental Charges handlers ───────────────────────────────────────────
  const loadPosRentalData = async () => {
    setLoadingPosRental(true);
    try {
      const data = await fetchPosRentalCharges();
      setPosRentalConfig(data);
      setDefaultDeductionInput(String(data.defaultDeductionDay || 5));
      setDefaultRateInput(String(data.defaultChargeAmount || 500));
    } catch (err: any) {
      console.warn("Could not load POS rental charges:", err);
    } finally {
      setLoadingPosRental(false);
    }
  };

  const handleSaveDefaultRentalRate = async () => {
    if (!isAdmin) {
      toast({
        title: "Access Restricted",
        description: "Only administrators can configure default per-POS rental charges.",
        variant: "destructive",
      });
      return;
    }
    const rate = parseFloat(defaultRateInput);
    if (isNaN(rate) || rate < 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid rental rate per POS.",
        variant: "destructive",
      });
      return;
    }
    setSavingDefaultRate(true);
    try {
      const res = await savePosDefaultRentalRate(rate);
      if (res?.data) {
        setPosRentalConfig(res.data);
      }
      toast({
        title: "Per-POS Rental Rate Updated",
        description: `Base rental fee set to ₹${rate.toFixed(2)} per machine. Total rent updated across all merchants.`,
      });
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err?.message || "Could not update default rental rate.",
        variant: "destructive",
      });
    } finally {
      setSavingDefaultRate(false);
    }
  };

  const handleSaveDefaultDeductionDate = async () => {
    if (!isAdmin) {
      toast({
        title: "Access Restricted",
        description: "Only administrators can configure the default charge deduction date.",
        variant: "destructive",
      });
      return;
    }
    const day = Number(defaultDeductionInput);
    if (!day || day < 1 || day > 31) {
      toast({
        title: "Invalid Day",
        description: "Charge deduction date must be a valid day between 1 and 31.",
        variant: "destructive",
      });
      return;
    }
    setSavingDefaultDate(true);
    try {
      const res = await savePosDefaultDeductionDate(day);
      if (res?.data) {
        setPosRentalConfig(res.data);
      }
      toast({
        title: "Default Deduction Date Updated",
        description: `POS rental fees will now be deducted on the ${day}th of every month.`,
      });
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err?.message || "Could not save default deduction date.",
        variant: "destructive",
      });
    } finally {
      setSavingDefaultDate(false);
    }
  };

  const handleOpenUserRentalDialog = (item: UserPosRentalItem) => {
    if (!isAdmin) {
      toast({
        title: "Read-Only Mode",
        description: "You have view-only access. Only administrators can edit user rental rates.",
      });
      return;
    }
    setSelectedUserRental(item);
    setUserRentalFormData({
      targetUserId: item.userId,
      userName: item.userName,
      posCount: item.posCount,
      perPosRent: String(item.perPosRent || posRentalConfig.defaultChargeAmount || 500),
      deductionDay: String(item.deductionDay || posRentalConfig.defaultDeductionDay || 5),
      isCustomRate: Boolean(item.isCustomRate),
      isCustomDate: Boolean(item.isCustomDate),
      notes: "",
    });
    setIsUserRentalDialogOpen(true);
  };

  const handleSaveUserRentalRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingUserRental(true);
    try {
      const res = await savePosUserRentalRate({
        targetUserId: userRentalFormData.targetUserId,
        perPosRent: userRentalFormData.isCustomRate ? parseFloat(userRentalFormData.perPosRent) || 0 : undefined,
        deductionDay: userRentalFormData.isCustomDate ? parseInt(userRentalFormData.deductionDay) || 5 : undefined,
        isCustomRate: userRentalFormData.isCustomRate,
        isCustomDate: userRentalFormData.isCustomDate,
        notes: userRentalFormData.notes,
      });
      if (res?.data) {
        setPosRentalConfig(res.data);
      }
      setIsUserRentalDialogOpen(false);
      toast({
        title: "User Rental Updated",
        description: `Rental settings for ${userRentalFormData.userName} updated successfully.`,
      });
    } catch (err: any) {
      toast({
        title: "Save Failed",
        description: err?.message || "Could not save user rental settings.",
        variant: "destructive",
      });
    } finally {
      setSavingUserRental(false);
    }
  };

  const handleOpenRentalDialog = (rule?: PosCompanyRentalRule) => {
    if (!isAdmin) {
      toast({
        title: "Read-Only Mode",
        description: "You have view-only access. Only administrators can edit POS rental charges.",
      });
      return;
    }
    if (rule) {
      setSelectedRentalRule(rule);
      setRentalFormData({
        id: rule.id,
        companyName: rule.companyName,
        chargeAmount: String(rule.chargeAmount ?? 500),
        deductionDay: String(rule.deductionDay || posRentalConfig.defaultDeductionDay || 5),
        isCustomDate: Boolean(rule.isCustomDate),
        billingCycle: rule.billingCycle || "monthly",
        status: rule.status || "Active",
        notes: rule.notes || "",
      });
    } else {
      setSelectedRentalRule(null);
      setRentalFormData({
        id: "",
        companyName: "",
        chargeAmount: String(posRentalConfig.defaultChargeAmount || 500),
        deductionDay: String(posRentalConfig.defaultDeductionDay || 5),
        isCustomDate: false,
        billingCycle: "monthly",
        status: "Active",
        notes: "",
      });
    }
    setIsRentalDialogOpen(true);
  };

  const handleSaveRentalRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!rentalFormData.companyName.trim()) {
      toast({
        title: "Company Name Required",
        description: "Please specify a company name for this rental rule.",
        variant: "destructive",
      });
      return;
    }
    setSavingRentalRule(true);
    try {
      const payload: Partial<PosCompanyRentalRule> = {
        id: rentalFormData.id || undefined,
        companyName: rentalFormData.companyName.trim(),
        chargeAmount: parseFloat(rentalFormData.chargeAmount) || 0,
        deductionDay: rentalFormData.isCustomDate
          ? Math.min(31, Math.max(1, parseInt(rentalFormData.deductionDay) || 5))
          : posRentalConfig.defaultDeductionDay,
        isCustomDate: rentalFormData.isCustomDate,
        billingCycle: rentalFormData.billingCycle,
        status: rentalFormData.status,
        notes: rentalFormData.notes,
      };

      const res = await savePosRentalChargeRule(payload);
      if (res?.data) {
        setPosRentalConfig(res.data);
      }
      setIsRentalDialogOpen(false);
      toast({
        title: "Rental Charges Saved",
        description: `Settings for ${rentalFormData.companyName} updated successfully.`,
      });
    } catch (err: any) {
      toast({
        title: "Save Failed",
        description: err?.message || "Could not save rental charge rule.",
        variant: "destructive",
      });
    } finally {
      setSavingRentalRule(false);
    }
  };

  const handleDeleteRentalRule = async (id: string, name: string) => {
    if (!isAdmin) return;
    if (!window.confirm(`Are you sure you want to remove rental rule for ${name}?`)) return;
    try {
      const res = await deletePosRentalChargeRule(id);
      if (res?.data) {
        setPosRentalConfig(res.data);
      }
      toast({
        title: "Rule Removed",
        description: `Rental rule for ${name} removed successfully.`,
      });
    } catch (err: any) {
      toast({
        title: "Deletion Failed",
        description: err?.message || "Could not delete rental rule.",
        variant: "destructive",
      });
    }
  };

  // Load live card rates from backend for active PG gateway (CO PG1 or CS PG2)
  const fetchCardRates = async (gatewayOverride?: PgGatewayKey) => {
    const gw = gatewayOverride || pgGateway;
    setLoadingCardRates(true);
    try {
      const res = await fetchPgGatewayCardRates(gw);
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setCardRates(
          res.data.map((r: any) => ({
            id: r.id,
            method: r.method || "CARD",
            network: r.network || "Any Network",
            cardType: String(r.cardType || "").toLowerCase() === "debit" ? "Credit" : (r.cardType || "Credit"),
            classification: r.classification || "Consumer",
            charge: `${r.chargePercent}%`,
            newRate: r.newRate != null ? `${r.newRate}%` : null,
            rateT1: r.rateT1 != null ? `${r.rateT1}%` : null,
            status: r.status || "Active",
          }))
        );
      }
    } catch {
      // Retain initial defaults
    } finally {
      setLoadingCardRates(false);
    }
  };

  const handleSwitchPgGateway = (gw: PgGatewayKey) => {
    setPgGateway(gw);
    fetchCardRates(gw);
    fetchAllHierarchyRates(gw);
  };

  // Load live payout charge ranges from backend
  const fetchPayoutRanges = async (targetMode: "payout_ab" | "payout_qr" = payoutSubpage) => {
    setLoadingPayoutRanges(true);
    try {
      const endpoint = targetMode === "payout_qr" ? "/payout-qr/ranges" : "/client/payout/charge-ranges";
      const res = await apiFetch(endpoint);
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        setPayoutRanges(
          res.data.map((r: any) => ({
            id: r.id,
            minAmount: Number(r.minAmount),
            maxAmount: Number(r.maxAmount),
            rateType: r.rateType || "FLAT_FEE",
            rateValue: Number(r.rateValue),
            newRate: r.newRate != null ? Number(r.newRate) : null,
            sortOrder: Number(r.sortOrder || 0),
            status: r.status || "Active",
          }))
        );
      }
    } catch {
      // Retain initial defaults
    } finally {
      setLoadingPayoutRanges(false);
    }
  };

  const handleSwitchPayoutSubpage = (sub: "payout_ab" | "payout_qr") => {
    setPayoutSubpage(sub);
    fetchPayoutRanges(sub);
  };

  // Load real users and overrides from database
  const fetchUsersAndOverrides = async () => {
    setLoadingUsers(true);
    try {
      const [usersRes, overridesRes, cardOverridesRes] = await Promise.all([
        apiFetch("/users"),
        apiFetch("/commission/overrides").catch(() => []),
        apiFetch("/client/pg/user-card-overrides").catch(() => ({ overrides: {} })),
      ]);

      const ovList = Array.isArray(overridesRes) ? overridesRes : [];
      setOverrides(ovList);

      const cardOvMap = cardOverridesRes?.overrides || {};

      if (Array.isArray(usersRes)) {
        const mappedUsers: DbUserItem[] = usersRes.map((u: any) => {
          const uId = u.userId || u.id || "";
          const userOv = ovList.filter(
            (o: any) =>
              (o.target_user_id === uId || o.targetUserId === uId) &&
              o.is_active !== false &&
              o.isActive !== false
          );
          const pgOv = userOv.find((o: any) => o.service_key === "pg" || o.serviceKey === "pg");
          const payoutOv = userOv.find((o: any) => o.service_key === "payout" || o.serviceKey === "payout");
          const qrOv = userOv.find((o: any) =>
            ["upi-qr", "upi_qr", "qr"].includes(String(o.service_key || o.serviceKey || ""))
          );

          const userCardEntry = cardOvMap[uId];
          const hasCardOverrides = Boolean(
            userCardEntry &&
              ((userCardEntry.pos && Object.keys(userCardEntry.pos).length > 0) ||
                (userCardEntry.pg1 && Object.keys(userCardEntry.pg1).length > 0) ||
                (userCardEntry.pg2 && Object.keys(userCardEntry.pg2).length > 0))
          );

          return {
            id: uId,
            name: u.fullName || u.name || "User",
            email: u.email || "",
            phone: u.phone ? (u.phone.length > 4 ? `*******${u.phone.slice(-4)}` : u.phone) : "—",
            role: (u.role || "retailer").toLowerCase(),
            walletBalance: u.walletBalance ?? 0,
            customPgRate: pgOv ? Number(pgOv.commission_value ?? pgOv.commissionValue) : null,
            customPayoutSurcharge: payoutOv ? Number(payoutOv.charge_value ?? payoutOv.chargeValue) : null,
            customQrRate: qrOv ? Number(qrOv.charge_value ?? qrOv.chargeValue ?? qrOv.commission_value ?? qrOv.commissionValue) : null,
            hasCustomCardRates: hasCardOverrides,
          };
        });
        setUsers(mappedUsers);
      }
    } catch (err) {
      console.warn("Could not fetch live users/overrides:", err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    fetchPosRates();
    loadPosRentalData();
    fetchAllHierarchyPosRates();
    fetchCardRates(pgGateway);
    fetchAllHierarchyPg1Rates();
    fetchAllHierarchyPg2Rates();
  }, [pgGateway]);

  useEffect(() => {
    fetchPosRates();
    loadPosRentalData();
    fetchAllHierarchyPosRates();
    fetchAllHierarchyPg1Rates();
    fetchAllHierarchyPg2Rates();
    fetchAllHierarchyPayoutRanges();
    fetchAllHierarchyQrRanges();
    fetchAllHierarchyBbpsRanges();
    fetchAllHierarchyBbpsAbRanges();
    fetchAllHierarchyCcBillRanges();
    fetchPayoutRanges();
    fetchQrRanges();
    fetchUsersAndOverrides();
    fetchBbpsRanges();
    fetchBbpsAbRanges();
    fetchCcBillRanges();
    fetchKycRates();

    const handleSync = () => {
      fetchPosRates();
      loadPosRentalData();
      fetchAllHierarchyPosRates();
      fetchCardRates(pgGateway);
      fetchAllHierarchyPg1Rates();
      fetchAllHierarchyPg2Rates();
      fetchAllHierarchyPayoutRanges();
      fetchAllHierarchyQrRanges();
      fetchAllHierarchyBbpsRanges();
      fetchAllHierarchyBbpsAbRanges();
      fetchAllHierarchyCcBillRanges();
      fetchPayoutRanges();
      fetchQrRanges();
      fetchBbpsRanges();
      fetchBbpsAbRanges();
      fetchCcBillRanges();
      fetchKycRates();
    };
    window.addEventListener(RATE_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(RATE_UPDATED_EVENT, handleSync);
  }, []);

  // Save Card Rate (Add/Edit)
  const handleOpenCardDialog = (rate?: CardDefaultRate) => {
    if (rate) {
      setSelectedCardRate(rate);
      setCardFormData({
        method: rate.method,
        network: rate.network,
        cardType: rate.cardType,
        classification: rate.classification,
        charge: rate.charge.replace("%", ""),
        newRate: rate.newRate ? String(rate.newRate).replace("%", "") : "",
        rateT1: rate.rateT1 ? String(rate.rateT1).replace("%", "") : "",
        status: rate.status,
      });
    } else {
      setSelectedCardRate(null);
      setCardFormData({
        method: "CARD",
        network: "Any Network",
        cardType: "Credit",
        classification: "Consumer",
        charge: "1.24",
        newRate: "",
        rateT1: "",
        status: "Active",
      });
    }
    setIsCardDialogOpen(true);
  };

  const handleSaveCardRate = async () => {
    const cleanBase = parseFloat(cardFormData.charge);
    const cleanNew = cardFormData.newRate.trim() ? parseFloat(cardFormData.newRate) : null;
    const cleanT1 = cardFormData.rateT1.trim() ? parseFloat(cardFormData.rateT1) : null;

    if (isNaN(cleanBase) || cleanBase < 0) {
      toast({ title: "Validation Error", description: "Valid base charge percentage is required", variant: "destructive" });
      return;
    }

    if (cleanNew !== null && (isNaN(cleanNew) || cleanNew < 0)) {
      toast({ title: "Validation Error", description: "Please enter a valid numeric Rate T0 percentage", variant: "destructive" });
      return;
    }

    if (cleanT1 !== null && (isNaN(cleanT1) || cleanT1 < 0)) {
      toast({ title: "Validation Error", description: "Please enter a valid numeric Rate T1 percentage", variant: "destructive" });
      return;
    }

    let updated: CardDefaultRate[];
    if (selectedCardRate) {
      updated = cardRates.map((r) =>
        r.id === selectedCardRate.id
          ? {
              ...r,
              method: cardFormData.method,
              network: cardFormData.network,
              cardType: cardFormData.cardType,
              classification: cardFormData.classification,
              charge: `${cleanBase}%`,
              newRate: cleanNew !== null ? `${cleanNew}%` : null,
              rateT1: cleanT1 !== null ? `${cleanT1}%` : null,
              status: cardFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...cardRates,
        {
          id: String(Date.now()),
          method: cardFormData.method,
          network: cardFormData.network,
          cardType: cardFormData.cardType,
          classification: cardFormData.classification,
          charge: `${cleanBase}%`,
          newRate: cleanNew !== null ? `${cleanNew}%` : null,
          rateT1: cleanT1 !== null ? `${cleanT1}%` : null,
          status: cardFormData.status,
        },
      ];
    }

    setCardRates(updated);
    setIsCardDialogOpen(false);

    try {
      await savePgGatewayCardRates(
        pgGateway,
        updated.map((r) => ({
          ...r,
          chargePercent: parseFloat(String(r.charge).replace("%", "")),
          newRate: r.newRate ? parseFloat(String(r.newRate).replace("%", "")) : null,
          rateT1: r.rateT1 ? parseFloat(String(r.rateT1).replace("%", "")) : null,
        }))
      );
      await fetchAllHierarchyRates(pgGateway);
      toast({
        title: "Saved",
        description: `${pgGateway === "pg2" ? "CS PG2" : "CO PG1"} card rate rules (T0 & T1) saved & synced`,
      });
    } catch {
      toast({ title: "Updated", description: "Rate saved locally" });
    }
  };

  const handleDeleteCardRate = async (id: string | number) => {
    const updated = cardRates.filter((r) => r.id !== id);
    setCardRates(updated);
    try {
      await savePgGatewayCardRates(
        pgGateway,
        updated.map((r) => ({
          ...r,
          chargePercent: parseFloat(String(r.charge).replace("%", "")),
          newRate: r.newRate ? parseFloat(String(r.newRate).replace("%", "")) : null,
          rateT1: r.rateT1 ? parseFloat(String(r.rateT1).replace("%", "")) : null,
        }))
      );
      await fetchAllHierarchyRates(pgGateway);
      toast({ title: "Deleted", description: `${pgGateway === "pg2" ? "CS PG2" : "CO PG1"} card rate rule removed` });
    } catch {
      toast({ title: "Removed", description: "Rule removed locally" });
    }
  };

  // Save Payout Range (Add/Edit)
  const handleOpenRangeDialog = (range?: PayoutChargeRangeItem) => {
    if (range) {
      setSelectedRange(range);
      setRangeFormData({
        minAmount: String(range.minAmount),
        maxAmount: String(range.maxAmount),
        rateType: range.rateType,
        rateValue: String(range.rateValue),
        newRate: range.newRate != null ? String(range.newRate) : "",
        sortOrder: String(range.sortOrder),
        status: range.status,
      });
    } else {
      setSelectedRange(null);
      setRangeFormData({
        minAmount: "100",
        maxAmount: "1000",
        rateType: "FLAT_FEE",
        rateValue: "6.00",
        newRate: "",
        sortOrder: "0",
        status: "Active",
      });
    }
    setIsRangeDialogOpen(true);
  };

  const handleSavePayoutRange = async () => {
    const min = parseFloat(rangeFormData.minAmount);
    const max = parseFloat(rangeFormData.maxAmount);
    const baseVal = parseFloat(rangeFormData.rateValue);
    const cleanNew = rangeFormData.newRate.trim() ? parseFloat(rangeFormData.newRate) : null;

    if (isNaN(min) || isNaN(max) || isNaN(baseVal) || min < 0 || max < min) {
      toast({
        title: "Validation Error",
        description: "Please check min amount, max amount, and base rate value",
        variant: "destructive",
      });
      return;
    }

    if (cleanNew !== null && (isNaN(cleanNew) || cleanNew < 0)) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid numeric New Rate",
        variant: "destructive",
      });
      return;
    }

    let updated: PayoutChargeRangeItem[];
    if (selectedRange) {
      updated = payoutRanges.map((r) =>
        r.id === selectedRange.id
          ? {
              ...r,
              minAmount: min,
              maxAmount: max,
              rateType: rangeFormData.rateType,
              rateValue: baseVal,
              newRate: cleanNew,
              sortOrder: parseInt(rangeFormData.sortOrder) || 0,
              status: rangeFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...payoutRanges,
        {
          id: String(Date.now()),
          minAmount: min,
          maxAmount: max,
          rateType: rangeFormData.rateType,
          rateValue: baseVal,
          newRate: cleanNew,
          sortOrder: parseInt(rangeFormData.sortOrder) || 0,
          status: rangeFormData.status,
        },
      ];
    }

    updated.sort((a, b) => a.minAmount - b.minAmount);
    setPayoutRanges(updated);
    setIsRangeDialogOpen(false);

    try {
      const endpoint = payoutSubpage === "payout_qr" ? "/payout-qr/ranges" : "/client/payout/charge-ranges";
      await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      await fetchAllHierarchyPayoutRanges();
      notifyRatesUpdated(payoutSubpage === "payout_qr" ? "payout_qr" : "payout");
      toast({ title: "Saved", description: cleanNew !== null ? `New rate set to ${cleanNew} successfully` : `${payoutSubpage === "payout_qr" ? "Payout QR" : "Payout AB"} charge slab updated` });
    } catch {
      toast({ title: "Updated", description: "Slab updated locally" });
    }
  };

  const handleDeletePayoutRange = async (id: string | number) => {
    const updated = payoutRanges.filter((r) => r.id !== id);
    setPayoutRanges(updated);
    try {
      const endpoint = payoutSubpage === "payout_qr" ? "/payout-qr/ranges" : "/client/payout/charge-ranges";
      await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      await fetchAllHierarchyPayoutRanges();
      notifyRatesUpdated(payoutSubpage === "payout_qr" ? "payout_qr" : "payout");
      toast({ title: "Deleted", description: `${payoutSubpage === "payout_qr" ? "Payout QR" : "Payout AB"} charge range deleted` });
    } catch {
      toast({ title: "Removed", description: "Range removed locally" });
    }
  };

  // ─── BBPS Range Dialog & Save Handlers ──────────────────────────────
  const handleOpenBbpsDialog = (range?: PayoutChargeRangeItem) => {
    if (range) {
      setSelectedBbpsRange(range);
      setBbpsFormData({
        minAmount: String(range.minAmount),
        maxAmount: String(range.maxAmount),
        rateType: range.rateType,
        rateValue: String(range.rateValue),
        newRate: range.newRate != null ? String(range.newRate) : "",
        sortOrder: String(range.sortOrder),
        status: range.status,
      });
    } else {
      setSelectedBbpsRange(null);
      setBbpsFormData({
        minAmount: "1",
        maxAmount: "25000",
        rateType: "FLAT_FEE",
        rateValue: "5.00",
        newRate: "",
        sortOrder: "0",
        status: "Active",
      });
    }
    setIsBbpsDialogOpen(true);
  };

  const handleSaveBbpsRange = async () => {
    const min = parseFloat(bbpsFormData.minAmount);
    const max = parseFloat(bbpsFormData.maxAmount);
    const baseVal = parseFloat(bbpsFormData.rateValue);
    const cleanNew = bbpsFormData.newRate.trim() ? parseFloat(bbpsFormData.newRate) : null;

    if (isNaN(min) || isNaN(max) || isNaN(baseVal) || min < 0 || max < min || baseVal < 0) {
      toast({
        title: "Validation Error",
        description: "Please check min amount, max amount, and base rate value",
        variant: "destructive",
      });
      return;
    }

    if (cleanNew !== null && (isNaN(cleanNew) || cleanNew < 0)) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid numeric New Rate",
        variant: "destructive",
      });
      return;
    }

    let updated: PayoutChargeRangeItem[];
    if (selectedBbpsRange) {
      updated = bbpsRanges.map((r) =>
        r.id === selectedBbpsRange.id
          ? {
              ...r,
              minAmount: min,
              maxAmount: max,
              rateType: bbpsFormData.rateType,
              rateValue: baseVal,
              newRate: cleanNew,
              sortOrder: parseInt(bbpsFormData.sortOrder) || 0,
              status: bbpsFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...bbpsRanges,
        {
          id: `bbps_slab_${Date.now()}`,
          minAmount: min,
          maxAmount: max,
          rateType: bbpsFormData.rateType,
          rateValue: baseVal,
          newRate: cleanNew,
          sortOrder: parseInt(bbpsFormData.sortOrder) || 0,
          status: bbpsFormData.status,
        },
      ];
    }

    updated.sort((a, b) => a.minAmount - b.minAmount);

    try {
      const res = await apiFetch("/bbps/charge-ranges", {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      if (res && res.success) {
        setBbpsRanges(updated);
        setIsBbpsDialogOpen(false);
        await fetchAllHierarchyBbpsRanges();
        notifyRatesUpdated("bbps");
        toast({ title: "Saved", description: cleanNew !== null ? `New rate set to ${cleanNew} successfully` : "BBPS charge slab updated" });
      } else {
        throw new Error(res?.message || "Failed to save BBPS charge slab");
      }
    } catch (err: any) {
      toast({ title: "Save Failed", description: err?.message || "Could not save BBPS charge slab", variant: "destructive" });
    }
  };

  const handleDeleteBbpsRange = async (id: string | number) => {
    const updated = bbpsRanges.filter((r) => r.id !== id);
    setBbpsRanges(updated);
    try {
      await apiFetch("/bbps/charge-ranges", {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      await fetchAllHierarchyBbpsRanges();
      notifyRatesUpdated("bbps");
      toast({ title: "Deleted", description: "BBPS charge range deleted" });
    } catch {
      toast({ title: "Removed", description: "Range removed locally" });
    }
  };

  // ─── BBPS AB Range Dialog & Save Handlers ───────────────────────────
  const handleOpenBbpsAbDialog = (range?: PayoutChargeRangeItem) => {
    if (range) {
      setSelectedBbpsAbRange(range);
      setBbpsAbFormData({
        minAmount: String(range.minAmount),
        maxAmount: String(range.maxAmount),
        rateType: range.rateType,
        rateValue: String(range.rateValue),
        newRate: range.newRate != null ? String(range.newRate) : "",
        sortOrder: String(range.sortOrder),
        status: range.status,
      });
    } else {
      setSelectedBbpsAbRange(null);
      setBbpsAbFormData({
        minAmount: "100",
        maxAmount: "50000",
        rateType: "FLAT_FEE",
        rateValue: "30.00",
        newRate: "",
        sortOrder: "0",
        status: "Active",
      });
    }
    setIsBbpsAbDialogOpen(true);
  };

  const handleSaveBbpsAbRange = async () => {
    const min = parseFloat(bbpsAbFormData.minAmount);
    const max = parseFloat(bbpsAbFormData.maxAmount);
    const baseVal = parseFloat(bbpsAbFormData.rateValue);
    const cleanNew = bbpsAbFormData.newRate.trim() ? parseFloat(bbpsAbFormData.newRate) : null;

    if (isNaN(min) || isNaN(max) || isNaN(baseVal) || min < 0 || max < min || baseVal < 0) {
      toast({
        title: "Validation Error",
        description: "Please check min amount, max amount, and base rate value",
        variant: "destructive",
      });
      return;
    }

    if (cleanNew !== null && (isNaN(cleanNew) || cleanNew < 0)) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid numeric New Rate",
        variant: "destructive",
      });
      return;
    }

    let updated: PayoutChargeRangeItem[];
    if (selectedBbpsAbRange) {
      updated = bbpsAbRanges.map((r) =>
        r.id === selectedBbpsAbRange.id
          ? {
              ...r,
              minAmount: min,
              maxAmount: max,
              rateType: bbpsAbFormData.rateType,
              rateValue: baseVal,
              newRate: cleanNew,
              sortOrder: parseInt(bbpsAbFormData.sortOrder) || 0,
              status: bbpsAbFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...bbpsAbRanges,
        {
          id: `bbps_ab_slab_${Date.now()}`,
          minAmount: min,
          maxAmount: max,
          rateType: bbpsAbFormData.rateType,
          rateValue: baseVal,
          newRate: cleanNew,
          sortOrder: parseInt(bbpsAbFormData.sortOrder) || 0,
          status: bbpsAbFormData.status,
        },
      ];
    }

    updated.sort((a, b) => a.minAmount - b.minAmount);

    try {
      const res = await apiFetch("/client/bbps-ab/charge-ranges", {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      if (res && res.success) {
        setBbpsAbRanges(updated);
        setIsBbpsAbDialogOpen(false);
        await fetchAllHierarchyBbpsAbRanges();
        notifyRatesUpdated("bbps_ab");
        toast({ title: "Saved", description: cleanNew !== null ? `New rate set to ${cleanNew} successfully` : "BBPS AB charge slab updated" });
      } else {
        throw new Error(res?.message || "Failed to save BBPS AB charge slab");
      }
    } catch (err: any) {
      toast({ title: "Save Failed", description: err?.message || "Could not save BBPS AB charge slab", variant: "destructive" });
    }
  };

  const handleDeleteBbpsAbRange = async (id: string | number) => {
    const updated = bbpsAbRanges.filter((r) => r.id !== id);
    setBbpsAbRanges(updated);
    try {
      await apiFetch("/client/bbps-ab/charge-ranges", {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      await fetchAllHierarchyBbpsAbRanges();
      notifyRatesUpdated("bbps_ab");
      toast({ title: "Deleted", description: "BBPS AB charge range deleted" });
    } catch {
      toast({ title: "Removed", description: "Range removed locally" });
    }
  };

  // ─── CC Bill Pay Range Dialog & Save Handlers ───────────────────────
  const handleOpenCcBillDialog = (range?: PayoutChargeRangeItem) => {
    if (range) {
      setSelectedCcBillRange(range);
      setCcBillFormData({
        minAmount: String(range.minAmount),
        maxAmount: String(range.maxAmount),
        rateType: range.rateType,
        rateValue: String(range.rateValue),
        newRate: range.newRate != null ? String(range.newRate) : "",
        sortOrder: String(range.sortOrder),
        status: range.status,
      });
    } else {
      setSelectedCcBillRange(null);
      setCcBillFormData({
        minAmount: "1000",
        maxAmount: "25000",
        rateType: "FLAT_FEE",
        rateValue: "12.00",
        newRate: "",
        sortOrder: "0",
        status: "Active",
      });
    }
    setIsCcBillDialogOpen(true);
  };

  const handleSaveCcBillRange = async () => {
    const min = parseFloat(ccBillFormData.minAmount);
    const max = parseFloat(ccBillFormData.maxAmount);
    const baseVal = parseFloat(ccBillFormData.rateValue);
    const cleanNew = ccBillFormData.newRate.trim() ? parseFloat(ccBillFormData.newRate) : null;

    if (isNaN(min) || isNaN(max) || isNaN(baseVal) || min < 0 || max < min || baseVal < 0) {
      toast({
        title: "Validation Error",
        description: "Please check min amount, max amount, and base rate value",
        variant: "destructive",
      });
      return;
    }

    if (cleanNew !== null && (isNaN(cleanNew) || cleanNew < 0)) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid numeric New Rate",
        variant: "destructive",
      });
      return;
    }

    let updated: PayoutChargeRangeItem[];
    if (selectedCcBillRange) {
      updated = ccBillRanges.map((r) =>
        r.id === selectedCcBillRange.id
          ? {
              ...r,
              minAmount: min,
              maxAmount: max,
              rateType: ccBillFormData.rateType,
              rateValue: baseVal,
              newRate: cleanNew,
              sortOrder: parseInt(ccBillFormData.sortOrder) || 0,
              status: ccBillFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...ccBillRanges,
        {
          id: `cc_slab_${Date.now()}`,
          minAmount: min,
          maxAmount: max,
          rateType: ccBillFormData.rateType,
          rateValue: baseVal,
          newRate: cleanNew,
          sortOrder: parseInt(ccBillFormData.sortOrder) || 0,
          status: ccBillFormData.status,
        },
      ];
    }

    updated.sort((a, b) => a.minAmount - b.minAmount);

    try {
      const res = await apiFetch("/ccbill/charge-ranges", {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      if (res && res.success) {
        setCcBillRanges(updated);
        setIsCcBillDialogOpen(false);
        await fetchAllHierarchyCcBillRanges();
        notifyRatesUpdated("ccbill");
        toast({ title: "Saved", description: cleanNew !== null ? `New rate set to ${cleanNew} successfully` : "CC Bill charge slab updated" });
      } else {
        throw new Error(res?.message || "Failed to save CC Bill charge slab");
      }
    } catch (err: any) {
      toast({ title: "Save Failed", description: err?.message || "Could not save CC Bill charge slab", variant: "destructive" });
    }
  };

  const handleDeleteCcBillRange = async (id: string | number) => {
    const updated = ccBillRanges.filter((r) => r.id !== id);
    setCcBillRanges(updated);
    try {
      await apiFetch("/ccbill/charge-ranges", {
        method: "POST",
        body: JSON.stringify({ ranges: updated }),
      });
      await fetchAllHierarchyCcBillRanges();
      notifyRatesUpdated("ccbill");
      toast({ title: "Deleted", description: "CC Bill charge range deleted" });
    } catch {
      toast({ title: "Removed", description: "Range removed locally" });
    }
  };


  // DB QR Multi-Company Handlers
  const handleSelectQrCompany = (comp: string) => {
    setSelectedQrCompany(comp);
    fetchQrRanges(comp);
  };

  const handleAddNewCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    const compName = newCompanyFormData.companyName.trim();
    if (!compName) {
      toast({
        title: "Company Name Required",
        description: "Please enter the provider company name.",
        variant: "destructive",
      });
      return;
    }
    setAddingNewCompany(true);
    try {
      const res = await apiFetch("/client/qr/add-company", {
        method: "POST",
        body: JSON.stringify({
          companyName: compName,
          minAmount: parseFloat(newCompanyFormData.minAmount) || 1,
          maxAmount: parseFloat(newCompanyFormData.maxAmount) || 2000,
          rateType: newCompanyFormData.rateType,
          rateValue: parseFloat(newCompanyFormData.rateValue) || 0.7,
          newRate: newCompanyFormData.newRate.trim() ? parseFloat(newCompanyFormData.newRate) : null,
        }),
      });
      if (res && res.success) {
        toast({
          title: "New Company Registered",
          description: `DB QR rates created for ${compName}. Rates are strictly applied to all QR transactions from ${compName}'s API.`,
        });
        setIsNewCompanyDialogOpen(false);
        setNewCompanyFormData({
          companyName: "",
          minAmount: "1",
          maxAmount: "2000",
          rateType: "PERCENT",
          rateValue: "0.70",
          newRate: "",
        });
        setSelectedQrCompany(compName);
        await fetchQrRanges(compName);
        notifyRatesUpdated("qr");
      } else {
        throw new Error(res?.message || "Failed to add company");
      }
    } catch (err: any) {
      toast({
        title: "Registration Failed",
        description: err?.message || "Could not register new QR company.",
        variant: "destructive",
      });
    } finally {
      setAddingNewCompany(false);
    }
  };

  const handleOpenQrRangeDialog = (range?: PayoutChargeRangeItem) => {
    if (range) {
      setSelectedQrRange(range);
      setQrRangeFormData({
        companyName: range.companyName || selectedQrCompany,
        minAmount: String(range.minAmount),
        maxAmount: String(range.maxAmount),
        rateType: range.rateType,
        rateValue: String(range.rateValue),
        newRate: range.newRate != null ? String(range.newRate) : "",
        rateT1: range.rateT1 != null ? String(range.rateT1) : "",
        sortOrder: String(range.sortOrder),
        status: range.status,
      });
    } else {
      setSelectedQrRange(null);
      setQrRangeFormData({
        companyName: selectedQrCompany,
        minAmount: "1",
        maxAmount: "2000",
        rateType: "PERCENT",
        rateValue: "0.70",
        newRate: "",
        rateT1: "",
        sortOrder: "0",
        status: "Active",
      });
    }
    setIsQrRangeDialogOpen(true);
  };

  const handleSaveQrRange = async () => {
    const min = parseFloat(qrRangeFormData.minAmount);
    const max = parseFloat(qrRangeFormData.maxAmount);
    const baseVal = parseFloat(qrRangeFormData.rateValue);
    const cleanNew = qrRangeFormData.newRate.trim() ? parseFloat(qrRangeFormData.newRate) : null;
    const cleanT1 = qrRangeFormData.rateT1.trim() ? parseFloat(qrRangeFormData.rateT1) : null;

    if (isNaN(min) || isNaN(max) || isNaN(baseVal) || min < 0 || max < min) {
      toast({
        title: "Validation Error",
        description: "Please check min amount, max amount, and base rate value",
        variant: "destructive",
      });
      return;
    }

    if (cleanNew !== null && (isNaN(cleanNew) || cleanNew < 0)) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid numeric Rate T0",
        variant: "destructive",
      });
      return;
    }

    if (cleanT1 !== null && (isNaN(cleanT1) || cleanT1 < 0)) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid numeric Rate T1",
        variant: "destructive",
      });
      return;
    }

    let updated: PayoutChargeRangeItem[];
    if (selectedQrRange) {
      updated = qrRanges.map((r) =>
        r.id === selectedQrRange.id
          ? {
              ...r,
              companyName: selectedQrCompany,
              minAmount: min,
              maxAmount: max,
              rateType: qrRangeFormData.rateType,
              rateValue: baseVal,
              newRate: cleanNew,
              rateT1: cleanT1,
              sortOrder: parseInt(qrRangeFormData.sortOrder) || 0,
              status: qrRangeFormData.status,
            }
          : r
      );
    } else {
      updated = [
        ...qrRanges,
        {
          id: `qr_${selectedQrCompany.toLowerCase()}_${Date.now()}`,
          companyName: selectedQrCompany,
          minAmount: min,
          maxAmount: max,
          rateType: qrRangeFormData.rateType,
          rateValue: baseVal,
          newRate: cleanNew,
          rateT1: cleanT1,
          sortOrder: parseInt(qrRangeFormData.sortOrder) || 0,
          status: qrRangeFormData.status,
        },
      ];
    }

    updated.sort((a, b) => a.minAmount - b.minAmount);
    setQrRanges(updated);
    setIsQrRangeDialogOpen(false);

    try {
      await apiFetch("/client/qr/charge-ranges", {
        method: "POST",
        body: JSON.stringify({
          companyName: selectedQrCompany,
          ranges: updated,
          replaceCompanyOnly: true,
        }),
      });
      await fetchAllHierarchyQrRanges();
      notifyRatesUpdated("qr");
      toast({
        title: "Saved",
        description:
          cleanNew !== null
            ? `New rate set to ${cleanNew}${qrRangeFormData.rateType === "PERCENT" ? "%" : " Rs"} for ${selectedQrCompany}`
            : `DB QR charge slab updated for ${selectedQrCompany}`,
      });
    } catch {
      toast({ title: "Updated", description: "QR slab updated locally" });
    }
  };

  const handleDeleteQrRange = async (id: string | number) => {
    const updated = qrRanges.filter((r) => r.id !== id);
    setQrRanges(updated);
    try {
      await apiFetch("/client/qr/charge-ranges", {
        method: "POST",
        body: JSON.stringify({
          companyName: selectedQrCompany,
          ranges: updated,
          replaceCompanyOnly: true,
        }),
      });
      await fetchAllHierarchyQrRanges();
      notifyRatesUpdated("qr");
      toast({ title: "Deleted", description: `DB QR charge slab deleted for ${selectedQrCompany}` });
    } catch {
      toast({ title: "Removed", description: "Range removed locally" });
    }
  };

  // Edit Role Margin
  const handleOpenRoleDialog = (item: RoleMarginItem) => {
    setSelectedRoleMargin(item);
    setRoleFormData({
      marginPercent: String(item.marginPercent),
      payoutSurcharge: String(item.payoutSurcharge),
      status: item.status,
    });
    setIsRoleDialogOpen(true);
  };

  const handleSaveRoleMargin = () => {
    if (!selectedRoleMargin) return;
    const m = parseFloat(roleFormData.marginPercent);
    const p = parseFloat(roleFormData.payoutSurcharge);

    if (isNaN(m) || isNaN(p) || m < 0 || p < 0) {
      toast({ title: "Validation Error", description: "Please enter valid numeric margin values", variant: "destructive" });
      return;
    }

    const updated = roleMargins.map((r) =>
      r.id === selectedRoleMargin.id
        ? {
            ...r,
            marginPercent: m,
            payoutSurcharge: p,
            status: roleFormData.status,
          }
        : r
    );

    setRoleMargins(updated);
    setIsRoleDialogOpen(false);
    toast({ title: "Saved", description: `${selectedRoleMargin.roleLabel} margin rate updated` });
  };

  // User-Specific Rate Actions
  const handleOpenUserEdit = async (userItem: DbUserItem) => {
    setSelectedUser(userItem);
    setUserMarginRate(userItem.customPgRate != null ? String(userItem.customPgRate) : "");
    setUserPayoutFee(userItem.customPayoutSurcharge != null ? String(userItem.customPayoutSurcharge) : "");
    setUserQrFee(userItem.customQrRate != null ? String(userItem.customQrRate) : "");
    setIsUserEditOpen(true);
    setLoadingUserSpecificRates(true);

    try {
      const res = await apiFetch(`/client/pg/user-specific-rates/${userItem.id}`);
      if (res && res.success) {
        setUserSpecificRatesData(res);
        const posMap: Record<string, { t0: string; t1: string }> = {};
        (res.posRules || []).forEach((r: any) => {
          posMap[r.ruleId] = {
            t0: r.customT0 != null ? String(r.customT0) : "",
            t1: r.customT1 != null ? String(r.customT1) : "",
          };
        });
        setUserPosEditRates(posMap);

        const pg1Map: Record<string, { t0: string; t1: string }> = {};
        (res.pg1Rules || []).forEach((r: any) => {
          pg1Map[r.ruleId] = {
            t0: r.customT0 != null ? String(r.customT0) : "",
            t1: r.customT1 != null ? String(r.customT1) : "",
          };
        });
        setUserPg1EditRates(pg1Map);

        const pg2Map: Record<string, { t0: string; t1: string }> = {};
        (res.pg2Rules || []).forEach((r: any) => {
          pg2Map[r.ruleId] = {
            t0: r.customT0 != null ? String(r.customT0) : "",
            t1: r.customT1 != null ? String(r.customT1) : "",
          };
        });
        setUserPg2EditRates(pg2Map);
      }
    } catch (e) {
      console.warn("Failed to fetch user specific rates:", e);
    } finally {
      setLoadingUserSpecificRates(false);
    }
  };

  const handleOpenUserView = (userItem: DbUserItem) => {
    setSelectedUser(userItem);
    setIsUserViewOpen(true);
  };

  const handleSaveUserCustomRates = async () => {
    if (!selectedUser) return;
    setSavingUserRate(true);
    try {
      const posRulesPayload = Object.entries(userPosEditRates).map(([ruleId, v]) => ({
        ruleId,
        rateT0: v.t0.trim() !== "" ? parseFloat(v.t0) : null,
        rateT1: v.t1.trim() !== "" ? parseFloat(v.t1) : null,
      }));
      const pg1RulesPayload = Object.entries(userPg1EditRates).map(([ruleId, v]) => ({
        ruleId,
        rateT0: v.t0.trim() !== "" ? parseFloat(v.t0) : null,
        rateT1: v.t1.trim() !== "" ? parseFloat(v.t1) : null,
      }));
      const pg2RulesPayload = Object.entries(userPg2EditRates).map(([ruleId, v]) => ({
        ruleId,
        rateT0: v.t0.trim() !== "" ? parseFloat(v.t0) : null,
        rateT1: v.t1.trim() !== "" ? parseFloat(v.t1) : null,
      }));

      await apiFetch(`/client/pg/user-specific-rates/${selectedUser.id}`, {
        method: "POST",
        body: JSON.stringify({
          posRules: posRulesPayload,
          pg1Rules: pg1RulesPayload,
          pg2Rules: pg2RulesPayload,
          qrRate: userQrFee.trim() !== "" ? parseFloat(userQrFee) : null,
          payoutSurcharge: userPayoutFee.trim() !== "" ? parseFloat(userPayoutFee) : null,
        }),
      });

      toast({
        title: "Specific User Rates Saved! 🚀",
        description: `All custom card rates and service fees saved for ${selectedUser.name}.`,
      });

      setIsUserEditOpen(false);
      fetchUsersAndOverrides();
    } catch (err: any) {
      toast({
        title: "Failed to Save",
        description: err.message || "Could not persist custom rates",
        variant: "destructive",
      });
    } finally {
      setSavingUserRate(false);
    }
  };

  const handleResetUserToDefault = async () => {
    if (!selectedUser) return;
    setSavingUserRate(true);
    try {
      await apiFetch(`/client/pg/user-specific-rates/${selectedUser.id}/reset`, { method: "POST" });
      toast({
        title: "Reset to Default! 🔄",
        description: `Custom rate overrides cleared for ${selectedUser.name}. Standard role rates now apply.`,
      });
      setIsUserEditOpen(false);
      fetchUsersAndOverrides();
    } catch (err: any) {
      toast({
        title: "Reset Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSavingUserRate(false);
    }
  };

  const handleResetUserDirectly = async (targetUser: DbUserItem) => {
    try {
      await Promise.all([
        apiFetch(`/client/pg/user-specific-rates/${encodeURIComponent(targetUser.id)}/reset`, {
          method: "POST",
        }).catch(() => null),
        apiFetch(`/commission/overrides/user/${encodeURIComponent(targetUser.id)}`, {
          method: "DELETE",
        }).catch(() => null),
        apiFetch("/qr/overrides", {
          method: "POST",
          body: JSON.stringify({
            targetUserId: targetUser.id,
            chargeValue: null,
          }),
        }).catch(() => null),
      ]);

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? { ...u, customPgRate: null, customPayoutSurcharge: null, customQrRate: null, hasCustomCardRates: false }
            : u
        )
      );

      toast({
        title: "Set to Default! 🔄",
        description: `${targetUser.name}'s custom rates have been reset. Standard role rates now apply automatically.`,
      });
      fetchUsersAndOverrides();
    } catch (err: any) {
      toast({
        title: "Failed to Reset",
        description: err.message || "Could not reset to default rates",
        variant: "destructive",
      });
    }
  };

  // Filter users by role and search query
  const getFilteredUsersByRole = (roleKey: string) => {
    return users.filter((u) => {
      const matchesRole = u.role === roleKey || u.role.replace("_", "") === roleKey.replace("_", "");
      const matchesSearch =
        searchQuery.trim() === "" ||
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.phone.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesRole && matchesSearch;
    });
  };

  if (role !== "admin") {
    return <NonAdminPOSRateSetting rates={cardRates} payoutRanges={payoutRanges} users={users} />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground tracking-tight">
            Rate Setting
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Platform-level configuration for Payment Gateway (CO PG1 &amp; CS PG2), UPI QR, Payout, BBPS &amp; CC Bill Pay rates.
          </p>
        </div>
        {activeServiceFocus && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-primary/30 bg-primary/5 text-xs">
            <ServiceLogo serviceKey={activeServiceFocus} className="w-5 h-5" />
            <span className="font-semibold text-foreground">
              {SERVICE_RATE_META[activeServiceFocus.replace(/-/g, "_")]?.label || activeServiceFocus.toUpperCase()}
            </span>
            <Badge variant="outline" className="text-[10px] bg-background">
              Synced Live
            </Badge>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: activeTab })}
              className="text-[11px] text-primary hover:underline ml-1"
            >
              Clear Filter
            </button>
          </div>
        )}
      </div>

      {/* Main Unified Card */}
      <Card className="border border-border/70 shadow-sm overflow-hidden rounded-xl bg-card">
        <Tabs
          defaultValue="default-rates"
          value={activeTab}
          onValueChange={(val) => {
            setActiveTab(val);
            if (activeServiceFocus) setSearchParams({ tab: val });
          }}
          className="w-full"
        >
          {/* Scrollable Horizontal Tabs Strip - NEVER wraps, preventing ANY UI overlap */}
          <div className="border-b border-border/60 bg-muted/20 px-3 sm:px-6 pt-3 pb-2.5">
            <div className="overflow-x-auto scrollbar-none">
              <TabsList className="h-auto p-1 bg-muted/60 rounded-xl inline-flex gap-1.5 whitespace-nowrap min-w-max">
                <TabsTrigger
                  value="pos-rates"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <Landmark className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  POS Rates (POS Charges)
                </TabsTrigger>
                <TabsTrigger
                  value="default-rates"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <CreditCard className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Default Rates (PG)
                </TabsTrigger>
                <TabsTrigger
                  value="qr-ranges"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <QrCode className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  DB QR Rates
                </TabsTrigger>
                <TabsTrigger
                  value="payout-ranges"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Payout Charge Ranges
                </TabsTrigger>
                <TabsTrigger
                  value="bbps-rates"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <Receipt className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  BBPS QR Rates
                </TabsTrigger>
                <TabsTrigger
                  value="bbps-ab-rates"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <Receipt className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  BBPS AB Rates
                </TabsTrigger>
                <TabsTrigger
                  value="cc-bill-rates"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <CreditCard className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  CC Bill Pay Rates
                </TabsTrigger>
                <TabsTrigger
                  value="kyc-rates"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <ShieldCheck className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  KYC Verification Rates
                </TabsTrigger>
                <TabsTrigger
                  value="super-distributor"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <User className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Super Distributors Rates
                </TabsTrigger>
                <TabsTrigger
                  value="master-distributor"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <User className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Master Distributors Rates
                </TabsTrigger>
                <TabsTrigger
                  value="distributor"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <User className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Distributors Rates
                </TabsTrigger>
                <TabsTrigger
                  value="retailer"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <User className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Retailers Rates
                </TabsTrigger>
                <TabsTrigger
                  value="role-margins"
                  className="rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
                >
                  <Layers className="w-3.5 h-3.5 mr-1.5 inline-block" />
                  Role Hierarchy Margins
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          <CardContent className="p-0">
            {/* ─── TAB 0: POS CHARGE MATRIX & CARD RATES ───────────────────── */}
            <TabsContent value="pos-rates" className="m-0 border-0 p-0 focus-visible:outline-none">
              {/* POS SUB-NAVIGATION (POS Charge Matrix vs Rental) */}
              <div className="px-4 sm:px-6 pt-4 pb-3 bg-muted/20 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePosSubTab("matrix")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activePosSubTab === "matrix"
                        ? "bg-[#00c8b0]/15 text-[#009b88] dark:text-[#00e5c9] border border-[#00c8b0]/40 shadow-xs font-bold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent"
                    }`}
                  >
                    POS Charge Matrix
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePosSubTab("rental")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      activePosSubTab === "rental"
                        ? "bg-[#00c8b0]/15 text-[#009b88] dark:text-[#00e5c9] border border-[#00c8b0]/40 shadow-xs font-bold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Rental
                    {posRentalConfig.companies.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-primary/10 text-primary border border-primary/20">
                        {posRentalConfig.companies.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {activePosSubTab === "matrix" && (
                <>
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <ServiceLogo serviceKey="pos" className="w-6 h-6" />
                      <h2 className="text-base sm:text-lg font-bold text-foreground">
                        POS Charge Matrix &amp; Card Rates
                      </h2>
                      <Badge variant="outline" className="text-xs bg-indigo-500/10 text-indigo-600 border-indigo-500/20 font-semibold">
                        POS Swipe &amp; UPI Matrix
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Configure POS swipe machine card &amp; UPI processing rates with upstream base charges, <span className="font-semibold text-primary">Rate T0 (%)</span>, and <span className="font-semibold text-emerald-600">Rate T1 (%)</span>. Updates apply across POS transactions &amp; settlements.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                    <div className="relative">
                      <Input
                        list="pos-category-suggestions"
                        value={posCategoryFilter}
                        onChange={(e) => setPosCategoryFilter(e.target.value)}
                        placeholder="Filter category (Visa, Master, Rupay...)"
                        className="h-9 w-56 text-xs rounded-lg"
                      />
                      <datalist id="pos-category-suggestions">
                        <option value="Visa" />
                        <option value="Master" />
                        <option value="Rupay" />
                        <option value="Amex" />
                        <option value="Hdfc Dinner" />
                        <option value="Business" />
                        <option value="Corporate card" />
                      </datalist>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fetchPosRates()}
                      disabled={loadingPosRates}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPosRates ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => handleOpenPosDialog()}
                      className="bg-[#00c8b0] hover:bg-[#00b09a] text-white rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add New Rule
                    </Button>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[840px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MODE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        NETWORK
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CARD TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CLASSIFICATION
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        GST (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        BASE CHARGE (UPSTREAM)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        BASE CHARGE T0 (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        RATE T0 (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-emerald-500/5">
                        RATE T1 (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {posRates.filter((r) => {
                      if (!posCategoryFilter.trim()) return true;
                      const q = posCategoryFilter.trim().toLowerCase();
                      const hay = `${r.network || ""} ${r.classification || ""} ${r.cardType || ""} ${r.method || ""}`.toLowerCase();
                      if (q === "hdfc dinner" || q === "dinner") return hay.includes("diners") || hay.includes("dinner") || hay.includes("hdfc");
                      if (q === "corporate card" || q === "corporate") return hay.includes("corporate");
                      return hay.includes(q);
                    }).length === 0 ? (
                      <tr>
                        <td colSpan={11} className="text-center py-12 text-muted-foreground text-sm">
                          No POS charge matrix rules configured.
                        </td>
                      </tr>
                    ) : (
                      posRates.filter((r) => {
                        if (!posCategoryFilter.trim()) return true;
                        const q = posCategoryFilter.trim().toLowerCase();
                        const hay = `${r.network || ""} ${r.classification || ""} ${r.cardType || ""} ${r.method || ""}`.toLowerCase();
                        if (q === "hdfc dinner" || q === "dinner") return hay.includes("diners") || hay.includes("dinner") || hay.includes("hdfc");
                        if (q === "corporate card" || q === "corporate") return hay.includes("corporate");
                        return hay.includes(q);
                      }).map((r) => (
                        <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-4 px-6 font-bold text-foreground tracking-wide">{r.method}</td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 border border-blue-200">
                              {r.network}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="inline-flex items-center gap-1.5 font-medium text-foreground">
                              <CreditCard className="w-4 h-4 text-primary/70" />
                              {r.cardType}
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            {r.classification.toLowerCase() === "business" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-white shadow-sm">
                                Business
                              </span>
                            )}
                            {r.classification.toLowerCase() === "classic" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-sky-500 text-white shadow-sm">
                                Classic
                              </span>
                            )}
                            {r.classification.toLowerCase() === "platinum" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-purple-600 text-white shadow-sm">
                                Platinum
                              </span>
                            )}
                            {r.classification.toLowerCase() === "rewards" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-emerald-600 text-white shadow-sm">
                                Rewards
                              </span>
                            )}
                            {r.classification.toLowerCase() === "any" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-slate-600 text-white shadow-sm">
                                ANY
                              </span>
                            )}
                            {!["business", "classic", "platinum", "rewards", "any"].includes(r.classification.toLowerCase()) && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-800">
                                {r.classification}
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-muted-foreground">
                            18.00%
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-foreground font-bold">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                              {r.charge} (Base)
                            </span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-primary font-bold bg-primary/5">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/20">
                              {(r as any).baseChargeT0 || r.charge} (T0 Base)
                            </span>
                          </td>
                          <td className="py-4 px-6 bg-primary/5">
                            {r.newRate ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.newRate}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6 bg-emerald-500/5">
                            {r.rateT1 ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateT1}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses T0/Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenPosDialog(r)}
                                className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                              >
                                Edit Rate
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleDeletePosRate(r.id)}
                                className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </>
          )}

          {/* ─── POS RENTAL CHARGES SUBPAGE ─────────────────────────────────── */}
          {activePosSubTab === "rental" && (
            <div className="space-y-6 p-4 sm:p-6">
              {/* Top Header & Overview */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-border/60">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Building2 className="w-5 h-5 text-primary" />
                    <h2 className="text-base sm:text-lg font-bold text-foreground">
                      POS Rental Charges &amp; Company Billing
                    </h2>
                    <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-semibold">
                      Monthly Rental Surcharge
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground max-w-3xl">
                    Manage company-wise POS machine monthly rental charges and charge deduction dates. Any company added in POS inventory is automatically synchronized here with the platform default deduction date.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start lg:self-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadPosRentalData}
                    disabled={loadingPosRental}
                    className="h-9 gap-1 text-xs rounded-lg"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingPosRental ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                  {isAdmin && (
                    <Button
                      onClick={() => handleOpenRentalDialog()}
                      className="bg-[#00c8b0] hover:bg-[#00b09a] text-white rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add Company Rule
                    </Button>
                  )}
                </div>
              </div>

              {/* ADMIN CONTROLS: DUAL CONFIGURATION CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. PER-POS RENTAL RATE */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-card to-primary/5 border border-primary/20 shadow-xs flex flex-col justify-between">
                  <div className="space-y-1.5 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                        <IndianRupee className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-foreground">
                        Rental Rate Per POS Machine
                      </h3>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px]">
                        Admin Base Rate
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Set base monthly rental for 1 POS machine. Each merchant's total rent is automatically multiplied: <span className="font-semibold text-foreground">POS Count × Rate</span>.
                    </p>
                  </div>

                  {isAdmin ? (
                    <div className="flex items-center gap-2 pt-2 border-t border-border/40">
                      <div className="flex items-center gap-1.5 bg-background border border-border rounded-xl px-3 py-1.5 flex-1">
                        <span className="text-xs font-bold text-muted-foreground">₹</span>
                        <Input
                          type="number"
                          step="any"
                          min={0}
                          value={defaultRateInput}
                          onChange={(e) => setDefaultRateInput(e.target.value)}
                          placeholder="500"
                          className="h-7 text-xs font-bold w-full border-0 focus-visible:ring-0 p-0"
                        />
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap">/ machine</span>
                      </div>
                      <Button
                        size="sm"
                        disabled={savingDefaultRate}
                        onClick={handleSaveDefaultRentalRate}
                        className="h-9 px-4 rounded-xl text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs shrink-0"
                      >
                        {savingDefaultRate ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5 mr-1.5" />
                            Save Per-POS Rate
                          </>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="px-3.5 py-2 rounded-xl bg-muted/60 border border-border/80 text-xs font-semibold text-foreground flex items-center justify-between">
                      <span>Base Rental Rate:</span>
                      <span className="font-bold text-primary">₹{Number(posRentalConfig.defaultChargeAmount || 500).toFixed(2)} / machine</span>
                    </div>
                  )}
                </div>

                {/* 2. DEFAULT CHARGE DEDUCTION DATE */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-card to-emerald-500/5 border border-emerald-500/20 shadow-xs flex flex-col justify-between">
                  <div className="space-y-1.5 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <h3 className="text-sm font-bold text-foreground">
                        Default Charge Deduction Date
                      </h3>
                      <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">
                        Monthly Billing
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Day of each month (1–31) when POS rental charges are automatically deducted from merchant wallets.
                    </p>
                  </div>

                  {isAdmin ? (
                    <div className="flex items-center gap-2 pt-2 border-t border-border/40">
                      <div className="flex items-center gap-1.5 bg-background border border-border rounded-xl px-3 py-1.5 flex-1">
                        <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">Day of Month:</span>
                        <Input
                          type="number"
                          min={1}
                          max={31}
                          value={defaultDeductionInput}
                          onChange={(e) => setDefaultDeductionInput(e.target.value)}
                          className="h-7 w-16 text-center font-bold text-xs"
                        />
                      </div>
                      <Button
                        size="sm"
                        disabled={savingDefaultDate}
                        onClick={handleSaveDefaultDeductionDate}
                        className="h-9 px-4 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs shrink-0"
                      >
                        {savingDefaultDate ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5 mr-1.5" />
                            Save Default Date
                          </>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="px-3.5 py-2 rounded-xl bg-muted/60 border border-border/80 text-xs font-semibold text-foreground flex items-center justify-between">
                      <span>Deduction Schedule:</span>
                      <span className="font-bold text-emerald-600">Day {posRentalConfig.defaultDeductionDay || 5} of every month</span>
                    </div>
                  )}
                </div>
              </div>

              {/* QUICK STATS CARDS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-card border border-border/70 shadow-xs flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-primary/10 text-primary shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Merchants with POS</div>
                    <div className="text-lg font-bold text-foreground">
                      {posRentalConfig.userRentals?.length || 0} {(posRentalConfig.userRentals?.length || 0) === 1 ? "Merchant" : "Merchants"}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-card border border-border/70 shadow-xs flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-600 shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Assigned POS Machines</div>
                    <div className="text-lg font-bold text-foreground">
                      {posRentalConfig.userRentals?.reduce((acc, u) => acc + (u.posCount || 0), 0) || 0} Terminals
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-card border border-border/70 shadow-xs flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Rent Per Machine (Base)</div>
                    <div className="text-lg font-bold text-foreground">
                      ₹{Number(posRentalConfig.defaultChargeAmount || 500).toFixed(2)}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-card border border-border/70 shadow-xs flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 shrink-0">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Total Monthly Rent Pool</div>
                    <div className="text-lg font-bold text-amber-600 dark:text-amber-400">
                      ₹{(posRentalConfig.userRentals?.reduce((acc, u) => acc + (u.totalRent || 0), 0) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* VIEW SWITCHER TABS & SEARCH */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                <div className="inline-flex p-1 bg-muted/60 rounded-xl border border-border/60 self-start">
                  <button
                    type="button"
                    onClick={() => setRentalViewMode("users")}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      rentalViewMode === "users"
                        ? "bg-card text-foreground shadow-xs border border-border/60"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    User-wise Rental Billing
                    <Badge variant="secondary" className="text-[10px] h-4 px-1.5 ml-1">
                      {posRentalConfig.userRentals?.length || 0}
                    </Badge>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRentalViewMode("companies")}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      rentalViewMode === "companies"
                        ? "bg-card text-foreground shadow-xs border border-border/60"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Company Rate Matrix
                    <Badge variant="secondary" className="text-[10px] h-4 px-1.5 ml-1">
                      {posRentalConfig.companies?.length || 0}
                    </Badge>
                  </button>
                </div>

                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  {rentalViewMode === "users" ? (
                    <Input
                      placeholder="Search merchant, phone, serial no, TID..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="pl-9 h-9 text-xs rounded-lg"
                    />
                  ) : (
                    <Input
                      placeholder="Search company name..."
                      value={rentalSearchQuery}
                      onChange={(e) => setRentalSearchQuery(e.target.value)}
                      className="pl-9 h-9 text-xs rounded-lg"
                    />
                  )}
                </div>
              </div>

              {/* VIEW 1: USER-WISE RENTAL BILLING TABLE */}
              {rentalViewMode === "users" && (
                <div className="rounded-xl border border-border/80 overflow-hidden shadow-xs bg-card">
                  <TableScrollContainer>
                    <table className="w-full text-sm min-w-[850px]">
                      <thead className="bg-muted/40 border-b border-border/60">
                        <tr>
                          <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                            MERCHANT / USER
                          </th>
                          <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                            COMPANY / PROVIDER
                          </th>
                          <th className="text-center py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                            POS COUNT
                          </th>
                          <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                            RENT PER POS
                          </th>
                          <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                            DEDUCTION DATE
                          </th>
                          <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-emerald-500/5">
                            TOTAL RENT
                          </th>
                          <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                            ACTIONS
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {filteredUserRentals.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-12 text-muted-foreground text-xs">
                              No active merchants with assigned POS machines found. POS terminals assigned in Inventory Management will automatically show here with live calculations.
                            </td>
                          </tr>
                        ) : (
                          filteredUserRentals.map((u) => (
                            <tr key={u.userId} className="hover:bg-muted/20 transition-colors">
                              {/* USER INFO */}
                              <td className="py-4 px-6">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                                    <User className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <p className="font-bold text-foreground text-sm flex items-center gap-1.5 flex-wrap">
                                      {u.userName}
                                      <Badge variant="outline" className="text-[10px] uppercase font-bold py-0 h-4 border-primary/30 text-primary">
                                        {u.role || "Retailer"}
                                      </Badge>
                                      {(u as any).rentClearedThisMonth && (
                                        <Badge className="text-[10px] font-bold py-0 h-4 bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                                          This Month Cleared ✓
                                        </Badge>
                                      )}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                                      <Phone className="w-3 h-3" />
                                      {u.phone || "No phone"}
                                      {u.businessName && ` • ${u.businessName}`}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* COMPANY */}
                              <td className="py-4 px-6">
                                <div className="flex flex-wrap gap-1">
                                  {u.companies.map((comp) => (
                                    <Badge
                                      key={comp}
                                      variant="outline"
                                      className="text-xs font-semibold capitalize bg-muted/60 text-foreground border-border"
                                    >
                                      {comp}
                                    </Badge>
                                  ))}
                                </div>
                              </td>

                              {/* POS COUNT */}
                              <td className="py-4 px-6 text-center">
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-600 border border-indigo-500/30">
                                    <CreditCard className="w-3.5 h-3.5 mr-1.5" />
                                    {u.posCount} {u.posCount === 1 ? "Machine" : "Machines"}
                                  </span>
                                  <div className="flex flex-wrap items-center justify-center gap-1 mt-1.5 max-w-[200px]">
                                    {u.devices.map((dev) => (
                                      <span
                                        key={dev.id}
                                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/60"
                                        title={`TID: ${dev.terminalId || "N/A"} | MID: ${dev.merchantId || "N/A"}`}
                                      >
                                        SN: {dev.serialNumber}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </td>

                              {/* RENT PER POS */}
                              <td className="py-4 px-6">
                                <div className="space-y-0.5">
                                  <div className="font-bold text-xs text-foreground">
                                    ₹{Number(u.perPosRent || 0).toFixed(2)}
                                    <span className="text-[10px] font-normal text-muted-foreground ml-1">/ POS</span>
                                  </div>
                                  <div>
                                    {u.isCustomRate ? (
                                      <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 border-purple-500/20">
                                        Custom Rate
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                                        Platform Base
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* DEDUCTION DATE */}
                              <td className="py-4 px-6">
                                <div className="space-y-0.5">
                                  <span className="font-semibold text-foreground text-xs flex items-center gap-1.5">
                                    <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                                    Day {u.deductionDay} of month
                                  </span>
                                  <div>
                                    {u.isCustomDate ? (
                                      <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 border-purple-500/20">
                                        Custom Day
                                      </Badge>
                                    ) : (
                                      <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground">
                                        Default
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* TOTAL RENT */}
                              <td className="py-4 px-6 bg-emerald-500/5">
                                <div className="space-y-0.5">
                                  <div className="font-extrabold text-base text-emerald-600 dark:text-emerald-400">
                                    ₹{Number(u.totalRent || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                  </div>
                                  <div className="text-[11px] font-medium text-muted-foreground">
                                    {u.posCount} × ₹{Number(u.perPosRent || 0).toFixed(2)} / mo
                                  </div>
                                </div>
                              </td>

                              {/* ACTIONS */}
                              <td className="py-4 px-6 text-right">
                                {isAdmin ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleOpenUserRentalDialog(u)}
                                    className="h-8 px-3 text-xs gap-1 hover:bg-primary/10 hover:text-primary rounded-lg border-border"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                    Edit Rate
                                  </Button>
                                ) : (
                                  <span className="text-xs text-muted-foreground font-medium">Read-only</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </TableScrollContainer>
                </div>
              )}

              {/* VIEW 2: COMPANY RATE MATRIX TABLE */}
              {rentalViewMode === "companies" && (
                <>
                  <div className="flex items-start gap-3 p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300 text-xs">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Automatic Company Synchronisation</p>
                      <p className="opacity-90 mt-0.5">
                        Whenever a new POS company is added during machine bulk-upload or in Inventory Management, it will automatically register here with the default deduction date (Day {posRentalConfig.defaultDeductionDay}) and baseline rental fee.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/80 overflow-hidden shadow-xs bg-card">
                    <TableScrollContainer>
                      <table className="w-full text-sm min-w-[700px]">
                        <thead className="bg-muted/40 border-b border-border/60">
                          <tr>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              COMPANY NAME
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              CHARGE DEDUCTION DATE
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              RENTAL CHARGE AMOUNT
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              BILLING CYCLE
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              STATUS
                            </th>
                            <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              ACTIONS
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {filteredRentalCompanies.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="text-center py-12 text-muted-foreground text-xs">
                                No POS company rental rules found. Companies added to inventory will automatically show here.
                              </td>
                            </tr>
                          ) : (
                            filteredRentalCompanies.map((c) => (
                              <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                                <td className="py-4 px-6">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-bold text-xs uppercase shrink-0">
                                      {c.companyName.substring(0, 2)}
                                    </div>
                                    <div>
                                      <p className="font-bold text-foreground text-sm flex items-center gap-1.5">
                                        {c.companyName}
                                      </p>
                                      <p className="text-[11px] text-muted-foreground">
                                        {c.deviceCount !== undefined ? `${c.deviceCount} terminal(s) registered` : "POS terminal provider"}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4 px-6">
                                  <div className="space-y-1">
                                    <span className="font-semibold text-foreground text-xs flex items-center gap-1.5">
                                      <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                                      Day {c.deductionDay} of every month
                                    </span>
                                    <div>
                                      {c.isCustomDate ? (
                                        <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-600 border-purple-500/20">
                                          Custom Schedule
                                        </Badge>
                                      ) : (
                                        <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                                          Platform Default
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4 px-6">
                                  <div className="font-bold text-sm text-foreground">
                                    ₹{Number(c.chargeAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                    <span className="text-[11px] font-normal text-muted-foreground ml-1">/ month</span>
                                  </div>
                                </td>
                                <td className="py-4 px-6">
                                  <Badge variant="secondary" className="capitalize text-xs font-medium">
                                    {c.billingCycle || "Monthly"}
                                  </Badge>
                                </td>
                                <td className="py-4 px-6">
                                  <Badge
                                    className={`text-xs ${
                                      c.status === "Active"
                                        ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                                        : "bg-muted text-muted-foreground"
                                    }`}
                                  >
                                    {c.status}
                                  </Badge>
                                </td>
                                <td className="py-4 px-6 text-right">
                                  {isAdmin ? (
                                    <div className="flex items-center justify-end gap-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleOpenRentalDialog(c)}
                                        className="h-8 px-3 text-xs gap-1 hover:bg-primary/10 hover:text-primary rounded-lg border-border"
                                      >
                                        <Edit className="w-3.5 h-3.5" />
                                        Edit
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleDeleteRentalRule(c.id, c.companyName)}
                                        className="h-8 px-2 text-xs text-destructive hover:bg-destructive/10 rounded-lg"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <span className="text-xs text-muted-foreground font-medium">Read-only</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </TableScrollContainer>
                  </div>
                </>
              )}
            </div>
          )}
          </TabsContent>

          {/* ─── TAB 1: DEFAULT CARD RATES (PG: CO PG1 & CS PG2) ──────────── */}
            <TabsContent value="default-rates" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <ServiceLogo serviceKey={pgGateway === "pg2" ? "cs_pg2" : "co_pg1"} className="w-6 h-6" />
                      <h2 className="text-base sm:text-lg font-bold text-foreground">
                        Default Card Rates — {pgGateway === "pg2" ? "CS PG2" : "CO PG1"}
                      </h2>
                      <PgGatewayToggle value={pgGateway} onChange={handleSwitchPgGateway} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Configure independent card processing rates for <span className="font-semibold text-foreground">CO PG1</span> and <span className="font-semibold text-foreground">CS PG2</span>. Updates sync across Service Menu, Role Hierarchy &amp; Transactions.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                    <div className="relative">
                      <Input
                        list="pos-category-suggestions"
                        value={posCategoryFilter}
                        onChange={(e) => setPosCategoryFilter(e.target.value)}
                        placeholder="Filter category (Visa, Master, Rupay...)"
                        className="h-9 w-56 text-xs rounded-lg"
                      />
                      <datalist id="pos-category-suggestions">
                        <option value="Visa" />
                        <option value="Master" />
                        <option value="Rupay" />
                        <option value="Amex" />
                        <option value="Hdfc Dinner" />
                        <option value="Business" />
                        <option value="Corporate card" />
                      </datalist>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fetchCardRates(pgGateway)}
                      disabled={loadingCardRates}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingCardRates ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => handleOpenCardDialog()}
                      className="bg-[#00c8b0] hover:bg-[#00b09a] text-white rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add New Rule
                    </Button>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[780px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        METHOD
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        NETWORK
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CARD TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CLASSIFICATION
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CHARGES (BASE/FIXED)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        RATE T0 (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-emerald-500/5">
                        RATE T1 (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {cardRates.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-12 text-muted-foreground text-sm">
                          No default card rates configured.
                        </td>
                      </tr>
                    ) : (
                      cardRates.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-4 px-6 font-bold text-foreground tracking-wide">{r.method}</td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-600 border border-blue-200">
                              {r.network}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <div className="inline-flex items-center gap-1.5 font-medium text-foreground">
                              <CreditCard className="w-4 h-4 text-primary/70" />
                              {r.cardType}
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            {r.classification.toLowerCase() === "business" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-amber-500 text-white shadow-sm">
                                Business
                              </span>
                            )}
                            {r.classification.toLowerCase() === "consumer" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-[#2a3b5c] text-white shadow-sm">
                                Consumer
                              </span>
                            )}
                            {r.classification.toLowerCase() === "corporate" && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-[#546274] text-white shadow-sm">
                                Corporate
                              </span>
                            )}
                            {["business", "consumer", "corporate"].indexOf(r.classification.toLowerCase()) === -1 && (
                              <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-800">
                                {r.classification}
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-muted-foreground font-semibold">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                              {r.charge} (Fixed)
                            </span>
                          </td>
                          <td className="py-4 px-6 bg-primary/5">
                            {r.newRate ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.newRate}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6 bg-emerald-500/5">
                            {r.rateT1 ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateT1}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses T0/Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenCardDialog(r)}
                                className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                              >
                                Edit Rate
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleDeleteCardRate(r.id)}
                                className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>

            {/* ─── TAB 2: PAYOUT CHARGE RANGES ───────────────────────────────── */}
            
            {/* ─── TAB: DB QR RATES (MULTI-COMPANY & DBDK MANDATE) ──────────── */}
            <TabsContent value="qr-ranges" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-bold text-foreground">DB QR Rates &amp; Multi-Company Slabs</h2>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                        {qrRanges.length} slab(s) for {selectedQrCompany}
                      </span>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px] font-mono">
                        MANDATORY BINDING
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Set dynamic collection charges bound directly to incoming QR provider APIs. Default charges are fixed; Admin overrides using <span className="font-semibold text-primary">New Rate</span>.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fetchQrRanges(selectedQrCompany)}
                      disabled={loadingQrRanges}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingQrRanges ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => setIsNewCompanyDialogOpen(true)}
                      variant="outline"
                      className="border-primary/40 text-primary hover:bg-primary/5 rounded-lg h-9 text-xs font-semibold gap-1.5"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      + Add New Company Rate
                    </Button>
                    <Button
                      onClick={() => handleOpenQrRangeDialog()}
                      className="bg-[#00c8b0] hover:bg-[#00b09a] text-white rounded-lg h-9 text-xs font-medium gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Range / Slab
                    </Button>
                  </div>
                </div>

                {/* Company Switcher Pills Strip */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border/40">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 mr-1">
                    <Building2 className="w-3.5 h-3.5 text-primary" />
                    Select QR Company:
                  </span>
                  {qrCompanies.map((comp) => {
                    const isSelected = selectedQrCompany.toLowerCase() === comp.toLowerCase();
                    return (
                      <button
                        key={comp}
                        type="button"
                        onClick={() => handleSelectQrCompany(comp)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-xs"
                            : "bg-muted/60 text-muted-foreground border-border/60 hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                        <span>{comp}</span>
                        {comp.toUpperCase() === "DBDK" && (
                          <span className={`text-[9px] px-1 py-0.2 rounded font-mono ${isSelected ? "bg-white/20 text-white" : "bg-primary/10 text-primary"}`}>
                            DB QR API
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsNewCompanyDialogOpen(true)}
                    className="h-7 px-2 text-[11px] text-primary hover:text-primary hover:bg-primary/10 rounded-md"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    New Company
                  </Button>
                </div>
              </div>

              {/* ─── Top Highlight Banner: Mandatory Application by Company ─── */}
              <div className="mx-4 sm:mx-6 my-4 p-4 rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/20 dark:border-amber-700/60 shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-amber-500/10 rounded-lg text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                        📌 Mandatory Rate Application: Applicable strictly by Company ({selectedQrCompany})
                      </h3>
                      <Badge className="bg-amber-600 hover:bg-amber-700 text-white text-[10px] uppercase font-mono tracking-wider">
                        {selectedQrCompany} API BOUND
                      </Badge>
                    </div>
                    <p className="text-xs text-amber-800/90 dark:text-amber-300 leading-relaxed">
                      Rates configured below are strictly and mandatorily applicable to <strong>all UPI QR transactions arriving from {selectedQrCompany}&apos;s API</strong> (including merchant QR codes assigned directly from the {selectedQrCompany} portal). Our system automatically deducts these configured rate slabs before crediting merchant wallets: <code>Net Credit = Gross Received - Slab Fee</code>.
                    </p>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[850px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MIN AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MAX AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        RATE TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CHARGES (BASE/FIXED)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        RATE T0 (ADMIN)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-emerald-500/5">
                        RATE T1 (ADMIN)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        COMPANY
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        SORT ORDER
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {qrRanges.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="text-center py-12 text-muted-foreground text-sm">
                          No DB QR charge slabs configured for <strong>{selectedQrCompany}</strong>. Use <em>+ Add Range / Slab</em> to configure rates.
                        </td>
                      </tr>
                    ) : (
                      qrRanges.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.minAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.maxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-mono text-xs uppercase text-muted-foreground font-semibold">
                              {r.rateType}
                            </span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-muted-foreground font-semibold">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                              {r.rateType === "FLAT_FEE" ? `Rs ${r.rateValue.toFixed(2)}` : `${r.rateValue}%`} (Fixed)
                            </span>
                          </td>
                          <td className="py-4 px-6 bg-primary/5">
                            {r.newRate != null ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateType === "FLAT_FEE" ? `Rs ${r.newRate.toFixed(2)}` : `${r.newRate}%`}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6 bg-emerald-500/5">
                            {r.rateT1 != null ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateType === "FLAT_FEE" ? `Rs ${r.rateT1.toFixed(2)}` : `${r.rateT1}%`}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Inherits T0</span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-semibold bg-primary/10 text-primary border border-primary/20">
                              {r.companyName || selectedQrCompany}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-muted-foreground text-xs">{r.sortOrder}</td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenQrRangeDialog(r)}
                                className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                              >
                                Edit Rate
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleDeleteQrRange(r.id)}
                                className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>
  
            <TabsContent value="payout-ranges" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <ServiceLogo serviceKey={payoutSubpage === "payout_qr" ? "payout_qr" : "payout"} className="w-6 h-6" />
                      <h2 className="text-base sm:text-lg font-bold text-foreground">
                        Payout Charge Ranges — {payoutSubpage === "payout_qr" ? "Payout QR" : "Payout AB"}
                      </h2>
                      {/* Subpage switcher: Payout AB vs Payout QR (like PG1 / PG2) */}
                      <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-1 gap-1">
                        <button
                          type="button"
                          onClick={() => handleSwitchPayoutSubpage("payout_ab")}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                            payoutSubpage === "payout_ab"
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "text-muted-foreground hover:text-foreground hover:bg-background/70"
                          }`}
                        >
                          <ServiceLogo serviceKey="payout" className="w-4 h-4" />
                          <span>Payout AB</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSwitchPayoutSubpage("payout_qr")}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                            payoutSubpage === "payout_qr"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "text-muted-foreground hover:text-foreground hover:bg-background/70"
                          }`}
                        >
                          <ServiceLogo serviceKey="payout_qr" className="w-4 h-4" />
                          <span>Payout QR</span>
                        </button>
                      </div>

                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                        {payoutRanges.length} range(s)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure independent fee slabs for <span className="font-semibold text-foreground">Payout AB</span> and <span className="font-semibold text-foreground">Payout QR</span>. Default upstream charges are fixed. Admin sets the <span className="font-semibold text-primary">New Rate</span> via the Edit button.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fetchPayoutRanges(payoutSubpage)}
                      disabled={loadingPayoutRanges}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPayoutRanges ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => handleOpenRangeDialog()}
                      className="bg-[#00c8b0] hover:bg-[#00b09a] text-white rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add Range
                    </Button>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[780px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MIN AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MAX AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        RATE TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CHARGES (BASE/FIXED)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        NEW RATE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        SORT ORDER
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {payoutRanges.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-muted-foreground text-sm">
                          No payout charge ranges configured.
                        </td>
                      </tr>
                    ) : (
                      payoutRanges.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.minAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.maxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-mono text-xs uppercase text-muted-foreground font-semibold">
                              {r.rateType}
                            </span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-muted-foreground font-semibold">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                              {r.rateType === "FLAT_FEE" ? `Rs ${r.rateValue.toFixed(2)}` : `${r.rateValue}%`} (Fixed)
                            </span>
                          </td>
                          <td className="py-4 px-6 bg-primary/5">
                            {r.newRate != null ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateType === "FLAT_FEE" ? `Rs ${r.newRate.toFixed(2)}` : `${r.newRate}%`}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-muted-foreground text-xs">{r.sortOrder}</td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenRangeDialog(r)}
                                className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                              >
                                Edit Rate
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleDeletePayoutRange(r.id)}
                                className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>

            {/* ─── TAB: BBPS CHARGE SLABS ─── */}
            <TabsContent value="bbps-rates" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-bold text-foreground">BBPS QR Bill Payment Rates &amp; Slabs</h2>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {bbpsRanges.length} range(s)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure customer convenience fees or surcharge slabs for BBPS QR &amp; utility bills. Admin sets <span className="font-semibold text-primary">New Rate</span> override.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchBbpsRanges}
                      disabled={loadingBbpsRanges}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingBbpsRanges ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => handleOpenBbpsDialog()}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add BBPS QR Slab
                    </Button>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[780px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MIN AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MAX AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        RATE TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CHARGES (BASE/FIXED)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        NEW RATE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        SORT ORDER
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {bbpsRanges.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-muted-foreground text-sm">
                          No BBPS charge slabs configured.
                        </td>
                      </tr>
                    ) : (
                      bbpsRanges.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.minAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.maxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-mono text-xs uppercase text-muted-foreground font-semibold">
                              {r.rateType}
                            </span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-muted-foreground font-semibold">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                              {r.rateType === "FLAT_FEE" ? `Rs ${r.rateValue.toFixed(2)}` : `${r.rateValue}%`} (Fixed)
                            </span>
                          </td>
                          <td className="py-4 px-6 bg-primary/5">
                            {r.newRate != null ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateType === "FLAT_FEE" ? `Rs ${r.newRate.toFixed(2)}` : `${r.newRate}%`}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-muted-foreground text-xs">{r.sortOrder}</td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenBbpsDialog(r)}
                                className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                              >
                                Edit Rate
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleDeleteBbpsRange(r.id)}
                                className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>

            {/* ─── TAB: BBPS AB CHARGE SLABS ─── */}
            <TabsContent value="bbps-ab-rates" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-bold text-foreground">BBPS AB Bill Payment Rates &amp; Slabs</h2>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {bbpsAbRanges.length} range(s)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure Bharat Connect (BBPS) Credit Card Bill Payment fee slabs. Base charges default to ₹30, ₹40, ₹50, ₹60. Admin sets <span className="font-semibold text-primary">New Rate</span> override.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchBbpsAbRanges}
                      disabled={loadingBbpsAbRanges}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingBbpsAbRanges ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => handleOpenBbpsAbDialog()}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add BBPS AB Slab
                    </Button>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[780px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MIN AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MAX AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        RATE TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CHARGES (BASE/FIXED)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        NEW RATE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        APPLICABLE RATE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {bbpsAbRanges.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-muted-foreground text-sm">
                          No BBPS AB charge slabs configured.
                        </td>
                      </tr>
                    ) : (
                      bbpsAbRanges.map((r) => {
                        const applicable = r.newRate != null && !isNaN(r.newRate) ? r.newRate : r.rateValue;
                        return (
                          <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                            <td className="py-4 px-6 font-medium text-foreground">
                              ₹{r.minAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-4 px-6 font-medium text-foreground">
                              ₹{r.maxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-4 px-6">
                              <span className="font-mono text-xs uppercase text-muted-foreground font-semibold">
                                {r.rateType}
                              </span>
                            </td>
                            <td className="py-4 px-6 font-mono text-xs text-muted-foreground font-semibold">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                                {r.rateType === "FLAT_FEE" ? `Rs ${r.rateValue.toFixed(2)}` : `${r.rateValue}%`}
                              </span>
                            </td>
                            <td className="py-4 px-6 bg-primary/5">
                              {r.newRate != null ? (
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                  <TrendingUp className="w-3 h-3" />
                                  {r.rateType === "FLAT_FEE" ? `Rs ${r.newRate.toFixed(2)}` : `${r.newRate}%`}
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                              )}
                            </td>
                            <td className="py-4 px-6">
                              <span className="font-bold text-foreground font-mono text-xs">
                                {r.rateType === "FLAT_FEE" ? `Rs ${applicable.toFixed(2)}` : `${applicable}%`}
                              </span>
                            </td>
                            <td className="py-4 px-6">
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                                {r.status}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-right">
                              <div className="flex justify-end items-center gap-2">
                                <Button
                                  size="sm"
                                  onClick={() => handleOpenBbpsAbDialog(r)}
                                  className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                                >
                                  Edit Rate
                                </Button>
                                <Button
                                  size="sm"
                                  onClick={() => handleDeleteBbpsAbRange(r.id)}
                                  className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                                >
                                  Delete
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>

            {/* ─── TAB: CC BILL PAY CHARGE SLABS ─── */}
            <TabsContent value="cc-bill-rates" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-bold text-foreground">Credit Card Bill Pay Rates & Slabs</h2>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {ccBillRanges.length} range(s)
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure convenience fee or surcharge slabs for Direct Credit Card Bill Settlement. Admin sets <span className="font-semibold text-primary">New Rate</span> override.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchCcBillRanges}
                      disabled={loadingCcBillRanges}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingCcBillRanges ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      onClick={() => handleOpenCcBillDialog()}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg h-9 text-xs font-medium"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1.5" />
                      Add CC Bill Slab
                    </Button>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[780px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MIN AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        MAX AMOUNT
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        RATE TYPE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        CHARGES (BASE/FIXED)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider bg-primary/5">
                        NEW RATE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        SORT ORDER
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {ccBillRanges.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-12 text-muted-foreground text-sm">
                          No CC Bill Pay charge slabs configured.
                        </td>
                      </tr>
                    ) : (
                      ccBillRanges.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.minAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6 font-medium text-foreground">
                            ₹{r.maxAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-4 px-6">
                            <span className="font-mono text-xs uppercase text-muted-foreground font-semibold">
                              {r.rateType}
                            </span>
                          </td>
                          <td className="py-4 px-6 font-mono text-xs text-muted-foreground font-semibold">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-muted text-foreground border border-border">
                              {r.rateType === "FLAT_FEE" ? `Rs ${r.rateValue.toFixed(2)}` : `${r.rateValue}%`} (Fixed)
                            </span>
                          </td>
                          <td className="py-4 px-6 bg-primary/5">
                            {r.newRate != null ? (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                                <TrendingUp className="w-3 h-3" />
                                {r.rateType === "FLAT_FEE" ? `Rs ${r.newRate.toFixed(2)}` : `${r.newRate}%`}
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs italic">Not set (Uses Base)</span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-muted-foreground text-xs">{r.sortOrder}</td>
                          <td className="py-4 px-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                              {r.status}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenCcBillDialog(r)}
                                className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                              >
                                Edit Rate
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleDeleteCcBillRange(r.id)}
                                className="h-7 px-3 bg-[#ff5252] hover:bg-[#cc4242] text-white text-xs rounded-md shadow-xs"
                              >
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>

            {/* ─── TAB: KYC VERIFICATION RATES ─── */}
            <TabsContent value="kyc-rates" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base sm:text-lg font-bold text-foreground">KYC Verification Rates (Aadhaar &amp; PAN)</h2>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Live DBDK Gateway
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Flat user wallet charges for instant real-time Aadhaar OTP and PAN Advance verification. Fees are debited from user main wallet and automatically refunded if verification fails.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchKycRates}
                      disabled={loadingKycRates}
                      className="h-9 gap-1 text-xs rounded-lg"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingKycRates ? "animate-spin" : ""}`} />
                      Refresh
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveKycRates}
                      disabled={savingKycRates || loadingKycRates}
                      className="h-9 gap-1.5 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg shadow-sm"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {savingKycRates ? "Saving..." : "Save KYC Rates"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
                  {/* Aadhaar Verification Rate Card */}
                  <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-600 font-bold">
                          UIDAI
                        </div>
                        <div>
                          <h3 className="font-bold text-foreground text-sm sm:text-base">Aadhaar Card Verification</h3>
                          <p className="text-xs text-muted-foreground">2-step OTP flow via Aadhaar linked mobile</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        Active
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
                        <span className="text-[11px] font-medium text-muted-foreground block">Base Gateway Cost</span>
                        <span className="text-base font-bold text-foreground">₹{kycRatesData.aadhaarBaseRate.toFixed(2)}</span>
                        <span className="text-[10px] text-muted-foreground block">Provider flat rate</span>
                      </div>
                      <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                        <span className="text-[11px] font-semibold text-primary block">User Wallet Charge (₹)</span>
                        <Input
                          type="number"
                          step="0.5"
                          min="0"
                          value={kycRatesData.aadhaarRetailRate}
                          onChange={(e) =>
                            setKycRatesData((prev) => ({
                              ...prev,
                              aadhaarRetailRate: Math.max(0, parseFloat(e.target.value) || 0),
                            }))
                          }
                          className="h-8 mt-1 text-sm font-bold bg-background"
                        />
                        <span className="text-[10px] text-muted-foreground block mt-0.5">Debited from user wallet</span>
                      </div>
                    </div>

                    <div className="text-xs text-muted-foreground bg-muted/20 p-2.5 rounded-lg border border-border/40">
                      ℹ️ <strong>Rule:</strong> Fee debited when user clicks "Send OTP". If OTP delivery fails or user aborts, fee is 100% refunded immediately.
                    </div>
                  </div>

                  {/* PAN Verification Rate Card */}
                  <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 font-bold">
                          PAN
                        </div>
                        <div>
                          <h3 className="font-bold text-foreground text-sm sm:text-base">PAN Advance Verification</h3>
                          <p className="text-xs text-muted-foreground">Instant NSDL / Income Tax Department check</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        Active
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div className="p-3 rounded-lg bg-muted/40 border border-border/50">
                        <span className="text-[11px] font-medium text-muted-foreground block">Base Gateway Cost</span>
                        <span className="text-base font-bold text-foreground">₹{kycRatesData.panBaseRate.toFixed(2)}</span>
                        <span className="text-[10px] text-muted-foreground block">Provider flat rate</span>
                      </div>
                      <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                        <span className="text-[11px] font-semibold text-primary block">User Wallet Charge (₹)</span>
                        <Input
                          type="number"
                          step="0.5"
                          min="0"
                          value={kycRatesData.panRetailRate}
                          onChange={(e) =>
                            setKycRatesData((prev) => ({
                              ...prev,
                              panRetailRate: Math.max(0, parseFloat(e.target.value) || 0),
                            }))
                          }
                          className="h-8 mt-1 text-sm font-bold bg-background"
                        />
                        <span className="text-[10px] text-muted-foreground block mt-0.5">Debited from user wallet</span>
                      </div>
                    </div>

                    <div className="text-xs text-muted-foreground bg-muted/20 p-2.5 rounded-lg border border-border/40">
                      ℹ️ <strong>Rule:</strong> Fee debited upon PAN verification call. If gateway fails, fee is refunded immediately.
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* ─── ROLE TABS: SUPER DISTRIBUTOR, MASTER DISTRIBUTOR, DISTRIBUTOR, RETAILER ─── */}
            {[
              {
                tabKey: "super-distributor",
                roleKey: "super_distributor",
                label: "Super Distributors",
                downlineLabel: "Super Distributors",
                desc: "Platform-wide rates applicable to all Super Distributors, configured directly by Admin.",
              },
              {
                tabKey: "master-distributor",
                roleKey: "master_distributor",
                label: "Master Distributors",
                downlineLabel: "Master Distributors",
                desc: "Platform-wide rates applicable to all Master Distributors, configured directly by Admin.",
              },
              {
                tabKey: "distributor",
                roleKey: "distributor",
                label: "Distributors",
                downlineLabel: "Distributors",
                desc: "Platform-wide rates applicable to all Distributors, configured directly by Admin.",
              },
              {
                tabKey: "retailer",
                roleKey: "retailer",
                label: "Retailers",
                downlineLabel: "Retailers",
                desc: "Platform-wide rates applicable to all Retailers, configured directly by Admin.",
              },
            ].map(({ tabKey, roleKey, label, downlineLabel, desc }) => {
              const roleUsers = getFilteredUsersByRole(roleKey);
              const posRatesForRole = allHierarchyPosRates[roleKey] || [];
              const pg1RatesForRole = allHierarchyPg1Rates[roleKey] || [];
              const pg2RatesForRole = allHierarchyPg2Rates[roleKey] || [];
              const payoutSlabsForRole = allHierarchyPayoutRanges[roleKey] || [];
              const qrSlabsForRole = allHierarchyQrRanges[roleKey] || [];
              const bbpsSlabsForRole = allHierarchyBbpsRanges[roleKey] || [];
              const bbpsAbSlabsForRole = allHierarchyBbpsAbRanges[roleKey] || [];
              const ccBillSlabsForRole = allHierarchyCcBillRanges[roleKey] || [];

              return (
                <TabsContent key={tabKey} value={tabKey} className="m-0 border-0 p-4 sm:p-6 space-y-3 focus-visible:outline-none">
                  {/* 0. POS Card Rates Dropdown */}
                  <ServiceRateDropdown
                    title="POS Card &amp; Swipe Rates"
                    subtitle={`POS swipe machine card & UPI rates (T0 & T1) for ${label}`}
                    badgeText={`${posRatesForRole.length || posRates.length} Rule(s)`}
                    icon={<ServiceLogo serviceKey="pos" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "pos")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "pos")}
                  >
                    <HierarchicalCardRateTable
                      roleLabel={label}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      rates={posRatesForRole.length > 0 ? posRatesForRole : posRates.map((p) => ({
                        ruleId: String(p.id),
                        method: p.method,
                        network: p.network,
                        cardType: p.cardType,
                        classification: p.classification,
                        myCharge: parseFloat(String(p.newRate || p.charge).replace(/[^0-9.]/g, "")),
                        myChargeT0: parseFloat(String(p.newRate || p.charge).replace(/[^0-9.]/g, "")),
                        myChargeT1: p.rateT1 ? parseFloat(String(p.rateT1).replace(/[^0-9.]/g, "")) : null,
                        rateT0: parseFloat(String(p.newRate || p.charge).replace(/[^0-9.]/g, "")),
                        rateT1: p.rateT1 ? parseFloat(String(p.rateT1).replace(/[^0-9.]/g, "")) : null,
                        downlineRate: null,
                        downlineRateT0: null,
                        downlineRateT1: null,
                        marginPercent: 0,
                        status: p.status,
                      }))}
                      loading={loadingHierarchyPos}
                      onRefresh={fetchAllHierarchyPosRates}
                      onSaveRate={(ruleId, t0, t1) => handleSaveHierarchyPosRate(roleKey, ruleId, t0, t1)}
                      readOnly={false}
                      headerDescription={`${label} POS swipe card rates (T0 & T1). Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 1. PG 1 Card Rates Dropdown (CO PG1) — SEPARATE OPTION */}
                  <ServiceRateDropdown
                    title="PG 1 Card Rates (CO PG1)"
                    subtitle={`CO PG1 payment gateway card rates (T0 & T1) for ${label}`}
                    badgeText={`${pg1RatesForRole.length} Rule(s)`}
                    icon={<ServiceLogo serviceKey="co_pg1" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "pg1")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "pg1")}
                  >
                    <HierarchicalCardRateTable
                      roleLabel={`${label} - CO PG1`}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      rates={pg1RatesForRole}
                      loading={loadingHierarchyPg1}
                      onRefresh={fetchAllHierarchyPg1Rates}
                      onSaveRate={(ruleId, t0, t1) => handleSaveHierarchyRate("pg1", roleKey, ruleId, t0, t1)}
                      readOnly={false}
                      headerDescription={`Platform-wide CO PG1 card rates (T0 & T1) for ${label}. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 2. PG 2 Card Rates Dropdown (CS PG2) — SEPARATE OPTION */}
                  <ServiceRateDropdown
                    title="PG 2 Card Rates (CS PG2)"
                    subtitle={`CS PG2 payment gateway card rates (T0 & T1) for ${label}`}
                    badgeText={`${pg2RatesForRole.length} Rule(s)`}
                    icon={<ServiceLogo serviceKey="cs_pg2" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "pg2")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "pg2")}
                  >
                    <HierarchicalCardRateTable
                      roleLabel={`${label} - CS PG2`}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      rates={pg2RatesForRole}
                      loading={loadingHierarchyPg2}
                      onRefresh={fetchAllHierarchyPg2Rates}
                      onSaveRate={(ruleId, t0, t1) => handleSaveHierarchyRate("pg2", roleKey, ruleId, t0, t1)}
                      readOnly={false}
                      headerDescription={`Platform-wide CS PG2 card rates (T0 & T1) for ${label}. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 2. Payout AB Transfer Dropdown */}
                  <ServiceRateDropdown
                    title="Payout AB Transfer Rates"
                    subtitle={`${label} Payout AB (AbheePay) IMPS/NEFT transfer slabs`}
                    badgeText={`${payoutSlabsForRole.length} Slab(s)`}
                    icon={<ServiceLogo serviceKey="payout" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "payout")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "payout")}
                  >
                    <HierarchicalSlabRateTable
                      serviceLabel="Payout AB Transfer"
                      roleLabel={`${label} - Payout AB`}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      slabs={payoutSlabsForRole}
                      loading={loadingHierarchyPayout}
                      onRefresh={fetchAllHierarchyPayoutRanges}
                      onSaveSlab={(slabId, val) => handleSaveHierarchyPayoutRange(roleKey, slabId, val, "payout_ab")}
                      readOnly={false}
                      headerDescription={`${label} Payout AB IMPS/NEFT transfer slabs. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 2b. Payout QR Transfer Dropdown */}
                  <ServiceRateDropdown
                    title="Payout QR Transfer Rates"
                    subtitle={`${label} Payout QR (Instant Bank Payout) transfer slabs`}
                    badgeText={`${(allHierarchyPayoutQrRanges[roleKey] || []).length} Slab(s)`}
                    icon={<ServiceLogo serviceKey="payout_qr" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "payout_qr")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "payout_qr")}
                  >
                    <HierarchicalSlabRateTable
                      serviceLabel="Payout QR Transfer"
                      roleLabel={`${label} - Payout QR`}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      slabs={allHierarchyPayoutQrRanges[roleKey] || []}
                      loading={loadingHierarchyPayout}
                      onRefresh={fetchAllHierarchyPayoutRanges}
                      onSaveSlab={(slabId, val) => handleSaveHierarchyPayoutRange(roleKey, slabId, val, "payout_qr")}
                      readOnly={false}
                      headerDescription={`${label} Payout QR IMPS/NEFT transfer slabs. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 3. UPI QR Collection Dropdown */}
                  <ServiceRateDropdown
                    title="UPI QR Collection Rates"
                    subtitle={`${label} UPI QR collection fee slabs`}
                    badgeText={`${qrSlabsForRole.length} Slab(s)`}
                    icon={<ServiceLogo serviceKey="upi_qr" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "qr")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "qr")}
                  >
                    <HierarchicalSlabRateTable
                      serviceLabel="UPI QR Collection"
                      roleLabel={label}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      slabs={qrSlabsForRole}
                      loading={loadingHierarchyQr}
                      onRefresh={fetchAllHierarchyQrRanges}
                      onSaveSlab={(slabId, val) => handleSaveHierarchyQrRange(roleKey, slabId, val)}
                      readOnly={false}
                      headerDescription={`${label} UPI QR collection fee slabs. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 4. BBPS Bill Pay Dropdown */}
                  <ServiceRateDropdown
                    title="BBPS QR Bill Pay Rates"
                    subtitle={`${label} BBPS QR credit card & bill pay slabs`}
                    badgeText={`${bbpsSlabsForRole.length} Slab(s)`}
                    icon={<ServiceLogo serviceKey="bbps" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "bbps")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "bbps")}
                  >
                    <HierarchicalSlabRateTable
                      serviceLabel="BBPS QR Bill Pay"
                      roleLabel={label}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      slabs={bbpsSlabsForRole}
                      loading={loadingHierarchyBbps}
                      onRefresh={fetchAllHierarchyBbpsRanges}
                      onSaveSlab={(slabId, val) => handleSaveHierarchyBbpsRange(roleKey, slabId, val)}
                      readOnly={false}
                      headerDescription={`${label} BBPS fee slabs. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 4b. BBPS AB Bill Pay Dropdown */}
                  <ServiceRateDropdown
                    title="BBPS AB Bill Pay Rates"
                    subtitle={`${label} BBPS AB credit card bill pay slabs`}
                    badgeText={`${bbpsAbSlabsForRole.length} Slab(s)`}
                    icon={<ServiceLogo serviceKey="bbps_ab" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "bbps_ab")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "bbps_ab")}
                  >
                    <HierarchicalSlabRateTable
                      serviceLabel="BBPS AB Bill Pay"
                      roleLabel={label}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      slabs={bbpsAbSlabsForRole}
                      loading={loadingHierarchyBbpsAb}
                      onRefresh={fetchAllHierarchyBbpsAbRanges}
                      onSaveSlab={(slabId, val) => handleSaveHierarchyBbpsAbRange(roleKey, slabId, val)}
                      readOnly={false}
                      headerDescription={`${label} BBPS AB fee slabs. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 5. Credit Card Bill Pay Dropdown */}
                  <ServiceRateDropdown
                    title="Credit Card Bill Pay Rates"
                    subtitle={`${label} direct CC bill payment slabs`}
                    badgeText={`${ccBillSlabsForRole.length} Slab(s)`}
                    icon={<ServiceLogo serviceKey="cc_bill_pay" className="w-8 h-8" />}
                    isOpen={isRoleServiceOpen(roleKey, "ccbill")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "ccbill")}
                  >
                    <HierarchicalSlabRateTable
                      serviceLabel="CC Bill Pay"
                      roleLabel={label}
                      roleKey={roleKey}
                      downlineRoleLabel={downlineLabel}
                      slabs={ccBillSlabsForRole}
                      loading={loadingHierarchyCcBill}
                      onRefresh={fetchAllHierarchyCcBillRanges}
                      onSaveSlab={(slabId, val) => handleSaveHierarchyCcBillRange(roleKey, slabId, val)}
                      readOnly={false}
                      headerDescription={`${label} CC Bill Pay fee slabs. Configured directly by Admin.`}
                    />
                  </ServiceRateDropdown>

                  {/* 6. Individual User Overrides Dropdown */}
                  <ServiceRateDropdown
                    title={`Individual ${label} Overrides`}
                    subtitle={`Custom account-level rate overrides for specific ${label} users`}
                    badgeText={`${roleUsers.length} user(s)`}
                    icon={<User className="w-4 h-4" />}
                    isOpen={isRoleServiceOpen(roleKey, "overrides")}
                    onToggle={() => toggleRoleServiceSection(roleKey, "overrides")}
                  >
                    <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-foreground">Individual {label} Overrides</h3>
                            <Badge variant="outline" className="text-xs">
                              {roleUsers.length} user(s)
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Set custom account-level rate overrides for specific {label} users if needed.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={fetchUsersAndOverrides}
                            disabled={loadingUsers}
                            className="h-9 gap-1 text-xs rounded-lg"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? "animate-spin" : ""}`} />
                            Refresh Users
                          </Button>
                        </div>
                      </div>

                      {/* Search box */}
                      <div className="relative max-w-md">
                        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          placeholder={`Search ${label} by Name, ID, or Phone...`}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-9 h-10 rounded-xl bg-background border-border text-xs"
                        />
                      </div>
                    </div>

                    <TableScrollContainer>
                      <table className="w-full text-sm min-w-[750px]">
                        <thead className="bg-muted/30 border-b border-border/50">
                          <tr>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              {label.toUpperCase()}
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              USER ID
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              PHONE
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              BASE RATE
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              CUSTOM NEW RATE
                            </th>
                            <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              PAYOUT SURCHARGE
                            </th>
                            <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                              ACTION
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/30">
                          {loadingUsers ? (
                            <tr>
                              <td colSpan={7} className="text-center py-12 text-muted-foreground text-sm">
                                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                                Loading {label} records...
                              </td>
                            </tr>
                          ) : roleUsers.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="text-center py-12 text-muted-foreground text-sm">
                                <AlertCircle className="w-6 h-6 text-muted-foreground/60 mx-auto mb-2" />
                                <p className="font-semibold text-foreground">No {label} users found</p>
                                <p className="text-xs text-muted-foreground mt-1">
                                  Users registered or assigned role &apos;{label}&apos; in User Management will automatically appear here.
                                </p>
                              </td>
                            </tr>
                          ) : (
                            roleUsers.map((u) => (
                              <tr key={u.id} className="hover:bg-muted/40 transition-colors">
                                <td className="py-4 px-6 font-semibold text-foreground">
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                                      {u.name.slice(0, 1).toUpperCase()}
                                    </div>
                                    <div>
                                      <div className="text-xs font-bold text-foreground">{u.name}</div>
                                      {u.email && <div className="text-[10px] text-muted-foreground">{u.email}</div>}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4 px-6 font-mono text-xs text-muted-foreground">
                                  {u.id.length > 18 ? `${u.id.slice(0, 10)}...${u.id.slice(-6)}` : u.id}
                                </td>
                                <td className="py-4 px-6 font-mono text-xs text-foreground">
                                  {u.phone}
                                </td>
                                <td className="py-4 px-6">
                                  <span className="text-xs text-muted-foreground">PG 1.24%</span>
                                </td>
                                <td className="py-4 px-6">
                                  {u.hasCustomCardRates ? (
                                    <div className="flex flex-col gap-1 items-start">
                                      <Badge className="bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 text-[11px] font-semibold">
                                        Custom Rates Active
                                      </Badge>
                                      {u.customPgRate != null && (
                                        <span className="text-[10px] text-muted-foreground font-mono">
                                          PG: {u.customPgRate}%
                                        </span>
                                      )}
                                    </div>
                                  ) : u.customPgRate != null ? (
                                    <Badge className="bg-primary/15 text-primary border border-primary/30 text-xs">
                                      PG: {u.customPgRate}%
                                    </Badge>
                                  ) : (
                                    <span className="text-xs text-muted-foreground italic">Standard</span>
                                  )}
                                </td>
                                <td className="py-4 px-6">
                                  {u.customPayoutSurcharge != null ? (
                                    <Badge className="bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 text-xs font-bold">
                                      +₹{u.customPayoutSurcharge.toFixed(2)}
                                    </Badge>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">₹0.00</span>
                                  )}
                                </td>
                                <td className="py-4 px-6 text-right">
                                  <div className="flex justify-end items-center gap-2">
                                    {(u.hasCustomCardRates || u.customPgRate != null || u.customPayoutSurcharge != null || u.customQrRate != null) && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleResetUserDirectly(u)}
                                        title="Set default rate (Clear custom overrides)"
                                        className="h-7 px-2 border-amber-500/40 text-amber-600 hover:bg-amber-500/10 text-xs rounded-md gap-1"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        Default
                                      </Button>
                                    )}
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleOpenUserView(u)}
                                      className="h-7 px-2.5 text-xs rounded-md gap-1"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      View
                                    </Button>
                                    <Button
                                      size="sm"
                                      onClick={() => handleOpenUserEdit(u)}
                                      className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs gap-1"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                      Edit
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </TableScrollContainer>
                  </ServiceRateDropdown>
                </TabsContent>
              );
            })}

            {/* ─── TAB: ROLE HIERARCHY MARGINS ───────────────────────────────── */}
            <TabsContent value="role-margins" className="m-0 border-0 p-0 focus-visible:outline-none">
              <div className="p-4 sm:p-6 border-b border-border/50 bg-background/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-foreground">Role Hierarchy Margins</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configure base margin percentages and payout surcharges applied down the hierarchy.
                    </p>
                  </div>
                </div>
              </div>

              <TableScrollContainer>
                <table className="w-full text-sm min-w-[650px]">
                  <thead className="bg-muted/30 border-b border-border/50">
                    <tr>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ROLE
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        HIERARCHY LEVEL
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        PG CARD MARGIN (%)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        PAYOUT SURCHARGE (₹)
                      </th>
                      <th className="text-left py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        STATUS
                      </th>
                      <th className="text-right py-3.5 px-6 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                        ACTION
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {roleMargins.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/40 transition-colors">
                        <td className="py-4 px-6 font-semibold text-foreground">
                          {item.roleLabel}
                        </td>
                        <td className="py-4 px-6">
                          <Badge variant="outline" className="text-xs font-medium">
                            Level {item.roleLevel}
                          </Badge>
                        </td>
                        <td className="py-4 px-6 font-bold text-emerald-600">
                          {item.marginPercent.toFixed(2)}%
                        </td>
                        <td className="py-4 px-6 font-bold text-foreground">
                          ₹{item.payoutSurcharge.toFixed(2)}
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#d9f5ec] text-[#00a67e]">
                            {item.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-right">
                          <Button
                            size="sm"
                            onClick={() => handleOpenRoleDialog(item)}
                            className="h-7 px-3 bg-[#4f67ff] hover:bg-[#3d52cc] text-white text-xs rounded-md shadow-xs"
                          >
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScrollContainer>
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>

      {/* ─── USER POS RENTAL OVERRIDE MODAL ────────────────────────────────────────── */}
      <Dialog open={isUserRentalDialogOpen} onOpenChange={setIsUserRentalDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              Edit POS Rental: {userRentalFormData.userName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure custom per-machine rental rate or billing deduction day for this merchant.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveUserRentalRule} className="space-y-4 py-2">
            {/* MERCHANT & POS INFO BADGE */}
            <div className="p-3 rounded-xl bg-muted/50 border border-border/70 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-foreground">{userRentalFormData.userName}</p>
                <p className="text-[11px] text-muted-foreground">Target Merchant ID: {userRentalFormData.targetUserId.substring(0, 8)}...</p>
              </div>
              <Badge className="bg-indigo-500/10 text-indigo-600 border-indigo-500/20 font-bold text-xs">
                {userRentalFormData.posCount} {userRentalFormData.posCount === 1 ? "Machine" : "Machines"} Assigned
              </Badge>
            </div>

            {/* CUSTOM PER-POS RATE OVERRIDE */}
            <div className="space-y-2 p-3 rounded-xl border border-border/70 bg-card">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold cursor-pointer flex items-center gap-2" htmlFor="custom-rate-toggle">
                  <input
                    id="custom-rate-toggle"
                    type="checkbox"
                    checked={userRentalFormData.isCustomRate}
                    onChange={(e) =>
                      setUserRentalFormData({
                        ...userRentalFormData,
                        isCustomRate: e.target.checked,
                        perPosRent: e.target.checked
                          ? userRentalFormData.perPosRent || String(posRentalConfig.defaultChargeAmount || 500)
                          : String(posRentalConfig.defaultChargeAmount || 500),
                      })
                    }
                    className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                  />
                  <span>Custom Per-POS Rate</span>
                </Label>
                <Badge variant="outline" className="text-[10px]">
                  {userRentalFormData.isCustomRate ? "Custom Rate Active" : "Using Admin Base"}
                </Badge>
              </div>

              {userRentalFormData.isCustomRate ? (
                <div className="space-y-1 pt-1">
                  <Label className="text-[11px] text-muted-foreground">Rental Rate Per Machine (₹)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs">₹</span>
                    <Input
                      type="number"
                      step="any"
                      min={0}
                      value={userRentalFormData.perPosRent}
                      onChange={(e) => setUserRentalFormData({ ...userRentalFormData, perPosRent: e.target.value })}
                      placeholder="e.g. 450"
                      required
                      className="pl-8 h-9 rounded-lg font-bold text-sm"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Using platform default rate: <span className="font-semibold text-foreground">₹{Number(posRentalConfig.defaultChargeAmount || 500).toFixed(2)} / machine</span>
                </p>
              )}
            </div>

            {/* CUSTOM DEDUCTION DATE OVERRIDE */}
            <div className="space-y-2 p-3 rounded-xl border border-border/70 bg-card">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold cursor-pointer flex items-center gap-2" htmlFor="custom-date-toggle">
                  <input
                    id="custom-date-toggle"
                    type="checkbox"
                    checked={userRentalFormData.isCustomDate}
                    onChange={(e) =>
                      setUserRentalFormData({
                        ...userRentalFormData,
                        isCustomDate: e.target.checked,
                        deductionDay: e.target.checked
                          ? userRentalFormData.deductionDay || String(posRentalConfig.defaultDeductionDay || 5)
                          : String(posRentalConfig.defaultDeductionDay || 5),
                      })
                    }
                    className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                  />
                  <span>Custom Deduction Day</span>
                </Label>
                <Badge variant="outline" className="text-[10px]">
                  {userRentalFormData.isCustomDate ? "Custom Date Active" : "Using Platform Default"}
                </Badge>
              </div>

              {userRentalFormData.isCustomDate ? (
                <div className="space-y-1 pt-1">
                  <Label className="text-[11px] text-muted-foreground">Deduction Day of Month (1–31)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    value={userRentalFormData.deductionDay}
                    onChange={(e) => setUserRentalFormData({ ...userRentalFormData, deductionDay: e.target.value })}
                    required
                    className="h-9 rounded-lg font-bold text-sm"
                  />
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Using platform default deduction: <span className="font-semibold text-foreground">Day {posRentalConfig.defaultDeductionDay || 5} of every month</span>
                </p>
              )}
            </div>

            {/* DYNAMIC TOTAL RENT PREVIEW */}
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider">Calculated Total Monthly Rent</p>
                  <p className="text-[11px] opacity-90 mt-0.5">
                    {userRentalFormData.posCount} Machine(s) × ₹{Number(userRentalFormData.isCustomRate ? (parseFloat(userRentalFormData.perPosRent) || 0) : (posRentalConfig.defaultChargeAmount || 500)).toFixed(2)}
                  </p>
                </div>
                <div className="text-xl font-black">
                  ₹{(
                    userRentalFormData.posCount *
                    (userRentalFormData.isCustomRate
                      ? parseFloat(userRentalFormData.perPosRent) || 0
                      : posRentalConfig.defaultChargeAmount || 500)
                  ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsUserRentalDialogOpen(false)}
                className="h-9 rounded-xl text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingUserRental}
                className="h-9 rounded-xl text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
              >
                {savingUserRental ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 mr-1.5" />
                    Save User Rate
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── POS RENTAL CHARGE MODAL (ADD / EDIT) ─────────────────────────────────── */}
      <Dialog open={isRentalDialogOpen} onOpenChange={setIsRentalDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary" />
              {selectedRentalRule ? `Edit Rental: ${selectedRentalRule.companyName}` : "Add POS Company Rental"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure monthly terminal rental surcharge and deduction date for this company.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRentalRule} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Company Name *</Label>
              <Input
                value={rentalFormData.companyName}
                onChange={(e) => setRentalFormData({ ...rentalFormData, companyName: e.target.value })}
                placeholder="e.g. aromatic"
                required
                className="h-10 rounded-lg font-medium"
              />
              <p className="text-[11px] text-muted-foreground">
                Matches the company name configured in POS inventory.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Monthly Rental Charge (₹) *</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold text-xs">₹</span>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  value={rentalFormData.chargeAmount}
                  onChange={(e) => setRentalFormData({ ...rentalFormData, chargeAmount: e.target.value })}
                  placeholder="500.00"
                  required
                  className="pl-7 h-10 rounded-lg font-bold"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-foreground">Custom Deduction Date</p>
                  <p className="text-[11px] text-muted-foreground">
                    {rentalFormData.isCustomDate
                      ? "Custom day of month override enabled"
                      : `Using platform default (Day ${posRentalConfig.defaultDeductionDay} of every month)`}
                  </p>
                </div>
                <Switch
                  checked={rentalFormData.isCustomDate}
                  onCheckedChange={(checked) =>
                    setRentalFormData({ ...rentalFormData, isCustomDate: checked })
                  }
                />
              </div>

              {rentalFormData.isCustomDate && (
                <div className="space-y-1.5 pt-1 border-t border-border/50">
                  <Label className="text-xs font-semibold">Deduction Day of Month (1 - 31)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    value={rentalFormData.deductionDay}
                    onChange={(e) => setRentalFormData({ ...rentalFormData, deductionDay: e.target.value })}
                    placeholder="5"
                    className="h-9 rounded-lg font-bold text-xs"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Fee will be deducted on this day every month for this company.
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Billing Cycle</Label>
                <Select
                  value={rentalFormData.billingCycle}
                  onValueChange={(val: any) => setRentalFormData({ ...rentalFormData, billingCycle: val })}
                >
                  <SelectTrigger className="h-10 rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={rentalFormData.status}
                  onValueChange={(val: any) => setRentalFormData({ ...rentalFormData, status: val })}
                >
                  <SelectTrigger className="h-10 rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsRentalDialogOpen(false)}
                className="h-9 text-xs rounded-lg"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingRentalRule}
                className="h-9 text-xs rounded-lg bg-primary font-semibold"
              >
                {savingRentalRule ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 mr-1.5" />
                    Save Rental Settings
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── POS CARD RATE MODAL (ADD / EDIT) ─────────────────────────────────── */}
      <Dialog open={isPosDialogOpen} onOpenChange={setIsPosDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedPosRate ? "Edit POS Card / UPI Rate" : "Add POS Charge Rule"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Upstream base charges are set according to provider matrix. Configure Rate T0 &amp; Rate T1 for merchants.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Method / Mode</Label>
                <Input
                  value={posFormData.method}
                  onChange={(e) => setPosFormData({ ...posFormData, method: e.target.value })}
                  placeholder="Card"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Card Type</Label>
                <Input
                  value={posFormData.cardType}
                  onChange={(e) => setPosFormData({ ...posFormData, cardType: e.target.value })}
                  placeholder="Credit / Prepaid / UPI"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Network</Label>
              <Input
                value={posFormData.network}
                onChange={(e) => setPosFormData({ ...posFormData, network: e.target.value })}
                placeholder="VISA / MASTERCARD / RUPAY / AMEX"
                className="h-10 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Classification</Label>
                <Input
                  value={posFormData.classification}
                  onChange={(e) => setPosFormData({ ...posFormData, classification: e.target.value })}
                  placeholder="ANY / Business / Classic / Platinum / Rewards"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Base Charge (%)</Label>
                <Input
                  value={posFormData.charge}
                  onChange={(e) => setPosFormData({ ...posFormData, charge: e.target.value })}
                  className="h-10 rounded-lg font-mono"
                  placeholder="e.g. 1.05"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-primary flex items-center justify-between">
                  <span>Rate T0 (%) (Instant)</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={posFormData.newRate}
                  onChange={(e) => setPosFormData({ ...posFormData, newRate: e.target.value })}
                  placeholder="e.g. 1.80"
                  className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
                />
                <span className="text-[10px] text-muted-foreground">Applied for T0 Instant Settlement</span>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-emerald-600 flex items-center justify-between">
                  <span>Rate T1 (%) (Next-Day)</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={posFormData.rateT1}
                  onChange={(e) => setPosFormData({ ...posFormData, rateT1: e.target.value })}
                  placeholder="e.g. 1.50"
                  className="h-10 rounded-lg font-bold text-emerald-600 border-emerald-500/40 focus:border-emerald-500"
                />
                <span className="text-[10px] text-muted-foreground">Applied for T1 Next-Day Settlement</span>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Status</Label>
              <Select
                value={posFormData.status}
                onValueChange={(v: "Active" | "Inactive") => setPosFormData({ ...posFormData, status: v })}
              >
                <SelectTrigger className="h-10 rounded-lg">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsPosDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSavePosRate} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── CARD RATE MODAL (ADD / EDIT) ─────────────────────────────────── */}
      <Dialog open={isCardDialogOpen} onOpenChange={setIsCardDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedCardRate ? "Edit PG Card Rate" : "Add PG Card Rate"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Existing base charges are fixed. Set your New Rate to override for merchants.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Method</Label>
                <Input
                  value={cardFormData.method}
                  onChange={(e) => setCardFormData({ ...cardFormData, method: e.target.value.toUpperCase() })}
                  placeholder="CARD"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Card Type</Label>
                <Input
                  value={cardFormData.cardType}
                  onChange={(e) => setCardFormData({ ...cardFormData, cardType: e.target.value })}
                  placeholder="Credit"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Network</Label>
              <Input
                value={cardFormData.network}
                onChange={(e) => setCardFormData({ ...cardFormData, network: e.target.value })}
                placeholder="Any Network"
                className="h-10 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Classification</Label>
                <Select
                  value={cardFormData.classification}
                  onValueChange={(v) => setCardFormData({ ...cardFormData, classification: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Select classification" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Consumer">Consumer</SelectItem>
                    <SelectItem value="Business">Business</SelectItem>
                    <SelectItem value="Corporate">Corporate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Base Charge (Upstream Rate %)</Label>
                <Input
                  value={cardFormData.charge}
                  onChange={(e) => setCardFormData({ ...cardFormData, charge: e.target.value })}
                  placeholder="e.g. 1.24"
                  className="h-10 rounded-lg font-mono focus:border-primary"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-primary flex items-center justify-between">
                  <span>Rate T0 (%) (Instant Settlement)</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={cardFormData.newRate}
                  onChange={(e) => setCardFormData({ ...cardFormData, newRate: e.target.value })}
                  placeholder="e.g. 2.30"
                  className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
                />
                <span className="text-[10px] text-muted-foreground">Applied when merchant mode is T0</span>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-emerald-600 flex items-center justify-between">
                  <span>Rate T1 (%) (Next-Day 11:30 AM)</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={cardFormData.rateT1}
                  onChange={(e) => setCardFormData({ ...cardFormData, rateT1: e.target.value })}
                  placeholder="e.g. 1.85"
                  className="h-10 rounded-lg font-bold text-emerald-600 border-emerald-500/40 focus:border-emerald-500"
                />
                <span className="text-[10px] text-muted-foreground">Applied when merchant mode is T1</span>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Status</Label>
              <Select
                value={cardFormData.status}
                onValueChange={(v: "Active" | "Inactive") => setCardFormData({ ...cardFormData, status: v })}
              >
                <SelectTrigger className="h-10 rounded-lg">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsCardDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSaveCardRate} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── PAYOUT RANGE MODAL (ADD / EDIT) ──────────────────────────────── */}
      <Dialog open={isRangeDialogOpen} onOpenChange={setIsRangeDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedRange ? "Edit Payout Charge Range" : "Add Payout Charge Range"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure dynamic payout fee slab. Set your New Rate to override base charges.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={rangeFormData.minAmount}
                  onChange={(e) => setRangeFormData({ ...rangeFormData, minAmount: e.target.value })}
                  placeholder="100"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={rangeFormData.maxAmount}
                  onChange={(e) => setRangeFormData({ ...rangeFormData, maxAmount: e.target.value })}
                  placeholder="1000"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Rate Type</Label>
                <Select
                  value={rangeFormData.rateType}
                  onValueChange={(v: "FLAT_FEE" | "PERCENT") => setRangeFormData({ ...rangeFormData, rateType: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Rate Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FLAT_FEE">FLAT_FEE</SelectItem>
                    <SelectItem value="PERCENT">PERCENT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">
                  Base Charge (Upstream) {rangeFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"}
                </Label>
                <Input
                  value={rangeFormData.rateValue}
                  onChange={(e) => setRangeFormData({ ...rangeFormData, rateValue: e.target.value })}
                  placeholder="e.g. 6.00"
                  className="h-10 rounded-lg font-mono focus:border-primary"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold text-primary flex items-center justify-between">
                <span>New Rate {rangeFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"} * (Admin Override)</span>
                <span className="text-[10px] text-muted-foreground font-normal">Leave blank to use Base Charge</span>
              </Label>
              <Input
                type="number"
                step="0.01"
                value={rangeFormData.newRate}
                onChange={(e) => setRangeFormData({ ...rangeFormData, newRate: e.target.value })}
                placeholder="e.g. 5.50"
                className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Sort Order</Label>
                <Input
                  type="number"
                  value={rangeFormData.sortOrder}
                  onChange={(e) => setRangeFormData({ ...rangeFormData, sortOrder: e.target.value })}
                  placeholder="0"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={rangeFormData.status}
                  onValueChange={(v: "Active" | "Inactive") => setRangeFormData({ ...rangeFormData, status: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsRangeDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSavePayoutRange} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Slab
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── ADD NEW QR COMPANY RATE MODAL ────────────────────────────── */}
      <Dialog open={isNewCompanyDialogOpen} onOpenChange={setIsNewCompanyDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <form onSubmit={handleAddNewCompany}>
            <DialogHeader className="text-left space-y-1">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600">
                  <Building2 className="w-5 h-5" />
                </div>
                <DialogTitle className="text-lg font-bold">Add New QR Company Rate</DialogTitle>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Register a new QR provider company (e.g. DBDK, Paytm, PhonePe). Rates will be strictly and mandatorily applicable based on this company name to all incoming transactions from its API.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-foreground">
                  Company Name * <span className="text-[10px] text-muted-foreground font-normal">(Provider API identifier)</span>
                </Label>
                <Input
                  required
                  placeholder="e.g. DBDK, Paytm, PhonePe, ICICI"
                  value={newCompanyFormData.companyName}
                  onChange={(e) => setNewCompanyFormData({ ...newCompanyFormData, companyName: e.target.value })}
                  className="h-10 rounded-lg font-semibold"
                />
              </div>

              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 text-[11px] text-amber-800 dark:text-amber-300">
                📌 <strong>Mandatory Application:</strong> All transactions originating from this company&apos;s API or portal will mandatorily be charged using the slabs defined here.
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                  <Input
                    type="number"
                    step="1"
                    required
                    value={newCompanyFormData.minAmount}
                    onChange={(e) => setNewCompanyFormData({ ...newCompanyFormData, minAmount: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                  <Input
                    type="number"
                    step="1"
                    required
                    value={newCompanyFormData.maxAmount}
                    onChange={(e) => setNewCompanyFormData({ ...newCompanyFormData, maxAmount: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Rate Type</Label>
                  <Select
                    value={newCompanyFormData.rateType}
                    onValueChange={(v: "FLAT_FEE" | "PERCENT") =>
                      setNewCompanyFormData({ ...newCompanyFormData, rateType: v })
                    }
                  >
                    <SelectTrigger className="h-10 rounded-lg">
                      <SelectValue placeholder="Rate Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PERCENT">PERCENT (%)</SelectItem>
                      <SelectItem value="FLAT_FEE">FLAT_FEE (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Base Charge</Label>
                  <Input
                    type="number"
                    step="0.01"
                    required
                    value={newCompanyFormData.rateValue}
                    onChange={(e) => setNewCompanyFormData({ ...newCompanyFormData, rateValue: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-primary">
                  New Rate (Admin Rate Override) {newCompanyFormData.rateType === "PERCENT" ? "(%)" : "(₹)"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 0.85 (Optional)"
                  value={newCompanyFormData.newRate}
                  onChange={(e) => setNewCompanyFormData({ ...newCompanyFormData, newRate: e.target.value })}
                  className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
                />
              </div>
            </div>

            <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewCompanyDialogOpen(false)}
                className="h-10 rounded-lg"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={addingNewCompany}
                className="h-10 rounded-lg bg-[#00c8b0] hover:bg-[#00b09a] text-white font-semibold gap-1.5"
              >
                {addingNewCompany ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Registering...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" /> Save &amp; Add Company
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── DB QR RANGE MODAL (ADD / EDIT) ──────────────────────────────── */}
      <Dialog open={isQrRangeDialogOpen} onOpenChange={setIsQrRangeDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedQrRange ? `Edit DB QR Rate (${qrRangeFormData.companyName || selectedQrCompany})` : `Add DB QR Rate Slab (${selectedQrCompany})`}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure dynamic collection fee slabs for {selectedQrCompany}. Set your New Rate to override base charges.
            </DialogDescription>
          </DialogHeader>

          {/* Company Indicator Badge */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
            <Building2 className="w-4 h-4" />
            <span>Target Company:</span>
            <Badge variant="outline" className="font-mono bg-background font-bold">
              {qrRangeFormData.companyName || selectedQrCompany}
            </Badge>
          </div>

          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={qrRangeFormData.minAmount}
                  onChange={(e) => setQrRangeFormData({ ...qrRangeFormData, minAmount: e.target.value })}
                  placeholder="1"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={qrRangeFormData.maxAmount}
                  onChange={(e) => setQrRangeFormData({ ...qrRangeFormData, maxAmount: e.target.value })}
                  placeholder="2000"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Rate Type</Label>
                <Select
                  value={qrRangeFormData.rateType}
                  onValueChange={(v: "FLAT_FEE" | "PERCENT") => setQrRangeFormData({ ...qrRangeFormData, rateType: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Rate Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENT">PERCENT (%)</SelectItem>
                    <SelectItem value="FLAT_FEE">FLAT_FEE (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Base Charge (Upstream Rate)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={qrRangeFormData.rateValue}
                  onChange={(e) => setQrRangeFormData({ ...qrRangeFormData, rateValue: e.target.value })}
                  className="h-10 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-primary flex items-center justify-between">
                  <span>Rate T0 {qrRangeFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"}</span>
                  <span className="text-[10px] text-muted-foreground font-normal">Base fallback</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={qrRangeFormData.newRate}
                  onChange={(e) => setQrRangeFormData({ ...qrRangeFormData, newRate: e.target.value })}
                  placeholder="e.g. 0.70"
                  className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold text-emerald-600 flex items-center justify-between">
                  <span>Rate T1 {qrRangeFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"}</span>
                  <span className="text-[10px] text-muted-foreground font-normal">T1 settlement</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={qrRangeFormData.rateT1}
                  onChange={(e) => setQrRangeFormData({ ...qrRangeFormData, rateT1: e.target.value })}
                  placeholder="e.g. 0.50"
                  className="h-10 rounded-lg font-bold text-emerald-600 border-emerald-500/40 focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Sort Order</Label>
                <Input
                  type="number"
                  value={qrRangeFormData.sortOrder}
                  onChange={(e) => setQrRangeFormData({ ...qrRangeFormData, sortOrder: e.target.value })}
                  placeholder="0"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={qrRangeFormData.status}
                  onValueChange={(v: "Active" | "Inactive") => setQrRangeFormData({ ...qrRangeFormData, status: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsQrRangeDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSaveQrRange} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Slab
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── BBPS RANGE MODAL (ADD / EDIT) ──────────────────────────────── */}
      <Dialog open={isBbpsDialogOpen} onOpenChange={setIsBbpsDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedBbpsRange ? "Edit BBPS Charge Range" : "Add BBPS Charge Range"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure BBPS fee slab. Set New Rate to override base charge or adjust slab range.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={bbpsFormData.minAmount}
                  onChange={(e) => setBbpsFormData({ ...bbpsFormData, minAmount: e.target.value })}
                  placeholder="1"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={bbpsFormData.maxAmount}
                  onChange={(e) => setBbpsFormData({ ...bbpsFormData, maxAmount: e.target.value })}
                  placeholder="25000"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Rate Type</Label>
                <Select
                  value={bbpsFormData.rateType}
                  onValueChange={(v: "FLAT_FEE" | "PERCENT") => setBbpsFormData({ ...bbpsFormData, rateType: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Rate Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FLAT_FEE">FLAT_FEE</SelectItem>
                    <SelectItem value="PERCENT">PERCENT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">
                  Base Charge {bbpsFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={bbpsFormData.rateValue}
                  onChange={(e) => setBbpsFormData({ ...bbpsFormData, rateValue: e.target.value })}
                  placeholder="5.00"
                  className="h-10 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold text-primary flex items-center justify-between">
                <span>New Rate {bbpsFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"} (Admin Override)</span>
                <span className="text-[10px] text-muted-foreground font-normal">Leave blank to use Base Charge</span>
              </Label>
              <Input
                type="number"
                step="0.01"
                value={bbpsFormData.newRate}
                onChange={(e) => setBbpsFormData({ ...bbpsFormData, newRate: e.target.value })}
                placeholder="e.g. 5.00"
                className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Sort Order</Label>
                <Input
                  type="number"
                  value={bbpsFormData.sortOrder}
                  onChange={(e) => setBbpsFormData({ ...bbpsFormData, sortOrder: e.target.value })}
                  placeholder="0"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={bbpsFormData.status}
                  onValueChange={(v: "Active" | "Inactive") => setBbpsFormData({ ...bbpsFormData, status: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsBbpsDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSaveBbpsRange} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Slab
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── BBPS AB RANGE MODAL (ADD / EDIT) ───────────────────────── */}
      <Dialog open={isBbpsAbDialogOpen} onOpenChange={setIsBbpsAbDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedBbpsAbRange ? "Edit BBPS AB Charge Range" : "Add BBPS AB Charge Range"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure BBPS AB fee slab. Set New Rate to override base charge or adjust slab range.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={bbpsAbFormData.minAmount}
                  onChange={(e) => setBbpsAbFormData({ ...bbpsAbFormData, minAmount: e.target.value })}
                  placeholder="100"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={bbpsAbFormData.maxAmount}
                  onChange={(e) => setBbpsAbFormData({ ...bbpsAbFormData, maxAmount: e.target.value })}
                  placeholder="50000"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Rate Type</Label>
              <Select
                value={bbpsAbFormData.rateType}
                onValueChange={(v: "FLAT_FEE" | "PERCENT") => setBbpsAbFormData({ ...bbpsAbFormData, rateType: v })}
              >
                <SelectTrigger className="h-10 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FLAT_FEE">FLAT_FEE (Fixed ₹ Amount)</SelectItem>
                  <SelectItem value="PERCENT">PERCENT (% of Amount)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">
                  Base Charge {bbpsAbFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={bbpsAbFormData.rateValue}
                  onChange={(e) => setBbpsAbFormData({ ...bbpsAbFormData, rateValue: e.target.value })}
                  placeholder="30.00"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold flex items-center justify-between">
                  <span>New Rate {bbpsAbFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"} (Admin Override)</span>
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="Optional override"
                  value={bbpsAbFormData.newRate}
                  onChange={(e) => setBbpsAbFormData({ ...bbpsAbFormData, newRate: e.target.value })}
                  className="h-10 rounded-lg border-primary/40 focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Sort Order</Label>
                <Input
                  type="number"
                  step="1"
                  value={bbpsAbFormData.sortOrder}
                  onChange={(e) => setBbpsAbFormData({ ...bbpsAbFormData, sortOrder: e.target.value })}
                  placeholder="0"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={bbpsAbFormData.status}
                  onValueChange={(v: "Active" | "Inactive") => setBbpsAbFormData({ ...bbpsAbFormData, status: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsBbpsAbDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSaveBbpsAbRange} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Slab
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── CC BILL PAY RANGE MODAL (ADD / EDIT) ───────────────────────── */}
      <Dialog open={isCcBillDialogOpen} onOpenChange={setIsCcBillDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">
              {selectedCcBillRange ? "Edit CC Bill Charge Range" : "Add CC Bill Charge Range"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Configure Credit Card Bill Pay fee slab. Set New Rate to override base charge or adjust slab range.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Min Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={ccBillFormData.minAmount}
                  onChange={(e) => setCcBillFormData({ ...ccBillFormData, minAmount: e.target.value })}
                  placeholder="1000"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Max Amount (₹)</Label>
                <Input
                  type="number"
                  step="1"
                  value={ccBillFormData.maxAmount}
                  onChange={(e) => setCcBillFormData({ ...ccBillFormData, maxAmount: e.target.value })}
                  placeholder="25000"
                  className="h-10 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Rate Type</Label>
                <Select
                  value={ccBillFormData.rateType}
                  onValueChange={(v: "FLAT_FEE" | "PERCENT") => setCcBillFormData({ ...ccBillFormData, rateType: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Rate Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FLAT_FEE">FLAT_FEE</SelectItem>
                    <SelectItem value="PERCENT">PERCENT</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">
                  Base Charge {ccBillFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={ccBillFormData.rateValue}
                  onChange={(e) => setCcBillFormData({ ...ccBillFormData, rateValue: e.target.value })}
                  placeholder="12.00"
                  className="h-10 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold text-primary flex items-center justify-between">
                <span>New Rate {ccBillFormData.rateType === "FLAT_FEE" ? "(₹)" : "(%)"} (Admin Override)</span>
                <span className="text-[10px] text-muted-foreground font-normal">Leave blank to use Base Charge</span>
              </Label>
              <Input
                type="number"
                step="0.01"
                value={ccBillFormData.newRate}
                onChange={(e) => setCcBillFormData({ ...ccBillFormData, newRate: e.target.value })}
                placeholder="e.g. 12.00"
                className="h-10 rounded-lg font-bold text-primary border-primary/40 focus:border-primary"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Sort Order</Label>
                <Input
                  type="number"
                  value={ccBillFormData.sortOrder}
                  onChange={(e) => setCcBillFormData({ ...ccBillFormData, sortOrder: e.target.value })}
                  placeholder="0"
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="grid gap-1.5">
                <Label className="text-xs font-semibold">Status</Label>
                <Select
                  value={ccBillFormData.status}
                  onValueChange={(v: "Active" | "Inactive") => setCcBillFormData({ ...ccBillFormData, status: v })}
                >
                  <SelectTrigger className="h-10 rounded-lg">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsCcBillDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button onClick={handleSaveCcBillRange} className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold">
              Save Slab
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── ROLE MARGIN MODAL (EDIT) ─────────────────────────────────────── */}
      <Dialog open={isRoleDialogOpen} onOpenChange={setIsRoleDialogOpen}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">Edit {selectedRoleMargin?.roleLabel} Margin</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Set default PG margin and payout fee surcharge for this hierarchy role.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">PG Card Margin Rate (%)</Label>
              <Input
                type="number"
                step="0.01"
                value={roleFormData.marginPercent}
                onChange={(e) => setRoleFormData({ ...roleFormData, marginPercent: e.target.value })}
                placeholder="0.20"
                className="h-10 rounded-lg font-bold text-emerald-600"
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Payout Surcharge Fee (₹)</Label>
              <Input
                type="number"
                step="0.50"
                value={roleFormData.payoutSurcharge}
                onChange={(e) => setRoleFormData({ ...roleFormData, payoutSurcharge: e.target.value })}
                placeholder="0.00"
                className="h-10 rounded-lg font-bold text-foreground"
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs font-semibold">Status</Label>
              <Select
                value={roleFormData.status}
                onValueChange={(v: "Active" | "Inactive") => setRoleFormData({ ...roleFormData, status: v })}
              >
                <SelectTrigger className="h-10 rounded-lg">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
            <Button variant="outline" onClick={() => setIsRoleDialogOpen(false)} className="h-10 rounded-lg">
              Cancel
            </Button>
            <Button
              onClick={handleSaveRoleMargin}
              className="h-10 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── COMPREHENSIVE USER-SPECIFIC RATE MATRIX MODAL ────────────────── */}
      <Dialog open={isUserEditOpen} onOpenChange={setIsUserEditOpen}>
        <DialogContent className="w-[95vw] max-w-4xl max-h-[92vh] flex flex-col p-0 rounded-2xl bg-card border border-border shadow-2xl overflow-hidden">
          <DialogHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 text-left space-y-2 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <DialogTitle className="text-lg font-bold flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  Specific Rates for {selectedUser?.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Configure custom card and service rates for this specific account. Unset rules will inherit standard {selectedUser?.role?.toUpperCase()} role rates.
                </DialogDescription>
              </div>

              {/* User Search & Switcher inside modal */}
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Switch user (Name, UID, Phone)..."
                  value={userSearchSuggestion}
                  onChange={(e) => setUserSearchSuggestion(e.target.value)}
                  className="pl-8 h-8 rounded-lg text-xs bg-background"
                />
                {userSearchSuggestion.trim() !== "" && (
                  <div className="absolute top-9 left-0 w-full max-h-48 overflow-y-auto bg-card border border-border rounded-lg shadow-xl z-50 divide-y divide-border/40">
                    {users
                      .filter(
                        (u) =>
                          u.name.toLowerCase().includes(userSearchSuggestion.toLowerCase()) ||
                          u.id.toLowerCase().includes(userSearchSuggestion.toLowerCase()) ||
                          u.phone.includes(userSearchSuggestion) ||
                          (u.email && u.email.toLowerCase().includes(userSearchSuggestion.toLowerCase()))
                      )
                      .slice(0, 8)
                      .map((u) => (
                        <div
                          key={u.id}
                          onClick={() => {
                            setUserSearchSuggestion("");
                            handleOpenUserEdit(u);
                          }}
                          className="p-2 hover:bg-muted/60 cursor-pointer text-xs flex items-center justify-between"
                        >
                          <div>
                            <div className="font-semibold text-foreground">{u.name}</div>
                            <div className="text-[10px] text-muted-foreground font-mono">{u.id.slice(0, 10)}... • {u.phone}</div>
                          </div>
                          <Badge variant="outline" className="text-[10px] uppercase">{u.role}</Badge>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* Selected User Header Card */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-background/80 border border-border/60 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                  {selectedUser?.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-foreground text-sm">{selectedUser?.name}</div>
                  <div className="text-muted-foreground text-[11px] font-mono">
                    ID: {selectedUser?.id} • Phone: {selectedUser?.phone}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="bg-primary/15 text-primary border border-primary/30 text-xs uppercase font-semibold">
                  Role: {selectedUser?.role}
                </Badge>
                <Badge variant="outline" className="text-xs font-semibold text-emerald-600 bg-emerald-500/10 border-emerald-500/20">
                  Settlement: {userSpecificRatesData?.profile?.settlementType || "T0"}
                </Badge>
              </div>
            </div>
          </DialogHeader>

          {/* Service Matrix Tabs Navigation */}
          <div className="flex items-center border-b border-border bg-muted/10 px-4 shrink-0 overflow-x-auto gap-2 py-1.5">
            {[
              { id: "pos", label: "POS Card Rates", icon: <ServiceLogo serviceKey="pos" className="w-4 h-4" /> },
              { id: "pg1", label: "CO PG1 Card Rates", icon: <ServiceLogo serviceKey="co_pg1" className="w-4 h-4" /> },
              { id: "pg2", label: "CS PG2 Card Rates", icon: <ServiceLogo serviceKey="cs_pg2" className="w-4 h-4" /> },
              { id: "other", label: "QR & Payout Surcharges", icon: <SlidersHorizontal className="w-4 h-4 text-primary" /> },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUserSpecificActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  userSpecificActiveTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Modal Tab Content Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {loadingUserSpecificRates ? (
              <div className="py-20 text-center text-muted-foreground text-xs space-y-2">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-primary" />
                <p>Loading specific rate configuration for {selectedUser?.name}...</p>
              </div>
            ) : (
              <>
                {/* 1. POS CARD RATES TAB */}
                {userSpecificActiveTab === "pos" && (
                  <div className="space-y-3">
                    <div className="text-xs text-muted-foreground">
                      Set custom POS card rates for this user. Leave blank to inherit role standard charges.
                    </div>
                    <div className="border border-border/80 rounded-xl overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/40 border-b border-border">
                          <tr>
                            <th className="text-left py-2.5 px-4 font-semibold text-muted-foreground">CARD RULE</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-muted-foreground">ROLE INHERITED</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-primary bg-primary/5">RATE T0 (%)</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-emerald-600 bg-emerald-500/5">RATE T1 (%)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {(userSpecificRatesData?.posRules || []).map((r: any) => (
                            <tr key={r.ruleId} className="hover:bg-muted/20">
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-foreground">{r.network} {r.classification}</div>
                                <div className="text-[10px] text-muted-foreground font-mono">{r.ruleId}</div>
                              </td>
                              <td className="py-2.5 px-4 text-muted-foreground font-mono">
                                T0: {r.myChargeT0 ?? r.myCharge}% {r.myChargeT1 != null ? `| T1: ${r.myChargeT1}%` : ""}
                              </td>
                              <td className="py-2.5 px-4 bg-primary/5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={String(r.myChargeT0 ?? r.myCharge)}
                                  value={userPosEditRates[r.ruleId]?.t0 ?? ""}
                                  onChange={(e) =>
                                    setUserPosEditRates((prev) => ({
                                      ...prev,
                                      [r.ruleId]: { ...prev[r.ruleId], t0: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-28 text-xs font-bold text-primary font-mono"
                                />
                              </td>
                              <td className="py-2.5 px-4 bg-emerald-500/5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={String(r.myChargeT1 ?? r.myChargeT0 ?? r.myCharge)}
                                  value={userPosEditRates[r.ruleId]?.t1 ?? ""}
                                  onChange={(e) =>
                                    setUserPosEditRates((prev) => ({
                                      ...prev,
                                      [r.ruleId]: { ...prev[r.ruleId], t1: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-28 text-xs font-bold text-emerald-600 font-mono"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 2. CO PG1 CARD RATES TAB */}
                {userSpecificActiveTab === "pg1" && (
                  <div className="space-y-3">
                    <div className="text-xs text-muted-foreground">
                      Set custom CO PG1 card rates for this user. Leave blank to inherit role standard charges.
                    </div>
                    <div className="border border-border/80 rounded-xl overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/40 border-b border-border">
                          <tr>
                            <th className="text-left py-2.5 px-4 font-semibold text-muted-foreground">CARD RULE</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-muted-foreground">ROLE INHERITED</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-primary bg-primary/5">RATE T0 (%)</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-emerald-600 bg-emerald-500/5">RATE T1 (%)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {(userSpecificRatesData?.pg1Rules || []).map((r: any) => (
                            <tr key={r.ruleId} className="hover:bg-muted/20">
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-foreground">{r.network} {r.classification}</div>
                                <div className="text-[10px] text-muted-foreground font-mono">{r.ruleId}</div>
                              </td>
                              <td className="py-2.5 px-4 text-muted-foreground font-mono">
                                T0: {r.myChargeT0 ?? r.myCharge}% {r.myChargeT1 != null ? `| T1: ${r.myChargeT1}%` : ""}
                              </td>
                              <td className="py-2.5 px-4 bg-primary/5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={String(r.myChargeT0 ?? r.myCharge)}
                                  value={userPg1EditRates[r.ruleId]?.t0 ?? ""}
                                  onChange={(e) =>
                                    setUserPg1EditRates((prev) => ({
                                      ...prev,
                                      [r.ruleId]: { ...prev[r.ruleId], t0: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-28 text-xs font-bold text-primary font-mono"
                                />
                              </td>
                              <td className="py-2.5 px-4 bg-emerald-500/5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={String(r.myChargeT1 ?? r.myChargeT0 ?? r.myCharge)}
                                  value={userPg1EditRates[r.ruleId]?.t1 ?? ""}
                                  onChange={(e) =>
                                    setUserPg1EditRates((prev) => ({
                                      ...prev,
                                      [r.ruleId]: { ...prev[r.ruleId], t1: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-28 text-xs font-bold text-emerald-600 font-mono"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 3. CS PG2 CARD RATES TAB */}
                {userSpecificActiveTab === "pg2" && (
                  <div className="space-y-3">
                    <div className="text-xs text-muted-foreground">
                      Set custom CS PG2 card rates for this user. Leave blank to inherit role standard charges.
                    </div>
                    <div className="border border-border/80 rounded-xl overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/40 border-b border-border">
                          <tr>
                            <th className="text-left py-2.5 px-4 font-semibold text-muted-foreground">CARD RULE</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-muted-foreground">ROLE INHERITED</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-primary bg-primary/5">RATE T0 (%)</th>
                            <th className="text-left py-2.5 px-4 font-semibold text-emerald-600 bg-emerald-500/5">RATE T1 (%)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {(userSpecificRatesData?.pg2Rules || []).map((r: any) => (
                            <tr key={r.ruleId} className="hover:bg-muted/20">
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-foreground">{r.network} {r.classification}</div>
                                <div className="text-[10px] text-muted-foreground font-mono">{r.ruleId}</div>
                              </td>
                              <td className="py-2.5 px-4 text-muted-foreground font-mono">
                                T0: {r.myChargeT0 ?? r.myCharge}% {r.myChargeT1 != null ? `| T1: ${r.myChargeT1}%` : ""}
                              </td>
                              <td className="py-2.5 px-4 bg-primary/5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={String(r.myChargeT0 ?? r.myCharge)}
                                  value={userPg2EditRates[r.ruleId]?.t0 ?? ""}
                                  onChange={(e) =>
                                    setUserPg2EditRates((prev) => ({
                                      ...prev,
                                      [r.ruleId]: { ...prev[r.ruleId], t0: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-28 text-xs font-bold text-primary font-mono"
                                />
                              </td>
                              <td className="py-2.5 px-4 bg-emerald-500/5">
                                <Input
                                  type="number"
                                  step="0.01"
                                  placeholder={String(r.myChargeT1 ?? r.myChargeT0 ?? r.myCharge)}
                                  value={userPg2EditRates[r.ruleId]?.t1 ?? ""}
                                  onChange={(e) =>
                                    setUserPg2EditRates((prev) => ({
                                      ...prev,
                                      [r.ruleId]: { ...prev[r.ruleId], t1: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-28 text-xs font-bold text-emerald-600 font-mono"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 4. OTHER SERVICES: QR & PAYOUT SURCHARGES */}
                {userSpecificActiveTab === "other" && (
                  <div className="space-y-4 max-w-lg">
                    <div className="grid gap-1.5 p-4 rounded-xl border border-border bg-muted/20">
                      <Label className="text-xs font-semibold text-primary">UPI QR Collection Fee (%)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Inherit role/admin default slabs"
                        value={userQrFee}
                        onChange={(e) => setUserQrFee(e.target.value)}
                        className="h-9 font-mono"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Leave blank to inherit standard QR slabs. Entering a rate overrides all QR collections for this user.
                      </p>
                    </div>

                    <div className="grid gap-1.5 p-4 rounded-xl border border-border bg-muted/20">
                      <Label className="text-xs font-semibold text-foreground">Payout Transfer Additional Surcharge (₹)</Label>
                      <Input
                        type="number"
                        step="0.50"
                        placeholder="0.00"
                        value={userPayoutFee}
                        onChange={(e) => setUserPayoutFee(e.target.value)}
                        className="h-9 font-mono"
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Extra flat fee added on top of standard payout transfer charges for this user.
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter className="p-3 sm:p-4 border-t border-border bg-muted/20 flex flex-col-reverse sm:flex-row items-center justify-between gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetUserToDefault}
              disabled={savingUserRate}
              className="w-full sm:w-auto h-9 rounded-lg border-amber-500/40 text-amber-600 hover:bg-amber-500/10 font-semibold text-xs gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Role Default
            </Button>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button variant="outline" size="sm" onClick={() => setIsUserEditOpen(false)} className="h-9 rounded-lg text-xs">
                Cancel
              </Button>
              <Button
                onClick={handleSaveUserCustomRates}
                disabled={savingUserRate}
                className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold text-xs gap-1.5 shadow-md"
              >
                {savingUserRate ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                {savingUserRate ? "Applying..." : "Apply Changes"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── USER-SPECIFIC VIEW DETAILS MODAL ───────────────────────────────── */}
      <Dialog open={isUserViewOpen} onOpenChange={setIsUserViewOpen}>
        <DialogContent className="w-[95vw] max-w-md rounded-2xl p-5 sm:p-6 bg-card border border-border shadow-xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-lg font-bold">{selectedUser?.name} — Rate Profile</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Full transaction charge & rate overview for this account
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3 text-xs">
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Full Name:</span>
                <span className="font-semibold text-foreground">{selectedUser?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">User ID:</span>
                <span className="font-mono text-foreground">{selectedUser?.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Phone:</span>
                <span className="font-mono text-foreground">{selectedUser?.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Assigned Role:</span>
                <Badge variant="outline" className="text-[10px] uppercase font-bold">
                  {selectedUser?.role}
                </Badge>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-foreground">PG Card Rate:</span>
                <span className="font-bold text-primary text-sm">
                  {selectedUser?.customPgRate != null ? `${selectedUser.customPgRate}% (Custom Override)` : "1.24% (Default Base)"}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-foreground">Payout Flat Surcharge:</span>
                <span className="font-bold text-emerald-600 text-sm">
                  {selectedUser?.customPayoutSurcharge != null ? `+₹${selectedUser.customPayoutSurcharge.toFixed(2)}` : "₹0.00"}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-foreground">UPI QR Custom Fee:</span>
                <span className="font-bold text-emerald-600 text-sm">
                  {selectedUser?.customQrRate != null ? `₹${selectedUser.customQrRate.toFixed(2)} (Custom Override)` : "Inherited Role / Admin Slab"}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setIsUserViewOpen(false)} className="w-full h-10 rounded-lg">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── NON-ADMIN VIEW (FOR SUPER DISTRIBUTOR, MASTER DISTRIBUTOR, DISTRIBUTOR, RETAILER) ───
export function NonAdminPOSRateSetting({
  payoutRanges,
  users,
}: {
  rates?: CardDefaultRate[];
  payoutRanges?: PayoutChargeRangeItem[];
  users?: DbUserItem[];
}) {
  const { user, role } = useAuth();
  const normalizedRole = (role || "retailer").toLowerCase().replace(/[\s-]/g, "_");
  const isDistributorRole = ["super_distributor", "master_distributor", "distributor"].includes(normalizedRole);

  const [rolePosRates, setRolePosRates] = useState<HierarchicalCardRateItem[]>([]);
  const [loadingPosRates, setLoadingPosRates] = useState(false);
  const [rolePg1Rates, setRolePg1Rates] = useState<HierarchicalCardRateItem[]>([]);
  const [loadingPg1Rates, setLoadingPg1Rates] = useState(false);
  const [rolePg2Rates, setRolePg2Rates] = useState<HierarchicalCardRateItem[]>([]);
  const [loadingPg2Rates, setLoadingPg2Rates] = useState(false);

  // Hierarchical Payout Slabs
  const [rolePayoutSlabs, setRolePayoutSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [rolePayoutQrSlabs, setRolePayoutQrSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingPayoutSlabs, setLoadingPayoutSlabs] = useState(false);

  // Hierarchical UPI QR Slabs
  const [roleQrSlabs, setRoleQrSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingQrSlabs, setLoadingQrSlabs] = useState(false);

  // Hierarchical BBPS & CC Bill Pay Slabs
  const [roleBbpsSlabs, setRoleBbpsSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingBbpsSlabs, setLoadingBbpsSlabs] = useState(false);
  const [roleBbpsAbSlabs, setRoleBbpsAbSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingBbpsAbSlabs, setLoadingBbpsAbSlabs] = useState(false);
  const [roleCcBillSlabs, setRoleCcBillSlabs] = useState<HierarchicalSlabRateItem[]>([]);
  const [loadingCcBillSlabs, setLoadingCcBillSlabs] = useState(false);

  const [openServices, setOpenServices] = useState<Record<string, boolean>>({});
  const toggleService = (key: string) => setOpenServices((prev) => ({ ...prev, [key]: !prev[key] }));

  const roleLabelMap: Record<string, string> = {
    super_distributor: "Super Distributor",
    master_distributor: "Master Distributor",
    distributor: "Distributor",
    retailer: "Retailer",
  };

  const roleLabel = roleLabelMap[normalizedRole] || "Retailer";

  const fetchRolePosRates = async () => {
    setLoadingPosRates(true);
    try {
      const res = await apiFetch(`/client/pg/hierarchy-card-rates?targetRole=${normalizedRole}&gateway=pos`);
      if (res && res.success && Array.isArray(res.data)) {
        setRolePosRates(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role POS rates:", err);
    } finally {
      setLoadingPosRates(false);
    }
  };

  const fetchRolePg1Rates = async () => {
    setLoadingPg1Rates(true);
    try {
      const res = await apiFetch(`/client/pg/hierarchy-card-rates?targetRole=${normalizedRole}&gateway=pg1`);
      if (res && res.success && Array.isArray(res.data)) {
        setRolePg1Rates(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role PG1 rates:", err);
    } finally {
      setLoadingPg1Rates(false);
    }
  };

  const fetchRolePg2Rates = async () => {
    setLoadingPg2Rates(true);
    try {
      const res = await apiFetch(`/client/pg/hierarchy-card-rates?targetRole=${normalizedRole}&gateway=pg2`);
      if (res && res.success && Array.isArray(res.data)) {
        setRolePg2Rates(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role PG2 rates:", err);
    } finally {
      setLoadingPg2Rates(false);
    }
  };

  const fetchRolePayoutSlabs = async () => {
    setLoadingPayoutSlabs(true);
    try {
      const [resAb, resQr] = await Promise.all([
        apiFetch(`/client/payout/hierarchy-ranges?targetRole=${normalizedRole}`).catch(() => null),
        apiFetch(`/payout-qr/hierarchy-ranges?targetRole=${normalizedRole}`).catch(() => null),
      ]);
      if (resAb && resAb.success && Array.isArray(resAb.data)) {
        setRolePayoutSlabs(resAb.data);
      }
      if (resQr && resQr.success && Array.isArray(resQr.data)) {
        setRolePayoutQrSlabs(resQr.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role payout slabs:", err);
    } finally {
      setLoadingPayoutSlabs(false);
    }
  };

  const fetchRoleQrSlabs = async () => {
    setLoadingQrSlabs(true);
    try {
      const res = await apiFetch(`/client/qr/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setRoleQrSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role QR slabs:", err);
    } finally {
      setLoadingQrSlabs(false);
    }
  };

  const fetchRoleBbpsSlabs = async () => {
    setLoadingBbpsSlabs(true);
    try {
      const res = await apiFetch(`/client/bbps/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setRoleBbpsSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role BBPS slabs:", err);
    } finally {
      setLoadingBbpsSlabs(false);
    }
  };

  const fetchRoleBbpsAbSlabs = async () => {
    setLoadingBbpsAbSlabs(true);
    try {
      const res = await apiFetch(`/client/bbps-ab/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setRoleBbpsAbSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role BBPS AB slabs:", err);
    } finally {
      setLoadingBbpsAbSlabs(false);
    }
  };

  const fetchRoleCcBillSlabs = async () => {
    setLoadingCcBillSlabs(true);
    try {
      const res = await apiFetch(`/client/ccbill/hierarchy-ranges?targetRole=${normalizedRole}`);
      if (res && res.success && Array.isArray(res.data)) {
        setRoleCcBillSlabs(res.data);
      }
    } catch (err) {
      console.warn("Failed to fetch role CC Bill slabs:", err);
    } finally {
      setLoadingCcBillSlabs(false);
    }
  };

  useEffect(() => {
    fetchRolePosRates();
    fetchRolePg1Rates();
    fetchRolePg2Rates();
    fetchRolePayoutSlabs();
    fetchRoleQrSlabs();
    fetchRoleBbpsSlabs();
    fetchRoleBbpsAbSlabs();
    fetchRoleCcBillSlabs();
  }, [normalizedRole]);

  // Find lowest and highest inherited charge for summary card
  const allCardRates = [...rolePg1Rates, ...rolePg2Rates, ...rolePosRates];
  const lowestRate = allCardRates.length > 0 ? Math.min(...allCardRates.map((r) => r.myCharge)) : 1.05;
  const highestRate = allCardRates.length > 0 ? Math.max(...allCardRates.map((r) => r.myCharge)) : 2.30;
  const rateSummaryText = lowestRate === highestRate ? `${lowestRate.toFixed(2)}%` : `${lowestRate.toFixed(2)}% – ${highestRate.toFixed(2)}%`;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-foreground tracking-tight">
          My Rates &amp; Charges
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          View your active platform processing charges centrally configured by Admin.
        </p>
      </div>

      {/* Inherited Rates Overview Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="rounded-xl border border-border bg-gradient-card p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Active Card Rates (T0 &amp; T1)</div>
              <div className="text-lg font-bold text-foreground">{rateSummaryText}</div>
              <div className="text-[10px] text-emerald-600 font-semibold">Configured by Admin</div>
            </div>
          </div>
        </Card>

        <Card className="rounded-xl border border-border bg-gradient-card p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Payout Transfer Fee</div>
              <div className="text-lg font-bold text-foreground">Dynamic Slabs</div>
              <div className="text-[10px] text-muted-foreground">₹6 – ₹15 based on amount</div>
            </div>
          </div>
        </Card>

        <Card className="rounded-xl border border-border bg-gradient-card p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Your Role &amp; Status</div>
              <div className="text-lg font-bold text-foreground uppercase tracking-wide">{roleLabel}</div>
              <div className="text-[10px] text-emerald-600 font-semibold">Verified Active Account</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Platform Rates Guidance Banner */}
      <Card className="rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 shadow-xs space-y-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-bold text-foreground">
            {normalizedRole === "retailer" ? "Platform Rates (Read-Only)" : "Hierarchy Downline Rates Configuration"}
          </h3>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {normalizedRole === "retailer"
            ? `Your service processing charges are configured by your upline partner. All active charges applicable to your ${roleLabel} account are displayed below for reference.`
            : `Configure rates for your direct downline network. Your downline rates cannot be set below your inherited cost charges, protecting your earned margins.`}
        </p>
      </Card>

      {/* Service-Wise Rate Dropdowns */}
      <div className="space-y-3">
        {/* 0. POS Card Rates Dropdown */}
        <ServiceRateDropdown
          title="POS Card &amp; Swipe Rates"
          subtitle="Your active POS swipe machine processing card &amp; UPI charges (T0 &amp; T1)."
          badgeText={`${rolePosRates.length} Rule(s)`}
          icon={<ServiceLogo serviceKey="pos" className="w-8 h-8" />}
          isOpen={Boolean(openServices.pos)}
          onToggle={() => toggleService("pos")}
        >
          <HierarchicalCardRateTable
            roleLabel={roleLabel}
            roleKey={normalizedRole}
            rates={rolePosRates}
            loading={loadingPosRates}
            onRefresh={fetchRolePosRates}
            onSaveRate={async (ruleId, t0, t1) => {
              await handleSaveHierarchyRate("pos", normalizedRole, ruleId, t0, t1);
              await fetchRolePosRates();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? `Active POS swipe machine card processing charges applicable to your ${roleLabel} account.` : `Configure POS swipe rates offered to your downline network.`}
          />
        </ServiceRateDropdown>

        {/* 1. PG 1 Card Rates Dropdown (CO PG1) — SEPARATE OPTION */}
        <ServiceRateDropdown
          title="PG 1 Card Rates (CO PG1)"
          subtitle="Your active CO PG1 payment gateway card charges (T0 &amp; T1)."
          badgeText={`${rolePg1Rates.length} Rule(s)`}
          icon={<ServiceLogo serviceKey="co_pg1" className="w-8 h-8" />}
          isOpen={Boolean(openServices.pg1)}
          onToggle={() => toggleService("pg1")}
        >
          <HierarchicalCardRateTable
            roleLabel={`${roleLabel} - CO PG1`}
            roleKey={normalizedRole}
            rates={rolePg1Rates}
            loading={loadingPg1Rates}
            onRefresh={fetchRolePg1Rates}
            onSaveRate={async (ruleId, t0, t1) => {
              await handleSaveHierarchyRate("pg1", normalizedRole, ruleId, t0, t1);
              await fetchRolePg1Rates();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active CO PG1 payment gateway card processing charges." : "Configure CO PG1 card rates offered to your downline network."}
          />
        </ServiceRateDropdown>

        {/* 2. PG 2 Card Rates Dropdown (CS PG2) — SEPARATE OPTION */}
        <ServiceRateDropdown
          title="PG 2 Card Rates (CS PG2)"
          subtitle="Your active CS PG2 payment gateway card charges (T0 &amp; T1)."
          badgeText={`${rolePg2Rates.length} Rule(s)`}
          icon={<ServiceLogo serviceKey="cs_pg2" className="w-8 h-8" />}
          isOpen={Boolean(openServices.pg2)}
          onToggle={() => toggleService("pg2")}
        >
          <HierarchicalCardRateTable
            roleLabel={`${roleLabel} - CS PG2`}
            roleKey={normalizedRole}
            rates={rolePg2Rates}
            loading={loadingPg2Rates}
            onRefresh={fetchRolePg2Rates}
            onSaveRate={async (ruleId, t0, t1) => {
              await handleSaveHierarchyRate("pg2", normalizedRole, ruleId, t0, t1);
              await fetchRolePg2Rates();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active CS PG2 payment gateway card processing charges." : "Configure CS PG2 card rates offered to your downline network."}
          />
        </ServiceRateDropdown>

        {/* 2. Payout AB Transfer Rates Dropdown */}
        <ServiceRateDropdown
          title="Payout AB Transfer Rates"
          subtitle="Your active Payout AB (AbheePay) transfer charges."
          badgeText={`${rolePayoutSlabs.length} Slab(s)`}
          icon={<ServiceLogo serviceKey="payout" className="w-8 h-8" />}
          isOpen={Boolean(openServices.payout)}
          onToggle={() => toggleService("payout")}
        >
          <HierarchicalSlabRateTable
            serviceLabel="Payout AB Transfer"
            roleLabel={`${roleLabel} - Payout AB`}
            roleKey={normalizedRole}
            slabs={rolePayoutSlabs}
            loading={loadingPayoutSlabs}
            onRefresh={fetchRolePayoutSlabs}
            onSaveSlab={async (slabId, val) => {
              await handleSaveHierarchyPayoutRange(normalizedRole, slabId, val, "payout_ab");
              await fetchRolePayoutSlabs();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active IMPS/NEFT payout transfer charges." : "Configure payout transfer fees for your downline network."}
          />
        </ServiceRateDropdown>

        {/* 2b. Payout QR Transfer Rates Dropdown */}
        <ServiceRateDropdown
          title="Payout QR Transfer Rates"
          subtitle="Your active Payout QR (Instant Bank Payout) transfer charges."
          badgeText={`${rolePayoutQrSlabs.length} Slab(s)`}
          icon={<ServiceLogo serviceKey="payout_qr" className="w-8 h-8" />}
          isOpen={Boolean(openServices.payout_qr)}
          onToggle={() => toggleService("payout_qr")}
        >
          <HierarchicalSlabRateTable
            serviceLabel="Payout QR Transfer"
            roleLabel={`${roleLabel} - Payout QR`}
            roleKey={normalizedRole}
            slabs={rolePayoutQrSlabs}
            loading={loadingPayoutSlabs}
            onRefresh={fetchRolePayoutSlabs}
            onSaveSlab={async (slabId, val) => {
              await handleSaveHierarchyPayoutRange(normalizedRole, slabId, val, "payout_qr");
              await fetchRolePayoutSlabs();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active Payout QR transfer charges." : "Configure Payout QR transfer fees for your downline network."}
          />
        </ServiceRateDropdown>

        {/* 3. UPI QR Collection Rates Dropdown */}
        <ServiceRateDropdown
          title="UPI QR Collection Rates"
          subtitle="Your active UPI QR collection charges."
          badgeText={`${roleQrSlabs.length} Slab(s)`}
          icon={<ServiceLogo serviceKey="upi_qr" className="w-8 h-8" />}
          isOpen={Boolean(openServices.qr)}
          onToggle={() => toggleService("qr")}
        >
          <HierarchicalSlabRateTable
            serviceLabel="UPI QR Collection"
            roleLabel={roleLabel}
            roleKey={normalizedRole}
            slabs={roleQrSlabs}
            loading={loadingQrSlabs}
            onRefresh={fetchRoleQrSlabs}
            onSaveSlab={async (slabId, val) => {
              await handleSaveHierarchyQrRange(normalizedRole, slabId, val);
              await fetchRoleQrSlabs();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active UPI QR collection charges." : "Configure UPI QR collection fees for your downline network."}
          />
        </ServiceRateDropdown>

        {/* 4. BBPS Bill Pay Rates Dropdown */}
        <ServiceRateDropdown
          title="BBPS QR Bill Pay Rates"
          subtitle="Your active BBPS QR credit card &amp; bill payment charges."
          badgeText={`${roleBbpsSlabs.length} Slab(s)`}
          icon={<ServiceLogo serviceKey="bbps" className="w-8 h-8" />}
          isOpen={Boolean(openServices.bbps)}
          onToggle={() => toggleService("bbps")}
        >
          <HierarchicalSlabRateTable
            serviceLabel="BBPS QR Bill Pay"
            roleLabel={roleLabel}
            roleKey={normalizedRole}
            slabs={roleBbpsSlabs}
            loading={loadingBbpsSlabs}
            onRefresh={fetchRoleBbpsSlabs}
            onSaveSlab={async (slabId, val) => {
              await handleSaveHierarchyBbpsRange(normalizedRole, slabId, val);
              await fetchRoleBbpsSlabs();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active BBPS fee charges." : "Configure BBPS QR bill pay fees for your downline network."}
          />
        </ServiceRateDropdown>

        {/* 4b. BBPS AB Bill Pay Rates Dropdown */}
        <ServiceRateDropdown
          title="BBPS AB Bill Pay Rates"
          subtitle="Your active BBPS AB credit card bill payment charges."
          badgeText={`${roleBbpsAbSlabs.length} Slab(s)`}
          icon={<ServiceLogo serviceKey="bbps_ab" className="w-8 h-8" />}
          isOpen={Boolean(openServices.bbps_ab)}
          onToggle={() => toggleService("bbps_ab")}
        >
          <HierarchicalSlabRateTable
            serviceLabel="BBPS AB Bill Pay"
            roleLabel={roleLabel}
            roleKey={normalizedRole}
            slabs={roleBbpsAbSlabs}
            loading={loadingBbpsAbSlabs}
            onRefresh={fetchRoleBbpsAbSlabs}
            onSaveSlab={async (slabId, val) => {
              await handleSaveHierarchyBbpsAbRange(normalizedRole, slabId, val);
              await fetchRoleBbpsAbSlabs();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active BBPS AB fee charges." : "Configure BBPS AB bill pay fees for your downline network."}
          />
        </ServiceRateDropdown>

        {/* 5. Credit Card Bill Pay Rates Dropdown */}
        <ServiceRateDropdown
          title="Credit Card Bill Pay Rates"
          subtitle="Your active direct CC bill payment charges."
          badgeText={`${roleCcBillSlabs.length} Slab(s)`}
          icon={<ServiceLogo serviceKey="cc_bill_pay" className="w-8 h-8" />}
          isOpen={Boolean(openServices.ccbill)}
          onToggle={() => toggleService("ccbill")}
        >
          <HierarchicalSlabRateTable
            serviceLabel="CC Bill Pay"
            roleLabel={roleLabel}
            roleKey={normalizedRole}
            slabs={roleCcBillSlabs}
            loading={loadingCcBillSlabs}
            onRefresh={fetchRoleCcBillSlabs}
            onSaveSlab={async (slabId, val) => {
              await handleSaveHierarchyCcBillRange(normalizedRole, slabId, val);
              await fetchRoleCcBillSlabs();
            }}
            readOnly={normalizedRole === "retailer"}
            headerDescription={normalizedRole === "retailer" ? "Your active CC Bill Pay charges." : "Configure CC Bill Pay fees for your downline network."}
          />
        </ServiceRateDropdown>
      </div>
    </div>
  );
}
