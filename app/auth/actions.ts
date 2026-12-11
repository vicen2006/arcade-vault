"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  MESSAGES,
  MIN_PASSWORD,
  authErrorMessage,
  validateEmail,
  validateSignIn,
  validateSignUp,
  type AuthFormState,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const PROVIDERS = ["google", "github"] as const;
type Provider = (typeof PROVIDERS)[number];

function field(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

// URL base para los enlaces de retorno (correos y OAuth).
async function getOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const username = field(formData, "username").trim();
  const email = field(formData, "email").trim();
  const password = field(formData, "password");

  const invalid = validateSignUp({ username, email, password });
  if (invalid) return invalid;

  const supabase = await createClient();

  // ilike sin comodines: "_" es comodín en LIKE, se escapa para comparar exacto.
  const { data: taken, error: lookupError } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", username.replace(/_/g, "\\_"))
    .limit(1);
  if (lookupError) return { status: "error", message: MESSAGES.generic };
  if (taken.length > 0) {
    return { status: "error", field: "username", message: MESSAGES.usernameTaken };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username }, emailRedirectTo: `${await getOrigin()}/auth/confirm` },
  });
  if (error) return { status: "error", message: authErrorMessage(error) };

  // Con "Confirm email" activo, un email ya registrado no da error: devuelve un usuario sin identidades.
  if (data.user && data.user.identities?.length === 0) {
    return { status: "error", field: "email", message: MESSAGES.emailTaken };
  }

  return { status: "success", message: "Revisa tu correo para confirmar la cuenta" };
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email").trim();
  const password = field(formData, "password");

  const invalid = validateSignIn({ email, password });
  if (invalid) return invalid;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { status: "error", message: authErrorMessage(error) };

  return { status: "success" };
}

export async function signInWithProvider(formData: FormData): Promise<void> {
  const provider = field(formData, "provider");
  if (!PROVIDERS.includes(provider as Provider)) redirect("/auth?error=oauth");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider as Provider,
    options: { redirectTo: `${await getOrigin()}/auth/confirm` },
  });
  if (error || !data.url) redirect("/auth?error=oauth");

  redirect(data.url);
}

export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = field(formData, "email").trim();

  const invalid = validateEmail(email);
  if (invalid) return invalid;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await getOrigin()}/auth/confirm?next=/auth/nueva-contrasena`,
  });
  // Solo se informa el rate limit; el resto responde igual para no revelar qué emails tienen cuenta.
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
    return { status: "error", message: MESSAGES.rateLimit };
  }

  return { status: "success", message: "Si el email existe, te enviamos un enlace" };
}

export async function updatePassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const password = field(formData, "password");
  const confirm = field(formData, "confirm");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: MESSAGES.invalidLink };

  if (password.length < MIN_PASSWORD) {
    return { status: "error", field: "password", message: MESSAGES.password };
  }
  if (password !== confirm) {
    return { status: "error", field: "password", message: MESSAGES.passwordMismatch };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", message: authErrorMessage(error) };

  return { status: "success" };
}
