// Server-side review translation via MyMemory's free, no-key API
// (https://mymemory.translated.net/doc/spec.php). Free tier limits apply
// (~5,000 chars/day anonymous per IP, 500 chars per query) — long reviews
// are chunked, results are cached in the store by the API route, and any
// provider failure surfaces as a clean error. Translations are never faked.

export const TRANSLATE_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
];
export const TRANSLATE_CODES = TRANSLATE_LANGUAGES.map((l) => l.code);

/** Source-language guess from the dominant script in the text. */
export function detectLanguage(text) {
  const counts = { ta: 0, te: 0, hi: 0, en: 0 };
  for (const ch of String(text)) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x0b80 && cp <= 0x0bff) counts.ta += 1; // Tamil block
    else if (cp >= 0x0c00 && cp <= 0x0c7f) counts.te += 1; // Telugu block
    else if (cp >= 0x0900 && cp <= 0x097f) counts.hi += 1; // Devanagari
    else if ((cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) counts.en += 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : 'en';
}

/** Split text into <=maxLen chunks on paragraph/sentence/word boundaries. */
export function chunkText(text, maxLen = 450) {
  const chunks = [];
  let current = '';
  const push = () => { if (current.trim()) chunks.push(current.trim()); current = ''; };
  for (const para of String(text).split(/\n+/)) {
    // Sentences keep their terminator; long sentences fall back to words.
    const sentences = para.match(/[^.!?।]+[.!?।]*\s*/g) || [para];
    for (const sentence of sentences) {
      if (sentence.length > maxLen) {
        for (const word of sentence.split(/\s+/)) {
          if (current && current.length + word.length + 1 > maxLen) push();
          current = current ? `${current} ${word}` : word;
          while (current.length > maxLen) { // single very long token
            chunks.push(current.slice(0, maxLen));
            current = current.slice(maxLen);
          }
        }
      } else if (current && current.length + sentence.length > maxLen) {
        push();
        current = sentence;
      } else {
        current += sentence;
      }
    }
    push(); // paragraph break -> chunk break, rejoined with \n\n below
    if (chunks.length) chunks[chunks.length - 1] += '\n\n';
  }
  push();
  if (chunks.length) chunks[chunks.length - 1] = chunks[chunks.length - 1].replace(/\n\n$/, '');
  return chunks.filter((c) => c.trim());
}

async function translateChunk(chunk, source, target, fetchImpl) {
  const url = 'https://api.mymemory.translated.net/get'
    + `?q=${encodeURIComponent(chunk)}&langpair=${source}|${target}`;
  const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Translation provider returned ${res.status}`);
  const data = await res.json().catch(() => null);
  const translated = data?.responseData?.translatedText;
  if (!translated || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID (SOURCE|TARGET) LANGUAGE/i.test(translated)) {
    throw new Error('Translation provider quota or error');
  }
  return translated;
}

/**
 * Translate text to target ('en'|'ta'|'te'|'hi'). Returns
 * { text, source, target }. Throws on provider failure — callers must
 * show an honest "unavailable" message, never a fake translation.
 */
export async function translateText(text, target, fetchImpl = fetch) {
  const source = detectLanguage(text);
  if (source === target) return { text, source, target };
  const parts = [];
  for (const chunk of chunkText(text)) {
    const suffix = chunk.endsWith('\n\n') ? '\n\n' : '';
    const body = suffix ? chunk.slice(0, -2) : chunk;
    parts.push((await translateChunk(body, source, target, fetchImpl)) + suffix);
  }
  return { text: parts.join(' ').replace(/ \n\n /g, '\n\n').trim(), source, target };
}
