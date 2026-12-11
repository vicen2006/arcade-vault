import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );
  // No ejecutar código entre createServerClient y getClaims(): refresca el token de sesión.
  const { data } = await supabase.auth.getClaims();
  const hasSession = Boolean(data?.claims);
  const { pathname } = request.nextUrl;
  // Solo el flujo de auth: el resto de rutas sigue público (se juega como invitado).
  if (!hasSession && pathname === "/auth/nueva-contrasena") {
    return redirectWithCookies(request, "/auth?error=enlace", supabaseResponse);
  }
  if (hasSession && (pathname === "/auth" || pathname === "/auth/recuperar")) {
    return redirectWithCookies(request, "/", supabaseResponse);
  }
  return supabaseResponse;
}
// Copia las cookies refrescadas para no perder la sesión en la redirección.
function redirectWithCookies(
  request: NextRequest,
  path: string,
  supabaseResponse: NextResponse,
) {
  const response = NextResponse.redirect(new URL(path, request.url));
  supabaseResponse.cookies
    .getAll()
    .forEach((cookie) => response.cookies.set(cookie));
  return response;
}
