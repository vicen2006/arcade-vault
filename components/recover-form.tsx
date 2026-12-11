"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/app/auth/actions";
import type { AuthFormState } from "@/lib/auth";

const IDLE: AuthFormState = { status: "idle" };

export function RecoverForm() {
  const [email, setEmail] = useState("");
  const [state, action, pending] = useActionState(requestPasswordReset, IDLE);

  const emailErr = state.status === "error" && state.field === "email" ? state.message : null;
  const err = state.status === "error" && !state.field ? state.message : null;

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <h2 className="neon-cyan">RECUPERAR ACCESO</h2>
          <p className="auth-sub">Te enviamos un enlace para elegir una contraseña nueva.</p>
        </div>

        {state.status === "success" ? (
          <div className="auth-sent slide-in" role="status">
            <div className="auth-sent-title neon-green">REVISA TU CORREO</div>
            <p>{state.message}</p>
            <p className="auth-sent-to">{email}</p>
            <p className="auth-sent-note">
              Abre el enlace en este mismo navegador. Si no llega, revisa la carpeta de spam.
            </p>
          </div>
        ) : (
          <form action={action} noValidate>
            <div className="field">
              <label htmlFor="rec-email">Correo electrónico</label>
              <input
                id="rec-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jugador@vault.gg"
                aria-invalid={!!emailErr}
                aria-describedby={emailErr ? "rec-email-err" : undefined}
              />
              {emailErr && (
                <span id="rec-email-err" className="field-err">
                  {emailErr}
                </span>
              )}
            </div>

            {err && (
              <div className="auth-alert error" role="alert">
                {err}
              </div>
            )}

            <button className="btn lg auth-submit" type="submit" disabled={pending}>
              {pending ? "ENVIANDO…" : "ENVIAR ENLACE"}
            </button>
          </form>
        )}

        <Link href="/auth" className="btn ghost" style={{ width: "100%", marginTop: 14 }}>
          VOLVER A INICIAR SESIÓN
        </Link>
      </div>
    </div>
  );
}
