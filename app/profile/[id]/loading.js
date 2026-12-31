export default function ProfileLoading() {
  return (
    <div className="pt-8" aria-busy="true" aria-label="Loading profile">
      <div className="card overflow-hidden animate-pulse">
        <div className="h-28 bg-black/10 dark:bg-white/10" />
        <div className="p-6 space-y-3">
          <div className="h-20 w-20 rounded-full bg-black/10 dark:bg-white/10 -mt-14" />
          <div className="h-7 w-48 rounded bg-black/10 dark:bg-white/10" />
          <div className="h-4 w-72 max-w-full rounded bg-black/10 dark:bg-white/10" />
          <div className="h-4 w-56 max-w-full rounded bg-black/10 dark:bg-white/10" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 mt-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card h-24 animate-pulse opacity-60" />
        ))}
      </div>
    </div>
  );
}
