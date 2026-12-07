import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MRE 360 · Central de Gestão de Relacionamento",
  description:
    "Painel executivo do MRE 360: gestão, resolutividade e resposta ao cliente em toda a cadeia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
