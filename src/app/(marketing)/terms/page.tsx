import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";

export const metadata: Metadata = { title: "Terms of Service", description: "The rules for using Twogether.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Breadcrumbs items={[{ name: "Terms of service", href: "/terms" }]} />
      <article className="prose-love mt-6 rounded-3xl bg-white/75 p-6 sm:p-10">
        <h1 className="font-display text-4xl font-semibold text-plum">Terms of service</h1>
        <p><em>Last updated: 22 November 2026</em></p>
        <h2>1. Using Twogether</h2>
        <p>You must be at least 16 years old to create an account. You&apos;re responsible for keeping your login details secure and for activity on your account.</p>
        <h2>2. Your content</h2>
        <p>You keep ownership of photos, questions and messages you add. You grant us a limited licence to store and display them to you and your partner so the service works. Only upload content you have the right to share.</p>
        <h2>3. Acceptable use</h2>
        <ul>
          <li>No harassment, hate speech, or content that sexualises minors.</li>
          <li>No attempts to cheat scores, attack the service, or access other couples&apos; data.</li>
          <li>No automated scraping or abuse of the API.</li>
        </ul>
        <p>We may remove content or suspend accounts that break these rules.</p>
        <h2>4. Fair play</h2>
        <p>Scores and rewards are calculated on our servers. Exploiting bugs to gain XP or leaderboard positions may lead to scores being reset.</p>
        <h2>5. Availability</h2>
        <p>We work hard to keep Twogether running smoothly, but the service is provided &ldquo;as is&rdquo; without guarantees of uninterrupted availability.</p>
        <h2>6. Ending your account</h2>
        <p>You can delete your account at any time from Settings. We may close accounts that violate these terms.</p>
        <h2>7. Changes</h2>
        <p>We may update these terms; we&apos;ll notify you in the app if changes are significant.</p>
      </article>
    </div>
  );
}
