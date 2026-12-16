import { useState, useEffect, useCallback } from "react";
import {
  Building2,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Check,
  Copy,
  Landmark,
  CreditCard,
  AlertCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";

interface CompanyAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string | null;
  isActive: boolean;
  createdAt?: string;
}

export default function CompanyBankAccountsManager() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<CompanyAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add / Edit Modal State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<CompanyAccount | null>(null);
  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [upiId, setUpiId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Delete Confirm State
  const [deleteAccount, setDeleteAccount] = useState<CompanyAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    try {
      // First try admin endpoint /all, fallback to /bank-accounts
      let res = await apiFetch("/fund-requests/bank-accounts/all").catch(() => null);
      if (!res || !Array.isArray(res)) {
        res = await apiFetch("/fund-requests/bank-accounts").catch(() => []);
      }
      if (Array.isArray(res)) {
        setAccounts(res);
      }
    } catch (err: any) {
      toast({
        title: "Error fetching accounts",
        description: err.message || "Failed to load bank accounts",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    toast({ title: "Copied to clipboard", description: text });
  };

  const openAddDialog = () => {
    setEditingAccount(null);
    setBankName("");
    setAccountName("");
    setAccountNumber("");
    setConfirmAccountNumber("");
    setIfscCode("");
    setUpiId("");
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEditDialog = (acc: CompanyAccount) => {
    setEditingAccount(acc);
    setBankName(acc.bankName);
    setAccountName(acc.accountName);
    setAccountNumber(acc.accountNumber);
    setConfirmAccountNumber(acc.accountNumber);
    setIfscCode(acc.ifscCode);
    setUpiId(acc.upiId || "");
    setIsActive(acc.isActive !== false);
    setDialogOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!bankName.trim() || !accountName.trim() || !accountNumber.trim() || !ifscCode.trim()) {
      toast({ title: "Missing fields", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }

    if (!editingAccount && accountNumber.trim() !== confirmAccountNumber.trim()) {
      toast({
        title: "Account Number Mismatch",
        description: "Account Number and Confirm Account Number must match.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      if (editingAccount) {
        // Update existing
        await apiFetch(`/fund-requests/bank-accounts/${editingAccount.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            bank_name: bankName.trim(),
            account_name: accountName.trim(),
            account_number: accountNumber.trim(),
            ifsc_code: ifscCode.trim().toUpperCase(),
            upi_id: upiId.trim() || null,
            is_active: isActive,
          }),
        });
        toast({ title: "Bank account updated", description: `${bankName} details saved.` });
      } else {
        // Create new
        await apiFetch("/fund-requests/bank-accounts", {
          method: "POST",
          body: JSON.stringify({
            bank_name: bankName.trim(),
            account_name: accountName.trim(),
            account_number: accountNumber.trim(),
            ifsc_code: ifscCode.trim().toUpperCase(),
            upi_id: upiId.trim() || null,
          }),
        });
        toast({ title: "Bank account added", description: `${bankName} is now ready for Fund Requests.` });
      }
      setDialogOpen(false);
      fetchAccounts();
    } catch (err: any) {
      toast({ title: "Save failed", description: err.message || "Failed to save bank account.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (acc: CompanyAccount) => {
    try {
      await apiFetch(`/fund-requests/bank-accounts/${acc.id}/toggle`, {
        method: "PATCH",
      });
      toast({
        title: !acc.isActive ? "Bank Account Activated" : "Bank Account Deactivated",
        description: `${acc.bankName} (${acc.accountNumber}) is now ${!acc.isActive ? "active & visible to users" : "inactive"}.`,
      });
      setAccounts((prev) =>
        prev.map((a) => (a.id === acc.id ? { ...a, isActive: !a.isActive } : a))
      );
    } catch (err: any) {
      toast({ title: "Action failed", description: err.message, variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!deleteAccount) return;
    setDeleting(true);
    try {
      await apiFetch(`/fund-requests/bank-accounts/${deleteAccount.id}`, {
        method: "DELETE",
      });
      toast({ title: "Account removed", description: `${deleteAccount.bankName} has been deleted.` });
      setDeleteAccount(null);
      fetchAccounts();
    } catch (err: any) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-primary/10 via-card to-card border border-border">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-heading font-bold text-foreground flex items-center gap-2">
              Company Receiving Bank Accounts
              <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
                {accounts.length} Configured
              </Badge>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 max-w-xl">
              Add multiple company bank accounts where downlines, retailers, and distributors will deposit funds.
              Active bank accounts are immediately displayed on their Fund Request portal.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={fetchAccounts} disabled={loading} className="h-9 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button onClick={openAddDialog} size="sm" className="h-9 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-sm">
            <Plus className="w-4 h-4 mr-1.5" /> Add Bank Account
          </Button>
        </div>
      </div>

      {/* Accounts List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-muted-foreground flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-primary" />
          <span>Loading company bank accounts...</span>
        </div>
      ) : accounts.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card/50 flex flex-col items-center justify-center">
          <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mb-3">
            <Landmark className="w-7 h-7 text-muted-foreground" />
          </div>
          <h3 className="font-heading font-semibold text-foreground text-base">No Bank Accounts Configured</h3>
          <p className="text-xs text-muted-foreground max-w-md mt-1 mb-5">
            You haven't configured any receiving bank account yet. Fund requests require at least one active bank account for users to transfer money to.
          </p>
          <Button onClick={openAddDialog} size="sm" className="text-xs">
            <Plus className="w-4 h-4 mr-1.5" /> Add First Bank Account
          </Button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const isAccActive = acc.isActive !== false;
            return (
              <div
                key={acc.id}
                className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
                  isAccActive
                    ? "bg-card border-border hover:border-primary/40 shadow-xs"
                    : "bg-muted/20 border-dashed border-border opacity-70"
                }`}
              >
                <div>
                  {/* Top Bar: Bank Name & Status */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isAccActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      }`}>
                        <Building2 className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <h4 className="font-heading font-bold text-sm text-foreground leading-tight">
                          {acc.bankName}
                        </h4>
                        <span className="text-[11px] text-muted-foreground">
                          {acc.accountName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={`text-[10px] uppercase font-semibold ${
                          isAccActive
                            ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {isAccActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>

                  {/* Account Details Box */}
                  <div className="p-3 rounded-xl bg-secondary/40 border border-border/50 text-xs space-y-2 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Account Number:</span>
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-foreground">
                        <span>{acc.accountNumber}</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(acc.accountNumber, `acc-${acc.id}`)}
                          className="text-muted-foreground hover:text-foreground transition-colors p-0.5"
                          title="Copy account number"
                        >
                          {copiedKey === `acc-${acc.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">IFSC Code:</span>
                      <div className="flex items-center gap-1.5 font-mono font-semibold text-foreground">
                        <span>{acc.ifscCode}</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(acc.ifscCode, `ifsc-${acc.id}`)}
                          className="text-muted-foreground hover:text-foreground transition-colors p-0.5"
                          title="Copy IFSC"
                        >
                          {copiedKey === `ifsc-${acc.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {acc.upiId && (
                      <div className="flex items-center justify-between pt-1 border-t border-border/40">
                        <span className="text-muted-foreground">UPI ID:</span>
                        <div className="flex items-center gap-1.5 font-mono text-primary font-medium">
                          <span>{acc.upiId}</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(acc.upiId!, `upi-${acc.id}`)}
                            className="text-muted-foreground hover:text-foreground transition-colors p-0.5"
                            title="Copy UPI ID"
                          >
                            {copiedKey === `upi-${acc.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Actions Bar */}
                <div className="flex items-center justify-between pt-3 border-t border-border/40 text-xs">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={isAccActive}
                      onCheckedChange={() => handleToggleActive(acc)}
                      aria-label="Toggle active status"
                    />
                    <span className="text-[11px] text-muted-foreground">
                      {isAccActive ? "Shown in Portal" : "Hidden"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(acc)}
                      className="h-8 px-2 text-xs hover:bg-secondary"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1 text-muted-foreground" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteAccount(acc)}
                      className="h-8 px-2 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
              <Building2 className="w-5 h-5 text-primary" />
              {editingAccount ? "Edit Bank Account" : "Add Company Bank Account"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editingAccount
                ? "Update receiving bank details for downline fund requests."
                : "Configure a new receiving bank account for user deposit requests."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAccount} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Bank Name *</Label>
              <Input
                placeholder="e.g. HDFC Bank, ICICI Bank, State Bank of India"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Account Holder Name *</Label>
              <Input
                placeholder="e.g. PramanPay Tech Pvt Ltd"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Account Number *</Label>
                <Input
                  placeholder="e.g. 50200012345678"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  required
                  className="h-9 text-xs font-mono"
                />
              </div>

              {!editingAccount && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Confirm Account Number *</Label>
                  <Input
                    placeholder="Re-enter account number"
                    value={confirmAccountNumber}
                    onChange={(e) => setConfirmAccountNumber(e.target.value)}
                    required
                    className="h-9 text-xs font-mono"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">IFSC Code *</Label>
                <Input
                  placeholder="e.g. HDFC0000123"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  required
                  maxLength={11}
                  className="h-9 text-xs font-mono uppercase"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">UPI ID (Optional)</Label>
                <Input
                  placeholder="e.g. pramanpay@icici"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {editingAccount && (
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 border border-border">
                <div>
                  <div className="text-xs font-medium text-foreground">Account Active Status</div>
                  <div className="text-[11px] text-muted-foreground">
                    Only active bank accounts are visible to users on Fund Requests.
                  </div>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
            )}

            <DialogFooter className="pt-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
              >
                {submitting ? "Saving..." : editingAccount ? "Save Changes" : "Add Bank Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteAccount} onOpenChange={(open) => !open && setDeleteAccount(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base text-rose-500 font-bold">
              <AlertCircle className="w-5 h-5" />
              Delete Bank Account?
            </DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to remove{" "}
              <span className="font-semibold text-foreground">{deleteAccount?.bankName}</span> (
              <span className="font-mono text-foreground">{deleteAccount?.accountNumber}</span>)?
              Users will no longer be able to submit payment proofs to this bank account.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteAccount(null)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={handleDelete}
              className="text-xs font-semibold"
            >
              {deleting ? "Deleting..." : "Yes, Delete Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

