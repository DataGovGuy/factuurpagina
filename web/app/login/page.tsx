import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Inloggen" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/");
  const params = await searchParams;
  const notice =
    params.verified === "1"
      ? "verified"
      : params.reset === "1"
        ? "reset"
        : params.registered === "1"
          ? "registered"
          : undefined;
  return <AuthForm notice={notice} initialMode={params.mode === "register" ? "register" : undefined} />;
}
