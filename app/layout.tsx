import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono, Literata } from "next/font/google";
import Link from "next/link";
import AuthNav from "@/components/auth/AuthNav";
import CategoryScope from "@/components/layout/CategoryScope";
import Logo from "@/components/layout/Logo";
import SearchHotkey from "@/components/layout/SearchHotkey";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteAnalytics from "@/components/layout/SiteAnalytics";
import ThemeToggle, { themeInitScript } from "@/components/layout/ThemeToggle";
import { WorkbenchProvider } from "@/components/workbench/context";
import { AuthProvider } from "@/lib/auth-context";
import { categoryThemesCss } from "@/lib/category-theme-css";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// UI face: a sans drawn for software interfaces, with the engineering feel of a toolbox. Plex isn't variable, so weights are listed.
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });
// Display serif for the "editorial" theme. Not preloaded: the browser fetches it only on pages that use it.
const literata = Literata({ subsets: ["latin"], variable: "--font-literata", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  applicationName: SITE_NAME,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${plexSans.variable} ${jetbrainsMono.variable} ${literata.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* Per-category token overrides from the registry; values are checked in categoryThemesCss. */}
        <style dangerouslySetInnerHTML={{ __html: categoryThemesCss() }} />
      </head>
      <body className="antialiased">
        <AuthProvider>
          <WorkbenchProvider>
            <CategoryScope>
              <header data-brand className="sticky top-0 z-30 border-b border-[color:var(--border)] bg-[color:color-mix(in_srgb,var(--surface)_85%,transparent)] backdrop-blur">
                <div className="mx-auto flex max-w-6xl items-center gap-8 px-4 py-3">
                  <Logo />
                  <nav aria-label="Main" className="hidden gap-6 text-sm text-[color:var(--text-muted)] sm:flex">
                    <Link href="/tools" className="hover:text-[color:var(--text)]">
                      Tools
                    </Link>
                    <Link href="/#categories" className="hover:text-[color:var(--text)]">
                      Categories
                    </Link>
                  </nav>
                  <div className="ml-auto flex items-center gap-2">
                    <ThemeToggle />
                    <AuthNav />
                  </div>
                </div>
              </header>
              {children}
              <SiteFooter />
            </CategoryScope>
            <SearchHotkey />
          </WorkbenchProvider>
        </AuthProvider>
        {process.env.VERCEL_ENV === "production" && <SiteAnalytics />}
      </body>
    </html>
  );
}
