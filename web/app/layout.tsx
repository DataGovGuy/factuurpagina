import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Diploboard", template: "%s · Diploboard" },
  description: "CEO-cockpit voor Nederlandse ondernemers: koers, besluiten, dossier en administratie op één plek.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#eff4f1",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="nl">
      <body>
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
