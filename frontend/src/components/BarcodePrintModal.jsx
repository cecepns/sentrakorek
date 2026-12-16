import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, Bluetooth } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from './Modal';
import { printBarcodeThermal, getConnectedPrinterName } from '@/utils/bluetoothPrinter';

export default function BarcodePrintModal({ isOpen, onClose, title, code, subtitle, extraInfo }) {
  const svgRef = useRef(null);
  const [copies, setCopies] = useState(1);
  const [paperSize, setPaperSize] = useState('58');
  const [printingBt, setPrintingBt] = useState(false);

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

  const handleBluetoothPrint = async () => {
    setPrintingBt(true);
    try {
      const deviceName = await printBarcodeThermal({ title, code, subtitle, extraInfo, copies, paperSize });
      toast.success(`Berhasil mencetak ${copies}x label (${paperSize}mm) ke ${deviceName}`);
    } catch (err) {
      toast.error(err.message || 'Gagal mencetak ke printer Bluetooth');
    } finally {
      setPrintingBt(false);
    }
  };

  const connectedPrinter = getConnectedPrinterName();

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

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200 text-xs">
            <span className="font-medium text-slate-700">Ukuran Kertas Thermal</span>
            <div className="flex items-center gap-1.5">
              {['58', '80'].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPaperSize(sz)}
                  className={`px-3 py-1 rounded-lg font-semibold border transition-colors ${
                    paperSize === sz
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sz}mm
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-xl px-3.5 py-2.5 border border-slate-200 text-xs">
            <span className="font-medium text-slate-700">
              Jumlah Cetak Thermal {connectedPrinter ? `(${connectedPrinter})` : ''}
            </span>
            <input
              type="number"
              min="1"
              max="20"
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))}
              className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-center font-bold bg-white"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={handleBluetoothPrint}
            disabled={printingBt}
            className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <Bluetooth className="w-4 h-4" />
            {printingBt ? 'Mencetak...' : 'Printer Bluetooth'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 px-3 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" /> Cetak Browser
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Tutup
        </button>
      </div>
    </Modal>
  );
}
