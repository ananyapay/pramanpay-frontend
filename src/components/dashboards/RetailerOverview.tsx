import {
  Wallet, IndianRupee, Activity, ArrowUpRight, ArrowDownRight,
  TrendingUp, Fingerprint, Send, Receipt, Smartphone, CheckCircle2, Clock, XCircle,
  Zap, CreditCard, FileText, Banknote, AlertTriangle, ShieldCheck,
  Landmark, Shield, Globe, Package, Plane, Heart, QrCode, Wifi,
  MonitorSmartphone, BadgeIndianRupee, HandCoins, Volume2, Loader2, Lock, Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/services/api";
import { resolveQrImageSrc } from "@/services/files";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { sortServicesByPreferredOrder } from "@/lib/serviceOrder";
import { ServiceLogo } from "@/components/ServiceLogo";

const PIE_COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))"];

const statusIcon = { success: <CheckCircle2 className="w-3 h-3" />, pending: <Clock className="w-3 h-3" />, failed: <XCircle className="w-3 h-3" /> };
const statusVariant = { success: "default" as const, pending: "secondary" as const, failed: "destructive" as const };

const allServices = sortServicesByPreferredOrder([
  { serviceKey: "pos", label: "POS", icon: Landmark, path: "/dashboard/pos", bg: "bg-indigo-500/10", color: "text-indigo-600" },
  { serviceKey: "co_pg1", label: "CO PG1", icon: Shield, path: "/dashboard/pg?gateway=pg1", bg: "bg-primary/10", color: "text-primary" },
  { serviceKey: "cs_pg2", label: "CS PG2", icon: Zap, path: "/dashboard/pg?gateway=pg2", bg: "bg-chart-2/10", color: "text-chart-2" },
  { serviceKey: "upi_qr", label: "UPI QR", icon: QrCode, path: "/dashboard/upi-qr", bg: "bg-primary/10", color: "text-primary" },
  { serviceKey: "bbps", label: "BBPS QR", icon: Receipt, path: "/dashboard/bbps", bg: "bg-chart-3/10", color: "text-chart-3" },
  { serviceKey: "bbps_ab", label: "BBPS AB", icon: Receipt, path: "/dashboard/bbps-ab", bg: "bg-emerald-500/10", color: "text-emerald-600" },
  { serviceKey: "cc_bill_pay", label: "CC Bill Pay", icon: BadgeIndianRupee, path: "/dashboard/cc-bill-pay", bg: "bg-chart-3/10", color: "text-chart-3" },
  { serviceKey: "payout", label: "Payout", icon: HandCoins, path: "/dashboard/payout", bg: "bg-chart-4/10", color: "text-chart-4" },
  { serviceKey: "aeps", label: "AEPS", icon: Fingerprint, path: "/dashboard/aeps", bg: "bg-primary/10", color: "text-primary" },
  { serviceKey: "recharge", label: "Recharge", icon: Smartphone, path: "/dashboard/recharge", bg: "bg-chart-4/10", color: "text-chart-4" },
  { serviceKey: "pan", label: "PAN Card", icon: FileText, path: "/dashboard/pan", bg: "bg-primary/10", color: "text-primary" },
  { serviceKey: "credit_card", label: "Credit Card", icon: CreditCard, path: "/dashboard/credit-card", bg: "bg-chart-2/10", color: "text-chart-2" },
  { serviceKey: "matm", label: "mATM", icon: MonitorSmartphone, path: "/dashboard/matm", bg: "bg-primary/10", color: "text-primary" },
  { serviceKey: "insurance", label: "Insurance", icon: Heart, path: "/dashboard/insurance", bg: "bg-chart-3/10", color: "text-chart-3" },
  { serviceKey: "loan", label: "Loan", icon: Landmark, path: "/dashboard/loan", bg: "bg-chart-4/10", color: "text-chart-4" },
  { serviceKey: "ppi_wallet", label: "PPI Wallet", icon: Wallet, path: "/dashboard/ppi-wallet", bg: "bg-primary/10", color: "text-primary" },
  { serviceKey: "sound_box", label: "SoundBox", icon: Volume2, path: "/dashboard/sound-box", bg: "bg-chart-2/10", color: "text-chart-2" },
  { serviceKey: "travel_booking", label: "Travel", icon: Plane, path: "/dashboard/travel-booking", bg: "bg-chart-3/10", color: "text-chart-3" },
  { serviceKey: "travel_package", label: "Travel Pkg", icon: Globe, path: "/dashboard/travel-package", bg: "bg-chart-4/10", color: "text-chart-4" },
  { serviceKey: "bank_account", label: "Bank A/C", icon: Landmark, path: "/dashboard/bank-account", bg: "bg-chart-3/10", color: "text-chart-3" },
]);

export default function RetailerOverview({ name }: { name: string }) {
  const { walletBalance, eWalletBalance, user } = useAuth();
  const isKycDone = user?.kyc_status === "approved" || user?.kyc_status === "verified";
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [stats, setStats] = useState({
    earningsToday: 0,
    transactionsToday: 0,
    todayCredits: 0,
    todayDebits: 0,
    recentTransactions: [] as any[],
    chartData: [] as any[],
  });
  const [activeServices, setActiveServices] = useState<any[]>([]);
  const [myQrs, setMyQrs] = useState<any[]>([]);
  const [myPosMachines, setMyPosMachines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStatsAndServices = async () => {
      try {
        const [statsData, servicesData, myInvData] = await Promise.all([
          apiFetch("/stats/retailer").catch(() => null),
          apiFetch("/users/services").catch(() => []),
          apiFetch("/inventory/my").catch(() => null),
        ]);
        if (statsData) setStats(statsData);
        if (servicesData) setActiveServices(servicesData);
        if (myInvData?.success) {
          setMyQrs(myInvData.qrs || []);
          setMyPosMachines(myInvData.posMachines || []);
        }
      } catch (err) {
        console.error("Error fetching retailer stats/services:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStatsAndServices();
  }, []);

  const fmtINR = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const statCards = [
    { title: "Main Wallet", value: fmtINR(walletBalance), change: "Live", positive: true, icon: Wallet },
    { title: "E-Wallet", value: fmtINR(eWalletBalance), change: "Live", positive: true, icon: Zap },
    { title: "Today's Earning", value: fmtINR(stats.earningsToday), change: "Today", positive: true, icon: IndianRupee },
    { title: "Transactions", value: stats.transactionsToday.toString(), change: "Today", positive: true, icon: Activity },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card) => (
          <div key={card.title} className="p-4 sm:p-5 rounded-xl bg-gradient-card border border-border hover:border-primary/30 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <card.icon className="w-5 h-5 text-primary" />
              </div>
              <Badge variant={card.positive ? "default" : "destructive"} className="text-[10px] px-1.5 h-5">
                {card.change}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground font-medium">{card.title}</p>
            <h3 className="text-lg sm:text-xl font-heading font-bold text-foreground mt-1">{card.value}</h3>
          </div>
        ))}
      </div>

      {(() => {
        const enabledKeySet = new Set(
          activeServices.map((s: any) => String(s.serviceKey || s.service_key || "").toLowerCase())
        );
        const yourServices = allServices.filter((svc) => enabledKeySet.has(svc.serviceKey));
        const servicesYouCanGet = allServices.filter((svc) => !enabledKeySet.has(svc.serviceKey));

        return (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Part 1: Your Services (Enabled for Retailer) */}
            <Card className="bg-gradient-card border-border overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base font-heading flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary" /> Your Services
                </CardTitle>
                <Badge className="bg-primary/10 text-primary border border-primary/20 text-[11px] font-semibold">
                  {yourServices.length} Active
                </Badge>
              </CardHeader>
              <CardContent className="p-4 sm:p-5">
                {loading ? (
                  <div className="flex items-center justify-center py-10 text-xs text-muted-foreground gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    Loading your services...
                  </div>
                ) : yourServices.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No active services assigned to your account yet. Request a service from &ldquo;Services You Can Get&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {yourServices.map((svc) => (
                      <button
                        key={svc.serviceKey}
                        type="button"
                        onClick={() => navigate(svc.path)}
                        className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer group text-center"
                      >
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                          <ServiceLogo serviceKey={svc.serviceKey} className="w-9 h-9" />
                        </div>
                        <span className="text-[11px] font-semibold text-foreground leading-tight">{svc.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Part 2: Services You Can Get (Not Enabled — Tap opens Support) */}
            <Card className="bg-gradient-card border-border overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base font-heading flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" /> Services You Can Get
                </CardTitle>
                <Badge variant="outline" className="text-[11px] text-muted-foreground">
                  Tap to Contact Support
                </Badge>
              </CardHeader>
              <CardContent className="p-4 sm:p-5">
                {loading ? (
                  <div className="flex items-center justify-center py-10 text-xs text-muted-foreground gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    Checking available services...
                  </div>
                ) : servicesYouCanGet.length === 0 ? (
                  <p className="text-xs text-emerald-600 font-medium text-center py-8">
                    All platform services are already enabled on your account!
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {servicesYouCanGet.map((svc) => (
                      <button
                        key={svc.serviceKey}
                        type="button"
                        onClick={() => {
                          toast({
                            title: "Connect Support to Enable Service",
                            description: `Please connect with support to get or enable ${svc.label} service.`,
                          });
                          navigate(`/dashboard/support?service=${encodeURIComponent(svc.label)}`);
                        }}
                        className="relative flex flex-col items-center gap-2 p-3 rounded-xl border border-dashed border-border hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer group text-center opacity-85 hover:opacity-100"
                      >
                        <span className="absolute top-1.5 right-1.5 text-muted-foreground group-hover:text-primary">
                          <Lock className="w-3 h-3" />
                        </span>
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center grayscale-[20%] group-hover:grayscale-0 group-hover:scale-105 transition-all">
                          <ServiceLogo serviceKey={svc.serviceKey} className="w-9 h-9" />
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground leading-tight">
                          {svc.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {/* My Assigned Inventory (Machines & UPI QRs) */}
      <Card className="bg-gradient-card border-border overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base font-heading flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" /> My Inventory (Assigned Machines &amp; QRs)
          </CardTitle>
          <Link to="/dashboard/my-inventory">
            <Button variant="ghost" size="sm" className="text-xs text-primary h-7 px-2">
              View All →
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          {loading ? (
            <div className="flex items-center justify-center py-6 text-xs text-muted-foreground gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              Loading your assigned machines &amp; QRs...
            </div>
          ) : myPosMachines.length === 0 && myQrs.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              No POS machines or UPI QR codes are assigned to your account yet.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Assigned POS Machines */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-primary" /> Assigned POS Machines ({myPosMachines.length})
                  </p>
                </div>
                {myPosMachines.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground text-center">
                    No POS machines assigned
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myPosMachines.slice(0, 4).map((m: any) => (
                      <div key={m.id} className="p-3 rounded-xl border border-border bg-card flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-bold text-foreground truncate">{m.serialNumber}</p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {[m.companyName, m.terminalId ? `TID: ${m.terminalId}` : null, m.merchantId ? `MID: ${m.merchantId}` : null]
                              .filter(Boolean)
                              .join(" • ") || "POS Machine"}
                          </p>
                        </div>
                        <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 text-[10px] shrink-0">
                          Active
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assigned UPI QRs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-primary" /> Assigned UPI QRs ({myQrs.length})
                  </p>
                </div>
                {myQrs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground text-center">
                    No UPI QRs assigned
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myQrs.slice(0, 4).map((qr: any) => (
                      <div key={qr.id} className="p-2.5 rounded-xl border border-border bg-card flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-white border border-border p-1 shrink-0 flex items-center justify-center">
                            <img
                              src={resolveQrImageSrc(qr.imageUrl, qr.qrId)}
                              alt={qr.label}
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
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-bold text-foreground truncate">{qr.qrId}</p>
                            <p className="text-[11px] text-muted-foreground truncate">
                              {[qr.label, qr.companyName, qr.vpa]
                                .filter(Boolean)
                                .join(" • ")
                                .replace(/SETTELMENT/gi, "SETTLEMENT")
                                .replace(/SMAIL MONEY/gi, "SMALL MONEY")}
                            </p>
                          </div>
                        </div>
                        <Link to="/dashboard/my-inventory">
                          <Button variant="outline" size="sm" className="h-7 px-2.5 text-[11px] shrink-0">
                            Open
                          </Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" /> Earnings & Volume (Last 8 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] sm:h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.chartData && stats.chartData.length > 0 ? stats.chartData : []} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="retEarnGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v}`} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => [`₹${v.toLocaleString("en-IN")}`]} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="volume" name="Volume" stroke="hsl(var(--chart-2))" fill="none" strokeWidth={2} strokeDasharray="5 5" />
                  <Area type="monotone" dataKey="earned" name="Earnings" stroke="hsl(var(--primary))" fill="url(#retEarnGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Wallet className="w-4 h-4 text-primary" /> Wallet Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "Main Wallet", value: fmtINR(walletBalance), icon: Wallet },
                { label: "E-Wallet", value: fmtINR(eWalletBalance), icon: Zap },
                { label: "Today's Credit", value: fmtINR(stats.todayCredits || 0), icon: ArrowUpRight },
                { label: "Today's Debit", value: fmtINR(stats.todayDebits || 0), icon: ArrowDownRight },
              ].map((w) => (
                <div key={w.label} className="flex items-center gap-3 p-3 rounded-lg border border-border">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <w.icon className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground">{w.label}</p>
                    <p className="text-sm font-heading font-bold text-foreground">{w.value}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link to="/dashboard/wallet">
              <Button variant="outline" size="sm" className="w-full mt-3">
                <Banknote className="w-4 h-4 mr-2" /> Add Funds
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-primary" /> Pending Tasks & Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <p className="text-center text-xs text-muted-foreground py-2 font-medium">
                {isKycDone ? "No pending tasks" : "Complete your KYC verification to unlock all features"}
              </p>
            </div>
            <div className="flex gap-2 mt-4">
              {!isKycDone && (
                <Link to="/dashboard/kyc" className="flex-1">
                  <Button variant="outline" size="sm" className="w-full">
                    <ShieldCheck className="w-4 h-4 mr-1" /> Complete KYC
                  </Button>
                </Link>
              )}
              <Link to="/dashboard/fund-requests" className="flex-1">
                <Button variant="outline" size="sm" className="w-full">
                  <Banknote className="w-4 h-4 mr-1" /> Fund Requests
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Recent Transactions
            </CardTitle>
            <Link to="/dashboard/transactions">
              <Button variant="ghost" size="sm" className="text-xs text-primary">View All →</Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-muted-foreground">
                <th className="text-left py-2 font-medium">ID</th>
                <th className="text-left py-2 font-medium">Service</th>
                <th className="text-left py-2 font-medium hidden sm:table-cell">Customer</th>
                <th className="text-right py-2 font-medium">Amount</th>
                <th className="text-right py-2 font-medium hidden sm:table-cell">Commission</th>
                <th className="text-left py-2 font-medium">Status</th>
              </tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="py-10 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" /></td></tr>
                ) : stats.recentTransactions.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-muted-foreground">No recent transactions</td></tr>
                ) : stats.recentTransactions.map((t) => {
                  const sKey = String(t.serviceType || "").toLowerCase();
                  const serviceLabel =
                    sKey === "pos" ? "POS Terminal" :
                    sKey === "pg" ? "Payment Gateway" :
                    sKey === "payout" ? "Payout Transfer" :
                    sKey === "payout_qr" ? "Payout QR" :
                    sKey === "penny_drop" ? "Penny Drop" :
                    sKey === "bbps_ab" ? "BBPS AB" :
                    sKey === "bbps" ? "BBPS QR" :
                    sKey === "cc_bill_pay" || sKey === "ccbill" ? "CC Bill Pay" :
                    sKey === "upi_qr" || sKey === "qr" ? "UPI QR" :
                    String(t.serviceType || "Service").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                  const stLower = String(t.status || "pending").toLowerCase();
                  const statusLabel = stLower.charAt(0).toUpperCase() + stLower.slice(1);
                  return (
                  <tr key={t.id} className="border-b last:border-0 hover:bg-secondary/20 transition-colors">
                    <td className="py-3 font-mono text-xs text-primary">{t.id.slice(0, 8)}…</td>
                    <td className="py-3 text-xs font-medium">{serviceLabel}</td>
                    <td className="py-3 text-muted-foreground hidden sm:table-cell text-xs">{t.customerName || "—"}</td>
                    <td className="py-3 text-right font-bold text-foreground">{fmtINR(Number(t.amount || 0))}</td>
                    <td className="py-3 text-right text-success hidden sm:table-cell text-xs">{fmtINR(Number(t.commission || 0))}</td>
                    <td className="py-3">
                      <Badge variant={statusVariant[stLower as keyof typeof statusVariant] || "secondary"} className="gap-1 text-[10px] font-bold py-0 h-5">
                        {statusIcon[stLower as keyof typeof statusIcon] || <Clock className="w-3 h-3" />}{statusLabel}
                      </Badge>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
