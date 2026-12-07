import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/core/components/AppShell";

export const metadata: Metadata = {
  title: "All-in-One | Kişisel Modüler Platform",
  description:
    "İTÜ Ön Şart Diyagramı ve kişisel üretkenlik araçlarını tek çatıda toplayan modüler platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
