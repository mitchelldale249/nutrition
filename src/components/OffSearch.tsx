import { useCallback, useEffect, useRef, useState } from 'react';
import { fmt } from '../lib/nutrients';
import { hasMacros, isAustralian, lookupBarcode, offName, offNutrients, searchOff, type OffProduct } from '../lib/off';
import { BarcodeScanner, canScan } from './BarcodeScanner';

const looksLikeBarcode = (q: string) => /^\d{8,14}$/.test(q.replace(/\s/g, ''));

/** Search Open Food Facts by name or barcode. Calls onPick with the product chosen. */
export function OffSearch({ initialQuery = '', onPick, onCancel }: {
  initialQuery?: string;
  onPick: (p: OffProduct) => void;
  onCancel?: () => void;
}) {
  const [q, setQ] = useState(initialQuery);
  const [auOnly, setAuOnly] = useState(true);
  const [results, setResults] = useState<OffProduct[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const run = useCallback(async (query: string, australiaOnly: boolean) => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setError('');
    try {
      if (looksLikeBarcode(query)) {
        const p = await lookupBarcode(query, ctl.signal);
        setResults(p ? [p] : []);
      } else {
        const hits = await searchOff(query, { australiaOnly, signal: ctl.signal });
        setResults(hits.sort((a, b) => Number(hasMacros(b)) - Number(hasMacros(a))));
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Open Food Facts could not be reached.');
    } finally {
      if (abort.current === ctl) setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery.trim()) run(initialQuery, true);
    return () => abort.current?.abort();
  }, [initialQuery, run]);

  const onCode = useCallback((code: string) => {
    setScanning(false);
    setQ(code);
    run(code, auOnly);
  }, [auOnly, run]);

  return (
    <div className="off-search">
      <form
        className="picker"
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) run(q, auOnly);
        }}
      >
        <input
          type="search"
          value={q}
          autoFocus
          placeholder='Product name or barcode, e.g. "pbfit" or 9300633…'
          aria-label="Search Open Food Facts"
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn" type="submit" disabled={busy || !q.trim()}>Search</button>
        {canScan && <button type="button" className="btn-ghost" onClick={() => setScanning(true)}>Scan barcode</button>}
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </form>
      <label className="inline-field small">
        <input
          type="checkbox"
          checked={auOnly}
          onChange={(e) => {
            setAuOnly(e.target.checked);
            if (q.trim() && !looksLikeBarcode(q)) run(q, e.target.checked);
          }}
        />
        Australian products only
      </label>

      {scanning && <BarcodeScanner onCode={onCode} onCancel={() => setScanning(false)} />}

      {busy && <p className="muted small" role="status">Searching Open Food Facts…</p>}
      {error && <p role="alert">{error}</p>}
      {results && !busy && (
        <ul className="off-results">
          {results.length === 0 && (
            <li className="muted">
              Nothing found{auOnly && !looksLikeBarcode(q) ? ' in Australian products. Try unticking “Australian products only”' : ''}. You can
              also enter the label by hand.
            </li>
          )}
          {results.map((p) => {
            const n = offNutrients(p.nutriments);
            const ok = hasMacros(p);
            const brand = Array.isArray(p.brands) ? p.brands[0]?.replace(/^[a-z]{2}:/, '') : p.brands;
            return (
              <li key={p.code} className={ok ? '' : 'no-data'}>
                <div>
                  <strong>{offName(p)}</strong>
                  {brand && <span className="muted"> · {brand}</span>}
                  {p.quantity && <span className="muted small"> · {p.quantity}</span>}
                  {!auOnly && isAustralian(p) && <span className="badge">AU</span>}
                  <div className="muted small num">
                    {ok
                      ? `${fmt(n.energy! / 4.184)} kcal · P ${fmt(n.protein!, 1)} · F ${fmt(n.fat!, 1)} · C ${fmt(n.carbs!, 1)} /100 g`
                      : 'No nutrition panel on Open Food Facts'}
                    {p.serving_size ? ` · serve ${p.serving_size}` : ''}
                  </div>
                </div>
                <button type="button" className={ok ? 'btn' : 'btn-ghost'} onClick={() => onPick(p)}>
                  {ok ? 'Use' : 'Use and fill in'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted small">
        Data from <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, entered by volunteers. Check
        it against the label before saving.
      </p>
    </div>
  );
}
