import { createClient } from "@supabase/supabase-js";

/**
 * Paddle calls this when a subscription starts, renews, fails or ends. The database
 * checks Paddle's signature, so the body has to be passed on exactly as it arrived.
 * Anything but a 2xx answer makes Paddle try again later.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("paddle-signature");
  const body = await request.text();
  if (!signature || body.length > 200_000) return new Response(null, { status: 400 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("paddle_webhook", { raw_body: body, signature });
  if (error) {
    console.error("Paddle message not saved:", error.code, error.message);
    return new Response(null, { status: error.code === "42501" ? 401 : 500 });
  }
  if (data === "unknown_circle") console.error("Paddle message for a circle that doesn't exist. Check for a subscription to cancel.");
  return Response.json({ result: data });
}
