import { useState, useEffect } from "react";
import { Bell, Save, ShieldCheck, Wallet, ArrowRightLeft, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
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
import { apiFetch } from "@/services/api";
import DashboardChangePassword from "./DashboardChangePassword";
import DashboardTpin from "./DashboardTpin";
import CompanyBankAccountsManager from "@/components/settings/CompanyBankAccountsManager";
import BannerSettingsManager from "@/components/settings/BannerSettingsManager";

export default function DashboardSettings() {
  const { role } = useAuth();
  const isAdmin = role === "admin";

  const settingsTabs = [
    ...(isAdmin ? ["Wallet Deduction Rules", "Banner Settings"] : []),
    "Company Bank Accounts",
    "Update Password",
    "Generate T-PIN",
    "Verify T-PIN",
    "Alerts",
  ] as const;

  const [activeTab, setActiveTab] = useState<string>(isAdmin ? "Wallet Deduction Rules" : "Company Bank Accounts");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage system configurations, alerts, and roles.</p>
      </div>

      <div className="flex gap-2 flex-wrap bg-secondary/30 p-4 rounded-xl border border-border/50">
        {settingsTabs.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              activeTab === tab 
                ? "bg-primary text-primary-foreground shadow-md scale-[1.02]" 
                : "bg-secondary text-foreground hover:bg-secondary/80 hover:shadow-sm"
            }`}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Alerts" && (
        <div className="rounded-xl bg-gradient-card border border-border p-6 space-y-5 max-w-2xl mt-6">
          <div className="flex items-center gap-2"><Bell className="w-5 h-5 text-warning" /><h2 className="font-heading font-semibold text-foreground">Notification Preferences</h2></div>
          {[
            { label: "Transaction Alerts", desc: "SMS/Email on every transaction", on: true },
            { label: "Low Balance Alert", desc: "Notify when wallet drops below minimum", on: true },
            { label: "Fund Request Updates", desc: "Notify on fund request approval/rejection", on: true },
            { label: "KYC Status Updates", desc: "Email on KYC approval/rejection", on: true },
            { label: "Login Alerts", desc: "Notify on new device logins", on: false },
            { label: "Commission Credits", desc: "Notify on commission payouts", on: true },
          ].map((item) => (
             <div key={item.label} className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 border border-border/50">
               <div><div className="text-sm font-medium text-foreground">{item.label}</div><div className="text-xs text-muted-foreground">{item.desc}</div></div>
               <Switch defaultChecked={item.on} />
             </div>
          ))}
          <Button className="bg-gradient-primary text-primary-foreground font-semibold"><Save className="w-4 h-4 mr-1" /> Save Preferences</Button>
        </div>
      )}

      {activeTab === "Update Password" && (
        <div className="mt-6 border-t pt-6"><DashboardChangePassword /></div>
      )}

      {activeTab === "Generate T-PIN" && (
        <div className="mt-6 border-t pt-6"><DashboardTpin /></div>
      )}

      {activeTab === "Company Bank Accounts" && (
        <div className="mt-6 border-t pt-6"><CompanyBankAccountsManager /></div>
      )}

      {activeTab === "Banner Settings" && isAdmin && (
        <div className="mt-6 border-t pt-6"><BannerSettingsManager /></div>
      )}

      {activeTab === "Wallet Deduction Rules" && isAdmin && (
        <div className="mt-6 border-t pt-6">
          <WalletDeductionRulesManager />
        </div>
      )}

      {activeTab === "Verify T-PIN" && (
        <div className="mt-6 border-t pt-6">
          <VerifyTpinForm />
        </div>
      )}
    </div>
  );
}

function VerifyTpinForm() {
  const [tpin, setTpin] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success?: boolean; message?: string } | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tpin.length < 4) return;
    setLoading(true);
    setResult(null);
    try {
      await apiFetch("/tpin/verify", {
        method: "POST",
        body: JSON.stringify({ tpin })
      });
      setResult({ success: true, message: "T-PIN is correct and verified successfully!" });
    } catch (err: any) {
      setResult({ success: false, message: err.message || "Invalid T-PIN" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md rounded-xl bg-gradient-card border border-border p-6 space-y-4">
      <h2 className="font-heading font-semibold text-foreground text-xl">Test / Verify T-PIN</h2>
      <p className="text-sm text-muted-foreground">Enter your current T-PIN below to verify if it is correct.</p>
      
      <form onSubmit={handleVerify} className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Enter T-PIN</label>
          <Input 
            type="password" 
            maxLength={6} 
            value={tpin} 
            onChange={e => setTpin(e.target.value.replace(/\D/g, ''))}
            placeholder="****"
            className="text-center tracking-widest font-bold text-lg"
          />
        </div>
        <Button type="submit" disabled={loading || tpin.length < 4} className="w-full">
          {loading ? "Verifying..." : "Verify T-PIN"}
        </Button>
      </form>

      {result && (
        <div className={`p-3 rounded-lg text-sm font-medium ${result.success ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
          {result.message}
        </div>
      )}
    </div>
  );
}

function WalletDeductionRulesManager() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [strictWalletRules, setStrictWalletRules] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingValue, setPendingValue] = useState<boolean>(true);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/security/settings");
      if (res && res.settings) {
        setStrictWalletRules(res.settings.strictWalletRules !== false);
      }
    } catch (err: any) {
      toast({
        title: "Error fetching security settings",
        description: err.message || "Failed to load wallet deduction rules.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleToggleRequest = (checked: boolean) => {
    setPendingValue(checked);
    setConfirmOpen(true);
  };

  const executeUpdate = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/security/settings", {
        method: "POST",
        body: JSON.stringify({ strictWalletRules: pendingValue }),
      });
      if (res && res.settings) {
        setStrictWalletRules(res.settings.strictWalletRules !== false);
      } else {
        setStrictWalletRules(pendingValue);
      }
      toast({
        title: "Wallet Rules Updated",
        description: pendingValue
          ? "Strict Wallet Rules ENABLED: Main Wallet is strictly locked to BBPS AB & Payout AB, QR Wallet is locked to BBPS QR, Payout QR & CC Bill."
          : "Strict Wallet Rules DISABLED: Users can choose between Main Wallet and QR Wallet at transaction time.",
      });
    } catch (err: any) {
      toast({
        title: "Failed to update wallet rules",
        description: err.message || "Could not save wallet deduction rules.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="rounded-2xl bg-card border border-border/70 p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/50 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold font-heading text-foreground">Strict Wallet Deduction Rules</h2>
              <Badge variant={strictWalletRules ? "default" : "outline"} className={strictWalletRules ? "bg-emerald-600 text-white font-semibold" : "text-amber-600 border-amber-400 font-semibold"}>
                {strictWalletRules ? "STRICT MODE ACTIVE" : "FLEXIBLE MODE"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Define whether retailer transactions are strictly debited from dedicated wallet balances or if users can choose their payment source.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            ) : (
              <Switch
                checked={strictWalletRules}
                onCheckedChange={handleToggleRequest}
                disabled={saving}
                className="scale-125 data-[state=checked]:bg-emerald-600"
              />
            )}
          </div>
        </div>

        {/* Breakdown of rules */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`p-4 rounded-xl border transition-all ${strictWalletRules ? "border-primary/40 bg-primary/5" : "border-border/50 bg-secondary/20"}`}>
            <div className="flex items-center gap-2 mb-2 font-semibold text-foreground">
              <Wallet className="w-4 h-4 text-primary" />
              <span>Main Wallet (Retailer Balance)</span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Funds loaded via POS daily settlement, Bank Deposit, or Manual Admin Credit.
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>BBPS AB (AbheePay Credit Card Bill)</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Payout AB (Bank Account Transfer)</span>
              </div>
            </div>
          </div>

          <div className={`p-4 rounded-xl border transition-all ${strictWalletRules ? "border-amber-500/40 bg-amber-500/5" : "border-border/50 bg-secondary/20"}`}>
            <div className="flex items-center gap-2 mb-2 font-semibold text-foreground">
              <ArrowRightLeft className="w-4 h-4 text-amber-500" />
              <span>QR Wallet (e-Wallet Balance)</span>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Funds collected in real-time via Dynamic UPI QR scans (DBDK / Multi-company).
            </p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                <span>BBPS QR (Bharat BillPay Utilities)</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                <span>Payout QR (Bank Account Transfer)</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                <span>CC Bill Pay (Credit Card Bill)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-secondary/30 border border-border/60 text-xs text-muted-foreground flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-foreground">Note for Admin: </span>
            When Strict Rules are enabled (recommended), backend transactions validate and reject attempts to use QR Wallet for AB services or Main Wallet for QR services, keeping books strictly isolated and balanced.
          </div>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingValue ? "Enable Strict Wallet Deduction Rules?" : "Disable Strict Wallet Deduction Rules?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingValue
                ? "This will strictly enforce wallet isolation: Main Wallet will ONLY be usable for BBPS AB and Payout AB, while QR Wallet will ONLY be usable for BBPS QR, Payout QR, and CC Bill Pay."
                : "This allows users and services to fall back or manually choose which wallet to deduct from if their primary balance is insufficient."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={executeUpdate} disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              Confirm & Save
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
