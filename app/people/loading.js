export default function PeopleLoading() {
  return (
    <div className="pt-8" aria-busy="true" aria-label="Loading people">
      <div className="h-9 w-32 rounded bg-black/10 dark:bg-white/10 animate-pulse" />
      <div className="grid gap-3 sm:grid-cols-2 mt-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="card h-24 animate-pulse opacity-60" />
        ))}
      </div>
    </div>
  );
}
