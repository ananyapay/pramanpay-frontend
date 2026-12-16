import {
  Wallet, Users, IndianRupee, Activity, ArrowUpRight, ArrowDownRight,
  TrendingUp, Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/services/api";

const formatINR = (v: number) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

export default function SuperDistributorOverview({ name }: { name: string }) {
  const { walletBalance, eWalletBalance } = useAuth();
  const [downlineUsers, setDownlineUsers] = useState<any[]>([]);
  const [fundRequests, setFundRequests] = useState<any[]>([]);
  const [stats, setStats] = useState({
    todayEarnings: 0,
    downlineCount: 0,
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [usersRes, frRes] = await Promise.all([
          apiFetch("/users").catch(() => []),
          apiFetch("/fund-requests").catch(() => []),
        ]);

        if (Array.isArray(usersRes)) {
          setDownlineUsers(usersRes);
          setStats((prev) => ({ ...prev, downlineCount: usersRes.length }));
        }
        if (Array.isArray(frRes)) {
          setFundRequests(frRes.slice(0, 5));
        }
      } catch (e) {
        console.warn("Could not load super distributor live data:", e);
      }
    };
    loadData();
  }, []);

  const statCards = [
    { title: "My Balance", value: `₹${Number(walletBalance || 0).toLocaleString("en-IN")}`, change: "Live", positive: true, icon: Wallet },
    { title: "E-wallet", value: `₹${Number(eWalletBalance || 0).toLocaleString("en-IN")}`, change: "Live", positive: true, icon: Activity },
    { title: "Today's Earning", value: `₹${Number(stats.todayEarnings || 0).toLocaleString("en-IN")}`, change: "Today", positive: true, icon: IndianRupee },
    { title: "My Downline", value: stats.downlineCount.toString(), change: "Partners", positive: true, icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Welcome, {name}!</h1>
        <p className="text-sm text-muted-foreground mt-1">Your network performance at a glance.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card) => (
          <div key={card.title} className="p-4 sm:p-5 rounded-xl bg-gradient-card border border-border hover:border-primary/30 transition-all">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <card.icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
              </div>
              <div className={`flex items-center gap-1 text-xs font-medium ${card.positive ? "text-success" : "text-destructive"}`}>
                {card.positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {card.change}
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-heading font-bold text-foreground">{card.value}</div>
            <div className="text-[11px] sm:text-xs text-muted-foreground mt-1">{card.title}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" /> Volume Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] sm:h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={[]} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sdMyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={formatINR} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => [`₹${Number(v).toLocaleString("en-IN")}`]} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="volume" name="Volume" stroke="hsl(var(--primary))" fill="url(#sdMyGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-primary" /> Commission Earned
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] sm:h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[]} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `₹${v}`} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => [`₹${Number(v).toLocaleString("en-IN")}`]} />
                  <Bar dataKey="earned" name="Commission" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-heading">Master Distributors & Downline Network</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 font-medium">Name</th>
                  <th className="text-left py-2 font-medium">Role</th>
                  <th className="text-right py-2 font-medium">Wallet Balance</th>
                </tr></thead>
                <tbody>
                  {downlineUsers.slice(0, 10).map((u: any) => (
                    <tr key={u.id || u.userId} className="border-b last:border-0">
                      <td className="py-2 font-medium text-foreground text-xs sm:text-sm">{u.fullName || u.name || "User"}</td>
                      <td className="py-2 text-xs text-muted-foreground capitalize">{(u.role || "partner").replace(/_/g, " ")}</td>
                      <td className="py-2 text-right font-mono text-foreground text-xs">₹{Number(u.walletBalance || 0).toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                  {downlineUsers.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-xs text-muted-foreground">
                        No downline partners registered yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" /> Recent Fund Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {fundRequests.map((r: any) => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                  <div>
                    <p className="text-sm font-medium text-foreground">{r.paymentReference || "Fund Request"}</p>
                    <p className="text-xs text-muted-foreground">{r.createdAt ? new Date(r.createdAt).toLocaleString("en-IN") : "Recent"}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-foreground">₹{Number(r.amount || 0).toLocaleString("en-IN")}</p>
                    <Badge variant={r.status === "pending" ? "secondary" : "default"} className="mt-1 capitalize">{r.status || "pending"}</Badge>
                  </div>
                </div>
              ))}
              {fundRequests.length === 0 && (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No fund requests submitted yet.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
