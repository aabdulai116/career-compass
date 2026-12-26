import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import type { JSX } from "react";
import { ResetForm } from "@/components/account/ResetForm";

export const metadata: Metadata = {
  title: "Set a new password",
  // A reset link must never reach an index, and nothing here is worth
  // crawling anyway.
  robots: { index: false, follow: false },
};

/**
 * Where a reset link lands.
 *
 * The page does not check the token: it cannot do so without spending it,
 * and a link opened by a mail scanner would then be used up before the
 * person ever clicked it. The route checks it when the form is submitted.
 */
export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; token?: string }>;
}): Promise<JSX.Element> {
  const { email, token } = await searchParams;
  const ok =
    typeof email === "string" &&
    email !== "" &&
    typeof token === "string" &&
    token !== "";

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-6 text-center">
        <div
          aria-hidden
          className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]"
        >
          <KeyRound className="size-5 text-[var(--accent)]" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">
          Choose a new password
        </h1>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        {ok ? (
          <ResetForm email={email} token={token} />
        ) : (
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            This link is missing part of itself, which usually means an email
            app split it across two lines.{" "}
            <Link
              href="/account"
              className="text-[var(--accent)] hover:underline"
            >
              Ask for a new one
            </Link>
            .
          </p>
        )}
      </div>
    </div>
  );
}
