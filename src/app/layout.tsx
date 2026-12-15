import type { Metadata } from "next";
import "./globals.css";
import { AppStoreProvider } from "@/hooks/useAppStore";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "LarisRapi — Asisten Operasional & Analitik UMKM",
  description:
    "Asisten operasional UMKM untuk pencatatan produksi, penjualan, analisis omzet, estimasi HPP, pengendalian produk terbuang, dan rekomendasi produksi.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>
        <AppStoreProvider>
          <AppShell>{children}</AppShell>
        </AppStoreProvider>
      </body>
    </html>
  );
}
