import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KV Sec 5 Dwarka — Enterprise School ERP",
  description: "Unified School Management System for Kendriya Vidyalaya",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
