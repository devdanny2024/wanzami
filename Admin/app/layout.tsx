import type { Metadata } from "next";
import { Inter, Bebas_Neue, Space_Mono } from "next/font/google";
import "./globals.css";
import "./cinema-admin.css";
import { Toaster } from "@/components/ui/toaster";

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas",
});
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const spaceMono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-smono",
});

export const metadata: Metadata = {
  title: "Wanzami Admin",
  description: "The Wanzami team workspace",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`cinema-admin ${inter.className} ${inter.variable} ${bebas.variable} ${spaceMono.variable}`}>
        {children}
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
