import { useState, useMemo, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { MARKETING_SERVICES } from "@/data/services";
import usePageTitle from "@/hooks/usePageTitle";
import { apiFetch } from "@/services/api";
import {
  Zap,
  Shield,
  Users,
  ArrowRight,
  ChevronRight,
  CheckCircle2,
  Link2,
  Layers,
  ChevronDown,
  TrendingUp,
  IndianRupee,
  Clock,
  Check,
  AlertCircle,
  Wallet,
  Send,
  Lock,
  ArrowUpRight,
  BarChart3,
  Activity,
  Cpu,
  Sliders,
  Smartphone,
  QrCode,
  FileText,
  Globe,
  RefreshCw,
  Server,
  HelpCircle,
  CheckCheck,
  Star,
  Building2,
  Phone,
  Mail,
  MapPin,
  Copy,
  Terminal,
  Fingerprint,
  Receipt,
  MonitorSmartphone,
  CreditCard,
  BadgeIndianRupee,
  Volume2,
} from "lucide-react";

// Real-time throughput simulation data for hero graph (24h GMV trajectory)
const liveThroughputData = [
  { time: "00:00", volume: 18.2, txns: 1240 },
  { time: "03:00", volume: 8.5, txns: 680 },
  { time: "06:00", volume: 22.4, txns: 1890 },
  { time: "09:00", volume: 64.8, txns: 4520 },
  { time: "12:00", volume: 92.1, txns: 7340 },
  { time: "15:00", volume: 84.6, txns: 6810 },
  { time: "18:00", volume: 104.2, txns: 8930 },
  { time: "21:00", volume: 76.5, txns: 5620 },
  { time: "23:59", volume: 38.9, txns: 2940 },
];

// Network volume growth data (Monthly trajectory in Crores)
const volumeGrowthData = [
  { month: "Jan", volume: 280, commission: 8.4 },
  { month: "Feb", volume: 320, commission: 9.6 },
  { month: "Mar", volume: 375, commission: 11.2 },
  { month: "Apr", volume: 410, commission: 12.3 },
  { month: "May", volume: 460, commission: 13.8 },
  { month: "Jun", volume: 520, commission: 15.6 },
  { month: "Jul", volume: 585, commission: 17.5 },
];

// Rail breakdown data (Share of GMV in Cr)
const railDistributionData = [
  { rail: "UPI & Checkout PG", volume: 215, successRate: "99.98%" },
  { rail: "Aadhaar Cashout", volume: 160, successRate: "99.85%" },
  { rail: "Rapid Disbursement", volume: 110, successRate: "99.92%" },
  { rail: "Utility Payments", volume: 65, successRate: "99.95%" },
  { rail: "Micro-ATM & POS", volume: 35, successRate: "99.78%" },
];

// Switch latency comparison (Milliseconds: lower is better)
const latencyComparisonData = [
  { rail: "UPI / Intent PG", praman: 120, industry: 680 },
  { rail: "Aadhaar Banking", praman: 380, industry: 1250 },
  { rail: "Automated Transfer", praman: 420, industry: 1400 },
  { rail: "Utility Collection", praman: 210, industry: 890 },
];

const stats = [
  { value: "₹850Cr+", label: "Cumulative Processed Volume", delta: "Rapid Scale", icon: TrendingUp },
  { value: "75,000+", label: "Empowered Merchant Outlets", delta: "Pan-India Reach", icon: Users },
  { value: "99.995%", label: "Switch Availability Rate", delta: "Fault-Tolerant", icon: Shield },
  { value: "Sub-Second", label: "Real-Time Fund Dispatch", delta: "Instant Credit", icon: Zap },
];



export default function LandingPage() {
  usePageTitle("PramanPay | Home");

  // Contact Form State
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMobile, setContactMobile] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);

  // Performance Analytics Tab
  const [analyticsTab, setAnalyticsTab] = useState<"growth" | "rails" | "latency">("growth");

  // Commission Calculator State
  const [calcVolume, setCalcVolume] = useState<number>(150000); // Daily volume ₹1.5L
  const [calcRole, setCalcRole] = useState<"retailer" | "distributor" | "super">("distributor");
  const [calcRail, setCalcRail] = useState<"aeps" | "pg" | "payout" | "bbps">("aeps");


  // Dynamic Commission Calculations
  const calculatedEarnings = useMemo(() => {
    // Slabs rate in basis points (approximate industry payout)
    let rate = 0.0035; // default 0.35%
    if (calcRail === "aeps") {
      rate = calcRole === "retailer" ? 0.0038 : calcRole === "distributor" ? 0.0018 : 0.0012;
    } else if (calcRail === "pg") {
      rate = calcRole === "retailer" ? 0.0030 : calcRole === "distributor" ? 0.0015 : 0.0009;
    } else if (calcRail === "payout") {
      rate = calcRole === "retailer" ? 0.0025 : calcRole === "distributor" ? 0.0012 : 0.0008;
    } else {
      rate = calcRole === "retailer" ? 0.0045 : calcRole === "distributor" ? 0.0020 : 0.0015;
    }

    const monthlyVolume = calcVolume * 30;
    const monthlyCommission = Math.round(monthlyVolume * rate);
    const cashbackBonus = Math.round(monthlyCommission * 0.12);
    const annualProjected = (monthlyCommission + cashbackBonus) * 12;

    return {
      monthlyVolume,
      monthlyCommission,
      cashbackBonus,
      annualProjected,
    };
  }, [calcVolume, calcRole, calcRail]);


  async function submitContact(e: FormEvent) {
    e.preventDefault();
    if (contactSending) return;

    setContactError(null);
    setContactSuccess(null);
    setContactSending(true);
    try {
      await apiFetch("/public/contact", {
        method: "POST",
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          mobile: contactMobile,
          message: contactMessage,
        }),
      });
      setContactSuccess("Your business inquiry has been recorded successfully. Our team will connect with you shortly.");
      setContactName("");
      setContactEmail("");
      setContactMobile("");
      setContactMessage("");
    } catch (err: any) {
      setContactError(err?.message || "Unable to dispatch request at this moment. Kindly try again.");
    } finally {
      setContactSending(false);
    }
  }

  return (
    <div id="top" className="min-h-screen bg-background text-foreground">
      {/* ========================================================= */}
      {/* NAVBAR (KEPT EXACTLY AS IT IS)                            */}
      {/* ========================================================= */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-primary border-b border-primary/20 shadow-lg">
        <div className="container mx-auto flex items-center justify-between h-16 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/pramanpay-logo.png" alt="PramanPay Logo" className="h-9 w-9 object-contain rounded-lg drop-shadow" />
            <span className="font-extrabold text-2xl tracking-tight text-black">PramanPay</span>
          </Link>
          <div className="hidden md:flex items-center gap-8">
            <a href="#stats" className="text-sm font-bold text-black hover:opacity-80 transition-opacity">About Us</a>
            
            {/* Services Mega Menu */}
            <div className="group relative">
              <button className="flex items-center gap-1 text-sm font-bold text-black hover:opacity-80 transition-opacity h-16">
                Services <ChevronDown className="w-4 h-4 transition-transform group-hover:rotate-180" />
              </button>
              
              <div className="absolute top-full left-1/2 -translate-x-1/2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
                <div className="w-[800px] max-h-[80vh] overflow-y-auto bg-card border border-border rounded-xl shadow-elevated p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
                  {MARKETING_SERVICES.map((svc) => (
                    <Link key={svc.key} to="/login" className="flex items-start gap-3 hover:bg-secondary/50 p-2 rounded-lg transition-colors group/item">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover/item:bg-primary group-hover/item:text-primary-foreground transition-colors">
                        <svc.icon className="w-5 h-5 text-primary group-hover/item:text-white transition-colors" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-foreground group-hover/item:text-primary transition-colors">{svc.title}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{svc.description}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <Link to="/blogs" className="text-sm font-bold text-black hover:opacity-80 transition-opacity">Blogs</Link>
            <a href="#contact" className="text-sm font-bold text-black hover:opacity-80 transition-opacity">Contact Us</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login">
              <Button className="bg-black text-white hover:bg-black/80 font-bold" size="sm">Login</Button>
            </Link>
            <Button asChild variant="hero" size="sm">
              <a href="#contact">Get Started</a>
            </Button>
          </div>
        </div>
      </nav>

      {/* ========================================================= */}
      {/* HERO SECTION WITH LIVE REAL-TIME TELEMETRY GRAPH          */}
      {/* ========================================================= */}
      <section className="relative pt-28 pb-20 lg:pt-36 lg:pb-28 overflow-hidden bg-background">
        <div className="container mx-auto px-4 relative z-10">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Column: Core Value Proposition */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-extrabold leading-[1.12] tracking-tight text-foreground">
                Accelerate Business Expansion with{" "}
                <span className="text-primary font-bold">
                  High-Velocity Disbursal & Checkout
                </span>{" "}
                Architecture
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl mx-auto lg:mx-0">
                A developer-centric transaction network unifying Aadhaar biometric withdrawals, dynamic QR payment processing, automated enterprise disbursements, recurring utility clearances, and handheld POS. Built upon a high-integrity dual-ledger providing instant liquidity reconciliation.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <Link to="/login" className="w-full sm:w-auto">
                  <Button variant="hero" size="lg" className="w-full text-base font-bold px-8 h-12 shadow-sm hover:scale-[1.01] transition-transform">
                    Activate Merchant Portal
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
                <a href="#calculator" className="w-full sm:w-auto">
                  <Button variant="outline" size="lg" className="w-full text-base font-medium px-6 h-12 border-border/80 bg-card/60 hover:bg-card">
                    <Sliders className="w-4 h-4 mr-2 text-primary" />
                    Simulate Yield & Margins
                  </Button>
                </a>
              </div>

              {/* Trust Badges Strip */}
              <div className="pt-6 border-t border-border/60 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground">Military-Grade End-to-End Encryption</span>
                </div>
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground">Sub-Second Automated Routing</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-purple-400 shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground">Multi-Factor Hardware-Bound Auth</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-xs font-medium text-muted-foreground">Fully Compliant Regulatory Standards</span>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Live Switch Monitor (With Area Graph) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-border/80 bg-gradient-card p-5 sm:p-6 shadow-elevated backdrop-blur-xl relative overflow-hidden">
                <div className="flex items-center justify-between pb-4 border-b border-border/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                    <div>
                      <div className="font-heading font-bold text-sm tracking-wide">Autonomous Switchboard Monitor</div>
                      <div className="text-[11px] text-muted-foreground">Data Center Zone: In-West-02</div>
                    </div>
                  </div>
                  <Badge variant="outline" className="border-emerald-500/40 text-emerald-400 bg-emerald-500/10 text-xs">
                    Operational · Optimal
                  </Badge>
                </div>

                {/* Key Metrics Mini Grid */}
                <div className="grid grid-cols-3 gap-2.5 py-4">
                  <div className="bg-secondary/40 p-2.5 rounded-lg border border-border/40">
                    <div className="text-[11px] text-muted-foreground">Daily Run-Rate</div>
                    <div className="text-base font-bold font-heading text-primary">₹24.6 Cr</div>
                  </div>
                  <div className="bg-secondary/40 p-2.5 rounded-lg border border-border/40">
                    <div className="text-[11px] text-muted-foreground">Engine Latency</div>
                    <div className="text-base font-bold font-heading text-cyan-400">94 ms</div>
                  </div>
                  <div className="bg-secondary/40 p-2.5 rounded-lg border border-border/40">
                    <div className="text-[11px] text-muted-foreground">Approval Ratio</div>
                    <div className="text-base font-bold font-heading text-emerald-400">99.97%</div>
                  </div>
                </div>

                {/* Recharts Live Chart */}
                <div className="mt-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                    <span className="flex items-center gap-1 font-medium">
                      <Activity className="w-3.5 h-3.5 text-primary" /> Velocity Surge Tracker (Lakhs INR)
                    </span>
                    <span className="text-[11px] text-emerald-400 font-mono">Surge Spike Detected</span>
                  </div>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={liveThroughputData}>
                        <defs>
                          <linearGradient id="heroGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                        <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} />
                        <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} width={28} />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              return (
                                <div className="rounded-lg bg-popover/90 border border-border p-2 text-xs shadow-md backdrop-blur">
                                  <div className="font-semibold text-foreground">{payload[0].payload.time}</div>
                                  <div className="text-primary font-mono font-bold">₹{payload[0].value}L Volume</div>
                                  <div className="text-muted-foreground text-[10px]">{payload[0].payload.txns} Txns</div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="volume"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill="url(#heroGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Live Activity Feed */}
                <div className="mt-3 pt-3 border-t border-border/50 space-y-1.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      Biometric Cashout: ₹10,000 · HDFC Core
                    </span>
                    <span className="text-emerald-400 text-[10px]">0.6s</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      Payment Gateway QR: ₹4,800 · Smart Intent
                    </span>
                    <span className="text-cyan-400 text-[10px]">0.3s</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* STATS BAR (Targeted by #stats in Navbar)                  */}
      {/* ========================================================= */}
      <section id="stats" className="py-12 bg-secondary/30 border-y border-border/60 scroll-mt-20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-6xl mx-auto">
            {stats.map((s) => (
              <div key={s.label} className="p-6 rounded-2xl bg-card border border-border/70 shadow-sm relative group hover:border-primary/50 transition-all duration-300">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <s.icon className="w-5 h-5" />
                  </div>
                  <Badge variant="secondary" className="text-[11px] font-mono text-emerald-400 border border-emerald-500/20">
                    {s.delta}
                  </Badge>
                </div>
                <div className="text-3xl sm:text-4xl font-heading font-extrabold text-foreground tracking-tight">
                  {s.value}
                </div>
                <div className="text-xs sm:text-sm text-muted-foreground mt-1 font-medium">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* INTERACTIVE PERFORMANCE ANALYTICS SECTION (CHARTS)        */}
      {/* ========================================================= */}
      <section className="py-24 bg-background relative overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-14">
            <Badge variant="outline" className="border-primary/40 text-primary mb-3">
              <BarChart3 className="w-3.5 h-3.5 mr-1" />
              Network Analytics & Observability
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-heading font-bold text-foreground">
              Built for <span className="text-primary">Uncompromising Reliability</span> & Elastic Scale
            </h2>
            <p className="text-muted-foreground mt-3 text-base">
              Continuous telemetry streaming real-time switch health, channel distribution diversity, and execution latency profiles.
            </p>

            {/* View Switcher Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-secondary/80 border border-border mt-8">
              <button
                onClick={() => setAnalyticsTab("growth")}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  analyticsTab === "growth" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Growth Momentum
              </button>
              <button
                onClick={() => setAnalyticsTab("rails")}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  analyticsTab === "rails" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Product Composition
              </button>
              <button
                onClick={() => setAnalyticsTab("latency")}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  analyticsTab === "latency" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Response Benchmarks
              </button>
            </div>
          </div>

          <div className="max-w-5xl mx-auto rounded-2xl border border-border bg-gradient-card p-6 sm:p-8 shadow-elevated">
            {analyticsTab === "growth" && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-border/60 gap-4">
                  <div>
                    <h3 className="text-lg font-bold font-heading">Monthly Processed Turnover (₹ in Crores)</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Consolidated transaction volume across merchant networks and digital touchpoints</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="flex items-center gap-1.5 text-primary">
                      <span className="w-3 h-3 rounded-full bg-primary" /> Gross Processed Value (Cr)
                    </span>
                    <span className="flex items-center gap-1.5 text-cyan-400">
                      <span className="w-3 h-3 rounded-full bg-cyan-400" /> Partner Earnings Disbursed (Cr)
                    </span>
                  </div>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={volumeGrowthData}>
                      <defs>
                        <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
                      <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} unit="Cr" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="rounded-xl bg-card border border-border p-3 text-xs shadow-lg">
                                <div className="font-bold text-foreground mb-1">{payload[0].payload.month} 2026</div>
                                <div className="text-primary font-bold">₹{payload[0].value} Cr GMV</div>
                                <div className="text-cyan-400 font-bold">₹{payload[0].payload.commission} Cr Commission</div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Area type="monotone" dataKey="volume" stroke="hsl(var(--primary))" strokeWidth={3} fill="url(#volGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {analyticsTab === "rails" && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-border/60 gap-4">
                  <div>
                    <h3 className="text-lg font-bold font-heading">Product-Wise Volume Distribution</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Transactional split across digital and cashout financial solutions</p>
                  </div>
                  <Badge variant="outline" className="border-emerald-500/30 text-emerald-400 text-xs">
                    Peak Consistency: 99.94%
                  </Badge>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={railDistributionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
                      <XAxis dataKey="rail" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} unit="Cr" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="rounded-xl bg-card border border-border p-3 text-xs shadow-lg">
                                <div className="font-bold text-foreground mb-1">{payload[0].payload.rail}</div>
                                <div className="text-primary font-bold">₹{payload[0].value} Cr Volume</div>
                                <div className="text-emerald-400 font-bold">Success Rate: {payload[0].payload.successRate}</div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="volume" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {analyticsTab === "latency" && (
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 mb-6 border-b border-border/60 gap-4">
                  <div>
                    <h3 className="text-lg font-bold font-heading">Turnaround Duration: PramanPay Engine vs Standard Switches</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Round-trip packet resolution speed in milliseconds (lower duration ensures zero dropped carts)</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <span className="w-3 h-3 rounded-full bg-emerald-400" /> PramanPay Switchboard
                    </span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <span className="w-3 h-3 rounded-full bg-muted-foreground" /> Conventional Switches
                    </span>
                  </div>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={latencyComparisonData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
                      <XAxis dataKey="rail" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                      <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} unit="ms" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="rounded-xl bg-card border border-border p-3 text-xs shadow-lg">
                                <div className="font-bold text-foreground mb-1">{payload[0].payload.rail}</div>
                                <div className="text-emerald-400 font-bold">PramanPay: {payload[0].value} ms</div>
                                <div className="text-muted-foreground">Conventional Avg: {payload[0].payload.industry} ms</div>
                              </div>
                            );
                          }
                           return null;
                        }}
                      />
                      <Bar dataKey="praman" fill="#10b981" radius={[6, 6, 0, 0]} name="PramanPay" />
                      <Bar dataKey="industry" fill="hsl(var(--muted-foreground))" opacity={0.4} radius={[6, 6, 0, 0]} name="Industry Avg" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* INTERACTIVE EARNINGS & COMMISSION CALCULATOR               */}
      {/* ========================================================= */}
      <section id="calculator" className="py-20 bg-secondary/20 border-y border-border/60 scroll-mt-24">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <Badge variant="outline" className="border-primary/40 text-primary mb-3">
              <Sliders className="w-3.5 h-3.5 mr-1" />
              Revenue & Margin Projector
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-heading font-bold text-foreground">
              Forecast Your <span className="text-primary">Sustainable Business Yield</span>
            </h2>
            <p className="text-muted-foreground mt-3 text-base">
              Adjust your operational tier and projected throughput to simulate immediate commissions and dual-ledger incentives.
            </p>
          </div>

          <div className="max-w-4xl mx-auto rounded-3xl border border-border bg-card p-6 sm:p-10 shadow-elevated">
            <div className="grid md:grid-cols-12 gap-8 items-center">
              
              {/* Controls Column */}
              <div className="md:col-span-7 space-y-6">
                {/* Role Selector */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2.5">
                    Operating Distribution Level
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: "retailer", label: "Retail Merchant" },
                      { key: "distributor", label: "Channel Partner" },
                      { key: "super", label: "Master Franchise" },
                    ].map((r) => (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => setCalcRole(r.key as any)}
                        className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                          calcRole === r.key
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-secondary/60 border-border text-foreground hover:bg-secondary"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Primary Service Rail */}
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2.5">
                    Primary Operational Product
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { key: "aeps", label: "Cashout (AEPS)" },
                      { key: "pg", label: "Direct PG" },
                      { key: "payout", label: "Direct Settlement" },
                      { key: "bbps", label: "Utility BBPS" },
                    ].map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setCalcRail(s.key as any)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-medium border text-center transition-all ${
                          calcRail === s.key
                            ? "bg-primary/10 border-primary text-primary font-bold"
                            : "bg-secondary/40 border-border text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Volume Slider */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Average Daily Outflow / Inflow
                    </label>
                    <span className="text-lg font-bold font-mono text-primary">
                      ₹{calcVolume.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <Slider
                    value={[calcVolume]}
                    min={20000}
                    max={1000000}
                    step={10000}
                    onValueChange={(val) => setCalcVolume(val[0])}
                    className="py-4"
                  />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                    <span>Base: ₹20,000 / day</span>
                    <span>Peak: ₹10,00,000 / day</span>
                  </div>
                </div>
              </div>

              {/* Output Display Column */}
              <div className="md:col-span-5 bg-muted/40 p-6 rounded-2xl border border-border text-center space-y-5">
                <div>
                  <div className="text-xs uppercase font-semibold tracking-wider text-muted-foreground">
                    Anticipated Monthly Net Gain
                  </div>
                  <div className="text-4xl font-extrabold font-heading text-primary mt-1.5">
                    ₹{calculatedEarnings.monthlyCommission.toLocaleString("en-IN")}
                  </div>
                  <div className="text-xs text-emerald-400 font-mono mt-1">
                    +₹{calculatedEarnings.cashbackBonus.toLocaleString("en-IN")} Tier Retention Incentive
                  </div>
                </div>

                <div className="pt-4 border-t border-border/60 space-y-2 text-xs text-left">
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Estimated 30-Day Volume</span>
                    <span className="font-mono font-medium">₹{(calculatedEarnings.monthlyVolume / 100000).toFixed(1)} Lakhs</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Annualized Potential Gain</span>
                    <span className="font-mono font-bold text-foreground">₹{calculatedEarnings.annualProjected.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">Disbursement Velocity</span>
                    <span className="font-mono text-emerald-400 font-bold">Continuous Micro-Settlement</span>
                  </div>
                </div>

                <Link to="/login" className="block pt-2">
                  <Button variant="hero" className="w-full font-bold shadow-md">
                    Lock In Your Commercial Tier
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* ENTERPRISE HIERARCHY & DUAL WALLET LEDGER                 */}
      {/* ========================================================= */}
      <section id="features" className="py-24 bg-background scroll-mt-20">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto rounded-3xl border border-border bg-gradient-card p-8 sm:p-12 shadow-elevated relative overflow-hidden">
            <div className="grid lg:grid-cols-2 gap-10 items-center">
              <div>
                <Badge variant="outline" className="border-primary/40 text-primary mb-3">
                  <Shield className="w-3.5 h-3.5 mr-1" />
                  High-Integrity Financial Infrastructure
                </Badge>
                <h2 className="text-3xl font-heading font-bold text-foreground mb-4">
                  Multi-Level Partner Tree Powered by Dual-Ledger Accounting
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                  Purpose-built for sprawling distribution hierarchies. Rigorously segregates operational float funds from accrued incentive capital, mitigating settlement confusion and assuring transparent auditing.
                </p>

                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm">Two-Fold Account Architecture</div>
                      <div className="text-xs text-muted-foreground">Isolated trading liquidity pool alongside a distinct remuneration reservoir for crystal-clear book-keeping.</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm">Real-Time Cascade Settlement</div>
                      <div className="text-xs text-muted-foreground">Every customer interaction instantly pushes exact override splits up the entire managerial hierarchy without delay.</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm">Hardware-Bound T-PIN Security</div>
                      <div className="text-xs text-muted-foreground">Cryptographically verified transaction PIN mandates strict authorization prior to any outbound balance transfer.</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hierarchy Diagram Card */}
              <div className="bg-card/70 border border-border/80 rounded-2xl p-6 shadow-sm space-y-3 font-mono text-xs">
                <div className="text-[11px] text-muted-foreground uppercase tracking-wider mb-2 font-sans font-bold">
                  Distribution Cascade Protocol
                </div>

                <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-between">
                  <span className="font-bold text-purple-400">1. Principal Master Partner</span>
                  <Badge variant="outline" className="border-purple-500/40 text-[10px]">Top-Tier Override</Badge>
                </div>
                <div className="flex justify-center">
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-between">
                  <span className="font-bold text-cyan-400">2. Regional Super Distributor</span>
                  <Badge variant="outline" className="border-cyan-500/40 text-[10px]">Zonal Margin Spread</Badge>
                </div>
                <div className="flex justify-center">
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                  <span className="font-bold text-amber-400">3. District Territory Associate</span>
                  <Badge variant="outline" className="border-amber-500/40 text-[10px]">Local Cluster Margin</Badge>
                </div>
                <div className="flex justify-center">
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                  <span className="font-bold text-emerald-400">4. Point-of-Sale Merchant</span>
                  <Badge variant="outline" className="border-emerald-500/40 text-[10px]">Counter Cash-in Margin</Badge>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* FREQUENTLY ASKED QUESTIONS (FAQ ACCORDION)                */}
      {/* ========================================================= */}
      <section className="py-20 bg-secondary/20 border-t border-border/60">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-12">
            <Badge variant="outline" className="border-primary/40 text-primary mb-3">
              <HelpCircle className="w-3.5 h-3.5 mr-1" />
              Clarifications & Knowledge Base
            </Badge>
            <h2 className="text-3xl font-heading font-bold text-foreground">
              Answers to Critical Operational Questions
            </h2>
          </div>

          <Accordion type="single" collapsible className="w-full space-y-3">
            <AccordionItem value="item-1" className="border border-border rounded-xl bg-card px-4">
              <AccordionTrigger className="text-sm font-semibold hover:no-underline">
                What is the turnaround duration for merchant settlements and outward bank disbursements?
              </AccordionTrigger>
              <AccordionContent className="text-xs text-muted-foreground leading-relaxed">
                Every settled transaction is processed in real time. Biometric cash withdrawals credit your operating balance instantly, while automated IMPS and UPI disbursements reach external bank accounts in under two seconds around the clock, even on non-banking days.
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="item-2" className="border border-border rounded-xl bg-card px-4">
              <AccordionTrigger className="text-sm font-semibold hover:no-underline">
                How do businesses integrate and initialize the checkout gateway?
              </AccordionTrigger>
              <AccordionContent className="text-xs text-muted-foreground leading-relaxed">
                We offer a clean REST architecture accessible via simple HTTP POST calls. Your platform receives responsive checkout URLs providing UPI Intent, Dynamic QR, Netbanking, and RuPay/Visa rails alongside instant cryptographically signed webhooks.
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="item-3" className="border border-border rounded-xl bg-card px-4">
              <AccordionTrigger className="text-sm font-semibold hover:no-underline">
                Which biometric fingerprint devices and POS terminals are supported?
              </AccordionTrigger>
              <AccordionContent className="text-xs text-muted-foreground leading-relaxed">
                The network seamlessly pairs with all certified UIDAI RD Service hardware (including Mantra MFS100, Morpho 1300 E3, Startek FM220, and SecuGen) alongside wireless micro-ATM readers supporting EMV chip cards.
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="item-4" className="border border-border rounded-xl bg-card px-4">
              <AccordionTrigger className="text-sm font-semibold hover:no-underline">
                What is the protocol to register as an authorized District or Master Partner?
              </AccordionTrigger>
              <AccordionContent className="text-xs text-muted-foreground leading-relaxed">
                Prospective partners can apply directly by providing identity documents (Aadhaar and PAN) through our digital onboarding interface. Commercial slab agreements and partner logins are typically reviewed and activated within 30 to 45 minutes.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </section>

      {/* ========================================================= */}
      {/* CONTACT SECTION (Targeted by #contact in Navbar)          */}
      {/* ========================================================= */}
      <section id="contact" className="py-20 bg-background scroll-mt-24 border-t border-border/60">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto">
            <div className="max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-heading font-bold text-foreground">
                Get in Touch with <span className="text-primary">Our Specialists</span>
              </h2>
              <p className="text-muted-foreground mt-3 text-base">
                Discuss custom commercial agreements, white-label requirements, or developer API sandboxes with our technical leadership.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-2 items-start">
              {/* Left quick details */}
              <div className="rounded-2xl border border-border bg-gradient-card p-6 shadow-elevated space-y-5">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <Phone className="w-3.5 h-3.5 text-primary" /> Direct Helpdesk Line
                  </div>
                  <a className="text-foreground font-bold mt-1.5 inline-block hover:underline font-mono text-base" href="tel:+9118001234567">
                    +91 1800 123 4567 (Toll-Free)
                  </a>
                  <div className="text-xs text-muted-foreground mt-0.5">Operational Monday through Saturday from 9:00 AM to 8:00 PM IST</div>
                </div>

                <div className="h-px bg-border" />

                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <Mail className="w-3.5 h-3.5 text-primary" /> Electronic Support Desk
                  </div>
                  <a className="text-foreground font-bold mt-1.5 inline-block hover:underline font-mono text-base" href="mailto:support@pramanpay.tech">
                    support@pramanpay.tech
                  </a>
                  <div className="text-xs text-muted-foreground mt-0.5">Committed technical SLA response within 120 minutes</div>
                </div>

                <div className="h-px bg-border" />

                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <MapPin className="w-3.5 h-3.5 text-primary" /> Registered Corporate Office
                  </div>
                  <div className="text-foreground font-medium mt-1.5 leading-relaxed text-sm">
                    PramanPay Fintech Tower, Cyber City,<br />
                    Phase 2, Sector 44, Gurugram,<br />
                    Haryana - 122002, India
                  </div>
                </div>
              </div>

              {/* Right functional form */}
              <div className="rounded-2xl border border-border bg-gradient-card p-6 shadow-elevated">
                <div className="text-sm font-bold text-foreground">Initiate a Business Inquiry</div>
                <p className="text-xs text-muted-foreground mt-1 mb-4">Fill out your requirements below to receive a personalized commission structure from our sales team.</p>
                
                <form onSubmit={submitContact} className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Input
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="Your Full Legal Name"
                        required
                        className="bg-background/80"
                      />
                    </div>
                    <div>
                      <Input
                        value={contactMobile}
                        onChange={(e) => setContactMobile(e.target.value)}
                        placeholder="10-Digit Mobile Number"
                        inputMode="tel"
                        required
                        className="bg-background/80"
                      />
                    </div>
                  </div>
                  <Input
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Official Business Email"
                    type="email"
                    required
                    className="bg-background/80"
                  />
                  <Textarea
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="Outline your operational state, existing retail agent network, or projected daily transaction throughput..."
                    required
                    rows={4}
                    className="bg-background/80"
                  />
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <Button type="submit" variant="hero" size="sm" disabled={contactSending} className="font-bold px-6">
                      {contactSending ? "Dispatching..." : "Send Business Proposal"}
                    </Button>
                    <div className="text-[11px] text-muted-foreground">Directly delivered to institutional partnerships team</div>
                  </div>

                  {contactError && (
                    <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {contactError}
                    </div>
                  )}
                  {contactSuccess && (
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {contactSuccess}
                    </div>
                  )}
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* FOOTER (KEPT EXACTLY AS IT IS)                            */}
      {/* ========================================================= */}
      <footer className="bg-slate-900 text-slate-100 font-bold">
        <div className="container mx-auto px-4 py-16">
          <div className="grid gap-10 lg:grid-cols-3 items-start">
            <div>
              <div className="flex items-center gap-3">
                <img src="/pramanpay-logo.png" alt="PramanPay Logo" className="h-10 w-10 object-contain rounded-xl bg-white/10 p-1" />
                <span className="font-extrabold text-2xl tracking-tight text-white">PramanPay</span>
              </div>
              <p className="mt-5 text-sm text-slate-300 leading-relaxed max-w-sm">
                PramanPay delivers secure fintech, payments, and digital financial solutions.
              </p>
              <Link to="/about" className="mt-4 inline-flex items-center text-sm font-medium text-teal-300 hover:text-teal-200">
                Read more <ChevronRight className="w-4 h-4 ml-1" />
              </Link>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-teal-300" />
                <h3 className="text-2xl font-heading font-bold">Quick link</h3>
              </div>
              <div className="mt-5 border-t border-slate-700/70">
                <a
                  href="#top"
                  className="flex items-center justify-between gap-3 py-3 border-b border-slate-700/70 text-slate-200 hover:text-white transition-colors"
                >
                  <span className="text-sm">Home</span>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </a>
                {[
                  { label: "Refund Policy", to: "/refund-policy" },
                  { label: "Privacy Policy", to: "/privacy-policy" },
                  { label: "Terms & Conditions", to: "/terms" },
                ].map((l) => (
                  <Link
                    key={l.label}
                    to={l.to}
                    className="flex items-center justify-between gap-3 py-3 border-b border-slate-700/70 text-slate-200 hover:text-white transition-colors"
                  >
                    <span className="text-sm">{l.label}</span>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-teal-300" />
                <h3 className="text-2xl font-heading font-bold">Services</h3>
              </div>
              <div className="mt-5 border-t border-slate-700/70 pt-4">
                <div className="grid grid-cols-2 gap-x-6">
                  {MARKETING_SERVICES.map((svc) => (
                    <Link
                      key={svc.key}
                      to={`/services/${svc.key}`}
                      className="py-2 text-sm text-slate-200 hover:text-white transition-colors"
                    >
                      {svc.title}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-700/70">
          <div className="container mx-auto px-4 py-6 text-center text-sm text-slate-400">
            © 2026 PramanPay. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
