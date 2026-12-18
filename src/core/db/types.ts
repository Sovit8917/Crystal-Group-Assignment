import type { SupabaseClient } from "@supabase/supabase-js";

export type Db = SupabaseClient;
export type Role = "manager" | "employee";
export type ReviewStatus = "draft" | "published" | "acknowledged";

export type Profile = {
  id: string;
  full_name: string;
  email: string | null;
  role: Role;
  manager_id: string | null;
  designation: string | null;
  department: string | null;
  joined_on: string | null;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
};

export type Review = {
  id: string;
  employee_id: string;
  manager_id: string;
  month: string;
  quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  status: ReviewStatus;
  created_at: string;
};

export type ReviewRevision = {
  id: number;
  review_id: string;
  employee_id: string;
  changed_by: string | null;
  quality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  status: ReviewStatus;
  revised_at: string;
  reviews?: { month: string } | null;
};

export type Goal = { id: string; employee_id: string; title: string; due: string; progress: number; created_at: string };
export type AppNotification = { id: string; user_id: string; message: string; read: boolean; created_at: string };
export type AuditLog = { id: number; actor: string | null; action: string; subject: string; created_at: string };

export type AttendanceLog = {
  id: string;
  employee_id: string;
  work_date: string;
  check_in: string;
  check_out: string | null;
  session_start?: string | null;
  worked_seconds?: number;
  created_at: string;
};

export type OfficeSettings = {
  manager_id: string;
  start_time: string;
  working_hours: number;
  grace_minutes: number;
  weekly_holidays: number[];
  annual_casual_leave: number;
  annual_sick_leave: number;
  annual_earned_leave: number;
  updated_at: string;
};

export type LeaveType = "casual" | "sick" | "earned" | "unpaid";
export type LeaveStatus = "pending" | "approved" | "rejected" | "cancelled";

export type LeaveRequest = {
  id: string;
  employee_id: string;
  manager_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: LeaveStatus;
  reviewer_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AiInsightRecord = {
  id: string;
  actor_id: string;
  role: Role;
  capability: string;
  subject_employee_id: string | null;
  cache_key: string;
  input_summary: Record<string, unknown>;
  output: unknown;
  model: string;
  confidence: "high" | "medium" | "low";
  sources: { label: string; detail: string; count?: number }[];
  created_at: string;
  expires_at: string;
};
