import { apiFetch } from "@/services/api";

export type PgGatewayKey = "pg1" | "pg2" | "pos";
export type SlabServiceKey = "qr" | "payout" | "bbps" | "bbps_ab" | "ccbill";

export const RATE_UPDATED_EVENT = "PramanPay_rates_updated";

export function notifyRatesUpdated(scope: string) {
  window.dispatchEvent(new CustomEvent(RATE_UPDATED_EVENT, { detail: { scope, at: Date.now() } }));
}

export interface ServiceRateMeta {
  serviceKey: string;
  label: string;
  rateSettingPath: string;
  tabKey: string;
  gateway?: PgGatewayKey;
  description: string;
}

export const SERVICE_RATE_META: Record<string, ServiceRateMeta> = {
  pos: {
    serviceKey: "pos",
    label: "POS (Point of Sale)",
    rateSettingPath: "/dashboard/rate-setting?tab=pos-rates&service=pos",
    tabKey: "pos-rates",
    gateway: "pos",
    description: "POS swipe machine card & UPI processing charge matrix",
  },
  pg: {
    serviceKey: "pg",
    label: "PG (CO PG1 & CS PG2)",
    rateSettingPath: "/dashboard/rate-setting?tab=default-rates&gateway=pg1&service=pg",
    tabKey: "default-rates",
    gateway: "pg1",
    description: "Payment Gateway card rates for CO PG1 and CS PG2",
  },
  co_pg1: {
    serviceKey: "co_pg1",
    label: "CO PG1",
    rateSettingPath: "/dashboard/rate-setting?tab=default-rates&gateway=pg1&service=co_pg1",
    tabKey: "default-rates",
    gateway: "pg1",
    description: "Payment Gateway 1 card processing rates",
  },
  cs_pg2: {
    serviceKey: "cs_pg2",
    label: "CS PG2",
    rateSettingPath: "/dashboard/rate-setting?tab=default-rates&gateway=pg2&service=cs_pg2",
    tabKey: "default-rates",
    gateway: "pg2",
    description: "Payment Gateway 2 card processing rates",
  },
  upi_qr: {
    serviceKey: "upi_qr",
    label: "UPI QR Collection",
    rateSettingPath: "/dashboard/rate-setting?tab=qr-ranges&service=upi_qr",
    tabKey: "qr-ranges",
    description: "Dynamic UPI QR wallet load fee slabs",
  },
  qr: {
    serviceKey: "qr",
    label: "DB QR Collection",
    rateSettingPath: "/dashboard/rate-setting?tab=qr-ranges&service=upi_qr",
    tabKey: "qr-ranges",
    description: "DB QR (DBDK & multi-company) wallet load fee slabs",
  },
  payout: {
    serviceKey: "payout",
    label: "Payout AB Transfer",
    rateSettingPath: "/dashboard/rate-setting?tab=payout-ranges&service=payout",
    tabKey: "payout-ranges",
    description: "IMPS/NEFT/RTGS payout AB transfer charge slabs",
  },
  payout_qr: {
    serviceKey: "payout_qr",
    label: "Payout QR Transfer",
    rateSettingPath: "/dashboard/rate-setting?tab=payout-qr-ranges&service=payout_qr",
    tabKey: "payout-qr-ranges",
    description: "IMPS/NEFT/RTGS payout QR transfer charge slabs",
  },
  bbps: {
    serviceKey: "bbps",
    label: "BBPS QR Bill Pay",
    rateSettingPath: "/dashboard/rate-setting?tab=bbps-rates&service=bbps",
    tabKey: "bbps-rates",
    description: "BBPS QR Bharat BillPay & utility bill surcharge slabs",
  },
  bbps_ab: {
    serviceKey: "bbps_ab",
    label: "BBPS AB Bill Pay",
    rateSettingPath: "/dashboard/rate-setting?tab=bbps-ab-rates&service=bbps_ab",
    tabKey: "bbps-ab-rates",
    description: "BBPS AB AbheePay credit card bill payment slabs",
  },
  cc_bill_pay: {
    serviceKey: "cc_bill_pay",
    label: "Credit Card Bill Pay",
    rateSettingPath: "/dashboard/rate-setting?tab=cc-bill-rates&service=cc_bill_pay",
    tabKey: "cc-bill-rates",
    description: "Direct Credit Card bill payment fee slabs",
  },
};

export function getRateSettingPathForService(serviceKey: string, gateway?: PgGatewayKey): string {
  const norm = String(serviceKey || "").toLowerCase().replace(/-/g, "_");
  if (gateway === "pos" || norm === "pos") return SERVICE_RATE_META.pos.rateSettingPath;
  if (gateway === "pg2") return SERVICE_RATE_META.cs_pg2.rateSettingPath;
  if (gateway === "pg1") return SERVICE_RATE_META.co_pg1.rateSettingPath;
  if (SERVICE_RATE_META[norm]) return SERVICE_RATE_META[norm].rateSettingPath;
  return `/dashboard/rate-setting?tab=pos-rates&service=${encodeURIComponent(norm)}`;
}

// ─── PG Gateway APIs (CO PG1 & CS PG2) ───────────────────────────────────────
export async function fetchPgGatewayCardRates(gateway: PgGatewayKey) {
  return apiFetch(`/client/pg/card-rates?gateway=${gateway}`);
}

export async function savePgGatewayCardRates(gateway: PgGatewayKey, rates: any[]) {
  const res = await apiFetch("/client/pg/card-rates", {
    method: "POST",
    body: JSON.stringify({ gateway, rates }),
  });
  if (res?.success) notifyRatesUpdated(`pg:${gateway}`);
  return res;
}

export async function fetchAllPgGatewayHierarchyRates(gateway: PgGatewayKey) {
  return apiFetch(`/client/pg/all-hierarchy-rates?gateway=${gateway}`);
}

export async function savePgGatewayHierarchyRate(
  gateway: PgGatewayKey,
  role: string,
  ruleId: string,
  downlineRate: number,
  downlineRateT1?: number | null
) {
  const res = await apiFetch("/client/pg/hierarchy-card-rates", {
    method: "POST",
    body: JSON.stringify({
      gateway,
      role,
      rates: [
        {
          ruleId,
          downlineRate,
          downlineRateT0: downlineRate,
          downlineRateT1: downlineRateT1 != null && !isNaN(downlineRateT1) ? downlineRateT1 : null,
        },
      ],
    }),
  });
  if (res?.success) {
    notifyRatesUpdated(`pg_hierarchy:${gateway}`);
    return res;
  }
  throw new Error(res?.message || "Failed to save downline rate");
}

// ─── Slab Service APIs (QR, Payout, BBPS, CC Bill Pay) ───────────────────────
const SLAB_ENDPOINT_MAP: Record<SlabServiceKey, { chargeRanges: string; hierarchyRanges: string; allHierarchy: string }> = {
  qr: {
    chargeRanges: "/client/qr/charge-ranges",
    hierarchyRanges: "/client/qr/hierarchy-ranges",
    allHierarchy: "/client/qr/all-hierarchy-ranges",
  },
  payout: {
    chargeRanges: "/client/payout/charge-ranges",
    hierarchyRanges: "/client/payout/hierarchy-ranges",
    allHierarchy: "/client/payout/all-hierarchy-ranges",
  },
  bbps: {
    chargeRanges: "/bbps/charge-ranges",
    hierarchyRanges: "/client/bbps/hierarchy-ranges",
    allHierarchy: "/client/bbps/all-hierarchy-ranges",
  },
  bbps_ab: {
    chargeRanges: "/client/bbps-ab/charge-ranges",
    hierarchyRanges: "/client/bbps-ab/hierarchy-ranges",
    allHierarchy: "/client/bbps-ab/all-hierarchy-ranges",
  },
  ccbill: {
    chargeRanges: "/ccbill/charge-ranges",
    hierarchyRanges: "/client/ccbill/hierarchy-ranges",
    allHierarchy: "/client/ccbill/all-hierarchy-ranges",
  },
};

export async function fetchServiceChargeRanges(service: SlabServiceKey) {
  return apiFetch(SLAB_ENDPOINT_MAP[service].chargeRanges);
}

export async function saveServiceChargeRanges(service: SlabServiceKey, ranges: any[]) {
  const res = await apiFetch(SLAB_ENDPOINT_MAP[service].chargeRanges, {
    method: "POST",
    body: JSON.stringify({ ranges }),
  });
  if (res?.success) notifyRatesUpdated(`slab:${service}`);
  return res;
}

export async function fetchAllServiceHierarchyRanges(service: SlabServiceKey) {
  return apiFetch(SLAB_ENDPOINT_MAP[service].allHierarchy);
}

export async function saveServiceHierarchyRange(
  service: SlabServiceKey,
  role: string,
  slabId: string,
  downlineRate: number
) {
  const res = await apiFetch(SLAB_ENDPOINT_MAP[service].hierarchyRanges, {
    method: "POST",
    body: JSON.stringify({ role, ranges: [{ slabId, downlineRate }] }),
  });
  if (res?.success) {
    notifyRatesUpdated(`hierarchy:${service}`);
    return res;
  }
  throw new Error(res?.message || `Failed to save downline ${service} rate`);
}

// ─── DB QR Multi-Company Rate APIs ──────────────────────────────────────────
export async function fetchQrCompanyChargeRanges(company?: string) {
  const q = company ? `?company=${encodeURIComponent(company)}` : "";
  return apiFetch(`/client/qr/charge-ranges${q}`);
}

export async function saveQrCompanyRanges(companyName: string, ranges: any[]) {
  const res = await apiFetch("/client/qr/charge-ranges", {
    method: "POST",
    body: JSON.stringify({ companyName, ranges, replaceCompanyOnly: true }),
  });
  if (res?.success) notifyRatesUpdated("qr");
  return res;
}

export async function addQrCompanyRate(data: {
  companyName: string;
  minAmount?: number;
  maxAmount?: number;
  rateType?: "FLAT_FEE" | "PERCENT";
  rateValue?: number;
  newRate?: number | null;
}) {
  const res = await apiFetch("/client/qr/add-company", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (res?.success) notifyRatesUpdated("qr");
  return res;
}

// ─── POS Rental Charges & Deduction Date ─────────────────────────────────────
export interface PosCompanyRentalRule {
  id: string;
  companyName: string;
  chargeAmount: number;
  deductionDay: number; // 1-31 (Day of month)
  billingCycle: "monthly" | "quarterly" | "yearly";
  isCustomDate: boolean;
  status: "Active" | "Inactive";
  deviceCount?: number;
  notes?: string;
  updatedAt: string;
}

export interface UserPosRentalItem {
  userId: string;
  userName: string;
  businessName?: string;
  phone: string;
  email?: string;
  role: string;
  posCount: number;
  devices: Array<{
    id: string;
    serialNumber: string;
    terminalId: string | null;
    merchantId: string | null;
    companyName: string | null;
    isActive: boolean;
    status: string;
  }>;
  companies: string[];
  perPosRent: number;
  deductionDay: number;
  isCustomRate: boolean;
  isCustomDate: boolean;
  totalRent: number; // posCount * perPosRent
  status: "Active" | "Inactive";
}

export interface PosRentalConfig {
  defaultDeductionDay: number;
  defaultChargeAmount: number;
  defaultBillingCycle: "monthly" | "quarterly" | "yearly";
  companies: PosCompanyRentalRule[];
  userRentals?: UserPosRentalItem[];
  userOverrides?: Record<string, any>;
  lastUpdated: string;
}

export async function fetchPosRentalCharges(): Promise<PosRentalConfig> {
  const res = await apiFetch("/pos/rental-charges");
  if (res?.success && res.data) {
    return res.data;
  }
  return {
    defaultDeductionDay: 5,
    defaultChargeAmount: 500,
    defaultBillingCycle: "monthly",
    companies: [],
    userRentals: [],
    lastUpdated: new Date().toISOString(),
  };
}

export async function savePosDefaultRentalRate(defaultChargeAmount: number) {
  const res = await apiFetch("/pos/rental-charges/default-rate", {
    method: "POST",
    body: JSON.stringify({ defaultChargeAmount }),
  });
  if (res?.success) {
    notifyRatesUpdated("pos:rental");
    return res;
  }
  throw new Error(res?.message || "Failed to update default rental charge");
}

export async function savePosUserRentalRate(data: {
  targetUserId: string;
  perPosRent?: number;
  deductionDay?: number;
  isCustomRate?: boolean;
  isCustomDate?: boolean;
  notes?: string;
}) {
  const res = await apiFetch("/pos/rental-charges/user-rate", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (res?.success) {
    notifyRatesUpdated("pos:rental");
    return res;
  }
  throw new Error(res?.message || "Failed to update user rental settings");
}

export async function savePosDefaultDeductionDate(defaultDeductionDay: number) {
  const res = await apiFetch("/pos/rental-charges/default-date", {
    method: "POST",
    body: JSON.stringify({ defaultDeductionDay }),
  });
  if (res?.success) {
    notifyRatesUpdated("pos:rental");
    return res;
  }
  throw new Error(res?.message || "Failed to update default deduction date");
}

export async function savePosRentalChargeRule(rule: Partial<PosCompanyRentalRule>) {
  const res = await apiFetch("/pos/rental-charges", {
    method: "POST",
    body: JSON.stringify(rule),
  });
  if (res?.success) {
    notifyRatesUpdated("pos:rental");
    return res;
  }
  throw new Error(res?.message || "Failed to save POS rental charge rule");
}

export async function getPosRentalHistory(): Promise<any[]> {
  const res = await apiFetch("/pos/rental-history");
  return Array.isArray(res?.data) ? res.data : [];
}

export async function triggerPosRentalDeductionNow(): Promise<any> {
  return apiFetch("/pos/rental-deduct-now", { method: "POST" });
}

export async function deletePosRentalChargeRule(id: string) {
  const res = await apiFetch(`/pos/rental-charges/${id}`, {
    method: "DELETE",
  });
  if (res?.success) {
    notifyRatesUpdated("pos:rental");
    return res;
  }
  throw new Error(res?.message || "Failed to delete rental charge rule");
}
