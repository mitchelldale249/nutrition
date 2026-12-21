import { useEffect, useId, useRef, useState } from 'react';
import { searchFoods, type Food } from '../lib/afcd';
import { fmt } from '../lib/nutrients';

/** Search box over every AFCD food. Calls onPick with the chosen food. */
export function FoodPicker({ onPick, onCancel, autoFocus = true, placeholder = 'Search the AFCD, e.g. "oats rolled"' }: {
  onPick: (food: Food) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = searchFoods(q);

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  useEffect(() => setActive(0), [q]);

  const pick = (f: Food) => {
    onPick(f);
    setQ('');
  };

  return (
    <div className="picker">
      <input
        ref={ref}
        type="search"
        value={q}
        placeholder={placeholder}
        onChange={(e) => setQ(e.target.value)}
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-label="Search foods"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && results[active]) { e.preventDefault(); pick(results[active]); }
          if (e.key === 'Escape') onCancel?.();
        }}
      />
      {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      {q && (
        <ul className="picker-list" id={listId} role="listbox">
          {results.length === 0 && <li className="muted picker-empty">No AFCD foods match “{q}”.</li>}
          {results.map((f, i) => (
            <li
              key={f.id}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(f); }}
            >
              <span>{f.name}</span>
              <span className="muted small num">
                {fmt((f.n.energy ?? 0) / 4.184)} kcal · P {fmt(f.n.protein ?? 0, 1)} · F {fmt(f.n.fat ?? 0, 1)} · C {fmt(f.n.carbs ?? 0, 1)} /100 g
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
