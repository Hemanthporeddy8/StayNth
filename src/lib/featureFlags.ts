export interface FeatureFlags {
  roadTripPlanner: boolean;
  mobilitySponsors: boolean;
  fastTrackKyc: boolean;
  founderExpeditions: boolean;
  showSampleData: boolean;
  verifiedBadgeProgram: boolean;
  freeHostAdCredits: boolean;
  paidAdBudgetMode: boolean;
  offPeakFlashDeals: boolean;
}

const FEATURE_FLAGS_KEY = "staynth.feature-flags.v1";

const DEFAULT_FLAGS: FeatureFlags = {
  roadTripPlanner: true, // Multi-stop trip planner & bulk hotel booking
  mobilitySponsors: true,
  fastTrackKyc: true,
  founderExpeditions: true, // LIVE by default for Founder Expeditions
  showSampleData: true, // Toggle OFF in Admin to hide all seed/sample listings & expeditions
  verifiedBadgeProgram: true, // Toggle ON/OFF for "Verified by StayNth" property verification
  freeHostAdCredits: true, // Launch promo: hosts get a free 7-day City Boost credit
  paidAdBudgetMode: false, // Toggle ON to enable host prepaid Ad Budget & daily spend caps
  offPeakFlashDeals: true, // Host-funded off-peak room discounts + auto destination alerts
};

export function loadFeatureFlags(): FeatureFlags {
  try {
    const raw = localStorage.getItem(FEATURE_FLAGS_KEY);
    if (!raw) return DEFAULT_FLAGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FLAGS, ...parsed };
  } catch {
    return DEFAULT_FLAGS;
  }
}

export function saveFeatureFlags(flags: FeatureFlags): void {
  try {
    localStorage.setItem(FEATURE_FLAGS_KEY, JSON.stringify(flags));
  } catch {
    // ignore
  }
}

export async function fetchRemoteFeatureFlags(): Promise<FeatureFlags | null> {
  try {
    const res = await fetch("/api/flags");
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.flags) return null;
    const merged: FeatureFlags = { ...DEFAULT_FLAGS, ...data.flags };
    saveFeatureFlags(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function saveRemoteFeatureFlags(flags: FeatureFlags, token?: string | null): Promise<boolean> {
  saveFeatureFlags(flags);
  try {
    const res = await fetch("/api/flags", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
      body: JSON.stringify({ flags }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
