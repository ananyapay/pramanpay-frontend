import { useState, useEffect } from "react";
import {
  Shield,
  Smartphone,
  Monitor,
  MapPin,
  Clock,
  Lock,
  Key,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Plus,
  Trash2,
  Globe,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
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
import { useToast } from "@/hooks/use-toast";

const loginHistory = [
  { device: "Chrome / Windows", ip: "103.21.45.67", location: "Mumbai, MH", time: "Mar 8, 2026 14:32", status: "Active" },
  { device: "Safari / iPhone", ip: "103.21.45.68", location: "Mumbai, MH", time: "Mar 8, 2026 10:15", status: "Active" },
  { device: "Chrome / Android", ip: "182.73.12.34", location: "Delhi, DL", time: "Mar 7, 2026 22:45", status: "Expired" },
  { device: "Firefox / Linux", ip: "49.36.78.90", location: "Bangalore, KA", time: "Mar 6, 2026 09:30", status: "Expired" },
  { device: "Chrome / Windows", ip: "119.82.44.55", location: "Pune, MH", time: "Mar 5, 2026 16:20", status: "Expired" },
];

export default function SecurityPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const [twoFactorAuth, setTwoFactorAuth] = useState(true);
  const [tpinSystem, setTpinSystem] = useState(true);
  const [ipWhitelisting, setIpWhitelisting] = useState(false);
  const [allowedIps, setAllowedIps] = useState<string[]>([]);
  const [clientIp, setClientIp] = useState<string>("127.0.0.1");
  const [newIpInput, setNewIpInput] = useState<string>("");
  const [ipActionLoading, setIpActionLoading] = useState(false);

  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Double confirmation state
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    key: "twoFactorAuth" | "tpinSystem" | "ipWhitelisting" | null;
    title: string;
    description: string;
    actionLabel: string;
  }>({
    open: false,
    key: null,
    title: "",
    description: "",
    actionLabel: "",
  });

  useEffect(() => {
    fetchSecurityData();
  }, []);

  const fetchSecurityData = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/security/settings");
      if (res?.success && res.settings) {
        setTwoFactorAuth(Boolean(res.settings.twoFactorAuth));
        setTpinSystem(Boolean(res.settings.tpinSystem));
        setIpWhitelisting(Boolean(res.settings.ipWhitelisting));
        setAllowedIps(Array.isArray(res.settings.allowedIps) ? res.settings.allowedIps : []);
      }
      if (res?.clientIp) {
        setClientIp(res.clientIp);
      }

      // Fetch live audit logs
      try {
        const auditRes = await apiFetch("/security/audit-logs");
        if (auditRes?.success && Array.isArray(auditRes.logs)) {
          setAuditLogs(auditRes.logs);
        }
      } catch {}
    } catch (err: any) {
      console.warn("Could not load security settings:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleClick = (key: "twoFactorAuth" | "tpinSystem" | "ipWhitelisting", checked: boolean) => {
    // If enabling, save directly
    if (checked) {
      applySettingChange(key, true);
      return;
    }

    // If disabling, trigger strict double confirmation modal
    if (key === "twoFactorAuth") {
      setConfirmModal({
        open: true,
        key: "twoFactorAuth",
        title: "Disable Two-Factor Authentication?",
        description:
          "Are you sure you want to disable 2FA? When disabled, all non-admin users (retailers, distributors, and staff) will be able to log in directly with their ID and password without email OTP verification. Master Admin accounts will remain OTP protected.",
        actionLabel: "Yes, Disable 2FA",
      });
    } else if (key === "tpinSystem") {
      setConfirmModal({
        open: true,
        key: "tpinSystem",
        title: "Disable T-PIN Security System?",
        description:
          "Are you sure you want to disable the T-PIN system? High-value transactions, wallet transfers, and BBPS bill payments will no longer require 4-digit T-PIN confirmation.",
        actionLabel: "Yes, Disable T-PIN",
      });
    } else if (key === "ipWhitelisting") {
      setConfirmModal({
        open: true,
        key: "ipWhitelisting",
        title: "Disable IP Whitelisting?",
        description:
          "Are you sure you want to disable IP Whitelisting? Administrative and staff accounts will be able to log in from any public IP address.",
        actionLabel: "Yes, Disable Whitelisting",
      });
    }
  };

  const applySettingChange = async (key: "twoFactorAuth" | "tpinSystem" | "ipWhitelisting", checked: boolean) => {
    setSavingKey(key);
    if (key === "twoFactorAuth") setTwoFactorAuth(checked);
    if (key === "tpinSystem") setTpinSystem(checked);
    if (key === "ipWhitelisting") setIpWhitelisting(checked);

    try {
      const res = await apiFetch("/security/settings", {
        method: "POST",
        body: JSON.stringify({ [key]: checked }),
      });

      if (res?.success) {
        if (key === "twoFactorAuth") {
          toast({
            title: checked ? "Two-Factor Auth Enabled ✓" : "Two-Factor Auth Disabled ⚠️",
            description: checked
              ? "Email OTP verification is now active for ALL users."
              : "Non-admin users can now log in directly with ID & Password. Master Admins remain 2FA secured.",
            variant: checked ? "default" : "destructive",
          });
        } else if (key === "tpinSystem") {
          toast({
            title: checked ? "T-PIN System Enabled ✓" : "T-PIN System Disabled ⚠️",
            description: checked
              ? "T-PIN is now required for transactions and wallet withdrawals."
              : "T-PIN requirement has been disabled.",
          });
        } else if (key === "ipWhitelisting") {
          toast({
            title: checked ? "IP Whitelisting Enabled ✓" : "IP Whitelisting Disabled ⚠️",
            description: checked
              ? "Admin/Staff logins are now restricted strictly to whitelisted IP addresses."
              : "IP restriction disabled. Admin logins permitted from any IP.",
          });
        }
        // Refresh audit logs
        fetchSecurityData();
      } else {
        throw new Error(res?.error || "Failed to update security configuration");
      }
    } catch (err: any) {
      // Revert on error
      if (key === "twoFactorAuth") setTwoFactorAuth(!checked);
      if (key === "tpinSystem") setTpinSystem(!checked);
      if (key === "ipWhitelisting") setIpWhitelisting(!checked);

      toast({
        title: "Security Update Failed",
        description: err.message || "Could not save setting to backend.",
        variant: "destructive",
      });
    } finally {
      setSavingKey(null);
    }
  };

  const handleAddIp = async (ipToAdd: string) => {
    const clean = ipToAdd.trim();
    if (!clean) {
      toast({ title: "Invalid IP", description: "Please enter a valid IP address.", variant: "destructive" });
      return;
    }

    setIpActionLoading(true);
    try {
      const res = await apiFetch("/security/ip-whitelist", {
        method: "POST",
        body: JSON.stringify({ ip: clean }),
      });

      if (res?.success) {
        setAllowedIps(res.settings?.allowedIps || [...allowedIps, clean]);
        setNewIpInput("");
        toast({
          title: "IP Whitelisted Successfully ✓",
          description: `IP ${clean} is now authorized for admin and staff portal access.`,
        });
        fetchSecurityData();
      } else {
        throw new Error(res?.error || "Failed to whitelist IP");
      }
    } catch (err: any) {
      toast({ title: "Whitelist Failed", description: err.message, variant: "destructive" });
    } finally {
      setIpActionLoading(false);
    }
  };

  const handleRemoveIp = async (ipToRemove: string) => {
    setIpActionLoading(true);
    try {
      const res = await apiFetch(`/security/ip-whitelist/${encodeURIComponent(ipToRemove)}`, {
        method: "DELETE",
      });

      if (res?.success) {
        setAllowedIps(res.settings?.allowedIps || allowedIps.filter((i) => i !== ipToRemove));
        toast({
          title: "IP Removed from Whitelist",
          description: `IP ${ipToRemove} is no longer authorized.`,
        });
        fetchSecurityData();
      } else {
        throw new Error(res?.error || "Failed to remove IP");
      }
    } catch (err: any) {
      toast({ title: "Removal Failed", description: err.message, variant: "destructive" });
    } finally {
      setIpActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Security Center</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Global access controls, two-factor authentication, IP whitelisting, and immutable audit logs.
          </p>
        </div>
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading security controls...
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-success font-medium bg-success/10 px-3 py-1.5 rounded-full border border-success/20">
            <CheckCircle2 className="w-3.5 h-3.5" /> Security controls synced live
          </div>
        )}
      </div>

      {/* Security Settings Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Two-Factor Auth Card */}
        <div className="p-5 rounded-xl bg-gradient-card border border-border space-y-4 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-primary" />
                <h3 className="font-heading font-semibold text-foreground">Two-Factor Auth</h3>
              </div>
              {twoFactorAuth ? (
                <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                  Strict (All Users)
                </span>
              ) : (
                <span className="text-[11px] font-medium text-warning bg-warning/10 px-2 py-0.5 rounded-full border border-warning/20">
                  Admin Only Bypass
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              When <strong>ENABLED</strong>, all users (retailers, distributors, admins) require 6-digit email OTP.
              When <strong>DISABLED</strong>, non-admin users log in directly with ID and password (Admin accounts remain OTP secured).
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-border/40">
            <div className="flex items-center gap-2">
              <Label className="text-sm font-medium cursor-pointer">
                {twoFactorAuth ? "Enabled (All Users)" : "Disabled (Direct Login)"}
              </Label>
              {savingKey === "twoFactorAuth" && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />}
            </div>
            <Switch
              checked={twoFactorAuth}
              disabled={loading || savingKey === "twoFactorAuth"}
              onCheckedChange={(checked) => handleToggleClick("twoFactorAuth", checked)}
            />
          </div>
        </div>

        {/* T-PIN System Card */}
        <div className="p-5 rounded-xl bg-gradient-card border border-border space-y-4 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Key className="w-5 h-5 text-warning" />
                <h3 className="font-heading font-semibold text-foreground">T-PIN System</h3>
              </div>
              <span className="text-[11px] font-medium text-warning bg-warning/10 px-2 py-0.5 rounded-full border border-warning/20">
                Transactions
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Require 4-digit security PIN for high-value wallet transfers, BBPS payments, and payouts above ₹10,000. Double confirmation required to disable.
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-border/40">
            <div className="flex items-center gap-2">
              <Label className="text-sm font-medium cursor-pointer">
                {tpinSystem ? "Enabled (Required)" : "Disabled (Skipped)"}
              </Label>
              {savingKey === "tpinSystem" && <Loader2 className="w-3.5 h-3.5 animate-spin text-warning" />}
            </div>
            <Switch
              checked={tpinSystem}
              disabled={loading || savingKey === "tpinSystem"}
              onCheckedChange={(checked) => handleToggleClick("tpinSystem", checked)}
            />
          </div>
        </div>

        {/* IP Whitelisting Card */}
        <div className="p-5 rounded-xl bg-gradient-card border border-border space-y-4 shadow-sm flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-accent" />
                <h3 className="font-heading font-semibold text-foreground">IP Whitelisting</h3>
              </div>
              {ipWhitelisting ? (
                <span className="text-[11px] font-medium text-success bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
                  Enforced
                </span>
              ) : (
                <span className="text-[11px] font-medium text-muted-foreground bg-muted/30 px-2 py-0.5 rounded-full">
                  Disabled
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Restrict Admin and Staff logins strictly to designated corporate static IPs. Master Super Admins are permanently exempt.
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-border/40">
            <div className="flex items-center gap-2">
              <Label className="text-sm font-medium cursor-pointer">
                {ipWhitelisting ? "Enabled (Restricted)" : "Disabled (Any IP)"}
              </Label>
              {savingKey === "ipWhitelisting" && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />}
            </div>
            <Switch
              checked={ipWhitelisting}
              disabled={loading || savingKey === "ipWhitelisting"}
              onCheckedChange={(checked) => handleToggleClick("ipWhitelisting", checked)}
            />
          </div>
        </div>
      </div>

      {/* IP Whitelist Management Panel */}
      <div className="rounded-xl bg-gradient-card border border-border overflow-hidden shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
            <div>
              <h2 className="font-heading font-semibold text-foreground text-sm">
                Whitelisted Admin / Staff IP Addresses
              </h2>
              <p className="text-xs text-muted-foreground">
                Only logins from these IP addresses will be permitted for standard admin and staff members when IP Whitelisting is active.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-mono bg-secondary/60 px-2.5 py-1 rounded-md border border-border">
              Your Current IP: <strong>{clientIp}</strong>
            </span>
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-7"
              disabled={ipActionLoading || allowedIps.includes(clientIp)}
              onClick={() => handleAddIp(clientIp)}
            >
              {allowedIps.includes(clientIp) ? "Current IP Whitelisted ✓" : "+ Whitelist Current IP"}
            </Button>
          </div>
        </div>

        {/* Add New IP Form */}
        <div className="flex gap-2 max-w-md">
          <Input
            placeholder="e.g. 103.21.45.67 or 187.127.190.171"
            value={newIpInput}
            onChange={(e) => setNewIpInput(e.target.value)}
            className="text-xs h-9 font-mono"
            disabled={ipActionLoading}
          />
          <Button
            size="sm"
            className="text-xs h-9 gap-1"
            disabled={ipActionLoading || !newIpInput.trim()}
            onClick={() => handleAddIp(newIpInput)}
          >
            {ipActionLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Whitelist IP
          </Button>
        </div>

        {/* Allowed IPs List */}
        <div className="space-y-2 pt-2">
          <div className="text-xs font-medium text-foreground">Active Whitelisted IPs ({allowedIps.length}):</div>
          <div className="flex flex-wrap gap-2">
            {allowedIps.length === 0 ? (
              <span className="text-xs text-muted-foreground italic">No specific IPs whitelisted.</span>
            ) : (
              allowedIps.map((ip) => (
                <div
                  key={ip}
                  className="flex items-center gap-2 text-xs font-mono bg-secondary/80 border border-border px-3 py-1 rounded-lg"
                >
                  <span className="text-foreground">{ip}</span>
                  {ip === clientIp && (
                    <span className="text-[10px] text-primary bg-primary/10 px-1.5 py-0.2 rounded font-sans">You</span>
                  )}
                  <button
                    type="button"
                    title="Remove IP"
                    className="text-destructive/70 hover:text-destructive transition-colors ml-1"
                    onClick={() => handleRemoveIp(ip)}
                    disabled={ipActionLoading}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Super Admin Exemption Banner */}
        <div className="flex items-start gap-2 bg-primary/5 border border-primary/20 rounded-lg p-3 text-xs text-muted-foreground">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <span>
            <strong>Permanent Admin Safety Rule:</strong> Master Super Admins (<code>sanjayparmar@ananyapay.com</code> & <code>satyakumar00sk@gmail.com</code>) are permanently exempt from IP whitelisting restrictions to guarantee that master administrators are never locked out of server administration.
          </span>
        </div>
      </div>

      {/* Session History */}
      <div className="rounded-xl bg-gradient-card border border-border overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Monitor className="w-5 h-5 text-primary" />
            <h2 className="font-heading font-semibold text-foreground text-sm">Active Sessions</h2>
          </div>
          <Button variant="outline" size="sm" className="text-destructive border-destructive/30 hover:bg-destructive/10 text-xs">
            Revoke All
          </Button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["Device", "IP Address", "Location", "Time", "Status", ""].map((h) => (
                  <th key={h} className="text-left py-3 px-5 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loginHistory.map((s, i) => (
                <tr key={i} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                  <td className="py-3 px-5 text-foreground text-xs font-medium">{s.device}</td>
                  <td className="py-3 px-5 font-mono text-xs text-muted-foreground">{s.ip}</td>
                  <td className="py-3 px-5 text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {s.location}
                  </td>
                  <td className="py-3 px-5 text-xs text-muted-foreground">{s.time}</td>
                  <td className="py-3 px-5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        s.status === "Active" ? "text-success bg-success/10" : "text-muted-foreground bg-muted/30"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="py-3 px-5">
                    {s.status === "Active" && (
                      <Button variant="ghost" size="sm" className="text-xs text-destructive h-7">
                        Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log (Live from Database) */}
      <div className="rounded-xl bg-gradient-card border border-border overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-warning" />
            <h2 className="font-heading font-semibold text-foreground text-sm">Security Audit Trail (Real-Time)</h2>
          </div>
          <span className="text-xs text-muted-foreground font-mono">
            {auditLogs.length} events logged
          </span>
        </div>
        <div className="divide-y divide-border/50 max-h-96 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">No recent security events recorded.</div>
          ) : (
            auditLogs.map((log, i) => (
              <div key={log.id || i} className="flex items-center justify-between p-4 hover:bg-secondary/30 transition-colors">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                    <span className="font-mono text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {log.action}
                    </span>
                    <span className="text-muted-foreground font-normal">{log.details || log.target}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Triggered by: <span className="font-medium text-foreground">{log.userEmail || log.by}</span>
                    {log.ipAddress && ` (IP: ${log.ipAddress})`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-muted-foreground flex items-center gap-1 justify-end font-mono">
                    <Clock className="w-3 h-3" />
                    {new Date(log.createdAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Double Confirmation AlertDialog */}
      <AlertDialog
        open={confirmModal.open}
        onOpenChange={(open) => {
          if (!open) setConfirmModal((prev) => ({ ...prev, open: false, key: null }));
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              {confirmModal.title}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground pt-2">
              {confirmModal.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setConfirmModal((prev) => ({ ...prev, open: false, key: null }))}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => {
                if (confirmModal.key) {
                  applySettingChange(confirmModal.key, false);
                }
                setConfirmModal((prev) => ({ ...prev, open: false, key: null }));
              }}
            >
              {confirmModal.actionLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
