import type { Metadata } from "next";
import { ThemeSync } from "@/components/brand/ThemeSync";
import { THEME_BOOT_SCRIPT } from "@/components/brand/theme/theme-boot-script";
import { manrope } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "TwinES",
  description: "Vehicle health and maintenance tracking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the boot script sets data-theme, data-theme-preference and the
    // inline color-scheme on <html> before React hydrates, so those attributes differ from the server HTML.
    <html lang="en" className={manrope.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
