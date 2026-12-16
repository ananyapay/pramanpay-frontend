import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Smartphone, ArrowRight, ShieldCheck, Tv, Wifi, Zap, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { TPinDialog } from "@/components/TPinDialog";
import { useToast } from "@/hooks/use-toast";
import { bbpsService } from "@/services/instantpay";
import { apiFetch } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";

const operators = {
  mobile: ["Jio", "Airtel", "Vi", "BSNL"],
  dth: ["Tata Play", "Airtel Digital TV", "Dish TV", "Sun Direct"],
  data: ["Jio", "Airtel", "Vi", "BSNL"],
};

const plans = [
  { amount: 199, validity: "28 days", data: "1.5 GB/day", description: "Unlimited calls + 100 SMS/day" },
  { amount: 299, validity: "28 days", data: "2 GB/day", description: "Unlimited calls + 100 SMS/day" },
  { amount: 599, validity: "56 days", data: "2 GB/day", description: "Unlimited calls + 100 SMS/day" },
  { amount: 999, validity: "84 days", data: "2.5 GB/day", description: "Unlimited calls + 100 SMS/day" },
];

interface RechargeTxn {
  id: string;
  consumer: string;
  provider: string;
  amount: number;
  status: string;
  created_at: string;
}

export default function DashboardRecharge() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState("mobile");
  const [selectedPlan, setSelectedPlan] = useState<number | null>(null);
  const [tpinOpen, setTpinOpen] = useState(false);
  const [mobileNumber, setMobileNumber] = useState("");
  const [selectedOperator, setSelectedOperator] = useState("");
  const [processing, setProcessing] = useState(false);
  const [recentRecharges, setRecentRecharges] = useState<RechargeTxn[]>([]);
  const [loadingTxns, setLoadingTxns] = useState(true);

  useEffect(() => { fetchRecentRecharges(); }, [user]);

  const fetchRecentRecharges = async () => {
    if (!user) return;
    setLoadingTxns(true);
    try {
      const data = await apiFetch("/transactions?service=recharge");
      if (Array.isArray(data)) {
        setRecentRecharges(data.map((r: any) => ({
          ...r,
          created_at: r.createdAt || r.created_at
        })) as RechargeTxn[]);
      }
    } catch (err) {
      console.error("Error fetching recent recharges:", err);
    } finally {
      setLoadingTxns(false);
    }
  };

  const handleRechargeClick = () => {
    console.log(`[Recharge UI] Button clicked. Mobile: ${mobileNumber}, Operator: ${selectedOperator}, Amount: ${selectedPlan}, Tab: ${tab}`);
    
    if (!selectedPlan || selectedPlan <= 0) {
      console.warn(`[Recharge UI] Validation failed: Invalid amount ₹${selectedPlan}`);
      toast({ title: "Enter Amount", description: "Please select a plan or enter a positive amount.", variant: "destructive" });
      return;
    }
    if (!mobileNumber || (tab !== "dth" && mobileNumber.length !== 10)) {
      console.warn(`[Recharge UI] Validation failed: Invalid mobile/ID ${mobileNumber}`);
      toast({ title: "Enter Mobile/ID", description: "Please enter a valid number.", variant: "destructive" });
      return;
    }
    if (!selectedOperator) {
      console.warn(`[Recharge UI] Validation failed: No operator selected`);
      toast({ title: "Select Operator", variant: "destructive" });
      return;
    }
    
    console.log(`[Recharge UI] Validation success. Opening TPIN dialog.`);
    setTpinOpen(true);
  };

  const processRecharge = async () => {
    console.log(`[Recharge UI] Starting payment process...`);
    setProcessing(true);
    try {
      console.log(`[Recharge UI] Calling bbpsService.recharge with parameters:`, {
        biller_id: selectedOperator,
        mobile_number: mobileNumber,
        amount: selectedPlan!,
        operator: selectedOperator,
        recharge_type: "PREPAID",
      });

      const res = await bbpsService.recharge({
        biller_id: selectedOperator, // operator biller ID from InstantPay
        mobile_number: mobileNumber,
        amount: selectedPlan!,
        operator: selectedOperator,
        recharge_type: "PREPAID",
      });

      console.log(`[Recharge UI] API Response Received:`, res);

      // Robust check for success vs failure
      const isError = res.statuscode === "ERR" || res.statusCode === "ERR" || res.actcode === "EHR02" || res.status === "error";
      
      if (isError) {
        console.error(`[Recharge UI] Recharge technically failed:`, res);
        const errorMsg = res.status || res.message || (res.actcode === "EHR02" ? "Biller/Service not found (EHR02). Check operator." : "Provider error.");
        throw new Error(errorMsg);
      }

      toast({ title: "Recharge Successful! ✓", description: `₹${selectedPlan} recharge initiated. Ref: ${res?.data?.refId || res?.txnId || "—"}` });
      setSelectedPlan(null); setMobileNumber(""); setSelectedOperator("");
      fetchRecentRecharges();
    } catch (e: any) {
      toast({ title: "Recharge Failed", description: e.message, variant: "destructive" });
    }
    setProcessing(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Recharge</h1>
        <p className="text-sm text-muted-foreground">Mobile, DTH, and data card recharges for all major operators.</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="mobile" className="gap-1.5"><Smartphone className="w-4 h-4" /> Mobile</TabsTrigger>
          <TabsTrigger value="dth" className="gap-1.5"><Tv className="w-4 h-4" /> DTH</TabsTrigger>
          <TabsTrigger value="data" className="gap-1.5"><Wifi className="w-4 h-4" /> Data Card</TabsTrigger>
        </TabsList>

        {["mobile", "dth", "data"].map((type) => (
          <TabsContent key={type} value={type}>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-lg">New Recharge</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>{type === "dth" ? "Customer ID" : "Mobile Number"}</Label>
                    <Input
                      placeholder={type === "dth" ? "Enter customer ID" : "Enter 10-digit number"}
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Operator</Label>
                    <Select value={selectedOperator} onValueChange={setSelectedOperator}>
                      <SelectTrigger><SelectValue placeholder="Select operator" /></SelectTrigger>
                      <SelectContent>
                        {operators[type as keyof typeof operators].map((op) => (
                          <SelectItem key={op} value={op.toUpperCase()}>{op}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Amount (₹)</Label>
                    <Input type="number" min="1" value={selectedPlan ?? ""} onChange={(e) => setSelectedPlan(Number(e.target.value))} placeholder="Enter amount" />
                  </div>
                  <Button className="w-full" onClick={handleRechargeClick} disabled={processing}>
                    {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Zap className="w-4 h-4 mr-2" />}
                    {processing ? "Processing..." : "Recharge Now"}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-lg">Popular Plans</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {plans.map((plan) => (
                    <button
                      key={plan.amount}
                      onClick={() => setSelectedPlan(plan.amount)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${selectedPlan === plan.amount ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-semibold text-foreground">₹{plan.amount}</span>
                        <Badge variant="secondary">{plan.validity}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{plan.data} • {plan.description}</p>
                    </button>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <div className="rounded-2xl bg-gradient-card border border-border p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-foreground text-sm">Mobile & DTH Recharge Transactions Hub</h2>
              <p className="text-xs text-muted-foreground">Operator switch response, transaction ledger, and status inspector</p>
            </div>
          </div>
          <Button
            onClick={() => navigate("/dashboard/transactions?service=recharge")}
            className="h-9 px-4 gap-1.5 font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
          >
            <span>View Recharge Transactions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <TPinDialog
        open={tpinOpen}
        onOpenChange={setTpinOpen}
        amount={selectedPlan ?? 0}
        description={`Mobile Recharge of ₹${selectedPlan?.toLocaleString("en-IN") ?? 0}`}
        onSuccess={processRecharge}
      />
    </div>
  );
}
