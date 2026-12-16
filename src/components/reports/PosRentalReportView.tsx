import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/services/api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableScrollContainer } from "@/components/ui/table-scroll-container";
import { CheckCircle2, Clock, Download, IndianRupee, Loader2, RefreshCw, XCircle } from "lucide-react";

interface RentalRow {
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  month: string;
  posCount: number;
  perPosRent: number;
  totalRent: number;
  status: "RECEIVED" | "LEFT";
  reason: string;
  reference: string;
  date: string | null;
}

interface RentalSummary {
  totalExpected: number;
  totalCount: number;
  totalMachines: number;
  totalReceived: number;
  receivedCount: number;
  totalLeft: number;
  leftCount: number;
}

export default function PosRentalReportView() {
  const defaultMonth = useMemo(() => {
    const d = new Date(Date.now() + 5.5 * 3600 * 1000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }, []);

  const [month, setMonth] = useState(defaultMonth);
  const [filter, setFilter] = useState<"all" | "RECEIVED" | "LEFT">("all");
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RentalRow[]>([]);
  const [summary, setSummary] = useState<RentalSummary>({
    totalExpected: 0,
    totalCount: 0,
    totalMachines: 0,
    totalReceived: 0,
    receivedCount: 0,
    totalLeft: 0,
    leftCount: 0,
  });

  const loadReport = async (m = month) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/pos/rental-report?month=${encodeURIComponent(m)}`);
      if (res?.success) {
        setRows(Array.isArray(res.rows) ? res.rows : []);
        if (res.summary) setSummary(res.summary);
      }
    } catch (e) {
      console.error("Failed to load POS rental report:", e);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(month);
  }, [month]);

  const filteredRows = useMemo(() => {
    if (filter === "all") return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const fmtINR = (v: number) =>
    `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const exportCsv = () => {
    const headers = ["User Name", "Email", "Phone", "Month", "Machines", "Rate/POS", "Total Rent", "Status", "Reason", "Reference", "Date"];
    const lines = [
      headers.join(","),
      ...filteredRows.map((r) =>
        [
          `"${(r.userName || "").replace(/"/g, '""')}"`,
          `"${r.userEmail || ""}"`,
          `"${r.userPhone || ""}"`,
          r.month,
          r.posCount,
          r.perPosRent,
          r.totalRent,
          r.status,
          `"${(r.reason || "").replace(/"/g, '""')}"`,
          `"${r.reference || ""}"`,
          r.date ? `"${new Date(r.date).toLocaleString("en-IN")}"` : '""',
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pos_rental_report_${month}_${filter.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* 3 Working KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`text-left rounded-2xl p-4 bg-card border transition-all shadow-xs flex items-center gap-3.5 cursor-pointer ${
            filter === "all" ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-primary/40"
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary">
            <IndianRupee className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Total POS Rent (Expected)</p>
            <p className="text-2xl font-black text-foreground">{fmtINR(summary.totalExpected)}</p>
            <p className="text-xs text-muted-foreground">
              {summary.totalCount} merchant(s) • {summary.totalMachines} machine(s)
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("RECEIVED")}
          className={`text-left rounded-2xl p-4 bg-card border transition-all shadow-xs flex items-center gap-3.5 cursor-pointer ${
            filter === "RECEIVED" ? "border-emerald-500 ring-2 ring-emerald-500/20" : "border-border hover:border-emerald-500/40"
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Rent Received</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{fmtINR(summary.totalReceived)}</p>
            <p className="text-xs text-muted-foreground">{summary.receivedCount} merchant(s) debited</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilter("LEFT")}
          className={`text-left rounded-2xl p-4 bg-card border transition-all shadow-xs flex items-center gap-3.5 cursor-pointer ${
            filter === "LEFT" ? "border-rose-500 ring-2 ring-rose-500/20" : "border-border hover:border-rose-500/40"
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center shrink-0 text-rose-600">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">Rent Left</p>
            <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{fmtINR(summary.totalLeft)}</p>
            <p className="text-xs text-muted-foreground">{summary.leftCount} merchant(s) pending/failed</p>
          </div>
        </button>
      </div>

      {/* Month Filter & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-4 rounded-xl border border-border/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Month:</span>
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="h-9 w-[160px] text-xs font-semibold"
            />
          </div>
          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg text-xs font-semibold">
            {(["all", "RECEIVED", "LEFT"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  filter === tab ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab === "all" ? `All (${rows.length})` : tab === "RECEIVED" ? `Received (${summary.receivedCount})` : `Left (${summary.leftCount})`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" className="h-8 text-xs gap-1" onClick={() => loadReport(month)}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button size="sm" className="h-8 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={exportCsv}>
            <Download className="w-3.5 h-3.5" /> Export CSV ({filteredRows.length})
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border/80 overflow-hidden shadow-sm rounded-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary" />
            <p className="text-xs">Loading POS rental report...</p>
          </div>
        ) : (
          <TableScrollContainer>
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold border-b border-border">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4 text-center">Machines</th>
                  <th className="py-3 px-4 text-right">Rate / POS</th>
                  <th className="py-3 px-4 text-right">Total Rent</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-muted-foreground">
                      No POS rental records found for {month}.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r) => (
                    <tr key={r.userId} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-foreground">{r.userName}</div>
                        <div className="text-[10px] text-muted-foreground">{r.userPhone || r.userEmail}</div>
                      </td>
                      <td className="py-3 px-4 font-mono">{r.month}</td>
                      <td className="py-3 px-4 text-center font-bold">{r.posCount}</td>
                      <td className="py-3 px-4 text-right font-mono">{fmtINR(r.perPosRent)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-foreground">{fmtINR(r.totalRent)}</td>
                      <td className="py-3 px-4 text-center">
                        {r.status === "RECEIVED" ? (
                          <Badge className="bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 gap-1 text-[10px]">
                            <CheckCircle2 className="w-3 h-3" /> RECEIVED
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-500/15 text-rose-600 border border-rose-500/30 gap-1 text-[10px]">
                            <XCircle className="w-3 h-3" /> LEFT
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground max-w-[260px]">{r.reason}</td>
                      <td className="py-3 px-4 font-mono text-[11px]">{r.reference}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-muted-foreground">
                        {r.date ? new Date(r.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableScrollContainer>
        )}
      </div>
    </div>
  );
}
