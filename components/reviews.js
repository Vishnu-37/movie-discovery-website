'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AUTH_CHANGED_EVENT } from './auth';

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const PRESET_CAPTIONS = [
  'Spoiler ahead',
  'Must watch',
  'Family friendly',
  'Emotional',
  'Great music',
  'Slow burn',
  'Blockbuster',
  'Underrated gem',
];

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
];
const LANGUAGE_NAMES = { en: 'English', ta: 'Tamil', te: 'Telugu', hi: 'Hindi' };

function Stars({ value, size = 'text-base' }) {
  return (
    <span className={`${size} leading-none`} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <span key={s} className={s <= value ? 'text-amber' : 'opacity-30'}>★</span>
      ))}
    </span>
  );
}

function StarPicker({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Your star rating">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          aria-label={`${s} star${s > 1 ? 's' : ''}`}
          onMouseEnter={() => setHover(s)}
          onMouseLeave={() => setHover(0)}
          onFocus={() => setHover(s)}
          onBlur={() => setHover(0)}
          onClick={() => onChange(s)}
          className={`text-3xl leading-none transition ${s <= (hover || value) ? 'text-amber' : 'opacity-30'}`}
        >
          ★
        </button>
      ))}
      <span className="text-sm opacity-70 ml-2">{value ? `${value}/5` : 'Tap to rate'}</span>
    </div>
  );
}

function ReviewCard({ movieId, review, onDelete }) {
  const isSpoiler = (review.captions || []).some(
    (c) => c.trim().toLowerCase() === 'spoiler ahead'
  );
  const [revealed, setRevealed] = useState(false);
  const [target, setTarget] = useState('en');
  const [translation, setTranslation] = useState(null); // { lang, text }
  const [showOriginal, setShowOriginal] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const shownText = translation && !showOriginal ? translation.text : review.text;
  const hidden = isSpoiler && !revealed;

  const translate = async () => {
    setTranslating(true);
    setTranslateError('');
    try {
      const data = await api('/api/translate', {
        method: 'POST',
        body: JSON.stringify({ movieId, reviewId: review.id, target }),
      });
      setTranslation({ lang: target, text: data.text });
      setShowOriginal(false);
    } catch {
      setTranslateError('Translation unavailable right now. Please try again later.');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <article className="card p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber/20 text-amber font-bold" aria-hidden="true">
          {review.name?.trim()?.[0]?.toUpperCase() || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-tight">
            {review.authorId ? (
              <Link href={`/profile/${review.authorId}`} className="hover:text-amber hover:underline">
                {review.name}
              </Link>
            ) : review.name}
            {review.isMine && <span className="chip ml-2 !border-amber text-amber">Your review</span>}
          </p>
          <p className="flex flex-wrap items-center gap-2 mt-0.5">
            <Stars value={review.rating} />
            <time className="text-xs opacity-60" dateTime={review.createdAt}>
              {new Date(review.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric',
              })}
            </time>
            {review.updatedAt && review.updatedAt !== review.createdAt && (
              <span className="text-xs opacity-50">(edited)</span>
            )}
          </p>
        </div>
        {review.canDelete && (
          <button
            type="button"
            disabled={deleting}
            className="text-xs font-semibold opacity-60 hover:opacity-100 hover:text-red-500 shrink-0"
            onClick={async () => {
              if (!window.confirm('Delete this review?')) return;
              setDeleting(true);
              try { await onDelete(review.id); } finally { setDeleting(false); }
            }}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        )}
      </div>

      {(review.captions || []).length > 0 && (
        <p className="flex flex-wrap gap-1.5 mt-3">
          {review.captions.map((c) => (
            <span
              key={c}
              className={`chip ${c.trim().toLowerCase() === 'spoiler ahead' ? '!border-red-400 text-red-500 font-semibold' : ''}`}
            >
              {c}
            </span>
          ))}
        </p>
      )}

      <div className="relative mt-3">
        <p
          className={`whitespace-pre-wrap leading-relaxed text-[15px] ${hidden ? 'blur-md select-none' : ''}`}
          aria-hidden={hidden}
        >
          {shownText}
        </p>
        {hidden && (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/20 dark:bg-black/40 font-semibold text-sm"
            aria-label="Spoiler ahead — tap to reveal this review"
          >
            ⚠ Spoiler ahead — tap to reveal
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-black/5 dark:border-line">
        <label className="text-xs font-semibold opacity-70" htmlFor={`translate-${review.id}`}>
          Translate to
        </label>
        <select
          id={`translate-${review.id}`}
          className="input !w-auto !py-1.5 !px-2.5 text-xs"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
        <button type="button" onClick={translate} disabled={translating} className="btn-ghost !px-3 !py-1.5 text-xs disabled:opacity-60">
          {translating ? 'Translating…' : 'Translate'}
        </button>
        {translation && (
          <span className="text-xs opacity-70">
            {showOriginal
              ? 'Showing original'
              : `Translated to ${LANGUAGE_NAMES[translation.lang]}`}
            {' · '}
            <button type="button" className="font-semibold text-amber hover:underline" onClick={() => setShowOriginal((s) => !s)}>
              {showOriginal ? 'Show translation' : 'Show original'}
            </button>
          </span>
        )}
        {translateError && <span className="text-xs text-red-500" role="alert">{translateError}</span>}
      </div>
    </article>
  );
}

function ReviewForm({ movieId, existing, onSaved }) {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [text, setText] = useState(existing?.text || '');
  const [captions, setCaptions] = useState(existing?.captions || []);
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRating(existing?.rating || 0);
    setText(existing?.text || '');
    setCaptions(existing?.captions || []);
  }, [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCaption = (caption) => {
    setCaptions((prev) => (prev.some((c) => c.toLowerCase() === caption.toLowerCase())
      ? prev.filter((c) => c.toLowerCase() !== caption.toLowerCase())
      : [...prev, caption]));
  };
  const addCustom = () => {
    const clean = custom.trim().slice(0, 60);
    if (!clean) return;
    if (!captions.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setCaptions((prev) => [...prev, clean]);
    }
    setCustom('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!rating) { setError('Please choose a star rating.'); return; }
    if (!text.trim()) { setError('Please write your review.'); return; }
    setBusy(true);
    try {
      const data = await api(`/api/movies/${encodeURIComponent(movieId)}/reviews`, {
        method: existing ? 'PUT' : 'POST',
        body: JSON.stringify({ rating, text, captions }),
      });
      onSaved(data, existing ? 'Your review was updated.' : 'Thanks — your review is live!');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const customCaptions = captions.filter(
    (c) => !PRESET_CAPTIONS.some((p) => p.toLowerCase() === c.toLowerCase())
  );
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <form onSubmit={submit} className="card p-5 sm:p-6 space-y-4" aria-label={existing ? 'Edit your review' : 'Write a review'}>
      <h3 className="font-display text-xl">{existing ? 'Your review' : 'Write a review'}</h3>
      <StarPicker value={rating} onChange={setRating} />
      <div>
        <label className="label" htmlFor="review-text">Your review</label>
        <textarea
          id="review-text"
          className="input min-h-[8rem] leading-relaxed"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What did you think of this film? Write as much as you like — no word limit. English, தமிழ், తెలుగు, हिन्दी… any language."
        />
        <p className="text-xs opacity-50 mt-1">{words} word{words === 1 ? '' : 's'} · no limit</p>
      </div>
      <fieldset>
        <legend className="label">Add captions</legend>
        <div className="flex flex-wrap gap-2">
          {PRESET_CAPTIONS.map((caption) => {
            const selected = captions.some((c) => c.toLowerCase() === caption.toLowerCase());
            return (
              <button
                key={caption}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleCaption(caption)}
                className={`chip !py-1.5 !px-3 text-xs font-semibold transition ${
                  selected
                    ? caption === 'Spoiler ahead'
                      ? '!bg-red-500 !border-red-500 text-white'
                      : '!bg-amber !border-amber text-[#24122E]'
                    : 'hover:border-amber'
                }`}
              >
                {selected ? '✓ ' : '+ '}{caption}
              </button>
            );
          })}
          {customCaptions.map((caption) => (
            <span key={caption} className="chip !py-1.5 !px-3 text-xs font-semibold !bg-amber !border-amber text-[#24122E]">
              {caption}
              <button
                type="button"
                aria-label={`Remove caption ${caption}`}
                className="ml-1 font-bold"
                onClick={() => toggleCaption(caption)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2 mt-3 max-w-md">
          <label className="sr-only" htmlFor="review-custom-caption">Add your own caption</label>
          <input
            id="review-custom-caption"
            className="input"
            value={custom}
            maxLength={60}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
            placeholder="Add your own caption…"
          />
          <button type="button" onClick={addCustom} className="btn-ghost shrink-0">Add</button>
        </div>
        <p className="text-xs opacity-50 mt-2">
          Tagging “Spoiler ahead” hides your review behind a tap-to-reveal warning.
        </p>
      </fieldset>
      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="btn-primary disabled:opacity-60">
        {busy ? 'Saving…' : existing ? 'Update review' : 'Publish review'}
      </button>
    </form>
  );
}

export function Reviews({ movieId, movieTitle }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api(`/api/movies/${encodeURIComponent(movieId)}/reviews`));
    } catch {
      setError('Reviews could not be loaded right now.');
    }
  }, [movieId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener(AUTH_CHANGED_EVENT, load);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, load);
  }, [load]);

  const onSaved = (payload, message) => {
    setData(payload);
    setNotice(message);
  };
  const onDelete = async (reviewId) => {
    const payload = await api(
      `/api/movies/${encodeURIComponent(movieId)}/reviews?reviewId=${encodeURIComponent(reviewId)}`,
      { method: 'DELETE' }
    );
    setData(payload);
    setNotice('Review deleted.');
  };

  const myReview = data?.reviews?.find((r) => r.isMine) || null;

  return (
    <section id="reviews" className="mt-10 scroll-mt-24" aria-label={`Reviews of ${movieTitle}`}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl">Reviews</h2>
        {data && data.count > 0 && (
          <p className="flex items-center gap-2 text-sm">
            <Stars value={Math.round(data.average)} />
            <span className="font-semibold">{data.average.toFixed(1)}</span>
            <span className="opacity-60">
              from {data.count} review{data.count === 1 ? '' : 's'}
            </span>
          </p>
        )}
      </div>

      {notice && <p className="text-sm text-amber font-semibold mt-3" role="status">{notice}</p>}
      {error && <p className="text-sm text-red-500 mt-3" role="alert">{error}</p>}
      {!data && !error && <p className="text-sm opacity-60 mt-3">Loading reviews…</p>}

      {data && (
        <div className="mt-5 space-y-5">
          {data.signedIn ? (
            <ReviewForm movieId={movieId} existing={myReview} onSaved={onSaved} />
          ) : (
            <div className="card p-6 text-center space-y-3">
              <p className="font-display text-xl">Seen this film?</p>
              <p className="text-sm opacity-70">
                Sign in to rate it and share your review — in English, தமிழ், తెలుగు or हिन्दी.
              </p>
              <p className="flex flex-wrap justify-center gap-3">
                <Link
                  href={`/login?next=${encodeURIComponent(`/movie/${movieId}#reviews`)}`}
                  className="btn-primary"
                >
                  Sign in to review
                </Link>
                <Link
                  href={`/login?mode=signup&next=${encodeURIComponent(`/movie/${movieId}#reviews`)}`}
                  className="btn-ghost"
                >
                  Create account
                </Link>
              </p>
            </div>
          )}

          {data.reviews.length === 0 ? (
            <p className="text-sm opacity-60">
              No reviews yet — be the first to review {movieTitle}.
            </p>
          ) : (
            <div className="space-y-4">
              {data.reviews.map((review) => (
                <ReviewCard key={review.id} movieId={movieId} review={review} onDelete={onDelete} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
