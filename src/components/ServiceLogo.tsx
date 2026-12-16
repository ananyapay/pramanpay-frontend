import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface ServiceLogoProps {
  serviceKey?: string | null;
  className?: string;
}

/**
 * Market-standard vector logos for Indian fintech services (BBPS Bharat BillPay,
 * NPCI UPI QR, PG Gateway, Credit Card Bill Pay, IMPS/NEFT Payout, AEPS Aadhaar,
 * DMT, Recharge, POS, PAN, SoundBox, etc.).
 */
export function ServiceLogo({ serviceKey, className }: ServiceLogoProps) {
  const uid = useId().replace(/:/g, "");
  const key = String(serviceKey || "").toLowerCase().replace(/-/g, "_").trim();
  const baseCls = cn("w-5 h-5 shrink-0 inline-flex items-center justify-center", className);

  // 1. BBPS (Bharat BillPay / Bharat Connect iconic orange & navy B emblem)
  if (key === "bbps" || key === "bbps_ab" || key === "bbpsab") {
    return (
      <span className={cn(baseCls, "rounded-lg bg-white border border-orange-200/80 p-0.5 shadow-2xs relative overflow-hidden")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#ffffff" />
          {/* Navy lower/outer Bharat B curve */}
          <path
            d="M10 8h9.2c3.5 0 5.8 1.9 5.8 4.8 0 1.9-1 3.4-2.7 4.2 2.2.7 3.5 2.4 3.5 4.7 0 3.4-2.7 5.6-6.7 5.6H10V8zm4.2 7.5h4.4c1.4 0 2.3-.7 2.3-1.9s-.9-1.9-2.3-1.9h-4.4v3.8zm0 8h4.8c1.6 0 2.6-.8 2.6-2.1s-1-2.1-2.6-2.1h-4.8v4.2z"
            fill={key === "bbps_ab" ? "#0D9488" : "#1B3B8B"}
          />
          {/* Iconic Orange Bharat BillPay ribbon arrow */}
          <path d="M21 7l6.5 4.5-6.5 4.5v-3H14v-3h7V7z" fill={key === "bbps_ab" ? "#10B981" : "#F26B21"} />
          <path d="M9 28.5h18" stroke="#16803C" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  // 2. UPI / UPI QR (NPCI BHIM UPI double-chevron + QR finder corners)
  if (key === "upi_qr" || key === "qr") {
    return (
      <span className={cn(baseCls, "rounded-lg bg-white border border-slate-200/90 p-0.5 shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#ffffff" />
          {/* QR corners */}
          <path d="M5 10V6a1 1 0 0 1 1-1h4M26 5h4a1 1 0 0 1 1 1v4M31 26v4a1 1 0 0 1-1 1h-4M10 31H6a1 1 0 0 1-1-1v-4" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          {/* UPI Orange & Green double chevron */}
          <path d="M13 10.5l7.5 7.5-7.5 7.5h4.2l7.5-7.5-7.5-7.5H13z" fill="#F47920" />
          <path d="M18.2 10.5l7.5 7.5-7.5 7.5h4.2L29.9 18l-7.5-7.5h-4.2z" fill="#098842" />
        </svg>
      </span>
    );
  }

  // 3. Payment Gateway (PG / CO PG1 / CS PG2 — Card + Contactless Gateway Shield)
  if (key === "pg" || key === "co_pg1" || key === "cs_pg2") {
    const gradId = `pgGrad_${uid}`;
    const startCol = key === "cs_pg2" ? "#059669" : key === "co_pg1" ? "#2563EB" : "#4F46E5";
    const endCol = key === "cs_pg2" ? "#0D9488" : key === "co_pg1" ? "#1D4ED8" : "#7C3AED";
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={startCol} />
              <stop offset="100%" stopColor={endCol} />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="34" height="34" rx="8" fill={`url(#${gradId})`} />
          {/* Card body */}
          <rect x="6" y="10" width="24" height="16" rx="3" fill="#ffffff" fillOpacity="0.95" />
          <rect x="6" y="13.5" width="24" height="3" fill="#1E293B" />
          {/* EMV gold chip + contactless arcs */}
          <rect x="9" y="19" width="5" height="4" rx="1" fill="#F59E0B" />
          <circle cx="24" cy="21" r="2.2" fill="#EF4444" fillOpacity="0.9" />
          <circle cx="26.5" cy="21" r="2.2" fill="#F59E0B" fillOpacity="0.9" />
        </svg>
      </span>
    );
  }

  // 4. Credit Card Bill Pay / Credit Card (Classic dual-circle + gold EMV chip + ₹)
  if (key === "cc_bill_pay" || key === "credit_card") {
    const gradId = `ccGrad_${uid}`;
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="34" height="34" rx="8" fill={`url(#${gradId})`} />
          <rect x="5.5" y="9" width="25" height="18" rx="3" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
          {/* Gold EMV chip */}
          <rect x="8.5" y="13" width="5.5" height="4.2" rx="1" fill="#FBBF24" />
          {/* Rupee mark & card scheme circles */}
          <text x="8.8" y="23.5" fontSize="6.5" fontWeight="bold" fill="#34D399" fontFamily="sans-serif">
            ₹
          </text>
          <circle cx="23.5" cy="21.5" r="2.6" fill="#EB001B" />
          <circle cx="26.5" cy="21.5" r="2.6" fill="#F79E1B" fillOpacity="0.9" />
        </svg>
      </span>
    );
  }

  // 5. Payout / IMPS / NEFT Instant Bank Transfer (Payout AB & Payout QR)
  if (key === "payout" || key === "payout_ab" || key === "payout_qr" || key === "payoutqr") {
    const gradId = `poGrad_${uid}`;
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#059669" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="34" height="34" rx="8" fill={`url(#${gradId})`} />
          {/* Bank roof & pillars */}
          <path d="M18 7l10 5H8l10-5z" fill="#ffffff" />
          <rect x="10" y="13.5" width="2.5" height="7" fill="#ffffff" />
          <rect x="16.75" y="13.5" width="2.5" height="7" fill="#ffffff" />
          <rect x="23.5" y="13.5" width="2.5" height="7" fill="#ffffff" />
          {/* Fast transfer arrow */}
          <path d="M9 24.5h13v-2.2l5 3.7-5 3.7v-2.2H9v-3z" fill="#FDE047" />
        </svg>
      </span>
    );
  }

  // 6. AEPS (Aadhaar Red/Gold Sun Arc + Biometric Fingerprint)
  if (key === "aeps") {
    return (
      <span className={cn(baseCls, "rounded-lg bg-white border border-red-200/80 p-0.5 shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#ffffff" />
          {/* Aadhaar tri-arc motif */}
          <path d="M7 13a11 11 0 0 1 22 0" stroke="#D9232A" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M10.5 14.5a7.5 7.5 0 0 1 15 0" stroke="#F59E0B" strokeWidth="2.3" strokeLinecap="round" fill="none" />
          {/* Biometric fingerprint ridges */}
          <path d="M13.5 27c0-3 2-5.5 4.5-5.5s4.5 2.5 4.5 5.5" stroke="#1E293B" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path d="M16 28.5c0-2 1-4 2-4s2 2 2 4" stroke="#D9232A" strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path d="M11 25.5c.4-4 3.3-7 7-7s6.6 3 7 7" stroke="#475569" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        </svg>
      </span>
    );
  }

  // 7. DMT / Remittance (Money Transfer ₹ + Arrows)
  if (key === "dmt" || key === "remittance") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#0284C7" />
          <circle cx="18" cy="18" r="9.5" fill="#ffffff" />
          <text x="18" y="22.5" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#0284C7" fontFamily="sans-serif">
            ₹
          </text>
          <path d="M24 7l5 4-5 4v-2.5H19v-3h5V7z" fill="#FDE047" />
        </svg>
      </span>
    );
  }

  // 8. Mobile / DTH Recharge
  if (key === "recharge") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#7C3AED" />
          <rect x="10.5" y="5.5" width="15" height="25" rx="3" fill="#ffffff" />
          <rect x="12.5" y="9" width="11" height="16" rx="1.2" fill="#EDE9FE" />
          {/* Signal bolt */}
          <path d="M19 11l-4 6.5h3l-1 5 4-6.5h-3l1-5z" fill="#F59E0B" />
          <circle cx="18" cy="27.5" r="1.2" fill="#7C3AED" />
        </svg>
      </span>
    );
  }

  // 9. POS / Micro-ATM
  if (key === "pos" || key === "matm") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill={key === "matm" ? "#0EA5E9" : "#2563EB"} />
          {/* Receipt slip */}
          <rect x="12" y="5" width="12" height="6" rx="1" fill="#F8FAFC" />
          {/* Terminal body */}
          <rect x="9.5" y="9.5" width="17" height="21" rx="3" fill="#ffffff" />
          <rect x="12" y="12" width="12" height="7" rx="1.2" fill="#1E293B" />
          {/* Keypad dots */}
          <circle cx="14" cy="22.5" r="1.1" fill="#64748B" />
          <circle cx="18" cy="22.5" r="1.1" fill="#64748B" />
          <circle cx="22" cy="22.5" r="1.1" fill="#64748B" />
          <circle cx="14" cy="26.5" r="1.1" fill="#64748B" />
          <circle cx="18" cy="26.5" r="1.1" fill="#10B981" />
          <circle cx="22" cy="26.5" r="1.1" fill="#EF4444" />
        </svg>
      </span>
    );
  }

  // 10. PAN Card (NSDL / UTI ID badge)
  if (key === "pan") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#0F766E" />
          <rect x="5.5" y="8.5" width="25" height="19" rx="2.5" fill="#E0F2FE" />
          <rect x="5.5" y="8.5" width="25" height="4.5" rx="1.5" fill="#0369A1" />
          {/* Photo box */}
          <rect x="8" y="15.5" width="6.5" height="8" rx="1" fill="#38BDF8" />
          <line x1="17" y1="16.5" x2="27" y2="16.5" stroke="#0F172A" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="17" y1="20" x2="25" y2="20" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="17" y1="23.5" x2="23" y2="23.5" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  // 11. SoundBox
  if (key === "sound_box") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#16A34A" />
          <rect x="9" y="8" width="14" height="21" rx="3" fill="#ffffff" />
          <circle cx="16" cy="15.5" r="4" fill="#16A34A" />
          <text x="16" y="25.5" textAnchor="middle" fontSize="6.5" fontWeight="bold" fill="#1E293B" fontFamily="sans-serif">
            ₹
          </text>
          {/* Sound waves */}
          <path d="M25.5 13a5.5 5.5 0 0 1 0 9" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M28.5 10.5a9 9 0 0 1 0 14" stroke="#FDE047" strokeWidth="2" strokeLinecap="round" fill="none" />
        </svg>
      </span>
    );
  }

  // 12. Insurance / Loan / Travel / Wallet / Bank Account
  if (key === "insurance") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#E11D48" />
          <path d="M18 6l10 4v7c0 6.2-4.2 11.3-10 13-5.8-1.7-10-6.8-10-13v-7l10-4z" fill="#ffffff" />
          <path d="M16.5 13h3v3.5H23v3h-3.5V23h-3v-3.5H13v-3h3.5V13z" fill="#E11D48" />
        </svg>
      </span>
    );
  }

  if (key === "loan") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#D97706" />
          <circle cx="18" cy="18" r="10" fill="#FEF3C7" />
          <text x="18" y="23" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#B45309" fontFamily="sans-serif">
            ₹
          </text>
        </svg>
      </span>
    );
  }

  if (key === "ppi_wallet") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#6366F1" />
          <rect x="7" y="10" width="22" height="17" rx="3" fill="#ffffff" />
          <rect x="20" y="15.5" width="9" height="6" rx="1.5" fill="#4F46E5" />
          <circle cx="23.5" cy="18.5" r="1.3" fill="#FDE047" />
        </svg>
      </span>
    );
  }

  if (key === "travel_booking" || key === "travel_package") {
    return (
      <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
        <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
          <rect x="1" y="1" width="34" height="34" rx="8" fill="#0EA5E9" />
          <path d="M27.5 11.5L19.5 15l-6-4.5-2.2 1.2 4.3 5.5-5 2.5-2.6-1.5-1.5.9 3.5 3.9 5.3-1.4 3.8 5.2 2.1-1.1-1.3-6.4 7.7-3.8c1-.5 1.3-1.6.9-2.5-.4-.9-1.5-1.4-2.4-.9z" fill="#ffffff" />
        </svg>
      </span>
    );
  }

  // Default / Bank Account / Fallback fintech ₹ badge
  return (
    <span className={cn(baseCls, "rounded-lg overflow-hidden shadow-2xs")}>
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <rect x="1" y="1" width="34" height="34" rx="8" fill="#334155" />
        <path d="M18 7l10 5H8l10-5z" fill="#ffffff" />
        <rect x="10.5" y="14" width="3" height="9" fill="#ffffff" />
        <rect x="16.5" y="14" width="3" height="9" fill="#ffffff" />
        <rect x="22.5" y="14" width="3" height="9" fill="#ffffff" />
        <rect x="8" y="25" width="20" height="3" rx="1" fill="#38BDF8" />
      </svg>
    </span>
  );
}
