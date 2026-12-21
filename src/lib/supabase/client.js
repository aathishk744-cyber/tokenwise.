
import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://cthlqnxcivwmbivzxnqc.supabase.co";

const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_Yxgi4WhQiaKoTvpmICanGg_Dbts9gq_";

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "Supabase environment variables are missing. Check your .env.local file."
  );
}

export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  }
);

/* --------------------------------
   ENSURE AUTHENTICATED USER
--------------------------------- */

export async function ensureAnonymousUser() {
  // First check whether a session already exists.
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw sessionError;
  }

  // Return the existing authenticated user.
  if (session?.user) {
    return session.user;
  }

  // No session exists, so create an anonymous user.
  const {
    data,
    error,
  } = await supabase.auth.signInAnonymously();

  if (error) {
    throw error;
  }

  if (!data?.user) {
    throw new Error(
      "Supabase could not create an anonymous user."
    );
  }

  return data.user;
}
