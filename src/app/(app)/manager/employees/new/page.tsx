import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui/primitives";
import { requireRole } from "@/modules/auth/session";
import { CreateEmployeeForm } from "@/modules/employees/employee-forms";
import { listTeam } from "@/modules/employees/queries";

export const metadata: Metadata = { title: "Add employee" };

export default async function NewEmployeePage() {
  const { db } = await requireRole("manager");
  const team = await listTeam(db);
  const departments = [...new Set(team.map((t) => t.department).filter((d): d is string => Boolean(d)))].sort();
  return (
    <div className="stack-lg narrow-page">
      <PageHeader title="Add employee" description="Creates a sign-in account and links the employee to you as their manager." back={{ href: "/manager/employees", label: "Employees" }} />
      <Card>
        <CreateEmployeeForm departments={departments} />
      </Card>
    </div>
  );
}
