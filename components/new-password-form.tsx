"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { updatePassword } from "@/app/auth/actions";
import { MESSAGES, MIN_PASSWORD, type AuthFormState } from "@/lib/auth";
import { useSession } from "@/lib/session";

const IDLE: AuthFormState = { status: "idle" };

export function NewPasswordForm() {
  const router = useRouter();
  const { user, loading } = useSession();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const [state, action, pending] = useActionState(
    async (prev: AuthFormState, formData: FormData) => {
      const result = await updatePassword(prev, formData);
      if (result.status === "success") router.push("/");
      return result;
    },
    IDLE,
  );

  const passErr = state.status === "error" && state.field === "password" ? state.message : null;
  const err = state.status === "error" && !state.field ? state.message : null;

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <h2 className="neon-cyan">NUEVA CONTRASEÑA</h2>
          <p className="auth-sub">Elige la contraseña con la que entrarás a partir de ahora.</p>
        </div>

        {loading ? (
          <p className="auth-sub" role="status">
            Comprobando el enlace…
          </p>
        ) : !user ? (
          <>
            <div className="auth-alert error" role="alert">
              {MESSAGES.invalidLink}. Pide un enlace nuevo para cambiar tu contraseña.
            </div>
            <Link href="/auth/recuperar" className="btn lg auth-submit">
              PEDIR ENLACE NUEVO
            </Link>
          </>
        ) : (
          <form action={action} noValidate>
            <div className="field">
              <label htmlFor="np-pass">Contraseña nueva</label>
              <input
                id="np-pass"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                aria-invalid={!!passErr}
                aria-describedby={passErr ? "np-pass-err" : "np-pass-hint"}
              />
              {passErr ? (
                <span id="np-pass-err" className="field-err">
                  {passErr}
                </span>
              ) : (
                <span id="np-pass-hint" className="field-hint">
                  Mínimo {MIN_PASSWORD} caracteres, con minúscula, mayúscula, número y símbolo.
                </span>
              )}
            </div>
            <div className="field">
              <label htmlFor="np-confirm">Repite la contraseña</label>
              <input
                id="np-confirm"
                name="confirm"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {err && (
              <div className="auth-alert error" role="alert">
                {err}
              </div>
            )}

            <button className="btn lg auth-submit" type="submit" disabled={pending}>
              {pending ? "GUARDANDO…" : "GUARDAR CONTRASEÑA"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
