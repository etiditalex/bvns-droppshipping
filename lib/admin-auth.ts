import { verified } from "./admin-verification";
import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/supabase/admin";

type AdminContext = { admin: SupabaseClient; userId: string; email: string };

function allowedAdminEmails(): string[] {
  return (process.env.BVNS_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedAdminEmail(email: string): boolean {
  return allowedAdminEmails().includes(email.trim().toLowerCase());
}

/**
 * Admin API guard: a valid Supabase session token whose email is listed in BVNS_ADMIN_EMAILS.
 * An empty allowlist denies everyone.
 */
export async function requireAdmin(req: Request): Promise<AdminContext | { error: NextResponse }> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (!token) return { error: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) };

  const admin = adminClient();
  if (!admin) return { error: NextResponse.json({ error: "Server storage is not configured." }, { status: 500 }) };

  const { data, error } = await admin.auth.getUser(token);
  const email = data.user?.email?.trim().toLowerCase() ?? "";
  if (error || !data.user || !email) {
    return { error: NextResponse.json({ error: "Session expired. Sign in again." }, { status: 401 }) };
  }
  if (!allowedAdminEmails().includes(email)) {
    return { error: NextResponse.json({ error: "This account is not allowed to manage the shop." }, { status: 403 }) };
  }
  if(!verified(req,token)) return {error:NextResponse.json({error:"Sign in again to verify your admin session.",reauthenticate:true},{status:401})};
  return { admin, userId: data.user.id, email };
}
