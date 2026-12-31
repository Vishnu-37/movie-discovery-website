import { ForgotPasswordForm } from '@/components/auth';

export const metadata = { title: 'Forgot password — Movie Discovery' };

export default function ForgotPasswordPage() {
  return (
    <div className="pt-10 sm:pt-14">
      <h1 className="font-display text-3xl sm:text-4xl text-center">
        Movie<span className="text-amber">Discovery</span>
      </h1>
      <p className="opacity-70 text-center mt-2 mb-8">
        Reset your password and get back to your watchlist.
      </p>
      <ForgotPasswordForm />
    </div>
  );
}
