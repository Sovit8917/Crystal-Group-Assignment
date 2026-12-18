import { z } from "zod";
import { isIsoDate } from "@/core/utils/format";

export const goalSchema = z.object({
  employee_id: z.string().uuid(),
  title: z.string().trim().min(3, "Enter a goal of at least 3 characters.").max(200, "Keep the goal under 200 characters."),
  due: z.string().refine(isIsoDate, "Choose a due date."),
});

export const progressSchema = z.object({
  id: z.string().uuid(),
  progress: z.coerce.number({ invalid_type_error: "Enter 0 to 100." }).int("Enter a whole number.").min(0, "Enter 0 to 100.").max(100, "Enter 0 to 100."),
});
