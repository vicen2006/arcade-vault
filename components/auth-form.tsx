"use client";

import { Suspense, useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, signInWithProvider, signUp } from "@/app/auth/actions";
import { MIN_PASSWORD, USERNAME_RE, type AuthFormState } from "@/lib/auth";
import { useSession } from "@/lib/session";

const IDLE: AuthFormState = { status: "idle" };

const LINK_ERRORS: Record<string, string> = {
  enlace: "El enlace no es válido, caducó o se canceló el acceso. Inténtalo de nuevo.",
  oauth: "No se pudo conectar con Google o GitHub. Inténtalo de nuevo.",
};

type Field = "username" | "email" | "password";

function fieldError(state: AuthFormState, field: Field): string | null {
  return state.status === "error" && state.field === field ? state.message : null;
}

function formError(state: AuthFormState): string | null {
  return state.status === "error" && !state.field ? state.message : null;
}

export function AuthForm() {
  const router = useRouter();
  const { user, loading } = useSession();
  const [tab, setTab] = useState<"in" | "up">("in");

  // Con sesión, /auth no tiene nada que ofrecer.
  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <p className="auth-sub">
            {tab === "in"
              ? "Entra para firmar tus récords con tu nombre."
              : "Elige el nombre que verá todo el salón."}
          </p>
        </div>

        <Suspense fallback={null}>
          <LinkErrorNotice />
        </Suspense>

        <div className="auth-tabs" role="tablist" aria-label="Acceso">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "in"}
            className={tab === "in" ? "on" : ""}
            onClick={() => setTab("in")}
          >
            INICIAR SESIÓN
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "up"}
            className={tab === "up" ? "on" : ""}
            onClick={() => setTab("up")}
          >
            CREAR CUENTA
          </button>
        </div>

        {tab === "in" ? <SignInForm /> : <SignUpForm onDone={() => setTab("in")} />}

        <div className="auth-divider">O CONTINÚA CON</div>
        <div className="social">
          <OAuthButton provider="google" />
          <OAuthButton provider="github" />
        </div>

        <button
          type="button"
          className="btn ghost"
          style={{ width: "100%", marginTop: 14 }}
          onClick={() => router.push("/")}
        >
          JUGAR COMO INVITADO
        </button>
      </div>
    </div>
  );
}

function LinkErrorNotice() {
  const error = useSearchParams().get("error");
  const message = error ? LINK_ERRORS[error] : null;
  if (!message) return null;
  return (
    <div className="auth-alert error" role="alert">
      {message}
    </div>
  );
}

function SignInForm() {
  const router = useRouter();
  const { refresh } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Las cookies que pone la action no disparan onAuthStateChange: se relee la sesión a mano.
  const [state, action, pending] = useActionState(
    async (prev: AuthFormState, formData: FormData) => {
      const result = await signIn(prev, formData);
      if (result.status === "success") {
        await refresh();
        router.push("/");
      }
      return result;
    },
    IDLE,
  );

  const emailErr = fieldError(state, "email");
  const passErr = fieldError(state, "password");
  const err = formError(state);

  return (
    <form action={action} noValidate className="slide-in">
      <div className="field">
        <label htmlFor="in-email">Correo electrónico</label>
        <input
          id="in-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jugador@vault.gg"
          aria-invalid={!!emailErr}
          aria-describedby={emailErr ? "in-email-err" : undefined}
        />
        {emailErr && (
          <span id="in-email-err" className="field-err">
            {emailErr}
          </span>
        )}
      </div>
      <div className="field">
        <div className="field-row">
          <label htmlFor="in-pass">Contraseña</label>
          <Link href="/auth/recuperar" className="auth-forgot">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <input
          id="in-pass"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          aria-invalid={!!passErr}
          aria-describedby={passErr ? "in-pass-err" : undefined}
        />
        {passErr && (
          <span id="in-pass-err" className="field-err">
            {passErr}
          </span>
        )}
      </div>

      {err && (
        <div className="auth-alert error" role="alert">
          {err}
        </div>
      )}

      <button className="btn lg auth-submit" type="submit" disabled={pending}>
        {pending ? "ENTRANDO…" : "ENTRAR AL VAULT"}
      </button>
    </form>
  );
}

function SignUpForm({ onDone }: { onDone: () => void }) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, action, pending] = useActionState(signUp, IDLE);

  if (state.status === "success") {
    return (
      <div className="auth-sent slide-in" role="status">
        <div className="auth-sent-title neon-green">CORREO ENVIADO</div>
        <p>{state.message}</p>
        <p className="auth-sent-to">{email}</p>
        <p className="auth-sent-note">
          Abre el enlace en este mismo navegador. Si no llega, revisa la carpeta de spam.
        </p>
        <button type="button" className="btn ghost" style={{ width: "100%" }} onClick={onDone}>
          IR A INICIAR SESIÓN
        </button>
      </div>
    );
  }

  const userErr = fieldError(state, "username");
  const emailErr = fieldError(state, "email");
  const passErr = fieldError(state, "password");
  const err = formError(state);

  return (
    <form action={action} noValidate className="slide-in">
      <div className="field">
        <label htmlFor="up-user">Username</label>
        <input
          id="up-user"
          name="username"
          autoComplete="username"
          maxLength={12}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="px_kai"
          aria-invalid={!!userErr}
          aria-describedby={userErr ? "up-user-err" : "up-user-preview"}
        />
        <ScorePreview id="up-user-preview" name={username} />
        {userErr && (
          <span id="up-user-err" className="field-err">
            {userErr}
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="up-email">Correo electrónico</label>
        <input
          id="up-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jugador@vault.gg"
          aria-invalid={!!emailErr}
          aria-describedby={emailErr ? "up-email-err" : undefined}
        />
        {emailErr && (
          <span id="up-email-err" className="field-err">
            {emailErr}
          </span>
        )}
      </div>
      <div className="field">
        <label htmlFor="up-pass">Contraseña</label>
        <input
          id="up-pass"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          aria-invalid={!!passErr}
          aria-describedby={passErr ? "up-pass-err" : "up-pass-hint"}
        />
        {passErr ? (
          <span id="up-pass-err" className="field-err">
            {passErr}
          </span>
        ) : (
          <span id="up-pass-hint" className="field-hint">
            Mínimo {MIN_PASSWORD} caracteres, con minúscula, mayúscula, número y símbolo.
          </span>
        )}
      </div>

      {err && (
        <div className="auth-alert error" role="alert">
          {err}
        </div>
      )}

      <button className="btn lg auth-submit" type="submit" disabled={pending}>
        {pending ? "CREANDO…" : "CREAR CUENTA"}
      </button>
    </form>
  );
}

// Vista previa de cómo se verá el username en una tabla de récords.
function ScorePreview({ id, name }: { id: string; name: string }) {
  const tone = name === "" ? "empty" : USERNAME_RE.test(name) ? "ok" : "bad";
  return (
    <div id={id} className={`auth-preview ${tone}`} aria-live="polite">
      <span className="rk">1º</span>
      <span className="nm">{name || "TU_NOMBRE"}</span>
      <span className="ct">{name.length}/12</span>
    </div>
  );
}

const PROVIDER_LABEL = { google: "GOOGLE", github: "GITHUB" } as const;

function OAuthButton({ provider }: { provider: "google" | "github" }) {
  return (
    <form action={signInWithProvider}>
      <input type="hidden" name="provider" value={provider} />
      <OAuthSubmit provider={provider} />
    </form>
  );
}

function OAuthSubmit({ provider }: { provider: "google" | "github" }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn ghost" type="submit" disabled={pending} style={{ width: "100%" }}>
      {provider === "google" ? <GoogleIcon /> : <GitHubIcon />}
      {pending ? "CONECTANDO…" : PROVIDER_LABEL[provider]}
    </button>
  );
}

function GoogleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.96S8.78 6.26 12 6.26c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.68 3.7 14.55 2.7 12 2.7 6.87 2.7 2.7 6.87 2.7 12s4.17 9.3 9.3 9.3c5.37 0 8.93-3.77 8.93-9.09 0-.61-.07-1.08-.16-1.55z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 .5C5.65.5.5 5.65.5 12.02c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.53 11.53 0 0 0 23.5 12.02C23.5 5.65 18.35.5 12 .5z"
      />
    </svg>
  );
}
