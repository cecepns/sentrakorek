import { useState, useRef } from 'react';
import { Printer, Bluetooth } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from './Modal';
import { formatDateTime, formatRp } from '@/utils/format';
import { printReceiptThermal } from '@/utils/bluetoothPrinter';

export default function ThermalReceiptModal({ isOpen, onClose, transaction }) {
  const [paperSize, setPaperSize] = useState('58');
  const [printingBt, setPrintingBt] = useState(false);
  const receiptRef = useRef(null);

  if (!transaction) return null;

  const handleBluetoothPrint = async () => {
    setPrintingBt(true);
    try {
      const deviceName = await printReceiptThermal({ transaction, paperSize });
      toast.success(`Struk (${paperSize}mm) dicetak ke ${deviceName}`);
    } catch (err) {
      toast.error(err.message || 'Gagal mencetak ke printer Bluetooth');
    } finally {
      setPrintingBt(false);
    }
  };

  const handleBrowserPrint = () => {
    if (!receiptRef.current) return;
    const widthMm = paperSize === '80' ? '80mm' : '58mm';
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { margin: 2mm; size: ${widthMm} auto; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: monospace; font-size: 11px; color: #000; width: ${widthMm}; padding: 2mm; }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .row { display: flex; justify-content: space-between; gap: 6px; margin-bottom: 2px; }
    .divider { border-top: 1px dashed #333; margin: 6px 0; }
    .item { margin-bottom: 5px; }
    .small { font-size: 10px; }
    .total { font-size: 13px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="center">
    <div class="bold" style="font-size:13px;">CAHAYA MULUR BAROKAH</div>
    <div>Distributor & Grosir Korek Api</div>
    <div class="small">${formatDateTime(transaction.created_at || new Date())}</div>
  </div>
  <div class="divider"></div>
  <div class="row"><span>No:</span><span class="bold">${transaction.invoice_number}</span></div>
  ${transaction.store_name ? `<div class="row"><span>Toko:</span><span>${transaction.store_name}</span></div>` : ''}
  <div class="row"><span>Bayar:</span><span>${String(transaction.payment_method === 'custom' ? transaction.payment_custom_label : transaction.payment_method).toUpperCase()}</span></div>
  <div class="divider"></div>
  ${(transaction.items || [])
    .map(
      (item) => `
    <div class="item">
      <div class="bold">${item.product_name}${item.variant ? ` (${item.variant})` : ''}</div>
      <div class="row small">
        <span>${item.qty} ${item.unit} x ${formatRp(item.unit_price)} [${String(item.price_type || '').toUpperCase()}]</span>
        <span>${formatRp(item.subtotal)}</span>
      </div>
      ${
        Number(item.bonus_qty) > 0
          ? `<div class="row small bold"><span>+ Bonus (${item.bonus_note || item.product_name})</span><span>${item.bonus_qty} pcs</span></div>`
          : ''
      }
      ${
        Number(item.discount_amount) > 0
          ? `<div class="row small"><span>Diskon item</span><span>-${formatRp(item.discount_amount)}</span></div>`
          : ''
      }
    </div>`
    )
    .join('')}
  <div class="divider"></div>
  <div class="row"><span>Subtotal</span><span>${formatRp(transaction.subtotal)}</span></div>
  ${Number(transaction.discount_amount) > 0 ? `<div class="row"><span>Diskon Nota</span><span>-${formatRp(transaction.discount_amount)}</span></div>` : ''}
  ${Number(transaction.tax_amount) > 0 ? `<div class="row"><span>Pajak (${transaction.tax_percent}%)</span><span>${formatRp(transaction.tax_amount)}</span></div>` : ''}
  ${Number(transaction.shipping_cost) > 0 ? `<div class="row"><span>Ongkir</span><span>${formatRp(transaction.shipping_cost)}</span></div>` : ''}
  <div class="divider"></div>
  <div class="row total"><span>TOTAL</span><span>${formatRp(transaction.grand_total)}</span></div>
  <div class="row"><span>Dibayar</span><span>${formatRp(transaction.paid_amount)}</span></div>
  <div class="row"><span>Kembali</span><span>${formatRp(transaction.change_amount)}</span></div>
  <div class="divider"></div>
  <div class="center small">Terima kasih atas kepercayaan Anda!</div>
</body>
</html>`);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 150);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Struk Thermal (58mm / 80mm)" size="sm">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 bg-slate-50 rounded-xl px-3.5 py-2 border border-slate-200 text-xs">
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

        <div
          ref={receiptRef}
          style={{ width: paperSize === '80' ? '80mm' : '58mm' }}
          className="bg-white border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-900 space-y-2 mx-auto shadow-xs max-w-full"
        >
          <div className="text-center border-b border-dashed border-slate-300 pb-2">
            <p className="font-bold text-sm">CAHAYA MULUR BAROKAH</p>
            <p>Distributor & Grosir Korek Api</p>
            <p>{formatDateTime(transaction.created_at || new Date())}</p>
          </div>

          <div className="space-y-0.5 border-b border-dashed border-slate-300 pb-2">
            <div className="flex justify-between">
              <span>No:</span>
              <span className="font-semibold">{transaction.invoice_number}</span>
            </div>
            {transaction.store_name && (
              <div className="flex justify-between">
                <span>Toko:</span>
                <span>{transaction.store_name}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Bayar:</span>
              <span className="uppercase">
                {transaction.payment_method === 'custom'
                  ? transaction.payment_custom_label
                  : transaction.payment_method}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2">
            {(transaction.items || []).map((item, idx) => (
              <div key={idx}>
                <div className="font-semibold">
                  {item.product_name} {item.variant ? `(${item.variant})` : ''}
                </div>
                <div className="flex justify-between text-[11px]">
                  <span>
                    {item.qty} {item.unit} x {formatRp(item.unit_price)}{' '}
                    <span className="uppercase">[{item.price_type}]</span>
                  </span>
                  <span>{formatRp(item.subtotal)}</span>
                </div>
                {Number(item.bonus_qty) > 0 && (
                  <div className="flex justify-between text-[10px] text-slate-700 font-semibold">
                    <span>+ Bonus ({item.bonus_note || item.product_name})</span>
                    <span>{item.bonus_qty} pcs</span>
                  </div>
                )}
                {Number(item.discount_amount) > 0 && (
                  <div className="flex justify-between text-[10px] text-slate-600">
                    <span>Diskon item</span>
                    <span>-{formatRp(item.discount_amount)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatRp(transaction.subtotal)}</span>
            </div>
            {Number(transaction.discount_amount) > 0 && (
              <div className="flex justify-between">
                <span>Diskon Nota</span>
                <span>-{formatRp(transaction.discount_amount)}</span>
              </div>
            )}
            {Number(transaction.tax_amount) > 0 && (
              <div className="flex justify-between">
                <span>Pajak ({transaction.tax_percent}%)</span>
                <span>{formatRp(transaction.tax_amount)}</span>
              </div>
            )}
            {Number(transaction.shipping_cost) > 0 && (
              <div className="flex justify-between">
                <span>Ongkir</span>
                <span>{formatRp(transaction.shipping_cost)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm border-t border-dashed border-slate-300 pt-1">
              <span>TOTAL</span>
              <span>{formatRp(transaction.grand_total)}</span>
            </div>
            <div className="flex justify-between">
              <span>Dibayar</span>
              <span>{formatRp(transaction.paid_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Kembali</span>
              <span>{formatRp(transaction.change_amount)}</span>
            </div>
          </div>

          <div className="text-center border-t border-dashed border-slate-300 pt-2 text-[11px]">
            <p>Terima kasih atas kepercayaan Anda!</p>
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
            onClick={handleBrowserPrint}
            className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-2"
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
