import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { SocketProvider } from "@/components/providers/SocketProvider";
import { CallProvider } from "@/components/providers/CallProvider";
import { PwaManager } from "@/components/pwa/PwaManager";
import { APP_NAME } from "@/lib/constants";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s · ${APP_NAME}`,
  },
  description:
    "Share moments. Stay close. Photos, stories, and conversations with the people who matter.",
  openGraph: {
    title: APP_NAME,
    description: "Share moments. Stay close.",
    siteName: APP_NAME,
    type: "website",
  },
  icons: { apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "rgb(0, 49, 82)" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body>
        <QueryProvider>
          <ToastProvider>
            <SocketProvider>
              <CallProvider>
                {children}
                <PwaManager />
              </CallProvider>
            </SocketProvider>
          </ToastProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
