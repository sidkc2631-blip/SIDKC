import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProvider } from "../components/AppProvider";
import { config } from "../lib/config";
import "./globals.css";
import "./modules.css";

export const metadata: Metadata = {
  title: config.appName,
  description: `Sistem informasi organisasi ${config.orgName}`,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
