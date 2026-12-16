import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Gift, WalletCards, Sparkles } from "lucide-react";
import { apiFetch } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";

export default function KycBonusModal() {
  const { user } = useAuth();
  const [modalData, setModalData] = useState<{
    open: boolean;
    id: string;
    type: "kyc_bonus" | "kyc_bonus_debit";
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!user) return;

    const checkBonusNotifications = async () => {
      try {
        const notifs = await apiFetch("/notifications");
        if (Array.isArray(notifs)) {
          // Look for unread kyc_bonus or kyc_bonus_debit notifications
          const unreadBonus = notifs.find(
            (n: any) => !n.is_read && (n.type === "kyc_bonus" || n.type === "kyc_bonus_debit")
          );

          if (unreadBonus) {
            // Check if we've already shown this notification ID in this session to prevent repeated popups
            const shownKey = `kyc_modal_shown_${unreadBonus.id}`;
            if (!sessionStorage.getItem(shownKey)) {
              sessionStorage.setItem(shownKey, "true");
              setModalData({
                open: true,
                id: unreadBonus.id,
                type: unreadBonus.type,
                title: unreadBonus.title,
                message: unreadBonus.message,
              });
            }
          }
        }
      } catch (_) {}
    };

    checkBonusNotifications();
    const interval = setInterval(checkBonusNotifications, 15000);
    return () => clearInterval(interval);
  }, [user]);

  const handleDismiss = async () => {
    if (!modalData) return;
    try {
      await apiFetch(`/notifications/${modalData.id}/read`, { method: "PATCH" });
    } catch (_) {}
    setModalData((prev) => (prev ? { ...prev, open: false } : null));
  };

  if (!modalData || !modalData.open) return null;

  const isCredit = modalData.type === "kyc_bonus";

  return (
    <Dialog open={modalData.open} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent className="sm:max-w-md p-6 bg-card border border-border shadow-2xl rounded-2xl">
        <DialogHeader className="text-center sm:text-center space-y-3">
          <div
            className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center shadow-lg ${
              isCredit
                ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                : "bg-amber-500/10 text-amber-600 border border-amber-500/30"
            }`}
          >
            {isCredit ? <Gift className="w-8 h-8 animate-bounce" /> : <WalletCards className="w-8 h-8" />}
          </div>
          <DialogTitle className="text-xl font-bold text-foreground">
            {isCredit ? "₹100 Credited for KYC Verification" : "KYC Amount Given by Admin is Debited"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
            {isCredit
              ? "₹100 has been credited to your main wallet for KYC verification. You can use this amount immediately for platform transactions."
              : "KYC amount (₹100) given by admin has been debited as your wallet balance reached ₹500 or more."}
          </DialogDescription>
        </DialogHeader>

        <div className="my-2 p-3.5 rounded-xl bg-muted/50 border border-border/60 flex items-center justify-between text-xs font-semibold">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" /> Action:
          </span>
          <span className={isCredit ? "text-emerald-600 font-mono font-bold" : "text-amber-600 font-mono font-bold"}>
            {isCredit ? "+₹100.00 Credited" : "-₹100.00 Auto-Debited"}
          </span>
        </div>

        <DialogFooter className="sm:justify-center mt-2">
          <Button
            onClick={handleDismiss}
            className={`w-full sm:w-auto px-8 h-10 rounded-xl text-white font-semibold shadow-md ${
              isCredit ? "bg-emerald-600 hover:bg-emerald-700" : "bg-primary hover:bg-primary/90"
            }`}
          >
            {isCredit ? "Start Using Platform" : "Understood"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
