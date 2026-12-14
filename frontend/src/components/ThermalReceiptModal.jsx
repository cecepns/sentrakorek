import { Printer } from 'lucide-react';
import Modal from './Modal';
import { formatDateTime, formatRp } from '@/utils/format';

export default function ThermalReceiptModal({ isOpen, onClose, transaction }) {
  if (!transaction) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Struk Thermal (58mm / 80mm)" size="sm">
      <div className="space-y-4">
        <div
          id="thermal-receipt-print"
          className="bg-white border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-900 space-y-2 max-w-[300px] mx-auto shadow-xs"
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
            className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 inline-flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" /> Cetak Struk
          </button>
        </div>
      </div>
    </Modal>
  );
}
