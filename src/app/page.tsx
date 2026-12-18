import { redirect } from "next/navigation";
import { homeFor } from "@/modules/auth/routes";
import { requireSession } from "@/modules/auth/session";

export default async function Home() {
  const { me } = await requireSession();
  redirect(homeFor(me.role));
}
