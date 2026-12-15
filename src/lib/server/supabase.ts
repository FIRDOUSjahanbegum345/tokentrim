import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { readServerEnv } from "@/lib/server/env";

interface CachedClient {
  url: string;
  key: string;
  client: SupabaseClient;
}

let cached: CachedClient | null = null;

/**
 * Server-only Supabase client using the service role key.
 * Returns null when Supabase is not configured. The service role key never
 * leaves the server and is never exposed through a NEXT_PUBLIC_ variable.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const env = readServerEnv();
  if (env.supabaseUrl === null || env.supabaseServiceRoleKey === null) {
    return null;
  }

  if (
    cached !== null &&
    cached.url === env.supabaseUrl &&
    cached.key === env.supabaseServiceRoleKey
  ) {
    return cached.client;
  }

  const client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-Client-Info": "tokentrim-server" },
    },
  });

  cached = {
    url: env.supabaseUrl,
    key: env.supabaseServiceRoleKey,
    client,
  };
  return client;
}
