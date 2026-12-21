import { useEffect, useId, useRef, useState } from 'react';
import { getFood, searchFoods, type Food } from '../lib/afcd';
import { fmt } from '../lib/nutrients';
import { offToCustom } from '../lib/off';
import { saveCustomFood, useAppState } from '../lib/store';
import type { CustomFood } from '../lib/types';
import { CustomFoodForm, blankFood } from './CustomFoodForm';
import { OffSearch } from './OffSearch';

/**
 * Search box over your own foods and every AFCD food. From here you can also find a branded product
 * on Open Food Facts or enter a label, which saves it to My foods. Calls onPick with the chosen food.
 */
export function FoodPicker({ onPick, onCancel, autoFocus = true, afcdOnly = false, placeholder = 'Search your foods and the AFCD, e.g. "oats rolled"' }: {
  onPick: (food: Food) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  /** Search only the AFCD, with no options to add a branded food (used to pick a generic equivalent). */
  afcdOnly?: boolean;
  placeholder?: string;
}) {
  const { customFoods } = useAppState();
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<'search' | 'off' | { draft: CustomFood }>('search');
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const listId = useId();
  const results = searchFoods(q, 40, { afcdOnly });

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  useEffect(() => setActive(0), [q]);

  const pick = (f: Food) => {
    onPick(f);
    setQ('');
  };

  if (mode === 'off') {
    return (
      <div className="card">
        <OffSearch
          initialQuery={q}
          onPick={(p) => {
            const draft = offToCustom(p);
            setMode({ draft: customFoods.find((f) => f.id === draft.id) ?? draft });
          }}
          onCancel={() => setMode('search')}
        />
      </div>
    );
  }
  if (mode !== 'search') {
    return (
      <CustomFoodForm
        initial={mode.draft}
        saveLabel="Save and add"
        onSave={(c) => {
          saveCustomFood(c);
          const food = getFood(c.id);
          if (food) pick(food);
          setMode('search');
        }}
        onCancel={() => setMode('search')}
      />
    );
  }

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
          {results.length === 0 && <li className="muted picker-empty">Nothing in {afcdOnly ? 'the AFCD' : 'your foods or the AFCD'} matches “{q}”.</li>}
          {results.map((f, i) => (
            <li
              key={f.id}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(f); }}
            >
              <span>{f.name}{f.source !== 'afcd' && <span className="badge">My food</span>}</span>
              <span className="muted small num">
                {fmt((f.n.energy ?? 0) / 4.184)} kcal · P {fmt(f.n.protein ?? 0, 1)} · F {fmt(f.n.fat ?? 0, 1)} · C {fmt(f.n.carbs ?? 0, 1)} /100 g
              </span>
            </li>
          ))}
          {!afcdOnly && <li className="picker-more" role="presentation">
            <button type="button" className="link-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setMode('off')}>
              Search Open Food Facts for “{q}”
            </button>
            <button
              type="button"
              className="link-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setMode({ draft: { ...blankFood(), name: q } })}
            >
              Enter a label
            </button>
          </li>}
        </ul>
      )}
    </div>
  );
}
