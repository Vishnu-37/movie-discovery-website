'use client';

// Search box with actor/title autocomplete. Suggestions come from
// /api/search/suggest (actor names first, then titles); picking one fills
// the box and the surrounding form submits as usual.
import { useEffect, useId, useRef, useState } from 'react';

export function SearchInput({ id, name = 'q', defaultValue = '', placeholder, className = 'input w-full' }) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState([]);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onChange = (e) => {
    const value = e.target.value.trim();
    clearTimeout(timer.current);
    if (value.length < 2) { setSuggestions([]); return; }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(value)}`);
        const data = await res.json();
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      } catch { setSuggestions([]); }
    }, 300);
  };

  return (
    <>
      <input
        id={id}
        name={name}
        defaultValue={defaultValue}
        className={className}
        placeholder={placeholder}
        list={listId}
        autoComplete="off"
        onChange={onChange}
      />
      <datalist id={listId}>
        {suggestions.map((s) => <option key={s} value={s} />)}
      </datalist>
    </>
  );
}
