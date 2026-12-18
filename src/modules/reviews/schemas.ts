import { z } from "zod";
import { currentMonth } from "@/core/utils/format";

const score = (label: string) =>
  z.coerce.number({ invalid_type_error: `Score ${label}.` }).int(`Score ${label}.`).min(1, `Score ${label} from 1 to 5.`).max(5, `Score ${label} from 1 to 5.`);

export const reviewSchema = z.object({
  employee_id: z.string().uuid(),
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a valid month.")
    .refine((m) => m <= currentMonth(), "Choose this month or an earlier one."),
  quality: score("output quality"),
  attendance: score("attendance"),
  teamwork: score("teamwork"),
  comment: z.string().trim().min(20, "Write at least 20 characters.").max(2000, "Keep the comment under 2000 characters."),
  status: z.enum(["draft", "published"]).catch("draft"),
});
