import { ALL_PROFILES } from "@/lib/admin/dummy-data";

export interface Transaction {
  id: string;
  profileId: string;
  profileName: string;
  profilePhoto: string;
  plan: string;
  amount: number;
  method: "UPI" | "Card" | "Net Banking" | "Wallet";
  status: "successful" | "failed" | "pending";
  date: string;
}

const METHODS: Transaction["method"][] = ["UPI", "Card", "Net Banking", "Wallet"];
const STATUSES: Transaction["status"][] = ["successful", "successful", "successful", "pending", "failed"];
const PLAN_PRICES: Record<string, number> = { Silver: 1499, Gold: 4999, Diamond: 9999, VIP: 19999 };

export const TRANSACTIONS: Transaction[] = ALL_PROFILES.filter((p) => p.subscription !== "Free")
  .slice(0, 60)
  .map((p, i) => ({
    id: `TXN${100000 + i}`,
    profileId: p.profileId,
    profileName: p.name,
    profilePhoto: p.photo,
    plan: p.subscription,
    amount: PLAN_PRICES[p.subscription] ?? 999,
    method: METHODS[i % METHODS.length],
    status: STATUSES[i % STATUSES.length],
    date: new Date(Date.now() - i * 43200000).toISOString().slice(0, 10),
  }));

export const PAYMENT_METHOD_BREAKDOWN = [
  { name: "UPI", value: TRANSACTIONS.filter((t) => t.method === "UPI").length || 1 },
  { name: "Card", value: TRANSACTIONS.filter((t) => t.method === "Card").length || 1 },
  { name: "Net Banking", value: TRANSACTIONS.filter((t) => t.method === "Net Banking").length || 1 },
  { name: "Wallet", value: TRANSACTIONS.filter((t) => t.method === "Wallet").length || 1 },
];
