export const SERVICE_ORDER_INDEX: Record<string, number> = {
  pos: 1,
  pg: 2,
  co_pg1: 2,
  cs_pg2: 3,
  upi_qr: 4,
  qr: 4,
  bbps: 5,
  bbps_ab: 6,
  cc_bill_pay: 7,
  payout: 8,
};

export function getServiceOrderRank(serviceKey?: string | null): number {
  const key = String(serviceKey || "").toLowerCase();
  return SERVICE_ORDER_INDEX[key] ?? 100;
}

export function sortServicesByPreferredOrder<T extends { serviceKey?: string; label?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const rankA = getServiceOrderRank(a.serviceKey);
    const rankB = getServiceOrderRank(b.serviceKey);
    if (rankA !== rankB) return rankA - rankB;
    return String(a.label || "").localeCompare(String(b.label || ""));
  });
}
