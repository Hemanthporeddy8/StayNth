# StayNth Product Roadmap & Future Partnerships

> Scheduled items saved for upcoming phases (no runtime code changes applied yet).

---

## Phase 2 (Target: ~January 2027 · 1 Month Out)

### 1. Rydealot "Rental C&D" + StayNth Driver Dorm & Safe Parking Partnership

**Problem Solved:**
When families book an outstation Car & Driver separately via **Rydealot Rental C&D** (or any road-trip circuit), families book stays only for themselves—forcing drivers to sleep inside cramped cars in cold hill stations or unsafe highway parking, leading to driver fatigue and customer discomfort.

**Solution:**
Bundle affordable, clean **Driver Dormitories / Staff Quarters with Safe Overnight Car Parking** directly with family homestay & itinerary checkouts, plus standalone driver bookings.

#### Core Product Flows:
1. **Family Checkout Add-On (`PropertyDetail.tsx` & `ExpeditionsPage.tsx`):**
   - 1-click optional checkbox during family stay or circuit booking:
     `[ ] Add Verified Driver Dorm + Safe Car Parking (+₹199/night)`
   - Automatically locks a driver bunk at either the same resort's driver/staff quarters or a partnered dorm within 500m–1 km.
2. **Standalone Driver Quick-Book Mode ("Driver Stays"):**
   - Dedicated filter & landing view for Rydealot C&D drivers traveling 20–25 days/month.
   - Instant filter: `Dormitory` + `Has Safe Overnight Car Parking` + `Shower & Restroom`.
3. **Cross-App Referral Bridge (Rydealot C&D ↔ StayNth):**
   - **Rydealot App (Post Rental C&D Booking):** Prompt customer with *"Book verified 3D family stay + ₹199 Driver Bunk on StayNth"* passing destination city & dates via URL params (`#properties?city=...&driverStay=1`).
   - **StayNth App:** Link outstation family trip planners directly to Rydealot Rental C&D if they need a car + driver.

#### Business & Pricing Guardrails:
- **Driver Bed Price Target:** **₹149 – ₹249 / night** (stays below typical ₹300–₹500 Indian driver night bata so drivers actually choose a bed over sleeping in the car).
- **Mandatory Requirement:** Verified **safe overnight car parking** (critical since drivers are responsible for a ₹10L–₹15L rental vehicle).
- **Platform Fee:** Keep dorm booking fee minimal (**₹19 – ₹29**, or bundled into the family checkout fee) and use driver stays to drive high repeat driver retention and higher family homestay conversion.
- **Supply Strategy:** First onboard existing homestays/resorts with unused driver/staff quarters before standalone highway dorms.
- **Technical Readiness:** `PropertyType` (`"dormitory"`, `"hostel"`) and `RoomInventory` (`kind: "dorm" | "bed"`) already exist in `src/lib/properties.ts`. Needs optional fields `hasDriverParking?: boolean`, `driverDormPrice?: number`, and checkout add-on toggle.

---

### 2. Google Play Store Compliance & Production Readiness (Before Play Store Submission)
- Tag Android WebView User-Agent with `StayNthNative` in `android/app/src/main/java/in/staynth/app/MainActivity.java` and hide external `.apk` download links inside native shell (`Header.tsx`, `PropertiesApp.tsx`).
- Remove `READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE` from `AndroidManifest.xml` (Photo Picker grants scoped access automatically).
- Add `android:enableOnBackInvokedCallback="true"` for Android 14 predictive back gesture.
- Add public Privacy Policy (`#privacy`), Account Deletion (`#delete-account` + in-app Delete Account button), `/.well-known/assetlinks.json`, and reviewer demo credentials.
- Configure release signing keystore in GitHub Secrets (`RELEASE_STORE_FILE`, etc.) so `bundleRelease` produces a signed `.aab` for Google Play Console.
- Add live `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` secrets in Cloudflare Worker settings to switch `/api/payments/create-order` from UPI fallback to live Razorpay Checkout.
