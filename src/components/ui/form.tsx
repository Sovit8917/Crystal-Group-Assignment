"use client";
import { createContext, useActionState, useContext, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/core/action-state";

const FormCtx = createContext<ActionState>({});

type ActionFormProps = {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** Show the success / error banner above the form controls (default true). */
  banner?: boolean;
};

/** A form wired to a server action with pending state, banners and per-field errors. */
export function ActionForm({ action, children, className, banner = true }: ActionFormProps) {
  const [state, run] = useActionState<ActionState, FormData>(action, {});
  return (
    <FormCtx.Provider value={state}>
      <form action={run} className={className ?? "form"} noValidate={false}>
        {banner && state.error && (
          <p className="alert alert-error" role="alert">
            {state.error}
          </p>
        )}
        {banner && state.ok && (
          <p className="alert alert-success" role="status">
            {state.ok}
          </p>
        )}
        {children}
      </form>
    </FormCtx.Provider>
  );
}

export function SubmitButton({
  children,
  pending: pendingText,
  variant = "primary",
  name,
  value,
  onClick,
  disabled,
}: {
  children: ReactNode;
  pending?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost" | "light" | "outline-light";
  name?: string;
  value?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} onClick={onClick} className={`btn btn-${variant}`} disabled={pending || disabled} aria-busy={pending}>
      {pending && <span className="spinner" aria-hidden />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

type FieldBase = { name: string; label: string; hint?: string; required?: boolean };

function FieldShell({ name, label, hint, required, children }: FieldBase & { children: ReactNode }) {
  const state = useContext(FormCtx);
  const error = state.fieldErrors?.[name];
  return (
    <div className={`field${error ? " has-error" : ""}`}>
      <label htmlFor={`f-${name}`}>
        {label}
        {required && <span aria-hidden className="req"> *</span>}
      </label>
      {children}
      {error ? (
        <p className="field-error" id={`e-${name}`} role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="field-hint">{hint}</p>
      )}
    </div>
  );
}

export function TextField(
  props: FieldBase & {
    type?: string;
    defaultValue?: string | number | null;
    placeholder?: string;
    autoComplete?: string;
    maxLength?: number;
    minLength?: number;
    min?: number | string;
    max?: number | string;
    step?: number;
  },
) {
  const { name, label, hint, required, defaultValue, type = "text", ...rest } = props;
  const state = useContext(FormCtx);
  const value = state.values?.[name] ?? (defaultValue ?? "");
  return (
    <FieldShell name={name} label={label} hint={hint} required={required}>
      <input
        id={`f-${name}`}
        name={name}
        type={type}
        required={required}
        defaultValue={value}
        key={state.values?.[name] ?? "v"}
        aria-invalid={Boolean(state.fieldErrors?.[name])}
        aria-describedby={state.fieldErrors?.[name] ? `e-${name}` : undefined}
        {...rest}
      />
    </FieldShell>
  );
}

export function SelectField({
  name,
  label,
  hint,
  required,
  options,
  defaultValue,
  placeholder,
}: FieldBase & { options: { value: string; label: string }[]; defaultValue?: string; placeholder?: string }) {
  const state = useContext(FormCtx);
  const value = state.values?.[name] ?? defaultValue ?? "";
  return (
    <FieldShell name={name} label={label} hint={hint} required={required}>
      <select id={`f-${name}`} name={name} required={required} defaultValue={value} key={state.values?.[name] ?? "v"} aria-invalid={Boolean(state.fieldErrors?.[name])}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function TextAreaField({
  name,
  label,
  hint,
  required,
  rows = 5,
  defaultValue,
  minLength,
  maxLength,
}: FieldBase & { rows?: number; defaultValue?: string; minLength?: number; maxLength?: number }) {
  const state = useContext(FormCtx);
  const value = state.values?.[name] ?? defaultValue ?? "";
  return (
    <FieldShell name={name} label={label} hint={hint} required={required}>
      <textarea
        id={`f-${name}`}
        name={name}
        rows={rows}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        defaultValue={value}
        key={state.values?.[name] ?? "v"}
        aria-invalid={Boolean(state.fieldErrors?.[name])}
      />
    </FieldShell>
  );
}

/** Password input with show/hide and an optional secure generator (uses the browser crypto API). */
export function PasswordField({
  name,
  label,
  hint,
  autoComplete = "new-password",
  generator = false,
  required = true,
  policy = true,
}: FieldBase & { autoComplete?: string; generator?: boolean; /** Enforce the length rule in the browser (off for sign-in). */ policy?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  function generate() {
    const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%&*?"];
    const all = sets.join("");
    const pick = (chars: string) => chars[crypto.getRandomValues(new Uint32Array(1))[0]! % chars.length]!;
    const chars = [...sets.map(pick), ...Array.from({ length: 12 }, () => pick(all))];
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
      [chars[i], chars[j]] = [chars[j]!, chars[i]!];
    }
    if (ref.current) {
      ref.current.value = chars.join("");
      ref.current.type = "text";
    }
  }
  return (
    <FieldShell name={name} label={label} hint={hint} required={required}>
      <div className="input-group">
        <input id={`f-${name}`} name={name} type="password" ref={ref} required={required} autoComplete={autoComplete} minLength={policy ? 10 : undefined} maxLength={72} />
        <button type="button" className="btn btn-secondary" onClick={() => ref.current && (ref.current.type = ref.current.type === "password" ? "text" : "password")}>
          Show
        </button>
        {generator && (
          <button type="button" className="btn btn-secondary" onClick={generate}>
            Generate
          </button>
        )}
      </div>
    </FieldShell>
  );
}
