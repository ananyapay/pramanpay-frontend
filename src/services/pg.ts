import { apiFetch } from "./api";

export interface PgInitiateRequest {
  amount: number;
  clientRef?: string;
  returnUrl?: string;
  customerName?: string;
  customerMobile?: string;
  customerEmail?: string;
  cardNumber?: string;
  cardClassification?: string;
}

export interface PgInitiateResponse {
  success: boolean;
  message: string;
  data: {
    clientRef: string;
    orderId: string;
    amount: number;
    paymentUrl: string;
    status: string;
    provider?: string;
    gateway?: string;
    createdAt: string;
  };
  warning?: string;
}

export interface PgStatusResponse {
  success: boolean;
  message: string;
  data: {
    clientRef: string;
    orderId: string;
    paymentId?: string;
    amount: number;
    charges?: number;
    netAmount?: number;
    status: "INITIATED" | "SUCCESS" | "FAILED" | "PENDING" | string;
    paymentUrl?: string;
    provider?: string;
    createdAt?: string;
    updatedAt?: string;
  };
}

export interface PgTransactionItem {
  id: string;
  userId: string;
  serviceType: string;
  type?: string;
  sender?: string;
  beneficiary?: string;
  bank?: string;
  consumer?: string;
  category?: string;
  provider?: string;
  amount: number | string;
  status: string;
  refId?: string;
  clientRefId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PgWebhookConfigResponse {
  success: boolean;
  callbackUrl: string;
  supportedPayload?: Record<string, any>;
  message?: string;
}

export const pgIntegrationService = {
  // Initiate payment order (PG 1)
  initiate: async (payload: PgInitiateRequest): Promise<PgInitiateResponse> => {
    return apiFetch("/client/pg/initiate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Initiate payment order (PG 2)
  initiateV3: async (payload: PgInitiateRequest): Promise<PgInitiateResponse> => {
    return apiFetch("/client/pg/v3/initiate", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Check pay-in status using clientRef
  checkStatus: async (clientRef: string): Promise<PgStatusResponse> => {
    return apiFetch(`/client/pg/status/${encodeURIComponent(clientRef)}`);
  },

  // Force sync status with upstream gateway switch
  syncStatus: async (clientRef: string): Promise<PgStatusResponse> => {
    return apiFetch(`/client/pg/sync/${encodeURIComponent(clientRef)}`, {
      method: "POST",
    });
  },

  // Get recent PG transactions
  getTransactions: async (limit = 50): Promise<{ success: boolean; data: PgTransactionItem[] }> => {
    return apiFetch(`/client/pg/transactions?limit=${encodeURIComponent(limit)}`);
  },

  // Get outbound server IP for Gateway whitelist
  getServerIp: async (): Promise<{ success: boolean; ip: string }> => {
    return apiFetch("/client/pg/server-ip");
  },

  // Get live dynamic charge quote before payment
  getChargeQuote: async (
    amount: number,
    gateway: "pg1" | "pg2" = "pg1",
    settlementType?: "T0" | "T1",
    cardNumber?: string,
    classification?: string
  ): Promise<{
    success: boolean;
    amount: number;
    gateway: string;
    settlementType: string;
    cardInfo?: {
      network: string;
      cardType: string;
      classification: string;
      brandName: string;
      fullLabel: string;
      maskedCard?: string;
      isValidLength: boolean;
    };
    ratePercent: number;
    chargeAmount: number;
    netSettlementAmount: number;
    rateFound: boolean;
  }> => {
    let url = `/client/pg/quote?amount=${encodeURIComponent(amount)}&gateway=${encodeURIComponent(gateway)}`;
    if (settlementType) url += `&settlementType=${encodeURIComponent(settlementType)}`;
    if (cardNumber) url += `&cardNumber=${encodeURIComponent(cardNumber)}`;
    if (classification) url += `&classification=${encodeURIComponent(classification)}`;
    return apiFetch(url);
  },

  // Get configured webhook URL
  getWebhookConfig: async (): Promise<PgWebhookConfigResponse> => {
    return apiFetch("/client/pg/webhook-config");
  },

  // Save or clear configured webhook URL
  saveWebhookConfig: async (callbackUrl: string, password?: string): Promise<PgWebhookConfigResponse> => {
    return apiFetch("/client/pg/webhook-config", {
      method: "POST",
      body: JSON.stringify({ callbackUrl, password }),
    });
  },
};
