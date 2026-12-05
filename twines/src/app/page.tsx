import { redirect } from "next/navigation";
import { getSessionUser } from "@/infrastructure/auth/current-user";

/**
 * The root has no screen of its own: the styled sign-in page is the entry point, and it links
 * to sign-up. A signed-in user goes to /vehicles, which forwards technicians to their start page.
 */
export default async function Home(): Promise<never> {
  const user = await getSessionUser();
  redirect(user ? "/vehicles" : "/sign-in");
}
