import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ders Asistanı",
  description: "Programlama ödevlerini değerlendiren üç agent'lı asistan.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
