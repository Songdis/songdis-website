import { request } from "./core";

export type BillingTrack = "usd_card" | "local_transfer";
export type BillingInterval = "month" | "year";

export interface Entitlements {
  /**
   * How many artist profiles the account may OWN.
   *
   * `null` means unlimited (Label) and is not the same as 0, which means no active
   * subscription. The backend really does send null — `EntitlementService::artistLimit()`
   * returns it — so never write `artist_limit || 3` or `?? 0`: both collapse an unlimited
   * roster into a cap. Test for null first.
   */
  artist_limit: number | null;
  unlimited_releases: boolean;
  stream_links: boolean;
  lyrics_distribution: boolean;
  community_group: boolean;
  can_edit_label: boolean;
  videos: boolean;
  playlist_pitching: boolean;
  cover_licensing: boolean;
  lyrics_syncing: boolean;
  profile_verification: boolean;
  songwriter_royalties: boolean;
  visual_consultation: boolean;
  full_distribution: boolean;
  [key: string]: number | boolean | null;
}

export interface BillingPrice {
  id: number;
  interval: BillingInterval;
  track: BillingTrack;
  currency: string;
  amount: number;
  amount_display: string;
  amount_ngn: number;
  currency_options: Array<{ currency: string; amount: string }>;
  trial_days: number | null;
  features: string[];
  auto_renews: boolean;
  is_current: boolean;
  /** The current plan, paid by bank transfer: paying again adds another term. */
  can_renew?: boolean;
  available: boolean;
  unavailable_reason: string | null;
  ready: boolean;
}

export interface BillingPlan {
  id: number;
  key: string;
  name: string;
  description: string | null;
  tier: number;
  is_popular: boolean;
  features: string[];
  entitlements: Entitlements;
  prices: BillingPrice[];
}

export interface BillingStatus {
  has_subscription: boolean;
  is_active: boolean;
  is_expired: boolean;
  is_trialing: boolean;
  status: "trialing" | "active" | "past_due" | "expired" | "cancelled" | "none";
  source: "bachs" | "promo" | "trial" | "manual" | "legacy" | null;
  track: BillingTrack | null;
  plan: {
    id: number;
    key: string;
    name: string;
    tier: number;
    description: string | null;
    entitlements: Entitlements;
  } | null;
  current_price_id: number | null;
  interval: BillingInterval | null;
  end_date: string | null;
  days_remaining: number | null;
  auto_renew: boolean;
  cancel_at_period_end: boolean;
  trial_end: string | null;
  currency: string | null;
  amount: number | null;
  entitlements: Entitlements;
  renews_manually?: boolean;
  is_contract?: boolean;
  contract_years?: number | null;
  contract_ended_at?: string | null;
  /** A promo code typed at sign-up that can still be used; the plans page applies it. */
  signup_promo?: string | null;
  /** `limit: null` is unlimited (Label), not "no limit information". */
  artists?: { used: number; limit: number | null; can_create: boolean };
}

export interface TrackOption {
  key: BillingTrack;
  label: string;
  description: string;
  auto_renews: boolean;
}

export interface PromoPreview {
  valid: boolean;
  message?: string;
  code?: string;
  discount_type?: "percent" | "fixed" | "free";
  discount_value?: number;
  discount_label?: string;
  applies_to?: "first_cycle" | "lifetime";
  grants_access?: boolean;
  plan_name?: string;
  duration_days?: number;
  currency?: string;
  original_amount?: number;
  discounted_amount?: number;
  saving?: number;
}

export interface CheckoutSession {
  checkout_id: string | null;
  checkout_url: string | null;
  reference: string;
  amount: number;
  original_amount: number;
  currency: string;
}


const BASE = "/v2/billing";


export async function getBillingPlans(track?: BillingTrack) {
  const qs = track ? `?track=${encodeURIComponent(track)}` : "";
  return request<{
    plans: BillingPlan[];
    tracks: TrackOption[];
    subscription: BillingStatus | null;
    /** The visitor's country (from their connection) and what to show them first. */
    location?: { country: string | null; currency: string; track: BillingTrack };
    /** Crypto (USDT, USDC…) is offered on bank-transfer payments. */
    crypto?: boolean;
  }>(`${BASE}/plans${qs}`, { method: "GET" }, true);
}

export async function getBillingStatus() {
  return request<BillingStatus>(`${BASE}/me`, { method: "GET" }, true);
}

export async function createCheckout(payload: {
  price_id: number;
  promo_code?: string;
  billing_currency?: string;
  /** A link to send to someone else to pay (bank transfer plans only). */
  pay_for_me?: boolean;
}) {
  return request<CheckoutSession>(
    `${BASE}/checkout`,
    { method: "POST", body: JSON.stringify(payload) },
    true
  );
}


export async function previewPromo(code: string, priceId?: number) {
  return request<PromoPreview>(
    `${BASE}/promo/preview`,
    { method: "POST", body: JSON.stringify({ code, price_id: priceId }) },
    true
  );
}

export async function redeemPromo(code: string) {
  return request<BillingStatus>(
    `${BASE}/promo/redeem`,
    { method: "POST", body: JSON.stringify({ code }) },
    true
  );
}

export async function cancelBilling(reason?: string) {
  return request<BillingStatus>(
    `${BASE}/cancel`,
    { method: "POST", body: JSON.stringify({ reason }) },
    true
  );
}

export async function createPortalSession() {
  return request<{ portal_url: string | null }>(
    `${BASE}/portal`,
    { method: "POST" },
    true
  );
}


export async function resumeBilling() {
  return request<
    { requires_portal: boolean; portal_url?: string | null } & Partial<BillingStatus>
  >(`${BASE}/resume`, { method: "POST" }, true);
}


const SYMBOLS: Record<string, string> = {
  NGN: "₦",
  USD: "$",
  GHS: "GH₵",
  KES: "KSh",
  ZAR: "R",
  UGX: "USh",
  TZS: "TSh",
  XAF: "FCFA",
  XOF: "CFA",
  ZMW: "ZK",
  RWF: "FRw",
};


export function formatMoney(amount: number, currency: string): string {
  const symbol = SYMBOLS[currency] ?? `${currency} `;
  const whole = Number.isInteger(amount);
  const showDecimals = currency === "USD" || (!whole && amount < 1000);

  return (
    symbol +
    amount.toLocaleString(undefined, {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    })
  );
}

export function intervalLabel(interval: BillingInterval): string {
  return interval === "year" ? "year" : "month";
}
