import type { Role } from "@/core/db/types";

export const homeFor = (role: Role | string | null | undefined) => (role === "manager" ? "/manager" : "/employee");
