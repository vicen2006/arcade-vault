# SPEC 12 — Autenticación con email y contraseña

> **Status:** Aprobado
> **Depends on:** SPEC 01, SPEC 04, SPEC 06
> **Date:** 2026-12-11
> **Objective:** Sustituir la sesión mock de `/auth` por Supabase Auth con registro (username + email + contraseña y confirmación por correo), inicio y cierre de sesión y recuperación de contraseña.

---

## Por qué existe esta spec

`/auth` es un mock: `components/auth-form.tsx` guarda cualquier nombre en `localStorage` (`av_user`) vía `lib/session.tsx` y no valida nada. SPEC 04 dejó listos los clientes de Supabase y el `proxy.ts` de refresco de sesión pensando en esta spec. Aquí se conecta Supabase Auth de verdad, con un perfil público (`profiles.username`) que el reproductor usa como nombre por defecto al guardar puntuación.

---

## Scope

**In:**

- Migración `profiles` (username único) + trigger que crea el perfil al registrarse.
- Registro con username, email y contraseña; confirmación por correo obligatoria.
- Inicio de sesión con email y contraseña.
- Cierre de sesión desde el menú del nav (escritorio y panel móvil).
- Recuperación de contraseña: solicitar enlace y fijar una contraseña nueva.
- Route handler `/auth/confirm` que canjea el `token_hash` de los correos (registro y recuperación).
- `lib/session.tsx` reescrito sobre Supabase manteniendo `useSession()`.
- Mensajes de error en español y estados de carga en todos los formularios.
- Rediseño visual de `/auth` y pantallas nuevas con `/frontend-design`, respetando la estética arcade actual.
- Configuración manual en el dashboard de Supabase (plantillas de correo y URLs), documentada en el plan.

**Out of scope (para futuras specs):**

- OAuth (Google, GitHub) y la pantalla "elige tu username" para usuarios OAuth. Se elimina el bloque "O CONTINÚA CON" de `/auth`.
- Login con username (solo email).
- Vincular `scores` al usuario (`scores.user_id`), cambiar RLS de `scores` o `saveScore`.
- Editar perfil, cambiar username o email, borrar cuenta, avatar.
- Rutas protegidas: todo sigue accesible como invitado.
- SMTP propio (Resend) para los correos de Auth.
- Captcha, MFA, rate limiting propio.
- Tests automatizados.

---

## Data model

### Tabla `public.profiles`

Migración `supabase/migrations/20261211000000_profiles.sql`:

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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

- Username: 3–12 caracteres `[A-Za-z0-9_]`, único sin distinguir mayúsculas, se guarda tal como lo escribe el usuario. Cabe en `scores.initials` (1–12).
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
export async function requestPasswordReset(prev: AuthFormState, form: FormData): Promise<AuthFormState>;
export async function updatePassword(prev: AuthFormState, form: FormData): Promise<AuthFormState>;
```

- Usan `createClient()` de `lib/supabase/server.ts`.
- `signUp`: valida, comprueba en `profiles` que el username no exista (`ilike` exacto), llama `auth.signUp({ email, password, options: { data: { username } } })`. Éxito → `{ status: "success", message: "Revisa tu correo para confirmar la cuenta" }`.
- `signIn`: `auth.signInWithPassword`. Éxito → `{ status: "success" }`.
- `requestPasswordReset`: `auth.resetPasswordForEmail(email)`. Responde siempre el mismo mensaje de éxito ("Si el email existe, te enviamos un enlace") para no revelar cuentas.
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
| `/auth` | página (existe) | Pestañas INICIAR SESIÓN / CREAR CUENTA, enlace "¿Olvidaste tu contraseña?", JUGAR COMO INVITADO. Con sesión redirige a `/`. |
| `/auth/confirm` | `route.ts` (GET) | Lee `token_hash`, `type` y `next`; `auth.verifyOtp({ type, token_hash })`; éxito → redirige a `next` (por defecto `/`); fallo → `/auth?error=enlace`. Solo acepta `next` relativo (empieza por `/` y no por `//`). |
| `/auth/recuperar` | página | Formulario de email → `requestPasswordReset`. |
| `/auth/nueva-contrasena` | página | Contraseña + confirmación → `updatePassword`. Sin sesión muestra aviso con enlace a `/auth/recuperar`. Éxito → redirige a `/`. |

---

## Implementation plan

Antes de escribir código: leer en `node_modules/next/dist/docs/` las guías de server actions (`useActionState`), route handlers, `redirect` y `cacheComponents` (cookies dentro de componentes dinámicos), y la guía de Supabase Auth con `@supabase/ssr` para Next.js (`search_docs` del MCP). Usar `/frontend-design` para todas las pantallas.

1. **Migración `profiles`.** Crear `supabase/migrations/20261211000000_profiles.sql`, aplicarla con `apply_migration` y regenerar `lib/database.types.ts`. Verificación: `list_tables` muestra `profiles` con RLS; `get_advisors` (security) sin avisos nuevos sobre `profiles` ni `handle_new_user`; `npx tsc --noEmit` pasa.
2. **Configuración manual de Supabase (la hace el usuario en el dashboard).** Authentication → URL Configuration: Site URL `http://localhost:3000` y redirect URL `http://localhost:3000/**`. Email templates: "Confirm signup" con enlace `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` y "Reset password" con `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/nueva-contrasena`. "Confirm email" activado. Verificación: el usuario confirma que está hecho; la app sigue arrancando igual.
3. **Reglas y acciones.** Crear `lib/auth.ts` y `app/auth/actions.ts` (`signUp`, `signIn`, `requestPasswordReset`, `updatePassword`) y `app/auth/confirm/route.ts`. Verificación: `npx tsc --noEmit` y `npm run lint` pasan; `/auth` mock sigue funcionando.
4. **Sesión real.** Reescribir `lib/session.tsx` sobre Supabase (`user`, `loading`, `refresh`, `signOut`); ajustar `components/game-player.tsx` si cambia el tipo. Quitar `login()`; `auth-form.tsx` deja temporalmente de llamar al mock. Verificación: sin sesión el nav muestra "Iniciar Sesión" y el reproductor usa "INVITADO".
5. **Pantalla `/auth`.** Reescribir `components/auth-form.tsx` con `useActionState`: pestaña CREAR CUENTA (username, email, contraseña) y INICIAR SESIÓN (email, contraseña), errores por campo, botón deshabilitado mientras envía, mensaje "revisa tu correo" tras registrarse, aviso si llega `?error=enlace`, enlace a `/auth/recuperar`, JUGAR COMO INVITADO; se elimina el bloque OAuth. Tras `signIn` con éxito: `refresh()` y `router.push("/")`. Con sesión, `/auth` redirige a `/`. Verificación: registro real → correo recibido → enlace → sesión iniciada en `/` con el username en el nav; fila en `profiles` (`execute_sql`, solo `select`).
6. **Nav.** En `components/nav.tsx`, el botón `USERNAME ▾` abre un menú con "Cerrar sesión" (cierra con clic fuera y `Escape`); el panel móvil muestra "Cerrar sesión" en lugar de "Cuenta". Estilos en `app/globals.css`. Verificación: cerrar sesión vuelve a "Iniciar Sesión" sin recargar, también a 375px.
7. **Recuperación.** Páginas `app/auth/recuperar/page.tsx` y `app/auth/nueva-contrasena/page.tsx` con sus formularios en `components/`. Verificación: pedir enlace → correo → `/auth/nueva-contrasena` → nueva contraseña → entrar con ella; la antigua falla.
8. **Pulido y docs.** Casos de error (credenciales malas, email sin confirmar, username ocupado, email ya registrado, contraseña corta), sin errores de consola. Actualizar la línea **Session** de `CLAUDE.md`. `npm run lint`, `npx tsc --noEmit` y `npm run build`. Capturas en `.playwright-screenshots/`.

Cada paso deja la app arrancable con `npm run dev`.

---

## Acceptance criteria

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan sin errores.
- [ ] Existe `public.profiles` con RLS activada, solo política de `select` pública, índice único sobre `lower(username)` y trigger `on_auth_user_created`; la migración está en `supabase/migrations/`.
- [ ] Registrarse con username válido, email y contraseña de ≥8 caracteres muestra "Revisa tu correo" y crea una fila en `profiles` con ese username.
- [ ] Iniciar sesión antes de confirmar el correo muestra "Confirma tu correo antes de entrar".
- [ ] El enlace del correo de confirmación pasa por `/auth/confirm` y deja la sesión iniciada en `/`.
- [ ] Con sesión, el nav muestra el username y su menú tiene "Cerrar sesión"; al pulsarlo vuelve a "Iniciar Sesión" sin recargar.
- [ ] Con sesión, visitar `/auth` redirige a `/`.
- [ ] Recargar la página conserva la sesión (cookies de Supabase, no `localStorage`).
- [ ] Username con <3 o >12 caracteres o con caracteres fuera de `[A-Za-z0-9_]` se rechaza con mensaje en español sin llamar a Supabase.
- [ ] Username ya usado (aunque cambie mayúsculas/minúsculas) muestra "Ese username ya está en uso".
- [ ] Email ya registrado, credenciales incorrectas y contraseña corta muestran su mensaje en español.
- [ ] "¿Olvidaste tu contraseña?" envía el correo; el enlace lleva a `/auth/nueva-contrasena`, la nueva contraseña funciona y la antigua no.
- [ ] `/auth/nueva-contrasena` sin sesión muestra "Enlace inválido o caducado" y enlace a `/auth/recuperar`.
- [ ] `/auth/confirm` con `token_hash` inválido redirige a `/auth?error=enlace` y se muestra el aviso; un `next` absoluto (`https://…` o `//…`) se ignora.
- [ ] Al guardar puntuación con sesión, el modal propone el username; sin sesión propone "INVITADO".
- [ ] No queda ninguna referencia a `av_user` ni a `login(` del mock en el código (grep).
- [ ] `/auth` ya no muestra los botones GOOGLE / GITHUB.
- [ ] Home, Biblioteca, Salón, detalle, reproductor y `/acerca` funcionan como invitado sin errores de consola, en escritorio y a 375px.
- [ ] La clave `service_role` no aparece en el repo (grep).

---

## Decisions

- **Sí:** solo email + contraseña. OAuth (Google/GitHub) va en una spec propia: requiere crear apps OAuth a mano y resolver el username de usuarios sin formulario.
- **Sí:** tabla `profiles` en vez de `user_metadata`. Garantiza unicidad del username y deja una tabla pública para vincular puntuaciones más adelante.
- **Sí:** perfil creado por trigger `security definer` con `search_path = ''`. Evita políticas de insert y garantiza que no hay usuarios sin perfil.
- **Sí:** pre-comprobar el username en la action además del índice único. El error del trigger por duplicado llega como "Database error saving new user", poco claro; la pre-comprobación da el mensaje bueno y el índice cubre la carrera.
- **Sí:** login solo con email. Login con username obliga a resolver el email con una RPC y expone qué cuentas existen.
- **Sí:** confirmación por correo obligatoria. Evita cuentas con emails ajenos.
- **Sí:** enlaces de correo con `token_hash` + `verifyOtp` en `/auth/confirm` en vez del flujo PKCE con `code`. Funciona aunque el enlace se abra en otro navegador. Coste: editar dos plantillas en el dashboard.
- **Sí:** recuperación de contraseña dentro de esta spec (pedido por el usuario).
- **Sí:** server actions con `useActionState` para registro, login y recuperación (patrón de `app/acerca/actions.ts`).
- **Sí:** `signOut` desde el cliente navegador dentro de `useSession`. Dispara `onAuthStateChange` y actualiza el nav sin recargar.
- **Sí:** `useSession()` expone `refresh()`. Las cookies que pone una server action no disparan `onAuthStateChange` en el navegador; el formulario llama `refresh()` tras el login.
- **Sí:** mantener `useSession()` y la forma `user.name`. Nav y `GamePlayer` cambian lo mínimo.
- **Sí:** `requestPasswordReset` responde siempre igual. No revela qué emails tienen cuenta.
- **No:** rutas protegidas. Todo sigue jugable como invitado.
- **No:** vincular `scores` al usuario. Otra spec.
- **No:** SMTP propio ahora. Se usa el correo por defecto de Supabase.
- **Sí:** quitar los botones OAuth decorativos en vez de dejarlos deshabilitados. Botones que no hacen nada confunden.

---

## Risks

| Riesgo | Mitigación |
| ------ | ---------- |
| El SMTP por defecto de Supabase limita envíos (pocos correos por hora) y puede enviar solo a miembros del equipo del proyecto | Probar con el email del dueño del proyecto; si bloquea, configurar SMTP propio (Resend) en el dashboard como tarea aparte. |
| Plantillas de correo sin editar: el enlace no pasa por `/auth/confirm` | Paso 2 explícito y bloqueante; criterio de aceptación de confirmación lo detecta. |
| Site URL mal configurada (enlaces a otro dominio) | Paso 2 fija `http://localhost:3000`; para producción se actualiza al desplegar. |
| `cacheComponents` y lectura de cookies: páginas que leen sesión en servidor rompen el build o se cachean | La sesión se lee en cliente (`useSession`); las server actions son dinámicas. Leer la guía antes. |
| Open redirect con `next` en `/auth/confirm` | Solo se aceptan rutas relativas; criterio de aceptación lo comprueba. |
| Trigger fallido bloquea todos los registros | Verificar en el paso 1 con `get_advisors` y en el paso 5 con un registro real; `check` del username alineado con la validación cliente. |
| Usuarios con sesión mock (`av_user`) quedan con datos viejos | `lib/session.tsx` borra la clave al montar. |

---

## What is **not** in this spec

- OAuth (Google, GitHub) y elegir username tras OAuth.
- Login con username.
- `scores.user_id` y cambios en el leaderboard.
- Editar perfil, cambiar email/username, borrar cuenta.
- Rutas protegidas, MFA, captcha.
- SMTP propio y tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
