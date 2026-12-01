import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dépôt Ivoire Boissons — ERP & POS Abidjan",
  description:
    "Application de gestion complète de dépôt de boissons (liquides, casiers/vides, crédit, caisse POS) et Ressources Humaines pour la Côte d'Ivoire.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  );
}
