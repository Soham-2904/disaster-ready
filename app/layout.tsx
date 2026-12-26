import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider, themeInitScript } from "@/lib/theme";
import { LanguageProvider } from "@/lib/i18n";
import { PwaRegister } from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "DisasterReady — Be Prepared. Stay Informed. Stay Safe.",
  description:
    "An intelligent emergency preparedness platform helping individuals and communities prepare for natural disasters, access reliable safety information and build a safer future.",
  applicationName: "DisasterReady",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
    apple: "/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "DisasterReady",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#101B2D",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Prevent theme flash: set data-theme before first paint */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <LanguageProvider>
            {children}
            <PwaRegister />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
