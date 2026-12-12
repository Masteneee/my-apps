// The SERVER's own Supabase client, with the secret key (app/api routes only).
// The secret key skips Row Level Security, so the server can save into
// media_items after checking the title with its source (lib/media/cache-item.ts).
// It can't leak to the browser: Next.js only copies NEXT_PUBLIC_ variables there.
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
