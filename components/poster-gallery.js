'use client';

// Official Posters gallery for the movie page: poster artwork released by
// the film's team, served from TMDB's image CDN (fetched server-side in
// lib/tmdb.js — no API key ever reaches the browser). Thumbnails are
// lazy-loaded; clicking one opens a full-size lightbox with prev/next,
// keyboard navigation and a download link to the original file.
// Renders nothing when TMDB has no artwork (sample titles included), so
// no fake posters are ever shown.

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';

function resolutionLabel(img) {
  return img.width && img.height ? `${img.width}×${img.height}` : null;
}

export function PosterGallery({ title, posters = [], backdrops = [] }) {
  const items = [...posters, ...backdrops];
  const [openIndex, setOpenIndex] = useState(null);
  const closeRef = useRef(null);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta) => setOpenIndex((i) => (i == null ? i : (i + delta + items.length) % items.length)),
    [items.length]
  );

  useEffect(() => {
    if (openIndex == null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [openIndex, close, step]);

  if (!items.length) return null;
  const current = openIndex != null ? items[openIndex] : null;

  const thumb = (img, index, className, sizes) => (
    <button
      key={img.filePath}
      type="button"
      onClick={() => setOpenIndex(index)}
      className={`group relative block overflow-hidden rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber ${className}`}
      aria-label={`View ${title} official ${img.kind} (${img.languageLabel}) full size`}
    >
      <Image
        src={img.thumbUrl}
        alt={`${title} official ${img.kind}`}
        fill
        sizes={sizes}
        className="object-cover transition duration-300 group-hover:scale-[1.03]"
        loading="lazy"
      />
      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1.5 pt-5 text-[11px] font-semibold text-[#FFF6E5]">
        {img.languageLabel}
        {resolutionLabel(img) ? <span className="opacity-70"> · {resolutionLabel(img)}</span> : null}
      </span>
    </button>
  );

  return (
    <section className="mt-10" aria-label="Official posters">
      <h2 className="font-display text-2xl">Official Posters</h2>
      <p className="text-sm opacity-70 mt-1">
        Poster artwork released by the film&rsquo;s team. Tap any poster to view it full size.
      </p>

      {posters.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {posters.map((img, i) => thumb(img, i, 'aspect-[2/3]', '(max-width:640px) 33vw, (max-width:768px) 25vw, 180px'))}
        </div>
      )}

      {backdrops.length > 0 && (
        <>
          <h3 className="font-display text-lg mt-8">Backdrops</h3>
          <div className="mt-3 flex gap-3 overflow-x-auto pb-2 no-scrollbar">
            {backdrops.map((img, i) =>
              thumb(img, posters.length + i, 'aspect-video w-56 shrink-0 sm:w-72', '(max-width:640px) 224px, 288px'))}
          </div>
        </>
      )}

      <p className="text-xs opacity-60 mt-3">Posters via TMDB.</p>

      {current && (
        <div
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} official ${current.kind} ${openIndex + 1} of ${items.length}`}
          onClick={close}
        >
          <div className="flex w-full max-w-4xl items-center justify-between gap-3 pb-3 text-[#FFF6E5]">
            <p className="text-sm font-semibold">
              {title} · {current.kind === 'backdrop' ? 'Backdrop' : 'Poster'} {openIndex + 1} of {items.length}
              <span className="opacity-70">
                {' '}· {current.languageLabel}
                {resolutionLabel(current) ? ` · ${resolutionLabel(current)}` : ''}
              </span>
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              className="rounded-full border border-white/40 px-3 py-1 text-sm font-semibold hover:border-amber hover:text-amber"
              aria-label="Close poster viewer"
            >
              ✕ Close
            </button>
          </div>

          <div className="relative flex min-h-0 w-full max-w-4xl flex-1 items-center justify-center" onClick={(e) => e.stopPropagation()}>
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => step(-1)}
                className="absolute left-0 z-10 rounded-full bg-black/60 px-3 py-2 text-lg text-[#FFF6E5] hover:text-amber"
                aria-label="Previous poster"
              >
                ‹
              </button>
            )}
            {/* Original-size file straight from TMDB's CDN; plain img so the
                browser shows the untouched artwork at its natural size. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.fullUrl}
              alt={`${title} official ${current.kind} (${current.languageLabel})`}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => step(1)}
                className="absolute right-0 z-10 rounded-full bg-black/60 px-3 py-2 text-lg text-[#FFF6E5] hover:text-amber"
                aria-label="Next poster"
              >
                ›
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3" onClick={(e) => e.stopPropagation()}>
            <a
              href={current.fullUrl}
              download
              target="_blank"
              rel="noreferrer"
              className="btn-primary text-sm"
              aria-label={`Download the original ${title} ${current.kind} from TMDB`}
            >
              ⬇ Download original
            </a>
            <span className="text-xs text-[#FFF6E5]/70">Posters via TMDB · Esc to close, ←/→ to browse</span>
          </div>
        </div>
      )}
    </section>
  );
}
