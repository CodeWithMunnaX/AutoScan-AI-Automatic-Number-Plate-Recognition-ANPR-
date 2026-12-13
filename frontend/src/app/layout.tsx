import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Navbar from "@/components/Navbar";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: { default: "AutoScan: number plate reader", template: "%s · AutoScan" },
  description:
    "Upload a car photo and read its number plate. YOLOv9 plate detection, CCT character recognition, Indian RTO state lookup, scan history and an open REST API.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-ink-mute sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              AutoScan by{" "}
              <a href="https://github.com/CodeWithMunnaX" className="text-ink-soft underline-offset-2 hover:underline">
                Munna Kumar
              </a>
              . Open source ANPR demo.
            </p>
            <nav className="flex gap-4">
              <Link href="/how-it-works" className="hover:text-ink">How it works</Link>
              <Link href="/api-docs" className="hover:text-ink">API</Link>
              <a
                href="https://github.com/CodeWithMunnaX/AutoScan-AI-Automatic-Number-Plate-Recognition-ANPR-"
                className="hover:text-ink"
              >
                Source
              </a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
