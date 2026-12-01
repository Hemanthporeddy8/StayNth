export interface CheckoutResult {
  success: boolean;
  method: "razorpay" | "upi_manual";
  paymentId?: string;
  orderId?: string;
  utr?: string;
  requiresManualUpi?: boolean;
  upiId?: string;
  error?: string;
}

declare global {
  interface Window {
    Razorpay?: any;
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

/**
 * Initiates payment via Cloudflare Worker -> Razorpay Order API.
 * Automatically falls back cleanly to StayNth's built-in UPI QR / UTR flow
 * if Razorpay secrets aren't configured yet on the Worker.
 */
export async function initiateStayNthPayment(params: {
  amountInr: number;
  kind: "booking_fee" | "full_booking" | "bulk_expedition" | "promotion_boost" | "drafting_order";
  referenceId: string;
  title: string;
  description: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
}): Promise<CheckoutResult> {
  try {
    const orderRes = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amountInr: params.amountInr,
        kind: params.kind,
        referenceId: params.referenceId,
        description: params.description,
      }),
    });

    if (!orderRes.ok) {
      return { success: false, method: "upi_manual", requiresManualUpi: true, upiId: "staynth@upi" };
    }

    const orderData = (await orderRes.json()) as {
      mode: "razorpay" | "upi_fallback";
      orderId?: string;
      keyId?: string;
      amount?: number;
      currency?: string;
      upiId?: string;
    };

    if (orderData.mode !== "razorpay" || !orderData.orderId || !orderData.keyId) {
      return {
        success: false,
        method: "upi_manual",
        requiresManualUpi: true,
        upiId: orderData.upiId || "staynth@upi",
      };
    }

    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      return {
        success: false,
        method: "upi_manual",
        requiresManualUpi: true,
        upiId: "staynth@upi",
        error: "Razorpay checkout blocked offline — using UPI fallback.",
      };
    }

    return await new Promise<CheckoutResult>((resolve) => {
      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "StayNth",
        description: params.description,
        order_id: orderData.orderId,
        prefill: {
          name: params.customerName || "",
          email: params.customerEmail || "",
          contact: params.customerPhone || "",
        },
        notes: {
          app: "staynth",
          kind: params.kind,
          referenceId: params.referenceId,
        },
        theme: {
          color: "#d4653f",
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(response),
            });
            const verified = await verifyRes.json();
            if (verifyRes.ok && verified.verified) {
              resolve({
                success: true,
                method: "razorpay",
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
              });
            } else {
              resolve({
                success: false,
                method: "razorpay",
                error: verified.error || "Payment verification failed.",
              });
            }
          } catch {
            resolve({
              success: false,
              method: "razorpay",
              error: "Could not reach verification server.",
            });
          }
        },
        modal: {
          ondismiss: () => {
            resolve({
              success: false,
              method: "razorpay",
              error: "Payment window closed before completion.",
            });
          },
        },
      });
      rzp.open();
    });
  } catch {
    return {
      success: false,
      method: "upi_manual",
      requiresManualUpi: true,
      upiId: "staynth@upi",
    };
  }
}
