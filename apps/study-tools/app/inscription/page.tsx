import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
export const metadata: Metadata = { title: "Créer un compte" };
export default function SignupPage() {
  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-6 text-2xl font-semibold">Créer un compte</h1>
      <AuthForm kind="signup" />
    </div>
  );
}
