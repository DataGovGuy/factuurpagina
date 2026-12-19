"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LoaderCircle, MailCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth-layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const result = await requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/wachtwoord-resetten`,
    });
    setLoading(false);
    if (result.error) {
      setError(
        result.error.code === "TOO_MANY_REQUESTS"
          ? "Te veel verzoeken. Probeer het later opnieuw."
          : "Er is een fout opgetreden. Probeer het opnieuw.",
      );
      return;
    }
    // Always show the same confirmation, whether or not the account exists.
    setSent(true);
  }

  return (
    <AuthLayout title="Wachtwoord vergeten">
      <Card>
        {sent ? (
          <>
            <CardHeader>
              <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><MailCheck className="size-6" /></span>
              <CardTitle>Controleer je mailbox</CardTitle>
              <CardDescription>
                Als er een account bestaat voor <strong>{email}</strong>, ontvang je binnen enkele minuten een e-mail met een link om je wachtwoord te resetten. De link is 60 minuten geldig.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" asChild>
                <Link href="/login">Terug naar inloggen</Link>
              </Button>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader>
              <CardTitle>Wachtwoord vergeten</CardTitle>
              <CardDescription>
                Vul je e-mailadres in. Je ontvang een eenmalige link om een nieuw wachtwoord te kiezen.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="email">E-mailadres</Label>
                  <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
                </div>
                {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
                <Button type="submit" variant="primary" size="lg" disabled={loading}>
                  {loading ? <LoaderCircle className="animate-spin" /> : null}
                  Verstuur resetlink
                </Button>
                <Button variant="link" asChild>
                  <Link href="/login">Terug naar inloggen</Link>
                </Button>
              </form>
            </CardContent>
          </>
        )}
      </Card>
    </AuthLayout>
  );
}
