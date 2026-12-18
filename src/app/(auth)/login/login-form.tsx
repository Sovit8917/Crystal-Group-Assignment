"use client";
import { ActionForm, PasswordField, SubmitButton, TextField } from "@/components/ui/form";
import { login } from "@/modules/auth/actions";

const DEMO_ACCOUNTS = [
  {
    role: "Admin / Manager",
    email: "manager@crystalpeople.com",
    password: "Manager@1234",
    button: "Sign in as Manager",
  },
  {
    role: "Demo Employee",
    email: "aarav.mehta@crystal.example",
    password: "Crystal@1234",
    button: "Sign in as Employee",
  },
] as const;

export function LoginForm() {
  return (
    <div className="stack">
      <ActionForm action={login}>
        <TextField name="email" label="Work email" type="email" required autoComplete="email" defaultValue="manager@crystalpeople.com" />
        <PasswordField name="password" label="Password" autoComplete="current-password" policy={false} />
        <SubmitButton pending="Signing in…">Sign in</SubmitButton>
      </ActionForm>

      <div className="demo-box" aria-label="Quick demo sign in">
        <p className="demo-title">Quick demo access</p>
        <div className="demo-list">
          {DEMO_ACCOUNTS.map((acc) => (
            <div key={acc.email} className="demo-row">
              <div className="demo-cred">
                <b>{acc.role}</b>
                <small>
                  <code>{acc.email}</code> · <code>{acc.password}</code>
                </small>
              </div>
              <ActionForm action={login} className="demo-action" banner={false}>
                <input type="hidden" name="email" value={acc.email} />
                <input type="hidden" name="password" value={acc.password} />
                <SubmitButton variant="secondary" pending="Signing in…">
                  {acc.button}
                </SubmitButton>
              </ActionForm>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
