"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, FileText, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPassword } from "@/lib/auth-client";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const tokenError = searchParams.get("error");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("De wachtwoorden komen niet overeen.");
      return;
    }
    setLoading(true);
    const result = await resetPassword({ newPassword: password, token });
    setLoading(false);
    if (result.error) {
      setError(
        result.error.code === "INVALID_TOKEN"
          ? "Deze resetlink is ongeldig of verlopen. Vraag een nieuwe aan."
          : "Het wachtwoord wijzigen is mislukt. Probeer het opnieuw.",
      );
      return;
    }
    setDone(true);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg"><FileText className="size-7" /></span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Factuurpagina</h1>
        </div>
        <Card>
          {done ? (
            <>
              <CardHeader>
                <span className="mb-2 flex size-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><CheckCircle2 className="size-6" /></span>
                <CardTitle>Wachtwoord gewijzigd</CardTitle>
                <CardDescription>
                  Je wachtwoord is succesvol gewijzigd. Al je andere sessies zijn ingetrokken. Je ontvangt ook een bevestigingsmail.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="primary" asChild>
                  <Link href="/login?reset=1">Naar inloggen</Link>
                </Button>
              </CardContent>
            </>
          ) : !token || tokenError ? (
            <>
              <CardHeader>
                <CardTitle>Link ongeldig of verlopen</CardTitle>
                <CardDescription>
                  Deze resetlink is ongeldig of verlopen. Resetlinks zijn 60 minuten geldig en eenmalig te gebruiken.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="primary" asChild>
                  <Link href="/wachtwoord-vergeten">Nieuwe resetlink aanvragen</Link>
                </Button>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader>
                <CardTitle>Nieuw wachtwoord kiezen</CardTitle>
                <CardDescription>
                  Kies een nieuw wachtwoord van minimaal 8 tekens.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submit} className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="password">Nieuw wachtwoord</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        className="pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? "Wachtwoord verbergen" : "Wachtwoord tonen"}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="confirmPassword">Bevestig nieuw wachtwoord</Label>
                    <Input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </div>
                  {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
                  <Button type="submit" variant="primary" size="lg" disabled={loading}>
                    {loading ? <LoaderCircle className="animate-spin" /> : null}
                    Wachtwoord wijzigen
                  </Button>
                </form>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
