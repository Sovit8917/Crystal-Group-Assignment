import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signedInHome } from "@/modules/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const home = await signedInHome();
  if (home) redirect(home);
  const { reason } = await searchParams;
  return (
    <div className="auth-card">
      <h1>Sign in</h1>
      <p className="muted">Use the work email and password your manager gave you.</p>
      {reason === "deactivated" && <p className="alert alert-error" role="alert">This account has been deactivated. Contact your manager.</p>}
      <LoginForm />
    </div>
  );
}
