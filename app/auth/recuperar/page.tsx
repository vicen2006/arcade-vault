import type { Metadata } from "next";
import { RecoverForm } from "@/components/recover-form";

export const metadata: Metadata = {
  title: "Recuperar acceso · Arcade Vault",
  description: "Pide un enlace para elegir una contraseña nueva.",
};

export default function RecoverPage() {
  return <RecoverForm />;
}
