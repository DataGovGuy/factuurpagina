import { SecurityView } from "@/components/security-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Beveiliging" };

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const emailVerified = params.email === "verify";
  return <SecurityView notice={emailVerified ? "email-verified" : undefined} />;
}
