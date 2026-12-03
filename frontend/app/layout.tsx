import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DEFENx | Behavioral EDR Command Center",
  description: "Autonomous On-Device Behavioral Anomaly Detection & Incident Response",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f4f4f6] text-zinc-900 antialiased selection:bg-[#f25c2a]/20 selection:text-[#ea4c1d]">
        {children}
      </body>
    </html>
  );
}
