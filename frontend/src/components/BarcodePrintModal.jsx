import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { QRCodeSVG } from 'qrcode.react';
import { Printer } from 'lucide-react';
import Modal from './Modal';

export default function BarcodePrintModal({ isOpen, onClose, title, code, subtitle, extraInfo }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (isOpen && code && svgRef.current) {
      try {
        JsBarcode(svgRef.current, code, {
          format: 'CODE128',
          lineColor: '#0f172a',
          width: 2,
          height: 55,
          displayValue: true,
          fontSize: 13,
        });
      } catch {
        // Ignore invalid barcode characters
      }
    }
  }, [isOpen, code]);

  if (!code) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Cetak Barcode - ${title}`} size="sm">
      <div className="space-y-4">
        <div
          id="barcode-label-print"
          className="border-2 border-dashed border-slate-300 rounded-2xl p-6 bg-white flex flex-col items-center text-center space-y-3"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-orange-600">Cahaya Mulur Barokah</p>
            <h4 className="text-base font-bold text-slate-900 mt-0.5">{title}</h4>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>

          <div className="p-2 bg-white rounded-xl border border-slate-100">
            <QRCodeSVG value={code} size={120} />
          </div>

          <svg ref={svgRef} className="max-w-full" />

          {extraInfo && <p className="text-xs text-slate-600 bg-slate-50 px-3 py-1 rounded-full">{extraInfo}</p>}
        </div>

        <p className="text-xs text-slate-500 text-center">
          Tempelkan kartu barcode ini di toko atau produk agar mudah di-scan saat kunjungan / kasir.
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-medium hover:bg-orange-700 inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" /> Cetak Label
          </button>
        </div>
      </div>
    </Modal>
  );
}
