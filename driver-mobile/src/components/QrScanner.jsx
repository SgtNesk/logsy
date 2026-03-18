import { useEffect, useRef, useState } from 'react';

/**
 * QrScanner — component that uses the real camera via html5-qrcode.
 * Shows a live viewfinder; on decode fires `onResult(text)`.
 * Falls back to manual text input if camera is not available.
 *
 * Props:
 *   onResult(text)  — called with the decoded string
 *   onClose()       — close the scanner overlay
 *   title           — overlay title (default 'Scansiona QR')
 *   subtitle        — overlay subtitle text
 *   placeholder     — manual input placeholder
 *   accentColor     — Tailwind bg class for the CTA (default 'bg-primary')
 */
export default function QrScanner({
  onResult,
  onClose,
  title = 'Scansiona QR',
  subtitle = 'Inquadra il codice QR oppure inserisci il codice manualmente',
  placeholder = 'Codice...',
  accentColor = 'bg-primary',
}) {
  const [manualMode, setManualMode] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [cameraError, setCameraError] = useState('');
  const scannerRef = useRef(null);
  const html5QrRef = useRef(null);
  const inputRef = useRef(null);
  // Stable ref for onResult to avoid re-triggering the camera useEffect
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(() => {
    if (manualMode) return;

    let scanner = null;
    let stopped = false;

    const startCamera = async () => {
      try {
        // Verifica supporto camera del browser
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Il browser non supporta l\'accesso alla fotocamera. Usa HTTPS.');
        }

        // Richiedi esplicitamente il permesso camera prima di html5-qrcode
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        // Rilascia lo stream — html5-qrcode ne creerà uno proprio
        stream.getTracks().forEach(track => track.stop());

        // Lazy import — html5-qrcode is ESM-friendly via dynamic import
        const { Html5Qrcode } = await import('html5-qrcode');

        if (stopped) return;

        scanner = new Html5Qrcode('qr-reader');
        html5QrRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            // Fire once then stop
            scanner.stop().catch(() => {});
            onResultRef.current(decodedText);
          },
          () => {} // ignore scan failures (no QR yet)
        );
      } catch (err) {
        console.warn('[QrScanner] Camera error:', err);
        let msg = err?.message || 'Impossibile accedere alla fotocamera';
        if (err?.name === 'NotAllowedError') {
          msg = 'Permesso fotocamera negato. Controlla le impostazioni del browser.';
        } else if (err?.name === 'NotFoundError') {
          msg = 'Nessuna fotocamera trovata sul dispositivo.';
        } else if (err?.name === 'NotReadableError') {
          msg = 'Fotocamera in uso da un\'altra app.';
        } else if (window.location.protocol === 'http:' && window.location.hostname !== 'localhost') {
          msg = 'La fotocamera richiede HTTPS. Accedi tramite il dominio sicuro.';
        }
        setCameraError(msg);
        setManualMode(true);
      }
    };

    startCamera();

    return () => {
      stopped = true;
      if (html5QrRef.current) {
        html5QrRef.current.stop().catch(() => {});
        html5QrRef.current.clear().catch(() => {});
        html5QrRef.current = null;
      }
    };
  }, [manualMode]);

  // Focus manual input
  useEffect(() => {
    if (manualMode && inputRef.current) {
      inputRef.current.focus();
    }
  }, [manualMode]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const code = manualInput.trim().toUpperCase();
    if (code) onResult(code);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center px-6 animate-fade-in">
      {/* Title */}
      <p className="text-white text-xl font-bold mb-1">{title}</p>
      <p className="text-slate-400 text-sm text-center mb-5">{subtitle}</p>

      {!manualMode ? (
        <>
          {/* Camera viewfinder */}
          <div
            id="qr-reader"
            ref={scannerRef}
            className="w-full max-w-[320px] rounded-2xl overflow-hidden bg-black"
            style={{ minHeight: 280 }}
          />

          {/* Fallback to manual */}
          <button
            onClick={() => setManualMode(true)}
            className="mt-4 text-slate-300 underline text-sm"
          >
            Inserisci codice manualmente
          </button>
        </>
      ) : (
        <>
          {cameraError && (
            <p className="text-amber-400 text-xs text-center mb-3">⚠️ {cameraError}</p>
          )}
          <form onSubmit={handleManualSubmit} className="w-full max-w-sm flex flex-col gap-3">
            <input
              ref={inputRef}
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value.toUpperCase())}
              placeholder={placeholder}
              autoFocus
              className="w-full bg-white border-2 border-primary text-slate-900 placeholder-slate-400 rounded-2xl px-4 py-4 text-center font-mono text-2xl tracking-widest focus:outline-none"
            />
            <button
              type="submit"
              disabled={!manualInput.trim()}
              className={`w-full py-4 ${accentColor} rounded-2xl text-white font-bold text-lg disabled:opacity-40`}
            >
              Conferma
            </button>
          </form>

          {/* Back to camera */}
          <button
            onClick={() => { setManualMode(false); setCameraError(''); }}
            className="mt-3 text-slate-300 underline text-sm"
          >
            Riprova con fotocamera
          </button>
        </>
      )}

      {/* Close */}
      <button
        onClick={onClose}
        className="mt-4 text-slate-400 underline text-sm"
      >
        Annulla
      </button>
    </div>
  );
}
