import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";

/** Gedeelde opmaak voor inloggen, registreren, wachtwoordherstel en uitnodigingen. */
export function AuthLayout({ title, children }: {
  /** Paginatitel voor schermlezers; zichtbaar staat de titel in de kaart. */
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      <header className="flex flex-col justify-between gap-12 bg-brand-600 px-6 py-5 text-white lg:p-14">
        <p className="flex items-center gap-3 text-lg font-bold tracking-tight lg:text-2xl">
          <BrandMark className="size-9 rounded-lg bg-white text-brand-600 lg:size-11" />
          Diploboard
        </p>
        <p className="hidden max-w-md text-balance text-5xl font-semibold leading-tight tracking-tight lg:block">Je bedrijf aan één tafel</p>
        <p className="hidden max-w-md text-lg text-brand-100 lg:block">Koers, besluiten, dossier en administratie in één cockpit.</p>
      </header>
      <main className="flex items-start justify-center px-4 py-10 lg:items-center">
        <div className="w-full max-w-md">
          <h1 className="sr-only">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
