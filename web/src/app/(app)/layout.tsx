import { AppShell } from "@/components/app-shell"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  // Redirect to login if not authenticated
  if (!session?.user) {
    redirect("/login")
  }

  const user = {
    name: session.user.name || null,
    email: session.user.email || null,
    plan: "free" as const, // TODO: Get from subscription
  }

  return <AppShell user={user}>{children}</AppShell>
}
