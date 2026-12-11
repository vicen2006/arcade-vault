import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/new-password-form";

export const metadata: Metadata = {
  title: "Nueva contraseña · Arcade Vault",
  description: "Elige una contraseña nueva para tu cuenta.",
};

export default function NewPasswordPage() {
  return <NewPasswordForm />;
}
