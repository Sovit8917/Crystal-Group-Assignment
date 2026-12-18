import { z } from "zod";
import type { LeaveStatus, LeaveType } from "@/core/db/types";

export const LEAVE_TYPE_META: Record<LeaveType, { label: string; short: string; tone: "info" | "normal" | "good" | "neutral" }> = {
  casual: { label: "Casual Leave", short: "CL", tone: "info" },
  sick: { label: "Sick Leave", short: "SL", tone: "normal" },
  earned: { label: "Earned Leave", short: "EL", tone: "good" },
  unpaid: { label: "Unpaid Leave", short: "LWP", tone: "neutral" },
};

export const LEAVE_STATUS_TONE: Record<LeaveStatus, "normal" | "good" | "low" | "neutral"> = {
  pending: "normal",
  approved: "good",
  rejected: "low",
  cancelled: "neutral",
};

export const applyLeaveSchema = z
  .object({
    leave_type: z.enum(["casual", "sick", "earned", "unpaid"]),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid start date."),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid end date."),
    reason: z.string().trim().min(5, "Please provide a brief reason (at least 5 characters).").max(1000, "Reason is too long."),
  })
  .refine((d) => d.end_date >= d.start_date, {
    message: "End date must be on or after the start date.",
    path: ["end_date"],
  });

export const reviewLeaveSchema = z.object({
  id: z.string().uuid("Invalid leave request."),
  decision: z.enum(["approved", "rejected"]),
  reviewer_note: z.string().trim().max(500, "Note is too long.").optional().default(""),
});
