import { AuthForm } from '@/components/client';

export const metadata = { title: 'Log in — Movie Discovery' };

export default function LoginPage() {
  return (
    <div className="pt-10">
      <h1 className="font-display text-3xl text-center">Your account</h1>
      <p className="opacity-70 text-center mt-1 mb-6">Watchlist, ratings, reminders and trailer / OTT alerts.</p>
      <AuthForm />
    </div>
  );
}
