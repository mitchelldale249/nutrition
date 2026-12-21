import { useRef, useState } from 'react';
import { getFood, inferForCustom, suggestGenerics, type NutrientKey } from '../lib/afcd';
import { BASIS_LABEL, looksLikePoorMatch } from '../lib/infer';
import { FoodPicker } from './FoodPicker';
import { EXTRA_FIELDS, LABEL_FIELDS, fromApp, toApp, type LabelField } from '../lib/label';
import { getApiKey, readLabel } from '../lib/labelReader';
import { DEF_BY_KEY, fmt } from '../lib/nutrients';
import { uid } from '../lib/store';
import type { CustomFood } from '../lib/types';

export function blankFood(): CustomFood {
  return { id: uid('food'), name: '', source: 'custom', n: {}, addedAt: new Date().toISOString() };
}

const ALL_FIELDS = [...LABEL_FIELDS, ...EXTRA_FIELDS];
const round = (v: number) => String(Math.round(v * 1000) / 1000);

/** Per-100 g values (label units) as editable strings. */
function toText(food: CustomFood): Partial<Record<NutrientKey, string>> {
  const t: Partial<Record<NutrientKey, string>> = {};
  for (const f of ALL_FIELDS) {
    const v = food.n[f.key];
    if (v != null) t[f.key] = round(fromApp(f, v));
  }
  return t;
}

/** Review and edit a branded or hand-entered food. Values can be typed per 100 g or per serve. */
export function CustomFoodForm({ initial, onSave, onCancel, saveLabel = 'Save food' }: {
  initial: CustomFood;
  onSave: (food: CustomFood) => void;
  onCancel: () => void;
  saveLabel?: string;
}) {
  const [food, setFood] = useState(initial);
  const [text, setText] = useState(() => toText(initial));
  const [basis, setBasis] = useState<'100' | 'serve'>('100');
  const [more, setMore] = useState(() => [...LABEL_FIELDS.filter((f) => !f.core), ...EXTRA_FIELDS].some((f) => initial.n[f.key] != null));
  const [unsure, setUnsure] = useState<NutrientKey[]>([]);
  const [reading, setReading] = useState('');
  const [readNote, setReadNote] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [error, setError] = useState('');
  const photo = useRef<HTMLInputElement>(null);

  const serve = food.servingG && food.servingG > 0 ? food.servingG : undefined;
  const perServe = basis === 'serve' && !!serve;
  const shown = (k: NutrientKey) => {
    const s = text[k];
    if (s == null || s === '' || !perServe) return s ?? '';
    return round((Number(s) * serve!) / 100);
  };
  const setValue = (k: NutrientKey, s: string) => {
    setUnsure((u) => u.filter((x) => x !== k));
    if (s === '') return setText((t) => ({ ...t, [k]: '' }));
    const v = Number(s);
    if (!Number.isFinite(v) || v < 0) return;
    // Keep what was typed when entering per 100 g, so "0." can be typed.
    setText((t) => ({ ...t, [k]: perServe ? round((v * 100) / serve!) : s }));
  };

  const fromPhoto = async (file: File) => {
    setError('');
    setReadNote('');
    setReading('Starting…');
    try {
      const r = await readLabel(file, setReading);
      const t: Partial<Record<NutrientKey, string>> = { ...text };
      for (const [k, v] of Object.entries(r.per100) as [NutrientKey, number][]) t[k] = round(v);
      setText(t);
      setUnsure(r.unsure);
      setOcrText(r.text ?? '');
      setFood((f) => ({
        ...f,
        name: f.name || r.name || '',
        brand: f.brand || r.brand,
        servingG: r.servingG ?? f.servingG,
      }));
      setBasis('100');
      if ([...LABEL_FIELDS.filter((x) => !x.core), ...EXTRA_FIELDS].some((x) => r.per100[x.key] != null)) setMore(true);
      const count = Object.keys(r.per100).length;
      setReadNote(
        count === 0
          ? 'No values could be read from that photo. Try a sharper, straight-on photo of just the panel, or type the values in.'
          : `${count} values read ${r.method === 'claude' ? 'by Claude' : 'with on-device text recognition'}. Check them against the label${r.unsure.length ? ', especially the highlighted ones' : ''}.`,
      );
    } catch (e) {
      setError((e as Error).message || 'That photo could not be read.');
    } finally {
      setReading('');
    }
  };

  const collect = () => {
    const n: Partial<Record<NutrientKey, number>> = {};
    for (const f of ALL_FIELDS) {
      const s = text[f.key];
      if (s != null && s !== '' && Number.isFinite(Number(s))) n[f.key] = toApp(f, Number(s));
    }
    return n;
  };
  const current = { ...food, n: collect() };
  const inferred = inferForCustom(current);
  const generic = food.generic ? getFood(food.generic) : undefined;
  const poorMatch = generic && current.n.protein != null && current.n.fat != null && current.n.carbs != null && looksLikePoorMatch(current.n, generic.n);
  const suggestions = !food.generic && food.name.trim() ? suggestGenerics(food.name, food.brand, current.n) : [];
  const [pickingGeneric, setPickingGeneric] = useState(false);

  const save = () => {
    if (!food.name.trim()) return setError('Give the food a name.');
    const n = collect();
    if (n.energy == null) return setError('Energy is needed. It’s the first line of every nutrition panel.');
    onSave({ ...food, name: food.name.trim(), brand: food.brand?.trim() || undefined, n });
  };

  /** Show what the generic would fill in, in the field's own units and basis. */
  const placeholderFor = (f: LabelField) => {
    const inf = inferred[f.key];
    if (!inf) return undefined;
    const v = fromApp(f, inf.value) * (perServe ? serve! / 100 : 1);
    return `≈ ${fmt(v, v < 1 ? 2 : v < 10 ? 1 : 0)}`;
  };

  const field = (f: LabelField) => (
    <label key={f.key} className={`label-field${unsure.includes(f.key) ? ' unsure' : ''}`}>
      <span>{f.label}</span>
      <span className="label-input">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={shown(f.key)}
          placeholder={placeholderFor(f)}
          onChange={(e) => setValue(f.key, e.target.value)}
          aria-label={`${f.label} ${perServe ? 'per serve' : 'per 100 g'} (${f.unit})`}
        />
        <span className="muted small">{f.unit}</span>
      </span>
    </label>
  );

  const kj = text.energy ? Number(text.energy) : undefined;

  return (
    <div className="card food-form">
      <div className="food-form-head">
        <label className="label-field wide">
          <span>Name</span>
          <input value={food.name} onChange={(e) => setFood({ ...food, name: e.target.value })} placeholder="e.g. PBfit peanut butter powder" />
        </label>
        <label className="label-field">
          <span>Brand</span>
          <input value={food.brand ?? ''} onChange={(e) => setFood({ ...food, brand: e.target.value })} />
        </label>
        <label className="label-field">
          <span>Serving size</span>
          <span className="label-input">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={food.servingG ?? ''}
              onChange={(e) => setFood({ ...food, servingG: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })}
            />
            <span className="muted small">g</span>
          </span>
        </label>
      </div>

      <div className="actions">
        <button type="button" className="btn-ghost" disabled={!!reading} onClick={() => photo.current?.click()}>
          {reading ? 'Reading…' : 'Fill from a photo of the label'}
        </button>
        <input
          ref={photo}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) fromPhoto(file);
            e.target.value = '';
          }}
        />
        <span className="muted small">{getApiKey() ? 'Read by Claude, with your API key.' : 'Read on this device. Add an API key under Goals & data for better accuracy.'}</span>
      </div>
      {reading && <p className="muted small" role="status">{reading}</p>}
      {readNote && <p className="small" role="status">{readNote}</p>}
      {ocrText && (
        <details className="small">
          <summary>Text read from the photo</summary>
          <pre className="ocr-text">{ocrText}</pre>
        </details>
      )}

      <div className="section-head">
        <h3>Nutrition information</h3>
        <div className="seg" role="tablist" aria-label="Values are">
          <button role="tab" type="button" aria-selected={basis === '100'} className={basis === '100' ? 'on' : ''} onClick={() => setBasis('100')}>Per 100 g</button>
          <button
            role="tab"
            type="button"
            aria-selected={basis === 'serve'}
            className={basis === 'serve' ? 'on' : ''}
            disabled={!serve}
            title={serve ? undefined : 'Enter the serving size first'}
            onClick={() => setBasis('serve')}
          >
            Per serve{serve ? ` (${fmt(serve, serve % 1 ? 1 : 0)} g)` : ''}
          </button>
        </div>
      </div>
      <p className="muted small">Leave anything the label doesn’t list blank. Blank means unknown, not zero.</p>
      <div className="label-grid">
        {LABEL_FIELDS.filter((f) => f.core).map(field)}
      </div>
      {kj != null && kj > 0 && <p className="muted small num">≈ {fmt((perServe ? (kj * serve!) / 100 : kj) / 4.184)} kcal {perServe ? 'per serve' : 'per 100 g'}</p>}
      <button type="button" className="link-btn small" onClick={() => setMore(!more)} aria-expanded={more}>
        {more ? 'Hide other nutrients' : 'More nutrients (vitamins, minerals, fatty acids)'}
      </button>
      {more && <div className="label-grid">{[...LABEL_FIELDS.filter((f) => !f.core), ...EXTRA_FIELDS].map(field)}</div>}

      <section className="generic-box">
        <h3>Generic equivalent</h3>
        <p className="muted small">
          Fills nutrients the label doesn’t list from a similar AFCD food. Fat-soluble vitamins and fatty acids are scaled by fat, sugars
          and starch by carbohydrate, and minerals and other vitamins by protein + fat + carbs. Label values are never changed. Filled
          values show greyed in the empty boxes above and are marked † on the dashboard.
        </p>
        {generic && !pickingGeneric && (
          <>
            <div className="actions">
              <strong>{generic.name}</strong>
              <button type="button" className="btn-ghost small" onClick={() => setPickingGeneric(true)}>Change</button>
              <button type="button" className="btn-ghost small" onClick={() => setFood({ ...food, generic: undefined })}>Remove</button>
            </div>
            {poorMatch && (
              <p className="small form-warning">
                Its protein + fat + carbs differ from this product’s by more than double, so it may not be a close match.
              </p>
            )}
            <details className="small">
              <summary>{Object.keys(inferred).length} nutrients filled in</summary>
              <table className="inferred-table">
                <tbody>
                  {(Object.entries(inferred) as [NutrientKey, NonNullable<(typeof inferred)[NutrientKey]>][]).map(([k, inf]) => {
                    const d = DEF_BY_KEY[k];
                    return (
                      <tr key={k}>
                        <td>{d?.label ?? k}</td>
                        <td className="num">{fmt(inf.value, d?.decimals ?? 1)} {d?.unit}</td>
                        <td className="muted">×{inf.ratio.toFixed(2)} {BASIS_LABEL[inf.basis]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="muted">Per 100 g. Fortified products (cereals, plant milks, some protein powders) will have more of the added nutrients.</p>
            </details>
          </>
        )}
        {(!generic || pickingGeneric) && (
          <>
            {suggestions.length > 0 && !pickingGeneric && (
              <div className="actions small">
                <span className="muted">Suggestions:</span>
                {suggestions.map((g) => (
                  <button key={g.id} type="button" className="btn-ghost small" onClick={() => setFood({ ...food, generic: g.id })}>{g.name}</button>
                ))}
              </div>
            )}
            <FoodPicker
              afcdOnly
              autoFocus={pickingGeneric}
              placeholder='Search the AFCD for a generic equivalent, e.g. "yoghurt greek"'
              onPick={(g) => { setFood({ ...food, generic: g.id }); setPickingGeneric(false); }}
              onCancel={pickingGeneric ? () => setPickingGeneric(false) : undefined}
            />
          </>
        )}
      </section>

      <label className="label-field wide">
        <span>Notes</span>
        <input value={food.notes ?? ''} onChange={(e) => setFood({ ...food, notes: e.target.value })} placeholder="e.g. Coles, 500 g tub" />
      </label>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="actions">
        <button type="button" className="btn" onClick={save}>{saveLabel}</button>
        <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
