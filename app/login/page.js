import { Suspense } from 'react';
import { AuthForm } from '@/components/auth';
import { googleConfigured } from '@/lib/store';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Sign in — Movie Discovery' };

export default function LoginPage() {
  return (
    <div className="pt-10 sm:pt-14">
      <h1 className="font-display text-3xl sm:text-4xl text-center">
        Movie<span className="text-amber">Discovery</span>
      </h1>
      <p className="opacity-70 text-center mt-2 mb-8">
        Your watchlist, reviews, ratings, reminders and trailer / OTT alerts.
      </p>
      <Suspense fallback={<p className="text-center text-sm opacity-60">Loading…</p>}>
        <AuthForm googleEnabled={googleConfigured()} />
      </Suspense>
    </div>
  );
}
