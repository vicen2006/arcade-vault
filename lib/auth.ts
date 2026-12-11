export const USERNAME_RE = /^[A-Za-z0-9_]{3,12}$/;
export const MIN_PASSWORD = 8;
// Símbolos: el mismo conjunto que acepta Supabase (!@#$%^&*()_+-=[]{};'\:"|<>?,./`~).
export const PASSWORD_RE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]).{8,}$/;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AuthFormState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: "username" | "email" | "password" }
  | { status: "success"; message?: string };

export const MESSAGES = {
  username: "El username debe tener de 3 a 12 caracteres: letras, números o _",
  usernameTaken: "Ese username ya está en uso",
  email: "Escribe un email válido",
  emailTaken: "Ese email ya tiene cuenta",
  password: `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres, con minúscula, mayúscula, número y símbolo`,
  passwordRequired: "Escribe tu contraseña",
  passwordMismatch: "Las contraseñas no coinciden",
  invalidCredentials: "Email o contraseña incorrectos",
  emailNotConfirmed: "Confirma tu correo antes de entrar",
  rateLimit: "Demasiados intentos, espera un momento",
  invalidLink: "Enlace inválido o caducado",
  generic: "No se pudo completar, inténtalo de nuevo",
} as const;

function fieldError(
  field: "username" | "email" | "password",
  message: string,
): AuthFormState {
  return { status: "error", field, message };
}

export function validateSignUp(input: {
  username: string;
  email: string;
  password: string;
}): AuthFormState | null {
  if (!USERNAME_RE.test(input.username)) return fieldError("username", MESSAGES.username);
  if (!EMAIL_RE.test(input.email)) return fieldError("email", MESSAGES.email);
  return validatePassword(input.password);
}

export function validatePassword(password: string): AuthFormState | null {
  return PASSWORD_RE.test(password) ? null : fieldError("password", MESSAGES.password);
}

export function validateSignIn(input: { email: string; password: string }): AuthFormState | null {
  if (!EMAIL_RE.test(input.email)) return fieldError("email", MESSAGES.email);
  if (input.password.length === 0) return fieldError("password", MESSAGES.passwordRequired);
  return null;
}

export function validateEmail(email: string): AuthFormState | null {
  return EMAIL_RE.test(email) ? null : fieldError("email", MESSAGES.email);
}

// Mapea los errores de Supabase Auth (AuthError.code) a mensajes en español.
export function authErrorMessage(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "invalid_credentials":
      return MESSAGES.invalidCredentials;
    case "email_not_confirmed":
      return MESSAGES.emailNotConfirmed;
    case "user_already_exists":
    case "email_exists":
      return MESSAGES.emailTaken;
    case "weak_password":
      return MESSAGES.password;
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return MESSAGES.rateLimit;
    default:
      return MESSAGES.generic;
  }
}
