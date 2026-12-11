# SPEC 12 — Autenticación con email, Google y GitHub

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 06
> **Date:** 2026-12-11
> **Objective:** Sustituir la sesión mock de `/auth` por Supabase Auth con registro (username + email + contraseña y confirmación por correo), inicio de sesión con email o con Google/GitHub, cierre de sesión y recuperación de contraseña.

---

## Por qué existe esta spec

`/auth` es un mock: `components/auth-form.tsx` guarda cualquier nombre en `localStorage` (`av_user`) vía `lib/session.tsx` y no valida nada. SPEC 04 dejó listos los clientes de Supabase y el `proxy.ts` de refresco de sesión pensando en esta spec. Aquí se conecta Supabase Auth de verdad, con un perfil público (`profiles.username`) que el reproductor usa como nombre por defecto al guardar puntuación.

**Revisión (2026-12-11):** sin SMTP propio, Supabase no deja editar las plantillas de correo, así que los enlaces usan `{{ .ConfirmationURL }}` (flujo PKCE con `code`) en vez de `token_hash`. Se añaden Google y GitHub, ya configurados en el dashboard.

---

## Scope

**In:**

- Migración `profiles` (username único) + trigger que crea el perfil al registrarse (email u OAuth).
- Registro con username, email y contraseña; confirmación por correo obligatoria.
- Inicio de sesión con email y contraseña.
- Inicio de sesión / registro con Google y GitHub; el username se deriva automáticamente de los datos del proveedor.
- Cierre de sesión desde el menú del nav (escritorio y panel móvil).
- Recuperación de contraseña: solicitar enlace y fijar una contraseña nueva.
- Route handler `/auth/confirm` que canjea el `code` PKCE (confirmación de registro, recuperación y OAuth).
- `lib/session.tsx` reescrito sobre Supabase manteniendo `useSession()`.
- Mensajes de error en español y estados de carga en todos los formularios.
- Rediseño visual de `/auth` y pantallas nuevas con `/frontend-design`, respetando la estética arcade actual.
- Configuración manual en el dashboard de Supabase (URLs), documentada en el plan.

**Out of scope (para futuras specs):**

- Pantalla "elige tu username" para usuarios OAuth y editar el username generado.
- Otros proveedores OAuth.
- Login con username (solo email).
- Vincular `scores` al usuario (`scores.user_id`), cambiar RLS de `scores` o `saveScore`.
- Editar perfil, cambiar username o email, borrar cuenta, avatar.
- Rutas protegidas: todo sigue accesible como invitado.
- SMTP propio (Resend) y plantillas de correo personalizadas.
- Captcha, MFA, rate limiting propio.
- Tests automatizados.

---

## Data model

### Tabla `public.profiles`

Migración `supabase/migrations/20261211000000_profiles.sql` (aplicada):

```sql
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null check (username ~ '^[A-Za-z0-9_]{3,12}$'),
  created_at timestamptz not null default now()
);

create unique index profiles_username_lower_idx on public.profiles (lower(username));

alter table public.profiles enable row level security;

create policy "profiles_select_public" on public.profiles
  for select to anon, authenticated using (true);
-- Sin políticas de insert/update/delete: solo el trigger escribe.

create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;

-- Solo la invoca el trigger: no exponerla vía /rest/v1/rpc.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

### Username para OAuth

Migración `supabase/migrations/20261211010000_profiles_oauth_username.sql`. Los usuarios de Google/GitHub no traen `username` en los metadatos; con la función anterior el insert fallaría (`not null`) y Supabase rechazaría el login. Se reemplaza la función:

```sql
create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare
  base      text;
  candidate text;
  n         int := 0;
begin
  base := coalesce(
    new.raw_user_meta_data ->> 'username',            -- registro con email
    new.raw_user_meta_data ->> 'user_name',           -- GitHub
    new.raw_user_meta_data ->> 'preferred_username',
    new.raw_user_meta_data ->> 'name',                -- Google
    split_part(new.email, '@', 1)
  );
  base := left(regexp_replace(coalesce(base, ''), '[^A-Za-z0-9_]', '', 'g'), 12);
  if char_length(base) < 3 then
    base := 'jugador';
  end if;

  candidate := base;
  while exists (select 1 from public.profiles where lower(username) = lower(candidate)) loop
    n := n + 1;
    candidate := left(base, 12 - char_length(n::text)) || n::text;
  end loop;

  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end;
$$;
```

- `create or replace` conserva el `revoke` y el trigger.
- Username: 3–12 caracteres `[A-Za-z0-9_]`, único sin distinguir mayúsculas, se guarda tal como lo escribe el usuario. Cabe en `scores.initials` (1–12).
- OAuth: se toma `user_name` (GitHub) o `name` (Google), se quitan los caracteres no permitidos (espacios, tildes), se corta a 12 y, si está ocupado, se añade un sufijo numérico (`vicen`, `vicen1`, `vicen2`…).
- `lib/database.types.ts` se regenera con `generate_typescript_types`.

### Reglas compartidas — `lib/auth.ts`

```ts
export const USERNAME_RE = /^[A-Za-z0-9_]{3,12}$/;
export const MIN_PASSWORD = 8;

export type AuthFormState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: "username" | "email" | "password" }
  | { status: "success"; message?: string };

export function validateSignUp(input: { username: string; email: string; password: string }): AuthFormState | null;
export function validateSignIn(input: { email: string; password: string }): AuthFormState | null;
export function authErrorMessage(error: { code?: string; message: string }): string; // mapea a español
```

Mapeo mínimo de errores: credenciales inválidas → "Email o contraseña incorrectos"; email sin confirmar → "Confirma tu correo antes de entrar"; usuario ya registrado → "Ese email ya tiene cuenta"; username ocupado → "Ese username ya está en uso"; contraseña débil → "La contraseña debe tener al menos 8 caracteres"; rate limit → "Demasiados intentos, espera un momento"; resto → "No se pudo completar, inténtalo de nuevo".

### Server actions — `app/auth/actions.ts`

```ts
"use server";
export async function signUp(prev: AuthFormState, form: FormData): Promise<AuthFormState>;
export async function signIn(prev: AuthFormState, form: FormData): Promise<AuthFormState>;
export async function signInWithProvider(form: FormData): Promise<void>; // provider: "google" | "github"
export async function requestPasswordReset(prev: AuthFormState, form: FormData): Promise<AuthFormState>;
export async function updatePassword(prev: AuthFormState, form: FormData): Promise<AuthFormState>;
```

- Usan `createClient()` de `lib/supabase/server.ts`. El `origin` para las URLs de retorno sale de la cabecera `origin` (`headers()`).
- `signUp`: valida, comprueba en `profiles` que el username no exista (`ilike` exacto), llama `auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: `${origin}/auth/confirm` } })`. Éxito → `{ status: "success", message: "Revisa tu correo para confirmar la cuenta" }`.
- `signIn`: `auth.signInWithPassword`. Éxito → `{ status: "success" }`.
- `signInWithProvider`: solo acepta `google` o `github`; `auth.signInWithOAuth({ provider, options: { redirectTo: `${origin}/auth/confirm` } })` y `redirect(data.url)`. Error → `redirect("/auth?error=oauth")`.
- `requestPasswordReset`: `auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/confirm?next=/auth/nueva-contrasena` })`. Responde siempre el mismo mensaje de éxito ("Si el email existe, te enviamos un enlace") para no revelar cuentas.
- `updatePassword`: exige sesión (`auth.getUser()`), valida longitud y confirmación, `auth.updateUser({ password })`. Sin sesión → error "Enlace inválido o caducado".

### Sesión cliente — `lib/session.tsx`

```ts
export interface SessionUser { id: string; name: string } // name = profiles.username
interface SessionContextValue {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>; // relee getUser() + profile
  signOut: () => Promise<void>; // supabase.auth.signOut() del cliente navegador
}
```

- Usa `lib/supabase/client.ts`. Al montar: `auth.getUser()` + select de `profiles`; se suscribe a `onAuthStateChange`.
- Se elimina `login()` y toda lectura/escritura de `av_user` (se borra la clave de `localStorage` una vez al montar).

### Rutas

| Ruta | Tipo | Qué hace |
| ---- | ---- | -------- |
| `/auth` | página (existe) | Pestañas INICIAR SESIÓN / CREAR CUENTA, botones GOOGLE / GITHUB ("O CONTINÚA CON"), enlace "¿Olvidaste tu contraseña?", JUGAR COMO INVITADO. Avisos para `?error=enlace` y `?error=oauth`. Con sesión redirige a `/`. |
| `/auth/confirm` | `route.ts` (GET) | Lee `code` y `next`; `auth.exchangeCodeForSession(code)`; éxito → redirige a `next` (por defecto `/`); sin `code`, con `error` del proveedor o fallo → `/auth?error=enlace`. Solo acepta `next` relativo (empieza por `/` y no por `//`). |
| `/auth/recuperar` | página | Formulario de email → `requestPasswordReset`. |
| `/auth/nueva-contrasena` | página | Contraseña + confirmación → `updatePassword`. Sin sesión muestra aviso con enlace a `/auth/recuperar`. Éxito → redirige a `/`. |

---

## Implementation plan

Antes de escribir código: leer en `node_modules/next/dist/docs/` las guías de server actions (`useActionState`), route handlers, `redirect`, `headers` y `cacheComponents` (cookies dentro de componentes dinámicos), y la guía de Supabase Auth con `@supabase/ssr` para Next.js, PKCE y OAuth (`search_docs` del MCP). Usar `/frontend-design` para todas las pantallas.

1. **Migración `profiles`.** ✅ Hecho. `20261211000000_profiles.sql` aplicada, tipos regenerados, `get_advisors` sin avisos sobre `profiles` ni `handle_new_user`.
2. **Username para OAuth.** Crear `supabase/migrations/20261211010000_profiles_oauth_username.sql`, aplicarla con `apply_migration`. Verificación: `get_advisors` (security) sin avisos nuevos; `npx tsc --noEmit` pasa.
3. **Configuración manual de Supabase (la hace el usuario en el dashboard).** Authentication → URL Configuration: Site URL `http://localhost:3000` y redirect URL `http://localhost:3000/**`. "Confirm email" activado. Providers Google y GitHub activos (ya hecho). Plantillas de correo por defecto, sin editar. Verificación: el usuario confirma que está hecho; la app sigue arrancando igual.
4. **Reglas y acciones.** Crear `lib/auth.ts`, `app/auth/actions.ts` (`signUp`, `signIn`, `signInWithProvider`, `requestPasswordReset`, `updatePassword`) y `app/auth/confirm/route.ts`. Verificación: `npx tsc --noEmit` y `npm run lint` pasan; `/auth` mock sigue funcionando.
5. **Sesión real.** Reescribir `lib/session.tsx` sobre Supabase (`user`, `loading`, `refresh`, `signOut`); ajustar `components/game-player.tsx` si cambia el tipo. Quitar `login()`; `auth-form.tsx` deja temporalmente de llamar al mock. Verificación: sin sesión el nav muestra "Iniciar Sesión" y el reproductor usa "INVITADO".
6. **Pantalla `/auth`.** Reescribir `components/auth-form.tsx` con `useActionState`: pestaña CREAR CUENTA (username, email, contraseña) y INICIAR SESIÓN (email, contraseña), errores por campo, botón deshabilitado mientras envía, mensaje "revisa tu correo" tras registrarse, botones GOOGLE / GITHUB que envían a `signInWithProvider`, avisos para `?error=enlace` y `?error=oauth`, enlace a `/auth/recuperar`, JUGAR COMO INVITADO. Tras `signIn` con éxito: `refresh()` y `router.push("/")`. Con sesión, `/auth` redirige a `/`. Verificación: registro real → correo recibido → enlace (mismo navegador) → sesión iniciada en `/` con el username en el nav; login con Google y con GitHub → sesión iniciada con username derivado; filas en `profiles` (`execute_sql`, solo `select`).
7. **Nav.** En `components/nav.tsx`, el botón `USERNAME ▾` abre un menú con "Cerrar sesión" (cierra con clic fuera y `Escape`); el panel móvil muestra "Cerrar sesión" en lugar de "Cuenta". Estilos en `app/globals.css`. Verificación: cerrar sesión vuelve a "Iniciar Sesión" sin recargar, también a 375px.
8. **Recuperación.** Páginas `app/auth/recuperar/page.tsx` y `app/auth/nueva-contrasena/page.tsx` con sus formularios en `components/`. Verificación: pedir enlace → correo → `/auth/nueva-contrasena` → nueva contraseña → entrar con ella; la antigua falla.
9. **Pulido y docs.** Casos de error (credenciales malas, email sin confirmar, username ocupado, email ya registrado, contraseña corta, OAuth cancelado), sin errores de consola. Actualizar la línea **Session** de `CLAUDE.md`. `npm run lint`, `npx tsc --noEmit` y `npm run build`. Capturas en `.playwright-screenshots/`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [X] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [X] Existe `public.profiles` con RLS activada, solo política de `select` pública, índice único sobre `lower(username)` y trigger `on_auth_user_created`; las migraciones están en `supabase/migrations/`.
- [X] Registrarse con username válido, email y contraseña de ≥8 caracteres muestra "Revisa tu correo" y crea una fila en `profiles` con ese username.
- [X] Iniciar sesión antes de confirmar el correo muestra "Confirma tu correo antes de entrar".
- [X] El enlace del correo de confirmación, abierto en el mismo navegador, pasa por `/auth/confirm` y deja la sesión iniciada en `/`.
- [X] "Continuar con Google" y "Continuar con GitHub" inician sesión, vuelven a `/` y crean una fila en `profiles` con un username válido derivado del proveedor; si ese username ya existe, se añade un sufijo numérico.
- [X] Cancelar el login OAuth vuelve a `/auth` con un aviso en español.
- [X] Con sesión, el nav muestra el username y su menú tiene "Cerrar sesión"; al pulsarlo vuelve a "Iniciar Sesión" sin recargar.
- [X] Con sesión, visitar `/auth` redirige a `/`.
- [X] Recargar la página conserva la sesión (cookies de Supabase, no `localStorage`).
- [X] Username con <3 o >12 caracteres o con caracteres fuera de `[A-Za-z0-9_]` se rechaza con mensaje en español sin llamar a Supabase.
- [X] Username ya usado (aunque cambie mayúsculas/minúsculas) muestra "Ese username ya está en uso".
- [x] Email ya registrado, credenciales incorrectas y contraseña corta muestran su mensaje en español.
- [X] "¿Olvidaste tu contraseña?" envía el correo; el enlace lleva a `/auth/nueva-contrasena`, la nueva contraseña funciona y la antigua no.
- [X] `/auth/nueva-contrasena` sin sesión muestra "Enlace inválido o caducado" y enlace a `/auth/recuperar`.
- [X] `/auth/confirm` sin `code` o con `code` inválido redirige a `/auth?error=enlace` y se muestra el aviso; un `next` absoluto (`https://…` o `//…`) se ignora.
- [X] Al guardar puntuación con sesión, el modal propone el username; sin sesión propone "INVITADO".
- [X] No queda ninguna referencia a `av_user` ni a `login(` del mock en el código (grep).
- [X] Home, Biblioteca, Salón, detalle, reproductor y `/acerca` funcionan como invitado sin errores de consola, en escritorio y a 375px.
- [X] La clave `service_role` no aparece en el repo (grep).

---

## Decisions

- **Sí:** email + contraseña y además Google/GitHub (pedido por el usuario; providers ya configurados en el dashboard).
- **Sí:** username de OAuth derivado en el trigger (`user_name` / `name` / email, saneado y con sufijo si está ocupado). Evita la pantalla "elige tu username", que queda para otra spec.
- **Sí:** tabla `profiles` en vez de `user_metadata`. Garantiza unicidad del username y deja una tabla pública para vincular puntuaciones más adelante.
- **Sí:** perfil creado por trigger `security definer` con `search_path = ''` y `execute` revocado a `anon`/`authenticated`. Evita políticas de insert y garantiza que no hay usuarios sin perfil.
- **Sí:** pre-comprobar el username en la action además del índice único. Da el mensaje "Ese username ya está en uso"; en una carrera, el trigger añade sufijo en vez de fallar.
- **Sí:** login con email (no con username). Login con username obliga a resolver el email con una RPC y expone qué cuentas existen.
- **Sí:** confirmación por correo obligatoria. Evita cuentas con emails ajenos.
- **Sí:** flujo PKCE (`code` + `exchangeCodeForSession`) en `/auth/confirm` para correos y OAuth. Sin SMTP propio no se pueden editar las plantillas para usar `token_hash`. Coste: el enlace del correo debe abrirse en el mismo navegador donde se pidió.
- **Sí:** recuperación de contraseña dentro de esta spec (pedido por el usuario).
- **Sí:** server actions con `useActionState` para registro, login y recuperación (patrón de `app/acerca/actions.ts`).
- **Sí:** `signOut` desde el cliente navegador dentro de `useSession`. Dispara `onAuthStateChange` y actualiza el nav sin recargar.
- **Sí:** `useSession()` expone `refresh()`. Las cookies que pone una server action no disparan `onAuthStateChange` en el navegador; el formulario llama `refresh()` tras el login.
- **Sí:** mantener `useSession()` y la forma `user.name`. Nav y `GamePlayer` cambian lo mínimo.
- **Sí:** `requestPasswordReset` responde siempre igual. No revela qué emails tienen cuenta.
- **No:** rutas protegidas. Todo sigue jugable como invitado.
- **No:** vincular `scores` al usuario. Otra spec.
- **No:** SMTP propio ahora. Se usa el correo por defecto de Supabase con sus plantillas.

---

## Risks

| Riesgo | Mitigación |
| ------ | ---------- |
| El SMTP por defecto de Supabase limita envíos (pocos correos por hora) y solo envía a miembros del equipo del proyecto | Probar con el email del dueño del proyecto; si bloquea, configurar SMTP propio (Resend) en el dashboard como tarea aparte. |
| Enlace del correo abierto en otro navegador: falta el `code_verifier` y el canje falla | Se redirige a `/auth?error=enlace` con aviso; documentado en las decisiones. |
| Site URL o redirect URLs mal configuradas (enlaces u OAuth vuelven a otro dominio) | Paso 3 fija `http://localhost:3000` y `http://localhost:3000/**`; para producción se actualiza al desplegar. |
| Callback de los providers mal configurado en Google/GitHub | Debe ser `https://<proyecto>.supabase.co/auth/v1/callback`; criterio de aceptación de OAuth lo detecta. |
| `cacheComponents` y lectura de cookies: páginas que leen sesión en servidor rompen el build o se cachean | La sesión se lee en cliente (`useSession`); las server actions y el route handler son dinámicos. Leer la guía antes. |
| Open redirect con `next` en `/auth/confirm` | Solo se aceptan rutas relativas; criterio de aceptación lo comprueba. |
| Trigger fallido bloquea todos los registros (email y OAuth) | Paso 2 verifica con `get_advisors`; paso 6 con registro real y login OAuth; fallback `jugador` si el nombre saneado queda corto. |
| Usuarios con sesión mock (`av_user`) quedan con datos viejos | `lib/session.tsx` borra la clave al montar. |

---

## What is **not** in this spec

- Elegir o editar el username tras OAuth; otros proveedores.
- Login con username.
- `scores.user_id` y cambios en el leaderboard.
- Editar perfil, cambiar email/username, borrar cuenta.
- Rutas protegidas, MFA, captcha.
- SMTP propio, plantillas personalizadas y tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
