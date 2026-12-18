import type { Metadata } from "next";
import Link from "next/link";
import PageTitle from "@/components/ui/PageTitle";

export const metadata: Metadata = {
  title: "Account service unavailable",
  robots: { index: false },
};

export default function AccountUnavailablePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <PageTitle>Account service temporarily unavailable</PageTitle>
      <p className="mt-3 text-[color:var(--text-muted)]">
        Try your dashboard again in a moment. You can keep using the tools in your browser.
      </p>
      <div className="mt-6 flex flex-wrap gap-4">
        <Link className="underline" href="/tools">Browse tools</Link>
        <Link className="underline" href="/dashboard" prefetch={false}>Retry dashboard</Link>
      </div>
    </main>
  );
}
