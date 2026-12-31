// Skeleton while the Library search resolves (live actor/title lookups).
export default function LibraryLoading() {
  return (
    <div className="pt-8" role="status" aria-label="Loading films">
      <h1 className="font-display text-3xl">Library</h1>
      <p className="opacity-70 mt-1">Searching films and actors…</p>
      <div className="movies mt-8" aria-hidden="true">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="aspect-[2/3] w-full rounded-lg bg-white/10" />
            <div className="mt-2 h-4 w-3/4 rounded bg-white/10" />
            <div className="mt-1 h-3 w-1/2 rounded bg-white/10" />
          </div>
        ))}
      </div>
    </div>
  );
}
