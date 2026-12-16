/**
 * Client-Side Console Masking & Data Redaction Utilities
 * Prevents sensitive financial, identity, and authentication data from appearing in browser DevTools.
 */

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "access_token",
  "authorization",
  "tpin",
  "secret",
  "apikey",
  "otp",
]);

/**
 * Mask account number for UI display (e.g. 123456789012 -> ******9012)
 */
export function maskAccountNumber(acc: string | number | null | undefined): string {
  if (!acc) return "—";
  const str = String(acc).trim();
  if (str.length <= 4) return "••••";
  return `•••• •••• ${str.slice(-4)}`;
}

/**
 * Mask mobile number for UI display (e.g. 9876543210 -> ******3210)
 */
export function maskMobile(mobile: string | number | null | undefined): string {
  if (!mobile) return "—";
  const str = String(mobile).trim();
  if (str.length <= 4) return "••••";
  return `••••••${str.slice(-4)}`;
}

/**
 * Mask email for UI display (e.g. retailer@pramanpay.tech -> r•••••@pramanpay.tech)
 */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "—";
  const str = String(email).trim();
  const parts = str.split("@");
  if (parts.length !== 2) return "••••";
  const name = parts[0];
  const domain = parts[1];
  const maskedName = name.length > 2 ? `${name[0]}••••${name[name.length - 1]}` : `${name[0]}••••`;
  return `${maskedName}@${domain}`;
}

/**
 * Mask PAN card number (e.g. ABCDE1234F -> ABCDE••••F)
 */
export function maskPan(pan: string | null | undefined): string {
  if (!pan) return "—";
  const str = String(pan).trim().toUpperCase();
  if (str.length !== 10) return "••••";
  return `${str.slice(0, 5)}••••${str.slice(-1)}`;
}

/**
 * Mask Aadhaar number (e.g. 123456789012 -> •••• •••• 9012)
 */
export function maskAadhaar(aadhaar: string | number | null | undefined): string {
  if (!aadhaar) return "—";
  const str = String(aadhaar).trim();
  if (str.length < 4) return "••••";
  return `•••• •••• ${str.slice(-4)}`;
}

/**
 * Deeply mask arbitrary string tokens, passwords, and accounts
 */
function maskClientString(input: string): string {
  if (typeof input !== "string") return input;

  return input
    .replace(/Bearer\s+[A-Za-z0-9-_=.]+/gi, "Bearer [TOKEN_MASKED]")
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[JWT_MASKED]")
    .replace(/("(?:password|tpin|token|secret)":\s*")([^"]+)(")/gi, '$1***MASKED***$3')
    .replace(/(accountNumber["':\s=]+)(\d{5,14})(\d{4})/gi, "$1******$3")
    .replace(/(mobile["':\s=]+)([6-9]\d{2})\d{4}(\d{4})/gi, "$1******$3");
}

function maskClientData(item: any, depth = 0): any {
  if (depth > 5) return "[Max Depth]";
  if (item === null || item === undefined) return item;

  if (typeof item === "string") {
    return maskClientString(item);
  }

  if (typeof item === "number" || typeof item === "boolean") {
    return item;
  }

  if (Array.isArray(item)) {
    return item.map((sub) => maskClientData(sub, depth + 1));
  }

  if (item instanceof Error) {
    const copy = new Error(maskClientString(item.message));
    copy.name = item.name;
    return copy;
  }

  if (typeof item === "object") {
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(item)) {
      const lower = key.toLowerCase().replace(/[-_]/g, "");
      if (SENSITIVE_KEYS.has(lower)) {
        sanitized[key] = "***MASKED***";
      } else {
        sanitized[key] = maskClientData(value, depth + 1);
      }
    }
    return sanitized;
  }

  return item;
}

/**
 * Initializes browser console masking and production suppression
 */
export function initClientConsoleMasker() {
  const isProd = import.meta.env.PROD;

  if (isProd) {
    // In production, completely silence standard logs and debug
    console.log = () => {};
    console.info = () => {};
    console.debug = () => {};

    // Keep sanitized warnings and errors only
    const origWarn = console.warn;
    const origError = console.error;

    console.warn = (...args: any[]) => {
      origWarn.apply(console, args.map((a) => maskClientData(a)));
    };

    console.error = (...args: any[]) => {
      origError.apply(console, args.map((a) => maskClientData(a)));
    };
  } else {
    // In development, mask sensitive fields in all console calls
    const origLog = console.log;
    const origWarn = console.warn;
    const origError = console.error;

    console.log = (...args: any[]) => {
      origLog.apply(console, args.map((a) => maskClientData(a)));
    };
    console.warn = (...args: any[]) => {
      origWarn.apply(console, args.map((a) => maskClientData(a)));
    };
    console.error = (...args: any[]) => {
      origError.apply(console, args.map((a) => maskClientData(a)));
    };
  }
}
