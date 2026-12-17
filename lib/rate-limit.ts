/**
 * In-memory rate limiter. In serverless, each instance has its own map; for
 * multi-instance persistence use Redis (e.g. Upstash).
 */

type Limit = { allowed: boolean; retryAfter?: number };

const store = new Map<string, { count: number; resetAt: number }>();

function cleanup(): void {
  const now = Date.now();
  for (const [key, value] of store.entries()) {
    if (value.resetAt < now) store.delete(key);
  }
}

function checkWindowedLimit(identifier: string, prefix: string, maxAttempts: number, windowMs: number): Limit {
  cleanup();
  const key = `${prefix}:${identifier}`;
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }

  entry.count += 1;
  return { allowed: true };
}

/** Public shop searches that call the supplier catalog. */
export function checkDropshipSearchRateLimit(ip: string): Limit {
  return checkWindowedLimit(ip, "dropship-search", 12, 10 * 60 * 1000);
}

/** Admin imports from the supplier catalog. */
export function checkDropshipImportRateLimit(userId: string): Limit {
  return checkWindowedLimit(userId, "dropship-import", 30, 10 * 60 * 1000);
}

/** Checkout attempts that create an order and a Paystack transaction. */
export function checkCheckoutRateLimit(ip: string): Limit {
  return checkWindowedLimit(ip, "checkout", 10, 10 * 60 * 1000);
}

/** Newsletter sign-ups. */
export function checkNewsletterRateLimit(ip: string): Limit {
  return checkWindowedLimit(ip, "newsletter", 5, 10 * 60 * 1000);
}

/** Admin password checks that email a sign-in code. */
export function checkAdminSignInRateLimit(ip: string): Limit {
  return checkWindowedLimit(ip, "admin-sign-in", 8, 10 * 60 * 1000);
}

/** Admin code checks and code resends. */
export function checkAdminCodeRateLimit(ip: string): Limit {
  return checkWindowedLimit(ip, "admin-code", 12, 10 * 60 * 1000);
}

/** Order status polling from the cart page after Paystack redirects back. */
export function checkOrderStatusRateLimit(ip: string): Limit {
  return checkWindowedLimit(ip, "order-status", 120, 10 * 60 * 1000);
}

export function getClientIp(request: Request): string {
  if(process.env.VERCEL === "1") return request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  if (forwarded) return forwarded.split(",")[0].trim();
  if (realIp) return realIp.trim();
  return "unknown";
}

export function checkCustomerRateLimit(ip:string,verify:boolean) {
 return checkWindowedLimit(ip,verify?"customer-verify":"customer-send",verify?30:10,10*60*1000);
}

export function checkActivityLimit(ip:string){return checkWindowedLimit(ip,"activity",180,60000)}
