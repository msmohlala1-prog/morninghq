// Paddle's checkout. Loaded only on /subscribe, so that no page showing health
// information ever runs someone else's code.
import type { Billing } from "./plan";

interface PaddleJs {
  Environment: { set(name: "sandbox"): void };
  Initialize(options: { token: string; eventCallback: (event: { name?: string }) => void }): void;
  Checkout: { open(options: object): void };
}
declare global {
  interface Window { Paddle?: PaddleJs }
}

let paid: () => void = () => {};
let ready: Promise<PaddleJs> | null = null;

function load(checkout: NonNullable<Billing["checkout"]>) {
  ready ??= new Promise<PaddleJs>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.onerror = () => { script.remove(); reject(new Error("Paddle didn't load")); };
    script.onload = () => {
      const paddle = window.Paddle!;
      if (checkout.environment === "sandbox") paddle.Environment.set("sandbox");
      paddle.Initialize({
        token: checkout.token,
        eventCallback: (event) => { if (event.name === "checkout.completed") paid(); },
      });
      resolve(paddle);
    };
    document.head.append(script);
  }).catch((err) => {
    ready = null; // So that trying again can work.
    throw err;
  });
  return ready;
}

/** Sends Paddle the payer's email and the circle's id, and nothing about anyone's health. */
export async function openCheckout(checkout: NonNullable<Billing["checkout"]>, circleId: string, email: string, onPaid: () => void) {
  const paddle = await load(checkout);
  paid = onPaid;
  paddle.Checkout.open({
    items: [{ priceId: checkout.price_id, quantity: 1 }],
    customer: email ? { email } : undefined,
    customData: { circle_id: circleId },
    settings: { displayMode: "overlay", theme: "light" },
  });
}
