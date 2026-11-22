import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/marketing/breadcrumbs";

export const metadata: Metadata = { title: "Privacy Policy", description: "How Twogether collects, uses and protects your data.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Breadcrumbs items={[{ name: "Privacy policy", href: "/privacy" }]} />
      <article className="prose-love mt-6 rounded-3xl bg-white/75 p-6 sm:p-10">
        <h1 className="font-display text-4xl font-semibold text-plum">Privacy policy</h1>
        <p><em>Last updated: 22 November 2026</em></p>
        <p>Twogether is built for couples, so privacy is at the heart of how it works. This policy explains what we collect, why, and the choices you have.</p>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Account data:</strong> your name, email address, password hash (never your password itself) or the identity provided by Google / Apple sign-in, and an optional avatar.</li>
          <li><strong>Couple data:</strong> who you&apos;re paired with, your couple name and anniversary if you add them.</li>
          <li><strong>Gameplay data:</strong> game sessions, moves, scores, XP, achievements and progress, so you can resume games and see stats.</li>
          <li><strong>Content you create:</strong> photos uploaded to Our Memories, custom quiz questions and answers, secret words, and chat messages.</li>
          <li><strong>Technical data:</strong> basic logs (such as IP address) used for security and rate limiting.</li>
        </ul>
        <h2>Who can see your content</h2>
        <p>Photos, quiz answers, chat messages and custom questions are private to you and your partner. They are never shown on public pages, never indexed by search engines and never shared with other couples. Administrators can only access content that has been reported for review.</p>
        <h2>Voice and video calls</h2>
        <p>Calls connect directly between your and your partner&apos;s browsers (WebRTC). Twogether relays only the connection set-up messages; we do not record or store call audio or video.</p>
        <h2>Shared radio</h2>
        <p>The Listen Together player streams public internet radio stations listed by the open-source Radio Browser directory. When you play a station, your browser connects directly to that station&apos;s server.</p>
        <h2>How we use data</h2>
        <ul>
          <li>To run the games, save progress and sync multiplayer sessions.</li>
          <li>To send notifications you&apos;d expect (partner activity, challenges, account emails).</li>
          <li>To keep the service secure and prevent abuse.</li>
        </ul>
        <p>We do not sell your personal data or use your photos for advertising.</p>
        <h2>Your choices</h2>
        <ul>
          <li>Download a copy of your data from Settings → Privacy.</li>
          <li>Hide yourself from leaderboards.</li>
          <li>Leave your couple at any time — shared chat history and custom questions are then deleted.</li>
          <li>Delete your account permanently from Settings. This removes your profile, photos, messages, progress and sessions.</li>
        </ul>
        <h2>Retention</h2>
        <p>Move-by-move game logs are kept for 180 days and notifications for 120 days. Everything else is kept until you delete it or your account.</p>
        <h2>Contact</h2>
        <p>Questions about privacy? Contact the Twogether team through the email address listed on our website.</p>
      </article>
    </div>
  );
}
