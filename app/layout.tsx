import type { Metadata } from "next";
import "./globals.css";
import styles from "./public-layout.module.css";
import SiteFooter from "@/components/SiteFooter";
import IntroExperience from "@/components/IntroExperience";

export const metadata: Metadata = {
  title: "DSC Events · Developer Student Community SVCE",
  description:
    "Official event portfolio, registration platform, and credential verification engine for the Developer Student Community at Sri Venkateswara College of Engineering.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col justify-between bg-white text-[#111111] antialiased selection:bg-[#111111] selection:text-white">
        <IntroExperience />

        <main className={styles.content + " flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12"}>
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
