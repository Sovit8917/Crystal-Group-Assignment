"use client";
import { ActionForm, PasswordField, SubmitButton, TextField } from "@/components/ui/form";
import { login } from "@/modules/auth/actions";

export function LoginForm() {
  return (
    <ActionForm action={login}>
      <TextField name="email" label="Work email" type="email" required autoComplete="email" />
      <PasswordField name="password" label="Password" autoComplete="current-password" policy={false} />
      <SubmitButton pending="Signing in…">Sign in</SubmitButton>
    </ActionForm>
  );
}
