"use server";

import { requireAdminRpcSession } from "@/lib/auth/require-admin";

export interface CustomerAcquisitionChannel {
  source: string;
  customerCount: number;
  invoiceValuePaise: number;
  collectionsPaise: number;
  outstandingPaise: number;
}

export interface CustomerAcquisitionMonth {
  month: string;
  source: string;
  customerCount: number;
}

export interface CustomerAcquisitionAnalytics {
  totalCustomers: number;
  channels: CustomerAcquisitionChannel[];
  monthly: CustomerAcquisitionMonth[];
}

export async function getCustomerAcquisitionAnalytics(input: {
  division: "COMBINED" | "WEB_DEV" | "DIGITAL_MKT";
  dateFrom?: string;
  dateTo?: string;
}): Promise<CustomerAcquisitionAnalytics> {
  const { rpcSupabase } = await requireAdminRpcSession();
  const { data, error } = await rpcSupabase.rpc("get_customer_acquisition_analytics", {
    p_division: input.division,
    p_from: input.dateFrom || null,
    p_to: input.dateTo || null,
  });
  if (error) throw new Error(`Customer acquisition analytics could not be loaded: ${error.message}`);
  const result = (data || {}) as Record<string, unknown>;
  const channels = Array.isArray(result.channels) ? result.channels as Record<string, unknown>[] : [];
  const monthly = Array.isArray(result.monthly) ? result.monthly as Record<string, unknown>[] : [];
  return {
    totalCustomers: Number(result.total_customers || 0),
    channels: channels.map((row) => ({
      source: String(row.source || "UNATTRIBUTED"),
      customerCount: Number(row.customer_count || 0),
      invoiceValuePaise: Number(row.invoice_value_paise || 0),
      collectionsPaise: Number(row.collections_paise || 0),
      outstandingPaise: Number(row.outstanding_paise || 0),
    })),
    monthly: monthly.map((row) => ({
      month: String(row.month || ""), source: String(row.source || "UNATTRIBUTED"),
      customerCount: Number(row.customer_count || 0),
    })),
  };
}
