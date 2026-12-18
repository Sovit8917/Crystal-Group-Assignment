import type { ZodError } from "zod";

export type ActionState = {
  ok?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

const SECRET = /password|confirm/i;

/** Echo submitted values back (never passwords) so a failed submit keeps the user's input. */
export function echo(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  form.forEach((v, k) => {
    if (typeof v === "string" && !SECRET.test(k)) out[k] = v;
  });
  return out;
}

export function invalid(err: ZodError, form: FormData): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { error: "Please correct the highlighted fields.", fieldErrors, values: echo(form) };
}

export function failure(error: string, form?: FormData): ActionState {
  return { error, values: form ? echo(form) : undefined };
}

export const success = (ok: string): ActionState => ({ ok });
