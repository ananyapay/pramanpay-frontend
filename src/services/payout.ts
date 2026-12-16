import { apiFetch } from "./api";

export interface PayoutBank {
  code: string;
  name: string;
}

export interface PayoutState {
  code: string;
  name: string;
}

export interface PayoutPurpose {
  code: string;
  name: string;
}

export interface PayoutChargeQuote {
  success: boolean;
  requestedAmount: number;
  chargeAmount: string;
  grossDebitAmount: string;
  netPayoutAmount: string;
  mode: string;
}

export interface PayoutTransferRequest {
  amount: number;
  accountNumber: string;
  ifscCode: string;
  beneficiaryName: string;
  bankName: string;
  emailId: string;
  purpose: string;
  mobile: string;
  transferMode: "IMPS" | "NEFT" | "RTGS";
  clientRef: string;
  latitude: string;
  longitude: string;
  beneficiaryStateCode: string;
  bankNameCode: string;
  paymentPurposeCode: string;
  tpin?: string;
}

export interface PayoutTransferResponse {
  success: boolean;
  message: string;
  clientRef: string;
  amount: string;
  requestedAmount: string;
  chargeAmount: string;
  grossDebitAmount: string;
  netPayoutAmount: string;
  status: string;
}

export interface PayoutStatusResponse {
  success: boolean;
  clientRef: string;
  status: string;
  amount: string;
  createdAt?: string;
  isLocalOnly?: boolean;
  message?: string;
  gatewayData?: any;
  syncedFromGateway?: boolean;
}

export interface SavedBeneficiary {
  id: string;
  beneficiaryName: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  bankNameCode?: string;
  beneficiaryStateCode?: string;
  mobile?: string;
  emailId?: string;
  isVerified?: boolean;
  verifiedName?: string;
  utrNumber?: string;
  verifiedAt?: string;
  createdAt?: string;
}

export interface PennyDropVerifyRequest {
  account_number: string;
  ifsc_code: string;
  beneficiary_name?: string;
  bank_name?: string;
  tpin?: string;
}

export interface PennyDropVerifyResponse {
  success: boolean;
  code: number;
  message: string;
  data: {
    reference_id: string;
    gateway_txn_id?: string;
    utr_number?: string;
    account_exists: boolean;
    full_name: string;
    status: string;
    charge_amount: number;
    total_deducted: number;
    account_number: string;
    ifsc_code: string;
    wallet_balance: number;
    saved_beneficiary?: SavedBeneficiary;
  };
}

export const payoutIntegrationService = {
  getBanks: async (): Promise<{ success: boolean; data: PayoutBank[] }> => {
    return apiFetch("/client/payout/banks");
  },

  getStates: async (): Promise<{ success: boolean; data: PayoutState[] }> => {
    return apiFetch("/client/payout/states");
  },

  getPurposes: async (): Promise<{ success: boolean; data: PayoutPurpose[] }> => {
    return apiFetch("/client/payout/purposes");
  },

  getChargeQuote: async (amount: number): Promise<PayoutChargeQuote> => {
    return apiFetch(`/client/payout/charge-quote?amount=${encodeURIComponent(amount)}`);
  },

  transfer: async (payload: PayoutTransferRequest): Promise<PayoutTransferResponse> => {
    return apiFetch("/client/payout/transfer", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  checkStatus: async (clientRef: string): Promise<PayoutStatusResponse> => {
    return apiFetch(`/client/payout/status/${encodeURIComponent(clientRef)}`);
  },

  syncStatus: async (clientRef: string): Promise<any> => {
    return apiFetch(`/client/payout/sync/${encodeURIComponent(clientRef)}`, {
      method: "POST",
    });
  },

  refundPending: async (clientRef: string): Promise<any> => {
    return apiFetch(`/client/payout/refund/${encodeURIComponent(clientRef)}`, {
      method: "POST",
    });
  },

  getServerIp: async (): Promise<{ success: boolean; ip?: string }> => {
    return apiFetch("/client/payout/server-ip");
  },

  getBeneficiaries: async (): Promise<{ success: boolean; data: SavedBeneficiary[] }> => {
    return apiFetch("/client/payout/beneficiaries");
  },

  saveBeneficiary: async (
    data: Partial<SavedBeneficiary>
  ): Promise<{ success: boolean; message: string; data: SavedBeneficiary[]; saved?: SavedBeneficiary }> => {
    return apiFetch("/client/payout/beneficiaries", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  deleteBeneficiary: async (
    id: string
  ): Promise<{ success: boolean; message: string; data: SavedBeneficiary[] }> => {
    return apiFetch(`/client/payout/beneficiaries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  verifyPennyDrop: async (
    payload: PennyDropVerifyRequest
  ): Promise<PennyDropVerifyResponse> => {
    return apiFetch("/client/pennydrop", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  triggerCronSync: async (): Promise<{ success: boolean; message: string; checked: number; updated: number }> => {
    return apiFetch("/client/payout/cron-sync", {
      method: "POST",
    });
  },
};

export const payoutQrIntegrationService = {
  getBanks: async (): Promise<{ success: boolean; data: PayoutBank[] }> => {
    return apiFetch("/payout-qr/banks");
  },

  getStates: async (): Promise<{ success: boolean; data: PayoutState[] }> => {
    return apiFetch("/payout-qr/states").then((res: any) => ({
      success: true,
      data: res?.data?.states || [],
    }));
  },

  getChargeQuote: async (amount: number): Promise<PayoutChargeQuote> => {
    return apiFetch(`/payout-qr/charge-quote?amount=${encodeURIComponent(amount)}`).then((res: any) => ({
      success: true,
      requestedAmount: amount,
      chargeAmount: String(res.chargeAmount || 0),
      grossDebitAmount: String(res.grossDebitAmount || amount),
      netPayoutAmount: String(amount),
      mode: "IMPS",
    }));
  },

  transfer: async (payload: PayoutTransferRequest): Promise<PayoutTransferResponse> => {
    return apiFetch("/payout-qr/send", {
      method: "POST",
      body: JSON.stringify({
        amount: payload.amount,
        beneficiary_name: payload.beneficiaryName,
        account_number: payload.accountNumber,
        ifsc_code: payload.ifscCode,
        bank_name: payload.bankName,
        mobile: payload.mobile,
        mode: payload.transferMode || "IMPS",
        remarks: payload.purpose || "Payout QR",
        beneficiary_state_code: payload.beneficiaryStateCode || "DL",
        tpin: payload.tpin,
      }),
    }).then((res: any) => ({
      success: true,
      message: res.message || "Payout QR initiated",
      clientRef: res.data?.txnid || res.data?.reference_id || payload.clientRef,
      amount: String(payload.amount),
      requestedAmount: String(payload.amount),
      chargeAmount: String(res.data?.charge_amount || 0),
      grossDebitAmount: String(res.data?.total_deducted || payload.amount),
      netPayoutAmount: String(payload.amount),
      status: res.data?.status || "pending",
    }));
  },

  checkStatus: async (clientRef: string): Promise<PayoutStatusResponse> => {
    return apiFetch(`/payout-qr/${encodeURIComponent(clientRef)}/check-status`, { method: "POST" }).then((res: any) => ({
      success: res.success,
      clientRef,
      status: res.status || "pending",
      amount: String(res.data?.amount || "0"),
      gatewayData: res.data,
      message: res.message,
    }));
  },

  getTransactions: async (): Promise<{ success: boolean; data: any[] }> => {
    return apiFetch("/payout-qr/transactions");
  },

  getBeneficiaries: async (): Promise<{ success: boolean; data: SavedBeneficiary[] }> => {
    return apiFetch("/payout-qr/beneficiaries");
  },

  saveBeneficiary: async (
    data: Partial<SavedBeneficiary>
  ): Promise<{ success: boolean; message: string; data: SavedBeneficiary[]; saved?: SavedBeneficiary }> => {
    return apiFetch("/payout-qr/beneficiaries", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  deleteBeneficiary: async (
    id: string
  ): Promise<{ success: boolean; message: string; data: SavedBeneficiary[] }> => {
    return apiFetch(`/payout-qr/beneficiaries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  verifyPennyDrop: async (
    payload: PennyDropVerifyRequest
  ): Promise<PennyDropVerifyResponse> => {
    return apiFetch("/client/pennydrop", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
