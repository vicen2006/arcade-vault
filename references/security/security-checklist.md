## Checklist de seguridad básico — Arcade Vault

Estado revisado el 2026-12-11 contra el código (`next.config.ts`, `lib/auth.ts`, `supabase/migrations/`) y el proyecto de Supabase (advisors de seguridad + `pg_class`).

### Base de datos (RLS)

- [x] RLS habilitado en `games`, `scores` y `profiles` (verificado en la base: `relrowsecurity = true` en las tres).
  - `games`: solo `select` público (`games_select_public`).
  - `scores`: `select` e `insert` públicos (`scores_select_public`, `scores_insert_public`); sin `update`/`delete`. El `insert` usa `with check (true)`: los límites (iniciales 1–12 caracteres, score 0–10.000.000) los imponen los `check` de la tabla.
  - `profiles`: solo `select` público; sin políticas de escritura, solo escribe el trigger `handle_new_user` (`security definer`, con `execute` revocado a `public`, `anon` y `authenticated`).
- [x] Revocar `execute` de `public.rls_auto_enable()` a `anon` y `authenticated` (o pasarla a `security invoker`). Hoy es `security definer` y se puede llamar vía `/rest/v1/rpc/rls_auto_enable` (advisors 0028 y 0029). No está en `supabase/migrations/`: se creó desde el panel.
  - Hecho en spec 13: migración `20261211020000_revoke_rls_auto_enable.sql`. Solo la ejecuta el event trigger `ensure_rls`; la RPC responde `42501 permission denied`.

```sql
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
```

### Auth (Supabase)

- [x] Minimum password length — mínimo 8 caracteres en **Authentication → Providers → Email**.
  - La app ya valida 8 en el cliente y en las server actions (`MIN_PASSWORD = 8` en `lib/auth.ts`), pero eso se salta llamando a la API de Supabase directamente. Hay que configurarlo también en el panel.
  - Hecho en spec 13: mínimo 8 + "Lowercase, uppercase letters, digits and symbols" en el panel y la misma regla en la app (`PASSWORD_RE`, `validatePassword`). Un `signUp` directo con `Abcd1234` devuelve `weak_password`.
- [ ] Leaked password protection — activar el chequeo contra HaveIBeenPwned (advisor `auth_leaked_password_protection`, aún deshabilitado). [Docs](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
  - No aplica en plan Free (requiere Pro). Aviso del advisor aceptado.
- [x] Max signup rate — revisar **Authentication → Rate Limits** (signups / verificaciones por hora por IP). Sin SMTP propio, el envío de emails ya queda limitado por el servicio por defecto de Supabase.
  - Hecho en spec 13: sign-ups/sign-ins y token verifications a 30 por 5 min por IP; emails sin cambios.
- [x] Confirmación de email obligatoria y OAuth (Google, GitHub) con PKCE vía `/auth/confirm` (spec 12).
- [x] Solo se usa la clave publicable (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`); nunca `service_role`.

### Next.js

- [x] Headers de seguridad en `next.config.ts` (hecho en spec 13; antes no había ninguno). Agregar:

```ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  // ...config actual (allowedDevOrigins, cacheComponents, turbopack, etc.)
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};
```

- [x] Formulario de contacto: validación en servidor (`lib/contact.ts`) + campo honeypot; `RESEND_API_KEY` solo en el servidor.

### Panel de Supabase

- [x] Revisado el panel de warnings (advisors de seguridad). Quedan 3 warnings, todos en esta lista:
  1. `rls_auto_enable()` ejecutable por `anon` (0028).
  2. `rls_auto_enable()` ejecutable por `authenticated` (0029).
  3. Leaked password protection deshabilitado.
- [x] Volver a revisar los advisors después de aplicar los cambios de arriba.
  - Revisado en spec 13 (2026-12-11): 0028 y 0029 resueltos; solo queda `auth_leaked_password_protection` (aceptado, plan Free).
