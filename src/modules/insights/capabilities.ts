import type { AiCapabilityId } from "./schema";

export type AiCapabilityMeta = {
  id: AiCapabilityId;
  title: string;
  category: "Performance" | "Operations" | "Coaching" | "Assistant";
  managerOnly?: boolean;
  supportsEmployeeTarget: boolean;
  requiresEmployeeTarget?: boolean;
  supportsMonth?: boolean;
  supportsCompareMonth?: boolean;
  supportsQuestion?: boolean;
  supportsFocus?: boolean;
  supportsDraftComment?: boolean;
  description: string;
  samplePrompts?: string[];
};

export const AI_CAPABILITIES: AiCapabilityMeta[] = [
  {
    id: "performance_analyst",
    title: "Performance Analyst",
    category: "Performance",
    supportsEmployeeTarget: true,
    description: "Deep analysis of review trajectories, dimension balance, goals, and attendance.",
  },
  {
    id: "monthly_comparison",
    title: "Monthly Comparison",
    category: "Performance",
    supportsEmployeeTarget: true,
    supportsMonth: true,
    supportsCompareMonth: true,
    description: "Compare two months across scores, attendance punctuality, hours, and goal progress.",
  },
  {
    id: "feedback_writer",
    title: "Feedback Writer",
    category: "Coaching",
    managerOnly: true,
    supportsEmployeeTarget: true,
    requiresEmployeeTarget: true,
    supportsFocus: true,
    supportsDraftComment: true,
    description: "Draft or refine fair, specific, bias-free review feedback grounded in saved metrics.",
  },
  {
    id: "improvement_planner",
    title: "Improvement Planner",
    category: "Coaching",
    supportsEmployeeTarget: true,
    supportsFocus: true,
    description: "Build a structured 30-60-90 day development plan from real dimension and goal gaps.",
  },
  {
    id: "team_insights",
    title: "Team Insights",
    category: "Performance",
    managerOnly: true,
    supportsEmployeeTarget: false,
    description: "Aggregate team performance patterns, department benchmarks, and review cycle health.",
  },
  {
    id: "attendance_insights",
    title: "Attendance Insights",
    category: "Operations",
    supportsEmployeeTarget: true,
    supportsMonth: true,
    description: "Analyze check-in punctuality, late arrivals, average hours worked, and schedule patterns.",
  },
  {
    id: "ask_crystal",
    title: "Ask Crystal AI",
    category: "Assistant",
    supportsEmployeeTarget: true,
    supportsQuestion: true,
    description: "Ask natural-language questions grounded strictly in your authorized HR data.",
    samplePrompts: [
      "What are the biggest risks in my data this month?",
      "Which goals need immediate attention before their due dates?",
      "How has attendance punctuality changed over recent weeks?",
    ],
  },
  {
    id: "recognition_assistant",
    title: "Recognition Assistant",
    category: "Coaching",
    managerOnly: true,
    supportsEmployeeTarget: true,
    supportsFocus: true,
    description: "Spot top contributors or most-improved members and draft specific recognition notes.",
  },
  {
    id: "review_summary",
    title: "Review Summary",
    category: "Performance",
    supportsEmployeeTarget: true,
    description: "Synthesize multi-month review comments, rating themes, and acknowledgement status.",
  },
  {
    id: "goal_generator",
    title: "Goal Generator",
    category: "Coaching",
    supportsEmployeeTarget: true,
    supportsFocus: true,
    description: "Propose SMART, role-aligned goals tailored to current progress and review gaps.",
  },
  {
    id: "leave_pattern_insights",
    title: "Leave Pattern Insights",
    category: "Operations",
    supportsEmployeeTarget: true,
    supportsMonth: true,
    description: "Examine leave utilization, balances, pending bottlenecks, and coverage patterns.",
  },
  {
    id: "manager_copilot",
    title: "Manager Copilot",
    category: "Assistant",
    managerOnly: true,
    supportsEmployeeTarget: true,
    supportsFocus: true,
    description: "Prioritized manager briefing, 1:1 talking points, and next-step triage across all signals.",
  },
];

export const AI_CAPABILITY_MAP = new Map(AI_CAPABILITIES.map((c) => [c.id, c]));

export function capabilitiesForRole(role: "manager" | "employee"): AiCapabilityMeta[] {
  return role === "manager" ? AI_CAPABILITIES : AI_CAPABILITIES.filter((c) => !c.managerOnly);
}
