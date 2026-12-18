import { z } from "zod";
import { isIsoDate } from "@/core/utils/format";
import { passwordSchema } from "@/modules/auth/schemas";

const text = (label: string, max = 100) =>
  z.string().trim().min(2, `${label} is required.`).max(max, `${label} must be at most ${max} characters.`);

const optionalDate = z
  .string()
  .trim()
  .default("")
  .refine((v) => v === "" || isIsoDate(v), "Enter a valid date.");

export const createEmployeeSchema = z.object({
  fullName: text("Full name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  password: passwordSchema,
  department: text("Department"),
  designation: text("Designation"),
  joinedOn: optionalDate,
});

export const updateEmployeeSchema = z.object({
  id: z.string().uuid(),
  fullName: text("Full name"),
  department: text("Department"),
  designation: text("Designation"),
  joinedOn: optionalDate,
});

export const resetPasswordSchema = z.object({ id: z.string().uuid(), password: passwordSchema });
export const setActiveSchema = z.object({ id: z.string().uuid(), active: z.enum(["true", "false"]) });
