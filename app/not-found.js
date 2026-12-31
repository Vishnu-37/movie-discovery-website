import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="pt-16 text-center">
      <h1 className="font-display text-3xl">Film not found</h1>
      <p className="opacity-70 mt-2">That page does not exist in the catalogue.</p>
      <Link href="/library" className="btn-primary mt-5 inline-flex">Browse the library</Link>
    </div>
  );
}
