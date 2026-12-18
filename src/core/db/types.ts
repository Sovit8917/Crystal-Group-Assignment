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
