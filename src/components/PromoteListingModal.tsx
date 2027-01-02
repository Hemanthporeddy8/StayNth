import { useState } from "react";
import { Check, CheckCircle2, Crown, MapPin, QrCode, Sparkles, X, Zap } from "lucide-react";
import {
  PROMOTION_PLANS,
  saveRemotePromotion,
  type PromotionOrder,
  type PromotionPlan,
  type PropertyListing,
} from "@/lib/properties";
import { initiateStayNthPayment } from "@/lib/payments";
import { loadFeatureFlags } from "@/lib/featureFlags";
import { cn } from "@/utils/cn";

export function PromoteListingModal({
  listing,
  onClose,
  onPromoted,
}: {
  listing: PropertyListing;
  onClose: () => void;
  onPromoted: (updated: Partial<PropertyListing>, order: PromotionOrder) => void;
}) {
  const [selectedPlan, setSelectedPlan] = useState<PromotionPlan>(PROMOTION_PLANS[0]);
  const [step, setStep] = useState<"select" | "upi">("select");
  const [paying, setPaying] = useState(false);
  const [utr, setUtr] = useState("");
  const [upiHandle, setUpiHandle] = useState("staynth@upi");
  const [error, setError] = useState<string | null>(null);
  const flags = loadFeatureFlags();
  const freeCreditKey = `staynth.free_boost_claimed.${listing.id}`;
  const hasClaimedFreeBoost = (() => {
    try {
      return localStorage.getItem(freeCreditKey) === "true";
    } catch {
      return false;
    }
  })();
  const [customBudgetInr, setCustomBudgetInr] = useState(1000);
  const [dailyCapInr, setDailyCapInr] = useState(150);

  const finalizePromotion = async (
    method: "razorpay" | "upi_manual" | "free_credit",
    paymentRef: string,
    overrideAmount?: number,
    overridePlanId?: PromotionOrder["planId"],
    overrideDays?: number
  ) => {
    setPaying(true);
    const now = new Date();
    const days = overrideDays ?? selectedPlan.days;
    const expiresAt = new Date(now.getTime() + days * 86400000).toISOString();
    const order: PromotionOrder = {
      id: "promo_" + Date.now().toString(36),
      propertyId: listing.id,
      propertyTitle: listing.title,
      city: listing.location,
      planId: overridePlanId ?? selectedPlan.id,
      amount: overrideAmount ?? selectedPlan.amountInr,
      days,
      paymentMethod: method,
      paymentRef,
      status: "active",
      startsAt: now.toISOString(),
      expiresAt,
      createdAt: now.toISOString(),
    };

    const res = await saveRemotePromotion(order);
    if (method === "free_credit") {
      try {
        localStorage.setItem(freeCreditKey, "true");
      } catch {
        // ignore
      }
    }
    setPaying(false);
    onPromoted(
      {
        featured: true,
        featuredUntil: res.expiresAt || expiresAt,
        featuredPlan: order.planId,
        promotedCity: listing.location,
      },
      order
    );
  };

  const handleCheckout = async () => {
    setPaying(true);
    setError(null);
    const result = await initiateStayNthPayment({
      amountInr: selectedPlan.amountInr,
      kind: "promotion_boost",
      referenceId: `${listing.id}_${selectedPlan.id}`,
      title: `${selectedPlan.name} — ${listing.title}`,
      description: `StayNth Search & Map Promotion (${selectedPlan.days} days)`,
    });
    setPaying(false);

    if (result.success && result.method === "razorpay") {
      await finalizePromotion("razorpay", result.paymentId || result.orderId || "rzp_paid");
      return;
    }
    if (result.requiresManualUpi) {
      if (result.upiId) setUpiHandle(result.upiId);
      setStep("upi");
      return;
    }
    setError(result.error || "Payment was cancelled before completion.");
  };

  return (
    <div className="animate-fade fixed inset-0 z-[80] flex items-center justify-center bg-ink/70 p-3 backdrop-blur-sm">
      <div className="animate-pop flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4 bg-gradient-to-r from-amber-50/80 to-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <Crown className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-serif text-[17px] font-bold text-ink truncate">
                Promote in Search & Maps
              </h3>
              <p className="text-[11px] text-ink-soft truncate">
                <MapPin className="inline h-3 w-3 text-accent mr-0.5" />
                {listing.title} · {listing.location}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-faint hover:bg-paper-deep hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="scroll-warm flex-1 overflow-y-auto p-5 space-y-4">
          {step === "select" ? (
            <>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-950 flex items-start gap-2">
                <Zap className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                <span>
                  Listing & Studio 3D are 100% free. Boost plans pin your hotel to the <strong>top of city searches</strong> and give you a <strong>⭐ Gold Pin</strong> on Rydealot Vector Maps to drive direct bookings.
                </span>
              </div>

              {flags.freeHostAdCredits && !hasClaimedFreeBoost && (
                <div className="rounded-xl border border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-full bg-emerald-600 px-2 py-0.5 font-mono text-[8.5px] font-bold uppercase text-white">
                        Launch Credit · ₹0
                      </span>
                      <h4 className="mt-1 text-[13px] font-bold text-emerald-950">
                        Free 7-Day City Boost for Your Property
                      </h4>
                      <p className="text-[10.5px] text-emerald-900/80">
                        Try top placement in {listing.location} free for 7 days — no card or UPI needed.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={paying}
                    onClick={() =>
                      void finalizePromotion("free_credit", `FREE-CREDIT-${Date.now()}`, 0, "free_launch_7d", 7)
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-[12px] font-bold text-white shadow-xs hover:bg-emerald-800 transition disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {paying ? "Activating Free Boost…" : "Claim Free 7-Day Launch Boost (₹0)"}
                  </button>
                </div>
              )}

              {flags.paidAdBudgetMode && (
                <div className="rounded-xl border border-line bg-paper/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-ink">Prepaid Ad Budget &amp; Daily Cap</span>
                    <span className="font-mono text-[10px] text-accent font-semibold">
                      Est. ~{Math.round(customBudgetInr / dailyCapInr)} days run
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-ink-soft mb-1">Total Budget (₹)</label>
                      <select
                        value={customBudgetInr}
                        onChange={(e) => setCustomBudgetInr(Number(e.target.value))}
                        className="h-8 w-full rounded-lg border border-line bg-white px-2 text-[11px] text-ink"
                      >
                        <option value={500}>₹500 Starter</option>
                        <option value={1000}>₹1,000 Growth</option>
                        <option value={2500}>₹2,500 City Leader</option>
                        <option value={5000}>₹5,000 Max Reach</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-ink-soft mb-1">Daily Spend Cap</label>
                      <select
                        value={dailyCapInr}
                        onChange={(e) => setDailyCapInr(Number(e.target.value))}
                        className="h-8 w-full rounded-lg border border-line bg-white px-2 text-[11px] text-ink"
                      >
                        <option value={100}>₹100 / day</option>
                        <option value={150}>₹150 / day</option>
                        <option value={250}>₹250 / day</option>
                        <option value={500}>₹500 / day</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={paying}
                    onClick={async () => {
                      const days = Math.max(3, Math.round(customBudgetInr / dailyCapInr));
                      const res = await initiateStayNthPayment({
                        amountInr: customBudgetInr,
                        kind: "promotion_boost",
                        referenceId: `${listing.id}_budget_${customBudgetInr}`,
                        title: `Ad Budget ₹${customBudgetInr} — ${listing.title}`,
                        description: `StayNth Prepaid Ad Wallet (Cap ₹${dailyCapInr}/day)`,
                      });
                      if (res.success && res.method === "razorpay") {
                        await finalizePromotion(
                          "razorpay",
                          res.paymentId || res.orderId || "rzp_budget",
                          customBudgetInr,
                          `budget_${dailyCapInr}d`,
                          days
                        );
                      } else if (res.requiresManualUpi) {
                        if (res.upiId) setUpiHandle(res.upiId);
                        setStep("upi");
                      } else {
                        setError(res.error || "Payment cancelled.");
                      }
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-ink bg-ink py-2 text-[11.5px] font-semibold text-white hover:bg-ink/90 transition"
                  >
                    Load ₹{customBudgetInr.toLocaleString()} Ad Budget (Cap ₹{dailyCapInr}/day)
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                {PROMOTION_PLANS.map((plan) => {
                  const active = selectedPlan.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlan(plan)}
                      className={cn(
                        "w-full rounded-xl border p-3.5 text-left transition",
                        active
                          ? "border-accent bg-amber-50/40 ring-1 ring-accent shadow-xs"
                          : "border-line bg-white hover:border-ink/30"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[8.5px] font-bold text-amber-900">
                            {plan.badge}
                          </span>
                          <h4 className="mt-1 text-[13.5px] font-bold text-ink">{plan.name}</h4>
                          <p className="text-[11px] text-ink-soft mt-0.5">{plan.tagline}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-serif text-[20px] font-bold text-ink">
                            ₹{plan.amountInr.toLocaleString()}
                          </span>
                          <span className="block font-mono text-[9px] text-ink-faint">
                            {plan.days} days
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-line-soft pt-2">
                        {plan.perks.map((perk) => (
                          <span
                            key={perk}
                            className="flex items-center gap-1 text-[10px] text-ink-soft"
                          >
                            <Check className="h-3 w-3 text-emerald-600" /> {perk}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-[11px] text-red-700">{error}</p>
              )}

              <button
                type="button"
                onClick={() => void handleCheckout()}
                disabled={paying}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-[12.5px] font-bold text-white shadow-md hover:bg-accent/90 transition disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {paying
                  ? "Connecting Payment…"
                  : `Activate ${selectedPlan.name} (Pay ₹${selectedPlan.amountInr.toLocaleString()})`}
              </button>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-accent/25 bg-gradient-to-b from-amber-50/70 to-white p-4 text-center">
                <span className="inline-flex rounded-full bg-accent/15 px-2.5 py-0.5 font-mono text-[9px] font-bold text-accent uppercase">
                  {selectedPlan.name}
                </span>
                <p className="mt-1 font-serif text-[28px] font-bold text-ink">
                  ₹{selectedPlan.amountInr.toLocaleString()}
                </p>
                <p className="text-[11px] text-ink-soft">
                  Activates ⭐ Promoted Top Rank + Gold Map Marker for {selectedPlan.days} days
                </p>

                <div className="mt-3 mx-auto w-36 h-36 rounded-xl border border-line bg-white p-2 flex flex-col items-center justify-center shadow-xs">
                  <div className="w-full h-full border-2 border-dashed border-ink/20 rounded-lg flex flex-col items-center justify-center bg-paper/50">
                    <QrCode className="h-16 w-16 text-ink" />
                    <span className="mt-1 font-mono text-[8px] font-bold tracking-wider text-ink">
                      UPI: {upiHandle}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-center gap-1.5 font-mono text-[10px] text-ink-soft">
                  <span>
                    UPI ID: <strong className="text-ink">{upiHandle}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard) navigator.clipboard.writeText(upiHandle);
                      alert(`Copied ${upiHandle}`);
                    }}
                    className="rounded bg-white px-1.5 py-0.5 text-[9px] border border-line hover:text-ink"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div>
                <label className="block mb-1 font-mono text-[9px] uppercase tracking-wide text-ink-faint">
                  12-Digit UPI Transaction / UTR No. (Optional)
                </label>
                <input
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  placeholder="e.g. 431289456712"
                  className="h-10 w-full rounded-xl border border-line bg-paper px-3 text-[12px] text-ink outline-none focus:border-ink"
                />
              </div>

              <button
                type="button"
                disabled={paying}
                onClick={() => void finalizePromotion("upi_manual", utr.trim() || `UPI-PROMO-${Date.now()}`)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-[12.5px] font-bold text-white shadow-md hover:bg-accent/90 transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {paying
                  ? "Activating Promotion…"
                  : `I Have Paid ₹${selectedPlan.amountInr.toLocaleString()} — Go Featured Now`}
              </button>

              <button
                type="button"
                onClick={() => setStep("select")}
                className="w-full py-1 text-center text-[11px] text-ink-faint hover:text-ink"
              >
                ← Choose another plan
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
