// The SERVER's own Supabase client, with the secret key. Server code only:
// it's imported by app/api routes and never by a component.
//
// Why a second client? The secret key skips Row Level Security, so the
// server can save into media_items after checking the title with its source
// (see lib/media/cache-item.ts), while users can't write there directly.
//
// Why it can't reach the browser: Next.js only copies variables whose name
// starts with NEXT_PUBLIC_ into browser code. SUPABASE_SECRET_KEY doesn't,
// so even if this file were imported by mistake in a component, the key
// would be empty there, not leaked.
//
// Returns null when the key isn't set: the app then keeps the old way
// (see docs/SETUP-NEEDED.md, "Media Log: lock the shared title list").

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let admin: SupabaseClient | null | undefined;

export function getAdminClient(): SupabaseClient | null {
  if (admin !== undefined) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  // persistSession false: a server has no "logged in" state to remember.
  admin = url && secret ? createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return admin;
}
