import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { PreviewHeader } from "@/components/preview/PreviewHeader";
import { PreviewFooter } from "@/components/preview/PreviewFooter";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Merchant of India — Business India Discovery Platform",
  description:
    "Discover verified Indian manufacturers, distributors, wholesalers, and professional service providers across all Indian states and union territories.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <PreviewHeader />
        {children}
        <PreviewFooter />
      </body>
    </html>
  );
}
