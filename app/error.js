'use client';
export default function ErrorPage({ reset }) {
  return (
    <div className="pt-16 text-center">
      <h1 className="font-display text-3xl">Something went wrong</h1>
      <p className="opacity-70 mt-2">The page could not be loaded. Please try again.</p>
      <button type="button" className="btn-primary mt-5" onClick={() => reset()}>Try again</button>
    </div>
  );
}
