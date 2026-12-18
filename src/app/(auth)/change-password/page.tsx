import type { Metadata } from "next";
import { ActionForm, PasswordField, SubmitButton } from "@/components/ui/form";
import { changePassword } from "@/modules/auth/actions";
import { requireSession } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ChangePasswordPage() {
  const { me } = await requireSession({ allowPasswordChange: true });
  return (
    <div className="auth-card">
      <h1>{me.must_change_password ? "Set a new password" : "Change password"}</h1>
      <p className="muted">
        {me.must_change_password ? "Your account uses a temporary password. Choose a new one to continue." : "Choose a strong password you don't use anywhere else."}
      </p>
      <ActionForm action={changePassword}>
        <PasswordField name="password" label="New password" hint="At least 10 characters with upper case, lower case and a number." />
        <PasswordField name="confirm" label="Confirm new password" />
        <SubmitButton pending="Saving…">Save password</SubmitButton>
      </ActionForm>
    </div>
  );
}
