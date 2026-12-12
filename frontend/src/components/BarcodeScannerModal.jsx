import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, Keyboard, RefreshCw, Image as ImageIcon, SwitchCamera } from 'lucide-react';
import Modal from './Modal';

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
];

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
  title = 'Scan Barcode / QR',
  placeholder = 'Scan dengan scanner Bluetooth atau ketik kode barcode...',
}) {
  const [manualCode, setManualCode] = useState('');
  const [useCamera, setUseCamera] = useState(true);
  const [cameraError, setCameraError] = useState('');
  const [starting, setStarting] = useState(false);
  const [cameras, setCameras] = useState([]);
  const [cameraIndex, setCameraIndex] = useState(0);

  const qrRef = useRef(null);
  const fileInputRef = useRef(null);
  const handledRef = useRef(false);
  const onScanRef = useRef(onScanSuccess);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onScanRef.current = onScanSuccess;
    onCloseRef.current = onClose;
  }, [onScanSuccess, onClose]);

  const stopCamera = async () => {
    if (qrRef.current) {
      try {
        if (qrRef.current.isScanning) {
          await qrRef.current.stop();
        }
        qrRef.current.clear();
      } catch {
        // ignore cleanup error
      }
      qrRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen || !useCamera) {
      stopCamera();
      return;
    }

    handledRef.current = false;
    let active = true;

    const startCamera = async () => {
      setStarting(true);
      setCameraError('');
      await new Promise((r) => setTimeout(r, 180));
      if (!active) return;

      const el = document.getElementById('qr-reader-container');
      if (!el) return;

      try {
        await stopCamera();

        let cameraConfig = { facingMode: 'environment' };
        try {
          const devices = await Html5Qrcode.getCameras();
          if (devices && devices.length > 0) {
            setCameras(devices);
            const backIdx = devices.findIndex((d) => /back|rear|environment|belakang/i.test(d.label));
            const chosenIdx = cameraIndex < devices.length ? (cameraIndex === 0 && backIdx >= 0 ? backIdx : cameraIndex) : 0;
            cameraConfig = devices[chosenIdx].id;
          }
        } catch {
          // fallback to facingMode constraint
        }

        const html5Qr = new Html5Qrcode('qr-reader-container', {
          formatsToSupport: SUPPORTED_FORMATS,
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          verbose: false,
        });
        qrRef.current = html5Qr;

        await html5Qr.start(
          cameraConfig,
          {
            fps: 15,
            qrbox: (viewWidth, viewHeight) => ({
              width: Math.max(200, Math.min(320, Math.floor(viewWidth * 0.85))),
              height: Math.max(120, Math.min(200, Math.floor(viewHeight * 0.55))),
            }),
          },
          async (decodedText) => {
            if (handledRef.current) return;
            handledRef.current = true;
            await stopCamera();
            onScanRef.current(decodedText.trim());
            onCloseRef.current();
          },
          () => {}
        );
      } catch (err) {
        if (active) {
          setCameraError(
            err?.message?.includes('Permission') || err?.name === 'NotAllowedError'
              ? 'Izin kamera ditolak. Aktifkan izin kamera di browser atau gunakan Scanner Bluetooth / Input Manual.'
              : 'Kamera tidak dapat diakses. Pastikan memakai HTTPS / izinkan kamera, atau gunakan Input Manual / Upload Gambar.'
          );
        }
      } finally {
        if (active) setStarting(false);
      }
    };

    startCamera();

    return () => {
      active = false;
      stopCamera();
    };
  }, [isOpen, useCamera, cameraIndex]);

  const handleFileScan = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const html5Qr =
        qrRef.current ||
        new Html5Qrcode('qr-reader-file-tmp', {
          formatsToSupport: SUPPORTED_FORMATS,
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          verbose: false,
        });
      const result = await html5Qr.scanFile(file, true);
      onScanRef.current(result.trim());
      onCloseRef.current();
    } catch {
      setCameraError('Barcode tidak terbaca dari gambar tersebut.');
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onScanRef.current(manualCode.trim());
    setManualCode('');
    onCloseRef.current();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      <div className="space-y-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setUseCamera(true)}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 border transition-colors ${
              useCamera ? 'bg-orange-50 border-orange-500 text-orange-700' : 'border-slate-200 text-slate-600'
            }`}
          >
            <Camera className="w-4 h-4" /> Kamera HP / Webcam
          </button>
          <button
            type="button"
            onClick={() => setUseCamera(false)}
            className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 border transition-colors ${
              !useCamera ? 'bg-orange-50 border-orange-500 text-orange-700' : 'border-slate-200 text-slate-600'
            }`}
          >
            <Keyboard className="w-4 h-4" /> Scanner Bluetooth / Manual
          </button>
        </div>

        {useCamera && (
          <div className="space-y-2">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[240px] flex items-center justify-center">
              <div id="qr-reader-container" className="w-full" />
              {starting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/80 text-white text-xs gap-2">
                  <RefreshCw className="w-5 h-5 animate-spin text-orange-500" />
                  <span>Membuka kamera...</span>
                </div>
              )}
              {cameraError && !starting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/95 text-center p-5 gap-3">
                  <p className="text-xs text-slate-200 leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium"
                  >
                    <ImageIcon className="w-4 h-4" /> Pilih Gambar Barcode
                  </button>
                </div>
              )}
              {cameras.length > 1 && !starting && !cameraError && (
                <button
                  type="button"
                  onClick={() => setCameraIndex((prev) => (prev + 1) % cameras.length)}
                  className="absolute top-3 right-3 z-10 p-2 rounded-xl bg-slate-900/70 text-white hover:bg-slate-900"
                  title="Ganti Kamera"
                >
                  <SwitchCamera className="w-4 h-4" />
                </button>
              )}
            </div>
            <div id="qr-reader-file-tmp" className="hidden" />
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileScan} className="hidden" />
          </div>
        )}

        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="block text-xs font-medium text-slate-600">
            Input Manual / Scanner Bluetooth (otomatis tekan Enter)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder={placeholder}
              className="flex-1 px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-orange-600 text-white rounded-xl text-sm font-medium hover:bg-orange-700"
            >
              Proses
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
