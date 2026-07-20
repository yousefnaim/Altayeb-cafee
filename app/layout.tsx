import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({
  variable: "--font-plex",
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "الطيب كافيه — نظام الإدارة",
  description: "نظام إدارة مبيعات وديون لكافيه صغير",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${plex.variable} h-full`}>
      {/* suppressHydrationWarning: بعض إضافات المتصفح (زي ColorZilla) بتحقن
          attributes على <body> قبل ما React يعمل hydrate */}
      <body className="min-h-full" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
