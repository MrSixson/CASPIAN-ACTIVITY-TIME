import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Public browser client for the CASPIAN ACTIVITY TIME Supabase project.
 *
 * Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the
 * deployment environment. Never expose a service_role or secret key here.
 *
 * This client is intentionally introduced alongside Firebase. Authentication
 * and data reads are not switched until the legacy Firebase data and identity
 * migration has been verified.
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
      db: {
        schema: 'public',
      },
      global: {
        headers: {
          'X-Client-Info': 'caspian-activity-time-web',
        },
      },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'اتصال Supabase پیکربندی نشده است. متغیرهای VITE_SUPABASE_URL و VITE_SUPABASE_PUBLISHABLE_KEY را در محیط اجرا تنظیم کنید.',
    );
  }
  return supabase;
}
