import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let supabaseAdmin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return supabaseAdmin;
}

export async function verifySupabaseToken(
  authHeader: string | undefined
): Promise<{ userId: string; email?: string }> {
  if (!authHeader?.startsWith('Bearer ')) {
    throw new Error('Missing or invalid Authorization header');
  }

  const token = authHeader.slice(7);
  const supabase = getSupabaseAdmin();

  // Use auth.admin.getUserById is not possible without the user ID.
  // Instead, call the Supabase Auth REST API directly with the service role key
  // to avoid local JWT signature verification issues with ES256 tokens.
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/user`,
    {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error('Invalid or expired token');
  }

  const user = (await res.json()) as { id: string; email?: string };
  if (!user.id) {
    throw new Error('Invalid or expired token');
  }

  return { userId: user.id, email: user.email };
}
