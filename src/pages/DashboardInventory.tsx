import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { QrCode, Smartphone, Radio, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/services/api";
import StockInventoryPanel, { type InventoryUserOption } from "@/components/inventory/StockInventoryPanel";

export default function DashboardInventory() {
  const { role, isMasterAdmin, permissions } = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = role === "admin";

  const [isSoundboxServiceEnabled, setIsSoundboxServiceEnabled] = useState(false);

  const canQr = isAdmin && (isMasterAdmin || Boolean(permissions?.can_manage_inventory && permissions?.can_manage_qr_inventory));
  const canPos = isAdmin && (isMasterAdmin || Boolean(permissions?.can_manage_inventory && permissions?.can_manage_pos_inventory));
  const canSoundbox =
    isAdmin &&
    isSoundboxServiceEnabled &&
    (isMasterAdmin || Boolean(permissions?.can_manage_inventory && permissions?.can_manage_soundbox_inventory));
  const hasInventoryAccess =
    isAdmin &&
    (isMasterAdmin || Boolean(permissions?.can_manage_inventory && (permissions?.can_manage_qr_inventory || permissions?.can_manage_pos_inventory || (isSoundboxServiceEnabled && permissions?.can_manage_soundbox_inventory))));

  const availableTabs = useMemo(() => {
    const list: string[] = [];
    if (canQr) list.push("qr-inventory");
    if (canPos) list.push("pos-inventory");
    if (canSoundbox) list.push("soundbox-inventory");
    return list;
  }, [canQr, canPos, canSoundbox]);

  const defaultTab = availableTabs[0] || "qr-inventory";
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const [usersList, setUsersList] = useState<InventoryUserOption[]>([]);

  const fetchServiceStates = useCallback(async () => {
    try {
      const res = await apiFetch("/service-config");
      if (Array.isArray(res)) {
        const sb = res.find((s: any) => {
          const key = String(s.serviceKey || s.service_key || "").toLowerCase();
          return key === "sound_box" || key === "soundbox";
        });
        setIsSoundboxServiceEnabled(Boolean(sb && (sb.isEnabled === true || sb.is_enabled === true)));
      }
    } catch {
      setIsSoundboxServiceEnabled(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await apiFetch("/users");
      if (Array.isArray(res)) {
        setUsersList(
          res.map((u: any) => ({
            userId: u.userId || u.user_id || u.id,
            fullName: u.fullName || u.full_name || u.name || "Retailer",
            phone: u.phone || "",
            businessName: u.businessName || u.business_name || null,
            role: u.role || "retailer",
          }))
        );
      }
    } catch {
      // Graceful fallback
    }
  }, []);

  useEffect(() => {
    if (hasInventoryAccess) {
      fetchServiceStates();
      fetchUsers();
    }
  }, [hasInventoryAccess, fetchServiceStates, fetchUsers]);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (requestedTab && availableTabs.includes(requestedTab)) {
      setActiveTab(requestedTab);
    } else if (!availableTabs.includes(activeTab)) {
      setActiveTab(defaultTab);
    }
  }, [searchParams, availableTabs, activeTab, defaultTab]);

  if (!hasInventoryAccess) {
    return (
      <div className="flex items-center justify-center h-64">
        <Card className="max-w-md w-full p-8 text-center border-destructive/30 bg-destructive/5">
          <Lock className="w-10 h-10 mx-auto text-destructive mb-3" />
          <h2 className="text-lg font-heading font-semibold text-foreground">Inventory Access Restricted</h2>
          <p className="text-sm text-muted-foreground mt-1">
            You do not have permission to access Inventory Management. Please contact your Master Admin.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header (no global Add QR button at top right) */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Inventory Management</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Centrally manage, upload, activate, and assign POS terminals and UPI QR stock across users.
        </p>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/60 p-1 rounded-xl">
          {canQr && (
            <TabsTrigger value="qr-inventory" className="rounded-lg gap-2 text-xs sm:text-sm font-semibold">
              <QrCode className="w-4 h-4" />
              UPI QR Inventory
            </TabsTrigger>
          )}
          {canPos && (
            <TabsTrigger value="pos-inventory" className="rounded-lg gap-2 text-xs sm:text-sm font-semibold">
              <Smartphone className="w-4 h-4" />
              POS Inventory
            </TabsTrigger>
          )}
          {canSoundbox && (
            <TabsTrigger value="soundbox-inventory" className="rounded-lg gap-2 text-xs sm:text-sm font-semibold">
              <Radio className="w-4 h-4" />
              SoundBox Devices
            </TabsTrigger>
          )}
        </TabsList>

        {canQr && (
          <TabsContent value="qr-inventory">
            <StockInventoryPanel mode="qr" usersList={usersList} />
          </TabsContent>
        )}

        {canPos && (
          <TabsContent value="pos-inventory">
            <StockInventoryPanel mode="pos" usersList={usersList} />
          </TabsContent>
        )}

        {canSoundbox && (
          <TabsContent value="soundbox-inventory">
            <StockInventoryPanel mode="soundbox" usersList={usersList} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
