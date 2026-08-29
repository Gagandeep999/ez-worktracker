import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Space_Grotesk } from "next/font/google";
import AppHeader from "./components/AppHeader";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Simplify Bookkeeping",
  description: "Bookkeeping operations platform for client, manager, and admin workflows.",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body className={spaceGrotesk.className}>
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
