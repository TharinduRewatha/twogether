import { redirect } from "next/navigation";
import { auth } from "@/auth";

export type SessionUser = { id: string; role: "user" | "admin"; name: string; email: string; image?: string | null };

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  return session?.user?.id ? (session.user as SessionUser) : null;
}

/** For server components/pages: redirect to login when signed out. */
export async function requirePageUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return user;
}

export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await requirePageUser("/admin");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
