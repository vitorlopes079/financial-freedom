import { createClient } from "@/lib/supabase/server";

type SessionClaims = {
  sub?: string;
  role?: string;
  email?: string;
  is_anonymous?: boolean;
};

export function isAuthenticatedClaims(
  claims: SessionClaims | null | undefined,
): claims is SessionClaims & { sub: string; role: "authenticated" } {
  return Boolean(
    claims?.sub && claims.role === "authenticated" && !claims.is_anonymous,
  );
}

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!isAuthenticatedClaims(claims)) return null;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
}
