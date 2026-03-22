import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Orca Terminal",
  description: "Projects home and create project flow based on the Paper design."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
