# SPEC 13 — Medidas de seguridad básicas

> **Status:** Aprobado
> **Depends on:** SPEC 04, SPEC 12
> **Date:** 2026-12-11
> **Objective:** Cerrar los pendientes de `references/security/security-checklist.md`: revocar la RPC `rls_auto_enable()`, endurecer contraseñas y rate limits de Supabase Auth y añadir headers de seguridad en Next.js.

---

## Por qué existe esta spec

El checklist del 2026-12-11 revisó código y advisors de Supabase. Quedan abiertos: una función `security definer` llamable por `anon`/`authenticated` vía `/rest/v1/rpc/rls_auto_enable`, reglas de contraseña que solo se imponen en la app (se saltan llamando a la API de Supabase directamente), rate limits sin revisar y ningún header de seguridad en las respuestas.

---

## Scope

**In:**

- Migración que revoca `execute` de `public.rls_auto_enable()` a `public`, `anon` y `authenticated`.
- Contraseñas: mínimo 8 caracteres y al menos una minúscula, una mayúscula, un dígito y un símbolo, configurado en Supabase y validado igual en la app (`lib/auth.ts`, server actions, formularios).
- Rate limits de Supabase Auth con valores concretos.
- Headers `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy` en `next.config.ts`.
- Revisión final de advisors de seguridad.
- Marcar los ítems hechos en `references/security/security-checklist.md` y añadir esa excepción a "references/ es solo lectura" en `CLAUDE.md`.
- Next.config.ts - añadir los tres headers de seguridad http en todas las rutas.
- Proteccion de rutas con Proxy Next.js: informacion sobre proxy aqui:
  - https://nextjs.org/docs/app/getting-started/proxy
  - Ejemplo: `proxy.ts`

    ```ts
    import { NextResponse } from 'next/server'
    import type { NextRequest } from 'next/server'

    // This function can be marked `async` if using `await` inside
    export function proxy(request: NextRequest) {
      return NextResponse.redirect(new URL('/home', request.url))
    }

    // Alternatively, you can use a default export:
    // export default function proxy(request: NextRequest) { ... }

    export const config = {
      matcher: '/about/:path*',
    }
    ```


**Out of scope (para futuras specs):**

- Leaked password protection (HaveIBeenPwned): requiere plan Pro; el proyecto está en Free.
- Content-Security-Policy, HSTS y `Permissions-Policy`.
- Indicador visual de fuerza de contraseña o checklist en vivo en el formulario.
- SMTP propio, captcha, MFA, rate limiting propio en la app.
- Forzar cambio de contraseña a usuarios existentes con contraseñas que no cumplan la regla nueva.
- Tests automatizados.

---

## Data model

No hay tablas ni columnas nuevas.

### Migración `supabase/migrations/20261211020000_revoke_rls_auto_enable.sql`

```sql
-- Creada desde el panel; solo la usa el event trigger, no debe exponerse vía /rest/v1/rpc.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
```

### Reglas de contraseña — `lib/auth.ts`

```ts
export const MIN_PASSWORD = 8;
// Símbolos: el mismo conjunto que acepta Supabase (!@#$%^&*()_+-=[]{};'\:"|<>?,./`~).
export const PASSWORD_RE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]).{8,}$/;

export function validatePassword(password: string): AuthFormState | null;
```

- `MESSAGES.password` pasa a: "La contraseña debe tener al menos 8 caracteres, con minúscula, mayúscula, número y símbolo".
- `validateSignUp` y `updatePassword` (`app/auth/actions.ts`) usan `validatePassword` en vez de comparar `password.length < MIN_PASSWORD`.
- `weak_password` de Supabase sigue mapeando a `MESSAGES.password`.
- Las ayudas "Mínimo {MIN_PASSWORD} caracteres." de `components/auth-form.tsx` y `components/new-password-form.tsx` pasan a "Mínimo {MIN_PASSWORD} caracteres, con minúscula, mayúscula, número y símbolo.".
- `validateSignIn` no cambia: el login solo exige contraseña no vacía (usuarios antiguos siguen entrando).

### Headers — `next.config.ts`

```ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];
// nextConfig.headers() → [{ source: "/(.*)", headers: securityHeaders }]
```

Se conserva la config actual (`allowedDevOrigins`, `experimental.agentFeedback`, `cacheComponents`, `partialPrefetching`, `turbopack`).

### Configuración del dashboard de Supabase (manual, la hace el usuario)

| Dónde | Ajuste | Valor |
| ----- | ------ | ----- |
| Authentication → Providers → Email | Minimum password length | 8 |
| Authentication → Providers → Email | Password requirements | Lowercase, uppercase letters, digits and symbols (ya configurado) |
| Authentication → Rate Limits | Sign-ups and sign-ins | 30 por 5 min por IP |
| Authentication → Rate Limits | Token verifications | 30 por 5 min por IP |
| Authentication → Rate Limits | Emails | sin cambios (límite del SMTP por defecto) |

---

## Implementation plan

Antes de escribir código: leer `node_modules/next/dist/docs/` sobre `headers` en `next.config` y, con `search_docs` del MCP de Supabase, las guías de password security y rate limits.

1. **Revocar la RPC.** Comprobar con `execute_sql` (solo `select`) que `rls_auto_enable` existe y sus privilegios (`has_function_privilege` para `anon`/`authenticated`). Crear la migración `20261211020000_revoke_rls_auto_enable.sql` y aplicarla con `apply_migration`. Verificación: `has_function_privilege('anon', 'public.rls_auto_enable()', 'execute')` = `false` (ídem `authenticated`); `get_advisors` (security) ya no muestra 0028 ni 0029.
2. **Headers.** Añadir `securityHeaders` y `headers()` en `next.config.ts`. Verificación: `npm run dev`, la respuesta de `/` y de `/juegos/<id>/jugar` trae los 3 headers (Playwright `browser_network_request` o `curl -I`); `/auth` y login con Google/GitHub siguen funcionando.
3. **Reglas de contraseña en la app.** `PASSWORD_RE`, `validatePassword` y mensaje nuevo en `lib/auth.ts`; usarlos en `validateSignUp` y `updatePassword`; actualizar las ayudas de los dos formularios. Verificación: `npx tsc --noEmit` y `npm run lint` pasan; registrarse con `abcd1234` o `Abcd1234` muestra el mensaje nuevo sin llamar a Supabase.
4. **Configuración de Supabase Auth (la hace el usuario).** Aplicar la tabla de ajustes del dashboard. Verificación: el usuario confirma; un `auth.signUp` directo con `Abcd1234` (desde la consola del navegador con el cliente publicable) devuelve `weak_password` y la app lo muestra en español.
5. **Revisión de advisors.** `get_advisors` (security). Verificación: solo queda el aviso `auth_leaked_password_protection`, aceptado (plan Free).
6. **Protección de rutas con Proxy.** Leer `node_modules/next/dist/docs/` sobre `proxy` (https://nextjs.org/docs/app/getting-started/proxy). No se crea un proxy nuevo: se amplía `updateSession` en `lib/supabase/proxy.ts`, que ya usa `proxy.ts` (mismo `matcher`). Usar el resultado de `supabase.auth.getClaims()` (hay `claims` = hay sesión) para redirigir:
   - Sin sesión: `/auth/nueva-contrasena` → `/auth?error=enlace`.
   - Con sesión: `/auth` y `/auth/recuperar` → `/`.
   - `/auth/confirm` y el resto de rutas no cambian (siguen públicas, se juega como invitado).
   - La respuesta `NextResponse.redirect` copia las cookies de `supabaseResponse` para no perder el refresco de sesión.

   Verificación: `npx tsc --noEmit` y `npm run lint` pasan; en Playwright, sin sesión `/auth/nueva-contrasena` acaba en `/auth?error=enlace` con su aviso; con sesión `/auth` y `/auth/recuperar` acaban en `/`; el flujo de recuperación (correo → `/auth/confirm?next=/auth/nueva-contrasena`) sigue funcionando.
7. **Docs.** Marcar en `references/security/security-checklist.md` los ítems hechos y anotar leaked password protection como "no aplica en plan Free". Añadir en `CLAUDE.md` la excepción de escritura para `references/security/security-checklist.md`. `npm run build` pasa.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] Existe `supabase/migrations/20261211020000_revoke_rls_auto_enable.sql` y está aplicada (`list_migrations`).
- [ ] `has_function_privilege` devuelve `false` para `anon` y `authenticated` sobre `public.rls_auto_enable()`.
- [ ] `POST /rest/v1/rpc/rls_auto_enable` con la clave publicable responde error de permisos.
- [ ] `get_advisors` (security) no muestra 0028 ni 0029; el único aviso restante es `auth_leaked_password_protection`.
- [ ] Las respuestas de `/`, `/biblioteca` y `/juegos/<id>/jugar` incluyen `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] Registro y nueva contraseña rechazan `abcd1234`, `ABCD1234!`, `Abcd1234`, `Abcdefg!` y `Ab1!` con "La contraseña debe tener al menos 8 caracteres, con minúscula, mayúscula, número y símbolo", sin llamar a Supabase.
- [ ] Registro con `Abcd123!` sigue mostrando "Revisa tu correo".
- [ ] `auth.signUp` directo contra Supabase con `Abcd1234` devuelve `weak_password`.
- [ ] Login con email/contraseña, Google y GitHub sigue funcionando.
- [ ] Sin sesión, `/auth/nueva-contrasena` redirige (desde el proxy, sin render previo) a `/auth?error=enlace`.
- [ ] Con sesión, `/auth` y `/auth/recuperar` redirigen a `/`.
- [ ] El enlace de recuperación de contraseña sigue llevando a `/auth/nueva-contrasena` con sesión y permite cambiarla.
- [ ] Sin sesión, `/`, `/biblioteca`, `/juegos/<id>`, `/juegos/<id>/jugar`, `/salon`, `/acerca` y `/auth/confirm` no redirigen.
- [ ] El dashboard muestra mínimo 8, "Lowercase, uppercase letters, digits and symbols" y rate limits de 30 por 5 min en sign-ups/sign-ins y token verifications.
- [ ] `references/security/security-checklist.md` tiene marcados los ítems hechos y `CLAUDE.md` documenta su excepción de escritura.
- [ ] Home, Biblioteca, Salón, detalle, reproductor y `/acerca` funcionan sin errores de consola en escritorio y a 375px.

---

## Decisions

- **Sí:** `revoke execute` en una migración versionada. Deja constancia en el repo de un cambio hecho fuera de `supabase/migrations/`.
- **No:** pasar `rls_auto_enable()` a `security invoker` o borrarla. La usa el event trigger del panel; revocar basta para quitar la exposición RPC.
- **Sí:** solo los 3 headers del checklist. No rompen scripts de Next, Supabase ni OAuth.
- **No:** CSP, HSTS y `Permissions-Policy` ahora. CSP en Next 16 exige nonces o `unsafe-inline` y lista de dominios; otra spec.
- **Sí:** contraseña de mínimo 8 con minúscula, mayúscula, dígito y símbolo, en Supabase y en la app. Coincide con lo ya configurado en el panel (opción recomendada por Supabase). La app da el mensaje en español antes de llamar a la API; Supabase lo impone aunque se salte la app.
- **Sí:** la regex de la app usa el mismo conjunto de símbolos que Supabase. Un "cualquier no alfanumérico" aceptaría en la app contraseñas (p. ej. con `ñ` o espacio como único símbolo) que Supabase rechaza.
- **No:** "Letters and digits". Era la opción inicial; se descartó para alinear con el panel.
- **No:** leaked password protection. Solo en plan Pro; el aviso del advisor queda aceptado.
- **Sí:** rate limits de 30 por 5 min por IP en sign-ups/sign-ins y token verifications. Frena fuerza bruta sin molestar al uso normal.
- **Sí:** marcar el checklist de `references/security/` como excepción a "solo lectura". Mantiene el estado real visible donde se revisa.
- **Sí:** proteger solo el flujo de auth en el proxy (`/auth/nueva-contrasena` exige sesión; `/auth` y `/auth/recuperar` echan al usuario con sesión). Redirige antes de renderizar en vez de depender de comprobaciones en cliente.
- **Sí:** ampliar `updateSession` en `lib/supabase/proxy.ts` en vez de crear otro proxy. Next solo admite un `proxy.ts` y la sesión ya se lee ahí con `getClaims()`.
- **No:** exigir sesión para jugar o ver el leaderboard. Rompe "jugar como invitado" (SPEC 12).
- **No:** forzar cambio de contraseña a usuarios existentes. Supabase solo aplica la regla al crear o cambiar contraseña.

---

## Risks

| Riesgo | Mitigación |
| ------ | ---------- |
| `rls_auto_enable()` la llama algo con rol `authenticated`/`anon` (no solo el event trigger) | Paso 1 revisa su definición antes; los event triggers corren como el dueño, no como `anon`. |
| `X-Frame-Options: DENY` rompe el overlay de `experimental.agentFeedback` u otra vista embebida | Paso 2 verifica en dev; si rompe, usar `SAMEORIGIN` y anotarlo en Decisions. |
| Regex de la app y regla de Supabase no coinciden | Mismo criterio (≥8, minúscula, mayúscula, dígito y símbolo del conjunto de Supabase); criterio de aceptación prueba ambos lados. |
| Rate limits bajos bloquean las pruebas manuales | 30 por 5 min deja margen; si bloquea, esperar 5 min. |
| La redirección del proxy pierde las cookies refrescadas y cierra la sesión | Copiar las cookies de `supabaseResponse` al `NextResponse.redirect`; criterio de recuperación lo detecta. |
| El enlace de recuperación llega a `/auth/nueva-contrasena` sin sesión y el proxy lo expulsa | `/auth/confirm` canjea el `code` y pone la sesión antes de redirigir; paso 6 prueba el flujo completo. |
| Usuarios antiguos con contraseña que no cumple la regla | Siguen entrando (`validateSignIn` no cambia); la regla aplica al cambiar contraseña. |

---

## What is **not** in this spec

- Leaked password protection (plan Pro).
- CSP, HSTS, `Permissions-Policy`.
- Indicador de fuerza o checklist en vivo de la contraseña.
- SMTP propio, captcha, MFA, rate limiting propio.
- Forzar cambio de contraseña a usuarios existentes.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
