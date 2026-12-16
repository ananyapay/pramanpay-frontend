import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { Suspense } from "react";
import lazyWithRetry from "@/lib/lazyWithRetry";
const lazy = lazyWithRetry;
import ProtectedRoute from "@/components/ProtectedRoute";
import PageLoader from "@/components/PageLoader";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const ServicesIndexPage = lazy(() => import("./pages/ServicesIndexPage"));
const ServiceDetailPage = lazy(() => import("./pages/ServiceDetailPage"));
const BlogsPage = lazy(() => import("./pages/BlogsPage"));
const BlogDetailPage = lazy(() => import("./pages/BlogDetailPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const RefundPolicyPage = lazy(() => import("./pages/RefundPolicyPage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const UnauthorizedPage = lazy(() => import("./pages/UnauthorizedPage"));
const BootstrapAdminPage = lazy(() => import("./pages/BootstrapAdminPage"));
const ImpersonatePage = lazy(() => import("./pages/ImpersonatePage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const DashboardLayout = lazy(() => import("./components/DashboardLayout"));
const DashboardOverview = lazy(() => import("./pages/DashboardOverview"));
const DashboardUsers = lazy(() => import("./pages/DashboardUsers"));
const DashboardWallet = lazy(() => import("./pages/DashboardWallet"));
const DashboardFundRequests = lazy(() => import("./pages/DashboardFundRequests"));
const DashboardTransactions = lazy(() => import("./pages/DashboardTransactions"));
const DashboardSettlements = lazy(() => import("./pages/DashboardSettlements"));
const DashboardPGSettlement = lazy(() => import("./pages/DashboardPGSettlement"));
const DashboardSetLimit = lazy(() => import("./pages/DashboardSetLimit"));
const DashboardSystemLogs = lazy(() => import("./pages/DashboardSystemLogs"));

const DashboardAEPS = lazy(() => import("./pages/DashboardAEPS"));
const DashboardBBPS = lazy(() => import("./pages/DashboardBBPS"));
const DashboardBBPSAb = lazy(() => import("./pages/DashboardBBPSAb"));
const DashboardPAN = lazy(() => import("./pages/DashboardPAN"));
const DashboardRecharge = lazy(() => import("./pages/DashboardRecharge"));
const DashboardLoan = lazy(() => import("./pages/DashboardLoan"));
const DashboardCreditCard = lazy(() => import("./pages/DashboardCreditCard"));
const DashboardCCBillPay = lazy(() => import("./pages/DashboardCCBillPay"));
const DashboardPayout = lazy(() => import("./pages/DashboardPayout"));
const DashboardMATM = lazy(() => import("./pages/DashboardMATM"));
const DashboardBankAccount = lazy(() => import("./pages/DashboardBankAccount"));
const DashboardPPIWallet = lazy(() => import("./pages/DashboardPPIWallet"));
const DashboardTravelBooking = lazy(() => import("./pages/DashboardTravelBooking"));
const DashboardTravelPackage = lazy(() => import("./pages/DashboardTravelPackage"));
const DashboardInsurance = lazy(() => import("./pages/DashboardInsurance"));
const DashboardPG = lazy(() => import("./pages/DashboardPG"));
const DashboardPOS = lazy(() => import("./pages/DashboardPOS"));
const DashboardSoundBox = lazy(() => import("./pages/DashboardSoundBox"));
const DashboardUPIQR = lazy(() => import("./pages/DashboardUPIQR"));

const DashboardCommissions = lazy(() => import("./pages/DashboardCommissions"));
const DashboardKYC = lazy(() => import("./pages/DashboardKYC"));
const DashboardReports = lazy(() => import("./pages/DashboardReports"));
const DashboardReconciliation = lazy(() => import("./pages/DashboardReconciliation"));
const DashboardStaffManagement = lazy(() => import("./pages/DashboardStaffManagement"));
const DashboardServiceManagement = lazy(() => import("./pages/DashboardServiceManagement"));
const DashboardSecurity = lazy(() => import("./pages/DashboardSecurity"));
const DashboardSettings = lazy(() => import("./pages/DashboardSettings"));

const DashboardProfile = lazy(() => import("./pages/DashboardProfile"));
const DashboardTpin = lazy(() => import("./pages/DashboardTpin"));
const DashboardChangePassword = lazy(() => import("./pages/DashboardChangePassword"));
const DashboardCertificate = lazy(() => import("./pages/DashboardCertificate"));
const DashboardCommissionPlan = lazy(() => import("./pages/DashboardCommissionPlan"));
const DashboardSupport = lazy(() => import("./pages/DashboardSupport"));
const DashboardPOSRateSetting = lazy(() => import("./pages/DashboardPOSRateSetting"));
const DashboardInventory = lazy(() => import("./pages/DashboardInventory"));
const DashboardMyInventory = lazy(() => import("./pages/DashboardMyInventory"));

import ErrorBoundary from "@/components/ErrorBoundary";

const queryClient = new QueryClient();

const suspense = (node: React.ReactNode, label?: string) => (
  <ErrorBoundary>
    <Suspense fallback={<PageLoader label={label} />}>
      {node}
    </Suspense>
  </ErrorBoundary>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="dark" storageKey="PramanPay-theme">
      <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={suspense(<LandingPage />, "Loading...")} />
            <Route path="/login" element={suspense(<LoginPage />, "Loading login...")} />
            <Route path="/services" element={suspense(<ServicesIndexPage />, "Loading services...")} />
            <Route path="/services/:serviceKey" element={suspense(<ServiceDetailPage />, "Loading...")} />
            <Route path="/blogs" element={suspense(<BlogsPage />, "Loading...")} />
            <Route path="/blogs/:blogId" element={suspense(<BlogDetailPage />, "Loading...")} />
            <Route path="/about" element={suspense(<AboutPage />, "Loading...")} />
            <Route path="/refund-policy" element={suspense(<RefundPolicyPage />, "Loading...")} />
            <Route path="/privacy-policy" element={suspense(<PrivacyPolicyPage />, "Loading...")} />
            <Route path="/terms" element={suspense(<TermsPage />, "Loading...")} />
            <Route path="/unauthorized" element={suspense(<UnauthorizedPage />, "Loading...")} />
            <Route path="/impersonate" element={suspense(<ImpersonatePage />, "Setting up session...")} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  {suspense(<DashboardLayout />, "Loading dashboard...")}
                </ProtectedRoute>
              }
            >
              <Route index element={suspense(<DashboardOverview />, "Loading...")} />
              <Route path="users" element={<ProtectedRoute minRole="distributor" requiredPermission="can_manage_users">{suspense(<DashboardUsers />, "Loading users...")}</ProtectedRoute>} />
              <Route path="wallet" element={suspense(<DashboardWallet />, "Loading wallet...")} />
              <Route path="fund-requests" element={suspense(<DashboardFundRequests />, "Loading...")} />
              <Route path="funds" element={suspense(<DashboardFundRequests />, "Loading...")} />
              <Route path="wallet-funds" element={suspense(<DashboardWallet />, "Loading wallet...")} />
              <Route path="transactions" element={suspense(<DashboardTransactions />, "Loading...")} />
              <Route path="settlements" element={suspense(<DashboardSettlements />, "Loading settlements...")} />
              <Route path="pg-settlement" element={suspense(<DashboardPGSettlement />, "Loading PG settlements...")} />
              <Route path="pg-settlements" element={suspense(<DashboardPGSettlement />, "Loading PG settlements...")} />
              {/* Transactional Services (Retailers & Admin Only — Hidden from Distributor hierarchy) */}
              <Route path="aeps" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardAEPS />, "Loading...")}</ProtectedRoute>} />
              <Route path="bbps" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardBBPS />, "Loading...")}</ProtectedRoute>} />
              <Route path="bbps-ab" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardBBPSAb />, "Loading...")}</ProtectedRoute>} />
              <Route path="recharge" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardRecharge />, "Loading...")}</ProtectedRoute>} />
              <Route path="loan" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardLoan />, "Loading...")}</ProtectedRoute>} />
              <Route path="credit-card" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardCreditCard />, "Loading...")}</ProtectedRoute>} />
              <Route path="cc-bill-pay" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardCCBillPay />, "Loading...")}</ProtectedRoute>} />
              <Route path="payout" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPayout />, "Loading...")}</ProtectedRoute>} />
              <Route path="payout-ab" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPayout mode="payout_ab" />, "Loading...")}</ProtectedRoute>} />
              <Route path="payout-qr" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPayout mode="payout_qr" />, "Loading...")}</ProtectedRoute>} />
              <Route path="matm" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardMATM />, "Loading...")}</ProtectedRoute>} />
              <Route path="bank-account" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardBankAccount />, "Loading...")}</ProtectedRoute>} />
              <Route path="pan" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPAN />, "Loading...")}</ProtectedRoute>} />
              <Route path="ppi-wallet" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPPIWallet />, "Loading...")}</ProtectedRoute>} />
              <Route path="travel-booking" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardTravelBooking />, "Loading...")}</ProtectedRoute>} />
              <Route path="travel-package" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardTravelPackage />, "Loading...")}</ProtectedRoute>} />
              <Route path="insurance" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardInsurance />, "Loading...")}</ProtectedRoute>} />
              <Route path="pg" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPG />, "Loading...")}</ProtectedRoute>} />
              <Route path="pos" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardPOS />, "Loading...")}</ProtectedRoute>} />
              <Route path="sound-box" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardSoundBox />, "Loading...")}</ProtectedRoute>} />
              <Route path="upi-qr" element={<ProtectedRoute allowedRoles={["retailer", "admin"]}>{suspense(<DashboardUPIQR />, "Loading...")}</ProtectedRoute>} />
              {/* Management */}
              <Route path="commissions" element={<ProtectedRoute minRole="distributor" requiredPermission="can_manage_commissions">{suspense(<DashboardCommissions />, "Loading...")}</ProtectedRoute>} />
              <Route path="set-limit" element={<ProtectedRoute minRole="distributor">{suspense(<DashboardSetLimit />, "Loading limits...")}</ProtectedRoute>} />
              <Route path="limits" element={<ProtectedRoute minRole="distributor">{suspense(<DashboardSetLimit />, "Loading limits...")}</ProtectedRoute>} />
              <Route path="kyc" element={<ProtectedRoute>{suspense(<DashboardKYC />, "Loading...")}</ProtectedRoute>} />
              <Route path="reports" element={suspense(<DashboardReports />, "Loading...")} />
              <Route path="reconciliation" element={<ProtectedRoute allowedRoles={["admin"]}>{suspense(<DashboardReconciliation />, "Loading...")}</ProtectedRoute>} />
              <Route path="staff-management" element={<ProtectedRoute allowedRoles={["admin"]} masterOnly>{suspense(<DashboardStaffManagement />, "Loading...")}</ProtectedRoute>} />
              <Route path="service-management" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_services">{suspense(<DashboardServiceManagement />, "Loading...")}</ProtectedRoute>} />
              <Route path="security" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_security">{suspense(<DashboardSecurity />, "Loading...")}</ProtectedRoute>} />
              <Route path="system-logs" element={<ProtectedRoute allowedRoles={["admin"]}>{suspense(<DashboardSystemLogs />, "Loading logs...")}</ProtectedRoute>} />
              <Route path="settings" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_settings">{suspense(<DashboardSettings />, "Loading...")}</ProtectedRoute>} />
              <Route path="rate-setting" element={suspense(<DashboardPOSRateSetting />, "Loading...")} />
              <Route path="rates" element={suspense(<DashboardPOSRateSetting />, "Loading...")} />
              <Route path="pos-rates" element={suspense(<DashboardPOSRateSetting initialTab="default-rates" />, "Loading...")} />
              <Route path="pg-rates" element={suspense(<DashboardPOSRateSetting initialTab="default-rates" />, "Loading...")} />
              <Route path="payout-rates" element={suspense(<DashboardPOSRateSetting initialTab="payout-ranges" />, "Loading...")} />
              <Route path="qr-rates" element={suspense(<DashboardPOSRateSetting initialTab="qr-ranges" />, "Loading...")} />
              <Route path="inventory" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_inventory">{suspense(<DashboardInventory />, "Loading inventory...")}</ProtectedRoute>} />
              <Route path="my-inventory" element={suspense(<DashboardMyInventory />, "Loading my inventory...")} />
              {/* User Settings (non-admin) */}
              <Route path="commission-plan" element={suspense(<DashboardCommissionPlan />, "Loading...")} />
              <Route path="profile" element={suspense(<DashboardProfile />, "Loading...")} />
              <Route path="tpin" element={suspense(<DashboardTpin />, "Loading...")} />
              <Route path="change-password" element={suspense(<DashboardChangePassword />, "Loading...")} />
              <Route path="certificate" element={suspense(<DashboardCertificate />, "Loading...")} />
              <Route path="support" element={suspense(<DashboardSupport />, "Loading...")} />
            </Route>

            {/* Dedicated Admin Portal Routes — strictly protected for admin only */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  {suspense(<DashboardLayout />, "Loading Admin Portal...")}
                </ProtectedRoute>
              }
            >
              <Route index element={suspense(<DashboardOverview />, "Loading...")} />
              <Route path="users" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_users">{suspense(<DashboardUsers />, "Loading users...")}</ProtectedRoute>} />
              <Route path="staff-management" element={<ProtectedRoute allowedRoles={["admin"]} masterOnly>{suspense(<DashboardStaffManagement />, "Loading...")}</ProtectedRoute>} />
              <Route path="service-management" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_services">{suspense(<DashboardServiceManagement />, "Loading...")}</ProtectedRoute>} />
              <Route path="security" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_security">{suspense(<DashboardSecurity />, "Loading...")}</ProtectedRoute>} />
              <Route path="system-logs" element={<ProtectedRoute allowedRoles={["admin"]}>{suspense(<DashboardSystemLogs />, "Loading logs...")}</ProtectedRoute>} />
              <Route path="settings" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_settings">{suspense(<DashboardSettings />, "Loading...")}</ProtectedRoute>} />
              <Route path="rates" element={suspense(<DashboardPOSRateSetting />, "Loading...")} />
              <Route path="rate-setting" element={suspense(<DashboardPOSRateSetting />, "Loading...")} />
              <Route path="inventory" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_inventory">{suspense(<DashboardInventory />, "Loading inventory...")}</ProtectedRoute>} />
              <Route path="kyc" element={suspense(<DashboardKYC />, "Loading...")} />
              <Route path="reports" element={suspense(<DashboardReports />, "Loading...")} />
              <Route path="reconciliation" element={suspense(<DashboardReconciliation />, "Loading...")} />
              <Route path="settlements" element={suspense(<DashboardSettlements />, "Loading...")} />
              <Route path="transactions" element={suspense(<DashboardTransactions />, "Loading...")} />
            </Route>

            {/* Dedicated Staff / Employee Portal Routes — strictly protected for staff/admin only */}
            <Route
              path="/staff"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  {suspense(<DashboardLayout />, "Loading Staff Portal...")}
                </ProtectedRoute>
              }
            >
              <Route index element={suspense(<DashboardOverview />, "Loading...")} />
              <Route path="users" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_users">{suspense(<DashboardUsers />, "Loading users...")}</ProtectedRoute>} />
              <Route path="kyc" element={suspense(<DashboardKYC />, "Loading...")} />
              <Route path="reports" element={suspense(<DashboardReports />, "Loading...")} />
              <Route path="inventory" element={<ProtectedRoute allowedRoles={["admin"]} requiredPermission="can_manage_inventory">{suspense(<DashboardInventory />, "Loading inventory...")}</ProtectedRoute>} />
            </Route>

            <Route path="*" element={suspense(<NotFound />, "Loading...")} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
