import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import usePageTitle from "@/hooks/usePageTitle";
import { ShieldCheck, Scale, FileText, AlertTriangle, HelpCircle, PhoneCall, Mail } from "lucide-react";

export default function TermsPage() {
  usePageTitle("PramanPay | Terms & Conditions");

  return (
    <div className="min-h-screen bg-gradient-hero">
      <div className="container mx-auto px-4 pt-28 pb-16">
        {/* Navigation Bar */}
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img src="/pramanpay-logo.png" alt="PramanPay Logo" className="h-8 w-8 object-contain rounded-lg drop-shadow" />
            <span className="font-extrabold text-2xl tracking-tight text-primary">PramanPay</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/services">
              <Button variant="hero-outline" size="sm">Services</Button>
            </Link>
            <Link to="/login">
              <Button variant="hero" size="sm">Login</Button>
            </Link>
          </div>
        </div>

        {/* Header */}
        <div className="mt-10 mx-auto max-w-4xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary mb-3">
            <Scale className="w-3.5 h-3.5" />
            Legal Agreement
          </div>
          <h1 className="text-4xl sm:text-5xl font-heading font-bold text-foreground">
            Terms & Conditions
          </h1>
          <div className="text-sm text-muted-foreground mt-3">
            Last Updated: <span className="text-foreground font-medium">October 24, 2026</span> • Effective Immediately
          </div>

          <div className="mt-8 rounded-2xl border border-border bg-gradient-card p-8 sm:p-10 shadow-elevated space-y-8 text-muted-foreground leading-relaxed">
            
            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <FileText className="w-5 h-5 text-primary" />
                1. Acceptance of Terms & Service Scope
              </div>
              <p className="text-sm">
                These Master Terms & Conditions (&quot;Terms&quot;) govern the access and use of the financial technology platform, payment gateway (Pay-In), automated API payout switches, AEPS, BBPS, recharge, and related banking middleware services operated under the brand name <strong>PramanPay</strong> (&quot;Company&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;).
              </p>
              <p className="text-sm">
                By registering an account, integrating our APIs, depositing funds, or using any service through <strong>https://pramanpay.tech</strong>, you (&quot;User&quot;, &quot;Merchant&quot;, &quot;Retailer&quot;, &quot;Distributor&quot;, or &quot;Partner&quot;) explicitly acknowledge, agree, and bind yourself to these Terms and our Privacy & Refund Policies.
              </p>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                2. User Eligibility & Mandatory KYC Compliance
              </div>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>User must be an Indian citizen of at least 18 years of age or a legally recognized business entity registered in India.</li>
                <li><strong>Strict KYC Obligation:</strong> In accordance with RBI Master Directions on KYC, Prevention of Money Laundering Act (PMLA) 2002, and applicable rules, users must provide valid PAN card, Aadhaar verification, GSTIN (if applicable), and active commercial bank account proof prior to service activation.</li>
                <li>PramanPay reserves the absolute right to suspend or terminate accounts where fraudulent, forged, or mismatched documents are presented.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <Scale className="w-5 h-5 text-cyan-400" />
                3. Wallet, Balance & Payout Switch Execution
              </div>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li><strong>Prepaid Model:</strong> All payout transfers (IMPS, NEFT, RTGS) operate strictly on a prepaid wallet model. Transfers are permitted only up to the available cleared balance plus applicable transaction charges.</li>
                <li><strong>Duplicate Protection Guard:</strong> To prevent double debit and duplicate payment submissions, backend systems enforce a strict cooldown interval on identical beneficiary/amount pairs and enforce unique idempotency on <code>clientRef</code>.</li>
                <li><strong>Network Latency & Bank Sync:</strong> Transfers routed through NPCI and partner bank switches may occasionally experience intermittent bank downtime or &quot;PENDING&quot; statuses. Final reconciliation will occur once confirmed via downstream bank webhooks.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                4. Prohibited Activities & AML Policy
              </div>
              <p className="text-sm">
                Users are strictly prohibited from utilizing PramanPay infrastructure for:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>Unauthorized money pooling, pyramid schemes, illicit remittances, or crypto/hawala arbitrage.</li>
                <li>Unlawful online betting, gambling, deceptive MLM operations, or unlicensed credit schemes.</li>
                <li>Transactions involving sanctioned individuals or entities identified under the Ministry of Home Affairs or international sanctions lists.</li>
              </ul>
              <p className="text-sm text-amber-400 font-medium pt-1">
                Violations will result in instantaneous freezing of wallet balances, forfeiture of access, and immediate reporting to law enforcement authorities and Financial Intelligence Unit (FIU-IND).
              </p>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <FileText className="w-5 h-5 text-primary" />
                5. Fees, Commissions & Tax Deductions
              </div>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>PramanPay levies service charges, gateway MDR, and transaction fees as configured in user commission slabs or merchant agreements.</li>
                <li>Applicable Goods & Services Tax (GST) and Tax Deducted at Source (TDS) under Section 194H of the Income Tax Act will be deducted where legally required.</li>
                <li>Commissions credited to partner wallets are subject to periodic audit and clawback in case of subsequent fraudulent chargebacks or failed underlying orders.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                6. Security & Credential Protection
              </div>
              <ul className="list-disc pl-5 space-y-2 text-sm">
                <li>Users are exclusively responsible for maintaining the confidentiality of their Login ID, Password, Two-Factor Authentication (OTP), T-PIN, and API Keys (<code>x-client-id</code> and <code>x-api-key</code>).</li>
                <li>PramanPay personnel will <strong>NEVER</strong> ask for your password, T-PIN, or confidential API secret keys via phone, SMS, or email.</li>
                <li>All API requests originating with valid merchant credentials will be legally deemed authorized by the merchant.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2.5 text-lg font-heading font-bold text-foreground">
                <Scale className="w-5 h-5 text-cyan-400" />
                7. Limitation of Liability & Force Majeure
              </div>
              <p className="text-sm">
                PramanPay provides software switch services &quot;AS IS&quot; and &quot;AS AVAILABLE&quot;. We are not liable for transaction failures, delivery delays, or losses caused by NPCI switch failures, underlying bank server outages, national telecommunication breakdowns, or unforeseen regulatory directives. Our cumulative aggregate liability is strictly limited to the transaction fee retained by PramanPay on the specific transaction in dispute.
              </p>
            </section>

            {/* Grievance & Legal Contact Card */}
            <div className="mt-8 rounded-2xl border border-primary/20 bg-primary/5 p-6 space-y-3">
              <div className="font-heading font-bold text-foreground flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-primary" />
                8. Grievance Redressal & Legal Jurisdiction
              </div>
              <p className="text-sm leading-relaxed">
                In compliance with the Information Technology Act 2000 and consumer protection guidelines, any grievance or dispute regarding service execution or policy enforcement may be addressed to our designated officer:
              </p>
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-sm font-medium text-foreground">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-primary" />
                  <a href="mailto:support@pramanpay.tech" className="hover:underline">
                    support@pramanpay.tech
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-emerald-400" />
                  <span>+91 98765 43210</span>
                </div>
              </div>
              <div className="pt-2 text-xs text-muted-foreground">
                <strong>Jurisdiction:</strong> These Terms are governed by the laws of the Republic of India. Courts situated in New Delhi, India shall have exclusive jurisdiction over any disputes arising under this agreement.
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
