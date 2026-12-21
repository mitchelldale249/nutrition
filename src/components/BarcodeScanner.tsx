import { useEffect, useRef, useState } from 'react';

interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike { detect(source: HTMLVideoElement): Promise<DetectedBarcode[]> }
type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike;

const Detector = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;

/** Chrome on Android has a built-in barcode reader; most desktop browsers don't. */
export const canScan = !!Detector && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/** Camera view that calls onCode with the first barcode it sees. */
export function BarcodeScanner({ onCode, onCancel }: { onCode: (code: string) => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const cb = useRef(onCode);
  cb.current = onCode;

  useEffect(() => {
    if (!Detector) return;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let done = false;
    const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (done || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (done || !video.current) return;
          try {
            const [hit] = await detector.detect(video.current);
            if (hit?.rawValue) {
              done = true;
              cb.current(hit.rawValue);
              return;
            }
          } catch {
            /* frame not ready yet */
          }
          timer = window.setTimeout(tick, 250);
        };
        tick();
      } catch {
        setError('The camera could not be opened. Check the browser’s camera permission, or type the barcode instead.');
      }
    })();
    return () => {
      done = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="scanner">
      {error ? <p role="alert">{error}</p> : <video ref={video} muted playsInline aria-label="Camera view for barcode scanning" />}
      <p className="muted small">Hold the barcode inside the frame.</p>
      <button type="button" className="btn-ghost" onClick={onCancel}>Stop scanning</button>
    </div>
  );
}
