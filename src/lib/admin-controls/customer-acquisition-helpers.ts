import type {
  CustomerAcquisitionChannel,
  CustomerAcquisitionMonth,
} from "@/lib/data/customer-acquisition";

export const ACQUISITION_CHANNEL_META: Record<
  string,
  { label: string; color: string }
> = {
  DIRECT: { label: "Direct", color: "#0d9488" },
  COLD_OUTREACH: { label: "Cold Outreach", color: "#2563eb" },
  INSTAGRAM: { label: "Instagram", color: "#9333ea" },
  GOOGLE: { label: "Google", color: "#d97706" },
  WHATSAPP: { label: "WhatsApp", color: "#16a34a" },
  REFERRAL: { label: "Referral", color: "#4f46e5" },
  META_ADS: { label: "Meta Ads", color: "#0284c7" },
  FACEBOOK: { label: "Facebook", color: "#1d4ed8" },
  WEBSITE: { label: "Website", color: "#0891b2" },
  OTHER: { label: "Other", color: "#64748b" },
  UNATTRIBUTED: { label: "Unattributed", color: "#cbd5e1" },
};

export function getAcquisitionChannelLabel(source: string): string {
  return ACQUISITION_CHANNEL_META[source]?.label || source.replaceAll("_", " ");
}

export function getAcquisitionChannelColor(source: string): string {
  return ACQUISITION_CHANNEL_META[source]?.color || "#64748b";
}

export function formatCustomerCount(count: number): string {
  return `${count} ${count === 1 ? "customer" : "customers"}`;
}

export function formatMonthYearLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function computeAcquisitionSummary(
  totalCustomers: number,
  channels: CustomerAcquisitionChannel[]
) {
  const attributedCustomers = channels
    .filter((ch) => ch.source !== "UNATTRIBUTED")
    .reduce((sum, ch) => sum + ch.customerCount, 0);

  const attributionCoveragePercent =
    totalCustomers > 0
      ? Math.round((attributedCustomers / totalCustomers) * 100)
      : 0;

  const activeChannels = channels.filter(
    (ch) => ch.customerCount > 0 && ch.source !== "UNATTRIBUTED"
  ).length;

  return {
    newCustomers: totalCustomers,
    attributedCustomers,
    attributionCoveragePercent,
    activeChannels,
  };
}

export interface MonthlyBucket {
  month: string;
  label: string;
  totalCustomers: number;
  attributedCustomers: number;
  attributionPercent: number;
  channels: Array<{
    source: string;
    label: string;
    color: string;
    customerCount: number;
  }>;
}

export function buildMonthlyBuckets(
  monthly: CustomerAcquisitionMonth[]
): MonthlyBucket[] {
  const byMonth = new Map<string, Map<string, number>>();
  for (const row of monthly) {
    if (!row.month || row.customerCount <= 0) continue;
    const channelMap = byMonth.get(row.month) || new Map<string, number>();
    channelMap.set(
      row.source,
      (channelMap.get(row.source) || 0) + row.customerCount
    );
    byMonth.set(row.month, channelMap);
  }

  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, channelMap]) => {
      const channels = [...channelMap.entries()]
        .map(([source, customerCount]) => ({
          source,
          label: getAcquisitionChannelLabel(source),
          color: getAcquisitionChannelColor(source),
          customerCount,
        }))
        .sort(
          (a, b) =>
            b.customerCount - a.customerCount || a.label.localeCompare(b.label)
        );
      const totalCustomers = channels.reduce(
        (sum, item) => sum + item.customerCount,
        0
      );
      const attributedCustomers = channels
        .filter((item) => item.source !== "UNATTRIBUTED")
        .reduce((sum, item) => sum + item.customerCount, 0);

      return {
        month,
        label: formatMonthYearLabel(month),
        totalCustomers,
        attributedCustomers,
        attributionPercent:
          totalCustomers > 0
            ? Math.round((attributedCustomers / totalCustomers) * 100)
            : 0,
        channels,
      };
    });
}

export function computeCollectionRatePercent(
  invoiceValuePaise: number,
  collectionsPaise: number
): number | null {
  if (invoiceValuePaise <= 0) return null;
  return Math.round((collectionsPaise / invoiceValuePaise) * 100);
}
