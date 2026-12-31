import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy — Movie Discovery',
  description: 'How Movie Discovery collects, uses and protects your information.',
};

const CONTACT_EMAIL = 'vishnuvignesh239@gmail.com';

function Section({ title, children }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-6 opacity-80">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="pt-8 max-w-3xl">
      <p className="text-xs uppercase tracking-[0.25em] text-amber font-bold">Movie Discovery</p>
      <h1 className="font-display text-3xl mt-2">Privacy Policy</h1>
      <p className="text-sm opacity-60 mt-2">Last updated: 31 December 2026</p>
      <p className="mt-4 text-sm leading-6 opacity-80">
        Movie Discovery is a film discovery website where you can browse movies,
        save a watchlist, rate and review films, and follow other members. This
        policy explains what information we collect, how we use it, and the
        choices you have. We do not sell your personal information.
      </p>

      <Section title="Information we collect">
        <p><strong>Account information.</strong> When you create an account, we store your name, email address, and a securely hashed version of your password (we never store your password in plain text). We also store the date your account was created.</p>
        <p><strong>Sign in with Google.</strong> If you choose “Continue with Google”, Google shares your name, email address, and profile picture with us, along with a Google account identifier used to recognise your account. We use these only to create and sign you into your Movie Discovery account. We do not receive your Google password, and we do not access your Gmail, Drive, or other Google data.</p>
        <p><strong>Your activity on the site.</strong> We store the watchlist, star ratings, reviews (including caption tags), release reminders, alerts, and follow relationships you create, so they are there when you come back.</p>
      </Section>

      <Section title="What is public and what is private">
        <p>Your <strong>profile is public</strong>: your name, profile picture (if any), member-since date, follower/following lists and counts, and your reviews are visible to anyone, including signed-out visitors. Reviews you post appear publicly under the film and on your profile.</p>
        <p>Your <strong>email address is never shown publicly</strong>. Your <strong>watchlist contents are private</strong> — only the number of saved films may be shown on your profile, not which films they are. Your ratings count may be shown; individual ratings are not listed on your public profile.</p>
      </Section>

      <Section title="How we use your information">
        <ul className="list-disc pl-5 space-y-1">
          <li>To create and secure your account and keep you signed in.</li>
          <li>To provide your watchlist, ratings, reviews, reminders, alerts, and follows.</li>
          <li>To send password-reset emails when you request one.</li>
          <li>To operate, maintain, and improve the website.</li>
        </ul>
        <p>We do not use your information for advertising, and the site carries no ads and no third-party analytics or tracking scripts.</p>
      </Section>

      <Section title="Cookies and local storage">
        <p>We use a single essential cookie to keep you signed in. When you sign in with Google, two short-lived cookies are used during that sign-in flow only, to protect it and return you to the page you were on. Your light/dark theme preference is saved in your browser’s local storage. We do not use cookies for advertising or cross-site tracking.</p>
      </Section>

      <Section title="Third-party services">
        <p><strong>TMDB and JustWatch.</strong> Movie details, posters, trailers, and where-to-watch availability come from The Movie Database (TMDB), with watch-provider data provided via JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB. Browsing movie information does not send your account details to TMDB.</p>
        <p><strong>YouTube.</strong> Official trailers listed by TMDB are embedded from YouTube’s privacy-enhanced (youtube-nocookie) domain; films with no TMDB-listed video show no trailer button. Playing a trailer is subject to Google’s privacy policy. Your language/OTT preferences are saved only in your browser (localStorage) unless you are signed in, when favourite languages may also save to your profile.</p>
        <p><strong>BookMyShow and District.</strong> “Check live showtimes” buttons link out to BookMyShow and District for Chennai showtimes and booking. Anything you do on those sites is governed by their own privacy policies; we do not share your account information with them.</p>
        <p><strong>Review translation.</strong> When you tap “Translate” on a review, that review’s text is sent to the MyMemory translation service to produce the translation, and the result is cached on our server so it loads faster next time. Translation only happens when you ask for it.</p>
        <p><strong>Email delivery.</strong> Password-reset emails are sent through an email delivery provider, which processes your email address and the reset message solely to deliver it.</p>
        <p><strong>Hosting.</strong> The site and its database are hosted on Railway, which processes requests and stored data on our behalf to run the service.</p>
      </Section>

      <Section title="Data retention and deletion">
        <p>We keep your account information and activity for as long as your account exists. You can delete your own reviews at any time from the film page.</p>
        <p>There is currently no self-service account-deletion button. To delete your account and associated data — including your profile, reviews, watchlist, ratings, and follows — email us at{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-amber hover:underline">{CONTACT_EMAIL}</a>{' '}
          from your account email address, and we will delete it and confirm by reply. You can also email us to ask what information we hold about you or to correct it.</p>
      </Section>

      <Section title="Security">
        <p>Passwords are stored only as salted hashes, sessions use httpOnly cookies, and password-reset links are single-use, expire after one hour, and are stored only as hashes. No system is perfectly secure, so please use a unique password for your account.</p>
      </Section>

      <Section title="Children">
        <p>Movie Discovery is not directed at children under 13, and we do not knowingly collect personal information from them. If you believe a child has created an account, contact us and we will remove it.</p>
      </Section>

      <Section title="Changes to this policy">
        <p>If we change this policy, we will update this page and the “Last updated” date above. Significant changes will be highlighted on the site.</p>
      </Section>

      <Section title="Contact">
        <p>Questions about this policy or your data? Email{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-amber hover:underline">{CONTACT_EMAIL}</a>.
        </p>
        <p><Link href="/" className="font-semibold text-amber hover:underline">← Back to Movie Discovery</Link></p>
      </Section>
    </div>
  );
}
