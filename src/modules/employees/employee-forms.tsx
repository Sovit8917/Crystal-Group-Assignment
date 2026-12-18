"use client";
import type { Profile } from "@/core/db/types";
import { ActionForm, PasswordField, SubmitButton, TextField } from "@/components/ui/form";
import { createEmployee, resetEmployeePassword, setEmployeeActive, updateEmployee } from "./actions";

export function CreateEmployeeForm({ departments }: { departments: string[] }) {
  return (
    <ActionForm action={createEmployee}>
      <div className="grid-2">
        <TextField name="fullName" label="Full name" required maxLength={100} autoComplete="off" />
        <TextField name="email" label="Work email" type="email" required maxLength={254} autoComplete="off" />
        <TextField name="department" label="Department" required maxLength={100} hint={departments.length ? `Existing: ${departments.join(", ")}` : undefined} />
        <TextField name="designation" label="Designation" required maxLength={100} />
        <TextField name="joinedOn" label="Joining date" type="date" hint="Optional." />
      </div>
      <PasswordField name="password" label="Temporary password" generator hint="10+ characters with upper case, lower case and a number. The employee must change it at first sign-in. Copy it before saving." />
      <SubmitButton pending="Creating account…">Create employee account</SubmitButton>
    </ActionForm>
  );
}

export function EditEmployeeForm({ person }: { person: Profile }) {
  return (
    <ActionForm action={updateEmployee}>
      <input type="hidden" name="id" value={person.id} />
      <div className="grid-2">
        <TextField name="fullName" label="Full name" required defaultValue={person.full_name} maxLength={100} />
        <TextField name="designation" label="Designation" required defaultValue={person.designation} maxLength={100} />
        <TextField name="department" label="Department" required defaultValue={person.department} maxLength={100} />
        <TextField name="joinedOn" label="Joining date" type="date" defaultValue={person.joined_on} />
      </div>
      <p className="muted small">Email: {person.email ?? "not recorded"} (cannot be changed here).</p>
      <SubmitButton pending="Saving…">Save profile</SubmitButton>
    </ActionForm>
  );
}

export function AccountControls({ person }: { person: Profile }) {
  const next = person.is_active ? "false" : "true";
  return (
    <div className="stack">
      <ActionForm action={resetEmployeePassword}>
        <input type="hidden" name="id" value={person.id} />
        <PasswordField name="password" label="New temporary password" generator hint="The employee will be asked to change it at next sign-in." />
        <SubmitButton variant="secondary" pending="Resetting…">
          Reset password
        </SubmitButton>
      </ActionForm>
      <hr />
      <ActionForm action={setEmployeeActive}>
        <input type="hidden" name="id" value={person.id} />
        <input type="hidden" name="active" value={next} />
        <p className="muted small">
          {person.is_active ? "Deactivating blocks sign-in immediately. Reviews and history are kept." : "This account is deactivated. Reactivate it to allow sign-in again."}
        </p>
        <SubmitButton variant={person.is_active ? "danger" : "primary"} pending="Working…">
          {person.is_active ? "Deactivate account" : "Reactivate account"}
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
