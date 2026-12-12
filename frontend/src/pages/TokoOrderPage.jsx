import { useEffect, useState } from 'react';
import { ShoppingBag, Plus, Minus, Send, Trash2, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { calculateTierPrice, calculateUnitPrice, formatRp, getImageUrl, getUnitOptions } from '@/utils/format';
import { useAuth } from '@/context/AuthContext';
import SearchInput from '@/components/SearchInput';
import { SelectInput } from '@/components/SelectInput';
import { useDebounce } from '@/hooks/useDebounce';

export default function TokoOrderPage() {
  const { user } = useAuth();
  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState(user?.store_id || '');
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [cart, setCart] = useState([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.role !== 'toko') {
      request({ url: API_ENDPOINTS.STORES.LIST, params: { limit: 100 }, showErrorToast: false })
        .then((res) => {
          setStores(res.data || []);
          if (!selectedStoreId && res.data?.length) setSelectedStoreId(res.data[0].id);
        })
        .catch(() => {});
    }
  }, [user, selectedStoreId]);

  useEffect(() => {
    request({
      url: API_ENDPOINTS.PRODUCTS.LIST,
      params: { limit: 50, search: debouncedSearch },
      showErrorToast: false,
    })
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, [debouncedSearch]);

  const addToOrder = (product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === product.id);
      if (idx >= 0) {
        const updated = [...prev];
        const newQty = updated[idx].qty + 1;
        const { priceType, unitPrice } = calculateTierPrice(product, newQty, 'auto');
        updated[idx] = {
          ...updated[idx],
          qty: newQty,
          price_type: priceType,
          unit_price: unitPrice,
          subtotal: newQty * unitPrice,
        };
        return updated;
      }
      const { priceType, unitPrice } = calculateTierPrice(product, 1, 'auto');
      return [
        ...prev,
        {
          product_id: product.id,
          product_name: product.name,
          unit: product.unit || 'pcs',
          qty: 1,
          price_type: priceType,
          unit_price: unitPrice,
          subtotal: unitPrice,
          retail_price: product.retail_price,
          wholesale_tiers: product.wholesale_tiers || [],
          multi_units: product.multi_units || [],
        },
      ];
    });
  };

  const updateCartItem = (idx, changes) => {
    setCart((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const updated = { ...item, ...changes };
        const safeQty = Math.max(1, updated.qty);
        const { priceType, unitPrice } = calculateUnitPrice(updated, safeQty, updated.unit, 'auto');
        return { ...updated, qty: safeQty, price_type: priceType, unit_price: unitPrice, subtotal: safeQty * unitPrice };
      })
    );
  };

  const totalOrder = cart.reduce((s, i) => s + i.subtotal, 0);

  const handleSubmitOrder = async () => {
    if (!selectedStoreId) {
      toast.error('Pilih toko terlebih dahulu');
      return;
    }
    if (!cart.length) {
      toast.error('Pilih minimal 1 barang untuk diorder');
      return;
    }
    setSubmitting(true);
    try {
      const res = await request({
        method: 'POST',
        url: API_ENDPOINTS.ORDERS.LIST,
        data: { store_id: selectedStoreId, items: cart, notes },
      });
      toast.success(`Order ${res.data.order_number} terkirim ke Sales/Admin!`);
      setCart([]);
      setNotes('');
    } catch {
      // handled
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-orange-600" /> Order Toko
        </h2>

        {user?.role !== 'toko' && (
          <select
            value={selectedStoreId}
            onChange={(e) => setSelectedStoreId(e.target.value)}
            className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm bg-white"
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                Order sebagai: {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Cari produk korek api / gas..." />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[62vh] overflow-y-auto pr-1">
            {products.map((p) => (
              <div key={p.id} className="border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
                <div className="space-y-2">
                  {p.image_url ? (
                    <img
                      src={getImageUrl(p.image_url)}
                      alt={p.name}
                      className="w-full h-32 object-cover rounded-lg border border-slate-100 bg-slate-50"
                    />
                  ) : (
                    <div className="w-full h-32 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                      <Package className="w-8 h-8" />
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-sm text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-500">Stok tersedia: {p.stock} {p.unit}</p>
                    <p className="text-sm font-bold text-orange-600 mt-1">Ecer: {formatRp(p.retail_price)}</p>
                    {p.wholesale_tiers?.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {p.wholesale_tiers.map((t, idx) => (
                          <p key={idx} className="text-[11px] text-blue-700">
                            Grosir ≥{t.min_qty}: {formatRp(t.price)}/{p.unit}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => addToOrder(p)}
                  className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah ke Order
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h3 className="font-bold text-slate-800 border-b border-slate-100 pb-2">
              Daftar Order ({cart.length} item)
            </h3>
            {cart.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">Belum ada barang dipilih.</p>
            ) : (
              <div className="space-y-2.5 max-h-[40vh] overflow-y-auto">
                {cart.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-semibold text-slate-800">{item.product_name}</p>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          {item.price_type} • {formatRp(item.unit_price)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-500 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center border border-slate-200 rounded-lg">
                        <button type="button" onClick={() => updateCartItem(idx, { qty: Math.max(1, item.qty - 1) })} className="px-2 py-1">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) => updateCartItem(idx, { qty: parseInt(e.target.value, 10) || 1 })}
                          className="w-12 text-center text-xs font-bold"
                        />
                        <button type="button" onClick={() => updateCartItem(idx, { qty: item.qty + 1 })} className="px-2 py-1">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <SelectInput
                        compact
                        isSearchable={false}
                        value={item.unit}
                        onChange={(val) => updateCartItem(idx, { unit: val })}
                        options={getUnitOptions(item)}
                        className="w-36"
                      />
                      <span className="text-sm font-bold text-slate-900">{formatRp(item.subtotal)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-3">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan pengiriman (misal: kirim sore sekalian kunjungan)..."
              className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600">Estimasi Total</span>
              <span className="text-xl font-bold text-slate-900">{formatRp(totalOrder)}</span>
            </div>
            <button
              type="button"
              onClick={handleSubmitOrder}
              disabled={submitting || !cart.length}
              className="w-full py-3 rounded-xl bg-orange-600 text-white font-semibold text-sm hover:bg-orange-700 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" /> {submitting ? 'Mengirim...' : 'Kirim Pesanan Sekarang'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
