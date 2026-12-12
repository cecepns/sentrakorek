import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Trash2, MapPin, Package, LogIn, UserPlus, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { calculateTierPrice, formatRp, getImageUrl } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuth } from '@/context/AuthContext';
import Logo from '@/components/Logo';
import SearchInput from '@/components/SearchInput';
import Modal from '@/components/Modal';
import { SelectInput } from '@/components/SelectInput';
import { TableSkeleton, EmptyState } from '@/components/DataState';

const formatWaLink = (phone) => {
  if (!phone) return '#';
  let clean = String(phone).replace(/\D/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return `https://wa.me/${clean}`;
};

export default function LandingPage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [settings, setSettings] = useState({ site_name: 'Cahaya Mulur Barokah', logo_url: null, address: '', whatsapp_number: '' });
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [categoryId, setCategoryId] = useState('');

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('sentra_public_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    localStorage.setItem('sentra_public_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    setLoading(true);
    request({
      url: API_ENDPOINTS.PUBLIC.CATALOG,
      params: { search: debouncedSearch, category_id: categoryId || undefined },
      showErrorToast: false,
    })
      .then((res) => {
        setSettings(res.data?.settings || {});
        setCategories(res.data?.categories || []);
        setProducts(res.data?.products || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [debouncedSearch, categoryId]);

  const addToCart = (product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === product.id);
      if (idx >= 0) {
        const updated = [...prev];
        const newQty = updated[idx].qty + 1;
        const { priceType, unitPrice } = calculateTierPrice(product, newQty, 'auto');
        updated[idx] = { ...updated[idx], qty: newQty, price_type: priceType, unit_price: unitPrice, subtotal: newQty * unitPrice };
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
        },
      ];
    });
    toast.success(`${product.name} masuk keranjang`);
  };

  const updateQty = (idx, qty) => {
    const safeQty = Math.max(1, qty);
    setCart((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const { priceType, unitPrice } = calculateTierPrice(item, safeQty, 'auto');
        return { ...item, qty: safeQty, price_type: priceType, unit_price: unitPrice, subtotal: safeQty * unitPrice };
      })
    );
  };

  const totalCart = cart.reduce((s, i) => s + i.subtotal, 0);

  const handleCheckout = async () => {
    if (!cart.length) return toast.error('Keranjang masih kosong');
    if (!isAuthenticated) {
      setCartOpen(false);
      setAuthPromptOpen(true);
      return;
    }
    setSubmitting(true);
    try {
      const res = await request({
        method: 'POST',
        url: API_ENDPOINTS.ORDERS.LIST,
        data: { store_id: user?.store_id || 1, items: cart, notes },
      });
      toast.success(`Pesanan ${res.data.order_number} berhasil dikirim!`);
      setCart([]);
      setNotes('');
      setCartOpen(false);
    } catch {
      // handled
    } finally {
      setSubmitting(false);
    }
  };

  const categoryOptions = [
    { value: '', label: 'Semua Kategori' },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {settings.logo_url ? (
              <div className="flex items-center gap-2.5">
                <img
                  src={getImageUrl(settings.logo_url)}
                  alt={settings.site_name}
                  className="w-9 h-9 rounded-xl object-cover border border-slate-200"
                />
                <span className="font-bold text-slate-900 truncate">{settings.site_name}</span>
              </div>
            ) : (
              <Logo size="md" dark />
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center gap-2 text-sm font-semibold"
            >
              <ShoppingCart className="w-4 h-4 text-orange-600" />
              <span className="hidden sm:inline">Keranjang</span>
              {cart.length > 0 && (
                <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-orange-600 text-white font-bold">
                  {cart.length}
                </span>
              )}
            </button>

            {isAuthenticated ? (
              <Link
                to={user?.role === 'toko' ? '/toko-order' : '/'}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                Dashboard
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Store Banner */}
      {settings.address && (
        <div className="bg-slate-900 text-slate-200 py-3 px-4">
          <div className="max-w-6xl mx-auto flex items-center gap-2 text-xs sm:text-sm">
            <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
            <span>{settings.address}</span>
          </div>
        </div>
      )}

      {/* Main Catalog */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari produk..."
            className="flex-1"
          />
          <SelectInput
            isSearchable={false}
            value={categoryId}
            onChange={setCategoryId}
            options={categoryOptions}
            className="sm:w-56"
          />
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : products.length === 0 ? (
          <EmptyState title="Produk tidak ditemukan" description="Coba ubah kata kunci pencarian." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-3 hover:border-orange-300 transition-colors">
                <div className="space-y-3">
                  {p.image_url ? (
                    <img
                      src={getImageUrl(p.image_url)}
                      alt={p.name}
                      className="w-full h-40 object-cover rounded-xl border border-slate-100 bg-slate-50"
                    />
                  ) : (
                    <div className="w-full h-40 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                      <Package className="w-10 h-10" />
                    </div>
                  )}

                  <div>
                    <p className="text-xs text-slate-500">{p.category_name || 'Umum'}</p>
                    <h3 className="font-bold text-slate-900 text-sm line-clamp-2 mt-0.5">{p.name}</h3>
                    <p className="text-base font-bold text-orange-600 mt-1.5">
                      {formatRp(p.retail_price)} <span className="text-xs font-normal text-slate-500">/{p.unit}</span>
                    </p>
                    {p.wholesale_tiers?.length > 0 && (
                      <p className="text-xs text-blue-700 mt-0.5">
                        Grosir ≥{p.wholesale_tiers[0].min_qty}: {formatRp(p.wholesale_tiers[0].price)}/{p.unit}
                      </p>
                    )}
                    <p className="text-xs text-slate-500 mt-1">Stok: {p.stock} {p.unit}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => addToCart(p)}
                  disabled={p.stock <= 0}
                  className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> {p.stock > 0 ? 'Beli / Order' : 'Stok Habis'}
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Cart Modal */}
      <Modal isOpen={cartOpen} onClose={() => setCartOpen(false)} title={`Keranjang Belanja (${cart.length})`} size="md">
        <div className="space-y-4">
          {cart.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">Keranjang masih kosong.</p>
          ) : (
            <>
              <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
                {cart.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800 truncate">{item.product_name}</p>
                      <p className="text-xs text-slate-500">
                        <span className="uppercase font-semibold text-blue-700">{item.price_type}</span> • {formatRp(item.unit_price)}/{item.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center border border-slate-200 rounded-lg">
                        <button type="button" onClick={() => updateQty(idx, item.qty - 1)} className="px-2 py-1">
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) => updateQty(idx, parseInt(e.target.value, 10) || 1)}
                          className="w-12 text-center text-xs font-bold"
                        />
                        <button type="button" onClick={() => updateQty(idx, item.qty + 1)} className="px-2 py-1">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan pengiriman / alamat..."
                className="w-full border border-slate-200 rounded-xl p-3 text-xs"
              />

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-sm text-slate-600">Total Estimasi</span>
                <span className="text-xl font-bold text-slate-900">{formatRp(totalCart)}</span>
              </div>

              <button
                type="button"
                onClick={handleCheckout}
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 inline-flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" /> {submitting ? 'Mengirim...' : 'Kirim Pesanan'}
              </button>
            </>
          )}
        </div>
      </Modal>

      {/* Register / Login Required Prompt Modal */}
      <Modal isOpen={authPromptOpen} onClose={() => setAuthPromptOpen(false)} title="Daftar / Masuk untuk Melanjutkan" size="sm">
        <div className="space-y-4 text-center">
          <p className="text-sm text-slate-600">
            Untuk mengirim pesanan online, silakan daftar akun terlebih dahulu atau masuk menggunakan Nomor HP/WA.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="w-full py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" /> Daftar Sekarang
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 inline-flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" /> Sudah Punya Akun (Masuk)
            </button>
          </div>
        </div>
      </Modal>

      {/* Floating WhatsApp Button (Icon Only) */}
      {settings.whatsapp_number && (
        <a
          href={formatWaLink(settings.whatsapp_number)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat WhatsApp"
          className="fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg hover:scale-105 transition-transform flex items-center justify-center"
        >
          <svg viewBox="0 0 32 32" fill="currentColor" className="w-7 h-7">
            <path d="M16.04 2.67c-7.38 0-13.37 5.99-13.37 13.37 0 2.36.62 4.66 1.79 6.69L2.5 29.33l6.78-1.78a13.32 13.32 0 0 0 6.76 1.84h.01c7.38 0 13.37-5.99 13.37-13.37 0-3.57-1.39-6.93-3.91-9.45a13.28 13.28 0 0 0-9.47-3.9zm7.83 18.89c-.33.93-1.94 1.77-2.67 1.88-.71.11-1.6.15-2.58-.16-.6-.19-1.37-.45-2.36-.88-4.15-1.79-6.86-5.97-7.07-6.25-.21-.28-1.69-2.25-1.69-4.29 0-2.04 1.07-3.04 1.45-3.46.38-.42.83-.52 1.11-.52.28 0 .55 0 .79.01.25.01.59-.1.92.7.33.8 1.13 2.76 1.23 2.96.1.2.17.44.03.72-.14.28-.21.45-.42.7-.21.24-.44.54-.63.73-.21.21-.43.44-.19.86.24.42 1.08 1.78 2.32 2.88 1.6 1.42 2.94 1.86 3.36 2.07.42.21.66.17.9-.1.24-.28 1.04-1.21 1.32-1.63.28-.42.55-.35.93-.21.38.14 2.42 1.14 2.83 1.35.42.21.69.31.79.48.1.17.1.99-.23 1.92z" />
          </svg>
        </a>
      )}
    </div>
  );
}
