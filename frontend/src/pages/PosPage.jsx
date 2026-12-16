import { useEffect, useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  QrCode,
  Barcode,
  Store,
  Trash2,
  Plus,
  Minus,
  ShoppingCart,
  CheckCircle2,
  Search,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { calculateTierPrice, calculateUnitPrice, formatRp, getUnitOptions } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import BarcodeScannerModal from '@/components/BarcodeScannerModal';
import ThermalReceiptModal from '@/components/ThermalReceiptModal';
import { AsyncApiSelect, SelectInput } from '@/components/SelectInput';

const PRICE_MODE_OPTIONS = [
  { value: 'auto', label: 'Auto (Ecer/Grosir)' },
  { value: 'ecer', label: 'Paksa Ecer' },
  { value: 'grosir', label: 'Paksa Grosir' },
];

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'fixed', label: 'Rp' },
  { value: 'percent', label: '%' },
];

const PAYMENT_METHOD_OPTIONS = [
  { value: 'tunai', label: 'Tunai' },
  { value: 'transfer', label: 'Transfer Bank' },
  { value: 'qris', label: 'QRIS' },
  { value: 'piutang', label: 'Piutang / Tempo' },
  { value: 'custom', label: 'Custom' },
];

export default function PosPage() {
  const location = useLocation();
  const incomingOrder = location.state?.order || null;

  const [selectedStore, setSelectedStore] = useState(null);
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const debouncedSearch = useDebounce(productSearch, 300);

  const [cart, setCart] = useState([]);
  const [orderId, setOrderId] = useState(null);

  // Modals
  const [scanStoreOpen, setScanStoreOpen] = useState(false);
  const [scanProductOpen, setScanProductOpen] = useState(false);
  const [receiptTx, setReceiptTx] = useState(null);

  // Billing & Payment
  const [discountType, setDiscountType] = useState('fixed');
  const [discountValue, setDiscountValue] = useState(0);
  const [taxPercent, setTaxPercent] = useState(0);
  const [shippingCost, setShippingCost] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('tunai');
  const [customPaymentLabel, setCustomPaymentLabel] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    request({
      url: API_ENDPOINTS.PRODUCTS.LIST,
      params: { limit: 50, search: debouncedSearch },
      showErrorToast: false,
    })
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, [debouncedSearch]);

  // Load incoming store order if navigated from Orders page
  useEffect(() => {
    if (!incomingOrder) return;
    setOrderId(incomingOrder.id);
    if (incomingOrder.store_id) {
      setSelectedStore({
        id: incomingOrder.store_id,
        name: incomingOrder.store_name,
        store_code: incomingOrder.store_code,
      });
    }
    setShippingCost(Number(incomingOrder.shipping_cost || 0));
    setNotes(incomingOrder.notes || `Pengiriman Order ${incomingOrder.order_number}`);
    const mapped = (incomingOrder.items || []).map((it) => ({
      product_id: it.product_id,
      product_name: it.product_name,
      unit: it.unit || 'pcs',
      unit_multiplier: 1,
      variant: it.variant || '',
      serial_number: '',
      qty: Number(it.qty),
      bonus_qty: Number(it.bonus_qty || 0),
      bonus_product_id: it.bonus_product_id || null,
      bonus_note: it.bonus_note || '',
      price_mode: it.price_type || 'auto',
      price_type: it.price_type || 'ecer',
      unit_price: Number(it.unit_price),
      retail_price: Number(it.unit_price),
      wholesale_tiers: [],
      multi_units: [],
      variants: [],
      has_serial_number: false,
      discount_type: 'fixed',
      discount_value: Number(it.discount_amount || 0),
    }));
    setCart(mapped);
  }, [incomingOrder]);

  const handleScanStore = async (barcode) => {
    try {
      const res = await request({ url: API_ENDPOINTS.STORES.BY_BARCODE(barcode) });
      const store = res.data;
      setSelectedStore(store);
      await request({ method: 'POST', url: API_ENDPOINTS.STORES.VISIT(store.id), showErrorToast: false });
      toast.success(`Kunjungan ke ${store.name} (${store.store_code}) tercatat!`);
    } catch {
      // handled
    }
  };

  const addProductToCart = (product) => {
    setCart((prev) => {
      const existingIdx = prev.findIndex((i) => i.product_id === product.id && i.unit === product.unit);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const item = updated[existingIdx];
        const newQty = item.qty + 1;
        const { priceType, unitPrice } = calculateTierPrice(product, newQty, item.price_mode);
        updated[existingIdx] = { ...item, qty: newQty, price_type: priceType, unit_price: unitPrice };
        return updated;
      }
      const { priceType, unitPrice } = calculateTierPrice(product, 1, 'auto');
      return [
        ...prev,
        {
          product_id: product.id,
          product_name: product.name,
          unit: product.unit || 'pcs',
          unit_multiplier: 1,
          variant: product.variants?.[0] || '',
          serial_number: '',
          qty: 1,
          bonus_qty: 0,
          bonus_product_id: null,
          bonus_note: '',
          price_mode: 'auto',
          price_type: priceType,
          unit_price: unitPrice,
          retail_price: Number(product.retail_price),
          wholesale_tiers: product.wholesale_tiers || [],
          multi_units: product.multi_units || [],
          variants: product.variants || [],
          has_serial_number: !!product.has_serial_number,
          discount_type: 'fixed',
          discount_value: 0,
        },
      ];
    });
    toast.success(`${product.name} ditambahkan`);
  };

  const handleScanProduct = async (barcode) => {
    try {
      const res = await request({ url: API_ENDPOINTS.PRODUCTS.BY_BARCODE(barcode) });
      addProductToCart(res.data);
    } catch {
      // handled
    }
  };

  const updateCartItem = (index, changes) => {
    setCart((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const updated = { ...item, ...changes };

        if (changes.unit !== undefined || changes.qty !== undefined || changes.price_mode !== undefined) {
          const calc = calculateUnitPrice(updated, updated.qty, updated.unit, updated.price_mode);
          updated.unit_multiplier = calc.unitMultiplier;
          updated.price_type = calc.priceType;
          updated.unit_price = calc.unitPrice;
        }
        return updated;
      })
    );
  };

  const removeCartItem = (index) => {
    setCart((prev) => prev.filter((_, idx) => idx !== index));
  };

  const computedCart = useMemo(() => {
    return cart.map((item) => {
      const gross = item.qty * item.unit_price;
      const discAmt =
        item.discount_type === 'percent'
          ? Math.round((gross * Number(item.discount_value || 0)) / 100)
          : Number(item.discount_value || 0);
      const subtotal = Math.max(0, gross - discAmt);
      return { ...item, gross, discount_amount: discAmt, subtotal };
    });
  }, [cart]);

  const summary = useMemo(() => {
    const subtotal = computedCart.reduce((s, i) => s + i.subtotal, 0);
    const itemDiscountTotal = computedCart.reduce((s, i) => s + i.discount_amount, 0);
    const notaDiscount =
      discountType === 'percent'
        ? Math.round((subtotal * Number(discountValue || 0)) / 100)
        : Number(discountValue || 0);
    const afterDiscount = Math.max(0, subtotal - notaDiscount);
    const taxAmount = Math.round((afterDiscount * Number(taxPercent || 0)) / 100);
    const grandTotal = afterDiscount + taxAmount + Number(shippingCost || 0);
    return { subtotal, itemDiscountTotal, notaDiscount, taxAmount, grandTotal };
  }, [computedCart, discountType, discountValue, taxPercent, shippingCost]);

  const handleCheckout = async () => {
    if (!cart.length) {
      toast.error('Keranjang belanja masih kosong');
      return;
    }
    const finalPaid = paymentMethod === 'piutang' ? Number(paidAmount || 0) : Number(paidAmount || summary.grandTotal);
    setSubmitting(true);
    try {
      const payload = {
        store_id: selectedStore?.id || null,
        order_id: orderId,
        items: computedCart,
        subtotal: summary.subtotal,
        item_discount_total: summary.itemDiscountTotal,
        discount_type: discountType,
        discount_value: Number(discountValue || 0),
        discount_amount: summary.notaDiscount,
        tax_percent: Number(taxPercent || 0),
        tax_amount: summary.taxAmount,
        shipping_cost: Number(shippingCost || 0),
        grand_total: summary.grandTotal,
        payment_method: paymentMethod,
        payment_custom_label: paymentMethod === 'custom' ? customPaymentLabel : null,
        paid_amount: finalPaid,
        notes,
      };
      const res = await request({ method: 'POST', url: API_ENDPOINTS.TRANSACTIONS.LIST, data: payload });
      toast.success(`Transaksi ${res.data.invoice_number} berhasil!`);
      setReceiptTx({
        ...payload,
        ...res.data,
        store_name: selectedStore?.name,
        created_at: new Date().toISOString(),
      });
      setCart([]);
      setOrderId(null);
      setDiscountValue(0);
      setShippingCost(0);
      setPaidAmount('');
      setNotes('');
    } catch {
      // handled
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar: Store Visit Scan & Product Scan */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <button
            type="button"
            onClick={() => setScanStoreOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 shadow-xs"
          >
            <QrCode className="w-4 h-4" /> Scan Barcode Toko
          </button>

          <div className="flex-1 min-w-[220px]">
            <AsyncApiSelect
              endpoint={API_ENDPOINTS.STORES.LIST}
              mapOption={(s) => ({
                value: s.id,
                label: `${s.name} (${s.store_code}) - ${s.tier.toUpperCase()}`,
                raw: s,
              })}
              value={
                selectedStore
                  ? {
                      value: selectedStore.id,
                      label: `${selectedStore.name} (${selectedStore.store_code})`,
                      raw: selectedStore,
                    }
                  : null
              }
              onChange={(opt) => setSelectedStore(opt ? opt.raw : null)}
              placeholder="Cari & pilih toko / pelanggan..."
            />
          </div>

          {selectedStore && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold">
              <Store className="w-3.5 h-3.5" /> {selectedStore.name}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setScanProductOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
        >
          <Barcode className="w-4 h-4" /> Scan Barcode Barang
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Manual Product Picker */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col max-h-[75vh]">
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Cari barang manual (nama / SKU / barcode)..."
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {products.map((p) => (
              <div
                key={p.id}
                onClick={() => addProductToCart(p)}
                className="p-3 rounded-xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50/40 cursor-pointer transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{p.name}</p>
                  <p className="text-xs text-slate-500">
                    SKU: {p.sku} • Stok: <span className="font-semibold text-slate-700">{p.stock} {p.unit}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                      Ecer: {formatRp(p.retail_price)}
                    </span>
                    {p.wholesale_tiers?.length > 0 && (
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-medium">
                        Grosir ≥{p.wholesale_tiers[0].min_qty}: {formatRp(p.wholesale_tiers[0].price)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="p-2 rounded-lg bg-orange-100 text-orange-700 hover:bg-orange-200 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Cart & Rincian Ecer / Grosir / Diskon / Checkout */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-orange-600" /> Keranjang Transaksi ({cart.length})
            </h3>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs text-red-600 font-medium hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          <div className="space-y-3 max-h-[38vh] overflow-y-auto pr-1">
            {computedCart.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Scan barcode barang atau pilih produk di sebelah kiri.
              </div>
            ) : (
              computedCart.map((item, idx) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 space-y-2.5 bg-slate-50/50">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{item.product_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            item.price_type === 'grosir'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {item.price_type}
                        </span>
                        <span className="text-xs text-slate-500">Harga: {formatRp(item.unit_price)}/{item.unit}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(idx)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Row 1: Qty, Satuan, Mode Harga */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                    <div className="sm:col-span-4">
                      <label className="text-[11px] text-slate-500 block mb-1">Jumlah</label>
                      <div className="flex items-center h-[34px] border border-slate-200 rounded-lg bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateCartItem(idx, { qty: Math.max(1, item.qty - 1) })}
                          className="px-2.5 h-full hover:bg-slate-100"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) => updateCartItem(idx, { qty: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                          className="w-full text-center font-semibold focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartItem(idx, { qty: item.qty + 1 })}
                          className="px-2.5 h-full hover:bg-slate-100"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="text-[11px] text-slate-500 block mb-1">Satuan</label>
                      <SelectInput
                        compact
                        isSearchable={false}
                        value={item.unit}
                        onChange={(val) => updateCartItem(idx, { unit: val })}
                        options={getUnitOptions(item)}
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="text-[11px] text-slate-500 block mb-1">Tipe Harga</label>
                      <SelectInput
                        compact
                        isSearchable={false}
                        value={item.price_mode}
                        onChange={(val) => updateCartItem(idx, { price_mode: val })}
                        options={PRICE_MODE_OPTIONS}
                      />
                    </div>
                  </div>

                  {/* Row 2: Diskon Item & Bonus */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                    <div className="sm:col-span-5">
                      <label className="text-[11px] text-slate-500 block mb-1">Diskon Item</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={item.discount_value || ''}
                          onChange={(e) => updateCartItem(idx, { discount_value: Number(e.target.value || 0) })}
                          className="w-full min-w-[60px] h-[34px] border border-slate-200 rounded-lg bg-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                        <SelectInput
                          compact
                          isSearchable={false}
                          value={item.discount_type}
                          onChange={(val) => updateCartItem(idx, { discount_type: val })}
                          options={DISCOUNT_TYPE_OPTIONS}
                          className="w-16 shrink-0"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-7">
                      <label className="text-[11px] text-slate-500 block mb-1">Bonus (Jenis Barang & Pcs)</label>
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 min-w-[120px]">
                          <AsyncApiSelect
                            compact
                            endpoint={API_ENDPOINTS.PRODUCTS.LIST}
                            mapOption={(p) => ({ value: p.id, label: p.name })}
                            value={
                              item.bonus_product_id
                                ? { value: item.bonus_product_id, label: item.bonus_note || 'Produk Bonus' }
                                : null
                            }
                            onChange={(opt) =>
                              updateCartItem(idx, {
                                bonus_product_id: opt ? opt.value : null,
                                bonus_note: opt ? opt.label : '',
                              })
                            }
                            placeholder="Sama dgn barang / pilih..."
                          />
                        </div>
                        <input
                          type="number"
                          min="0"
                          value={item.bonus_qty || ''}
                          onChange={(e) => updateCartItem(idx, { bonus_qty: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                          placeholder="0 pcs"
                          className="w-20 h-[34px] border border-slate-200 rounded-lg bg-white px-2 text-center font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Subtotal */}
                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200/70">
                    <span className="text-slate-500">
                      {item.discount_amount > 0 ? `Diskon: -${formatRp(item.discount_amount)}` : 'Subtotal item'}
                    </span>
                    <span className="font-bold text-slate-900 text-sm">{formatRp(item.subtotal)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Summary & Payment Controls */}
          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="col-span-2 sm:col-span-1">
                <label className="text-slate-500 block mb-1">Diskon Nota</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min="0"
                    value={discountValue || ''}
                    onChange={(e) => setDiscountValue(Number(e.target.value || 0))}
                    className="w-full h-[34px] border border-slate-200 rounded-lg px-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="0"
                  />
                  <SelectInput
                    compact
                    isSearchable={false}
                    value={discountType}
                    onChange={setDiscountType}
                    options={DISCOUNT_TYPE_OPTIONS}
                    className="w-16 shrink-0"
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Pajak (%)</label>
                <input
                  type="number"
                  min="0"
                  value={taxPercent || ''}
                  onChange={(e) => setTaxPercent(Number(e.target.value || 0))}
                  className="w-full h-[34px] border border-slate-200 rounded-lg px-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Ongkir (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={shippingCost || ''}
                  onChange={(e) => setShippingCost(Number(e.target.value || 0))}
                  className="w-full h-[34px] border border-slate-200 rounded-lg px-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  placeholder="0"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-slate-500 block mb-1">Metode Pembayaran</label>
                <SelectInput
                  compact
                  isSearchable
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  options={PAYMENT_METHOD_OPTIONS}
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-1">Jumlah Bayar (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={String(summary.grandTotal)}
                  className="w-full border border-slate-200 rounded-lg px-2.5 py-2 font-semibold"
                />
              </div>
            </div>

            {paymentMethod === 'custom' && (
              <input
                type="text"
                value={customPaymentLabel}
                onChange={(e) => setCustomPaymentLabel(e.target.value)}
                placeholder="Nama metode pembayaran custom..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
              />
            )}

            <div className="bg-slate-900 text-white rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Grand Total</p>
                <p className="text-2xl font-bold">{formatRp(summary.grandTotal)}</p>
                {summary.itemDiscountTotal + summary.notaDiscount > 0 && (
                  <p className="text-[11px] text-emerald-400">
                    Total Hemat: {formatRp(summary.itemDiscountTotal + summary.notaDiscount)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleCheckout}
                disabled={submitting || !cart.length}
                className="px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 font-semibold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting ? 'Menyimpan...' : 'Bayar & Cetak'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <BarcodeScannerModal
        isOpen={scanStoreOpen}
        onClose={() => setScanStoreOpen(false)}
        onScanSuccess={handleScanStore}
        title="Scan Barcode Toko (Kunjungan)"
        placeholder="Scan barcode yang ditempel di toko (cth: STR-8990001001)..."
      />

      <BarcodeScannerModal
        isOpen={scanProductOpen}
        onClose={() => setScanProductOpen(false)}
        onScanSuccess={handleScanProduct}
        title="Scan Barcode Produk"
        placeholder="Scan barcode produk (cth: 8991001000011)..."
      />

      <ThermalReceiptModal isOpen={!!receiptTx} onClose={() => setReceiptTx(null)} transaction={receiptTx} />
    </div>
  );
}
