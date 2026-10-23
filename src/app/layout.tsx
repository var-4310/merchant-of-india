import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { PreviewHeader } from "@/components/preview/PreviewHeader";
import { PreviewFooter } from "@/components/preview/PreviewFooter";

const inter = Inter({ subsets: ["latin"] });

export const viewport: Viewport = {
  themeColor: "#122336",
};

export const metadata: Metadata = {
  title: "Merchant of India — Business India Discovery Platform",
  description:
    "Discover verified Indian manufacturers, distributors, wholesalers, and professional service providers across all Indian states and union territories.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Merchant of India",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icons/icon-192.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icons/icon-192.svg" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('preview_theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.dataset.theme='dark';}else{document.documentElement.dataset.theme='light';}}catch(e){}})();if('serviceWorker' in navigator && window.location.protocol === 'https:'){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js');});}`,
          }}
        />
      </head>
      <body className={inter.className}>
        <PreviewHeader />
        {children}
        <PreviewFooter />
      </body>
    </html>
  );
}
