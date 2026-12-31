import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth';

export const metadata = { title: 'Reset password — Movie Discovery' };
export const dynamic = 'force-dynamic';

export default function ResetPasswordPage() {
  return (
    <div className="pt-10 sm:pt-14">
      <h1 className="font-display text-3xl sm:text-4xl text-center">
        Movie<span className="text-amber">Discovery</span>
      </h1>
      <p className="opacity-70 text-center mt-2 mb-8">
        Choose a new password for your account.
      </p>
      <Suspense fallback={<p className="text-center text-sm opacity-60">Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
