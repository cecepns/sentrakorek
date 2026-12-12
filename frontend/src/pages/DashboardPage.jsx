import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, AlertTriangle, Wallet, TrendingUp, ShoppingCart, QrCode, ArrowRight } from 'lucide-react';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { formatDate, formatDateTime, formatRp } from '@/utils/format';
import { TableSkeleton, ErrorState } from '@/components/DataState';

export default function DashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await request({ url: API_ENDPOINTS.DASHBOARD, showErrorToast: false });
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <TableSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const cards = [
    {
      label: 'Penjualan Hari Ini',
      value: formatRp(data?.salesToday),
      sub: `${data?.transactionsToday || 0} transaksi`,
      icon: TrendingUp,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pesanan Toko Masuk',
      value: data?.pendingOrdersCount || 0,
      sub: `${data?.unreadOrdersCount || 0} belum dibaca`,
      icon: Bell,
      color: 'bg-orange-50 text-orange-600',
      onClick: () => navigate('/orders'),
    },
    {
      label: 'Total Piutang Toko',
      value: formatRp(data?.totalReceivables),
      sub: 'Klik untuk kelola piutang',
      icon: Wallet,
      color: 'bg-blue-50 text-blue-600',
      onClick: () => navigate('/receivables'),
    },
    {
      label: 'Stok Menipis',
      value: data?.lowStockCount || 0,
      sub: 'Produk di bawah batas min',
      icon: AlertTriangle,
      color: 'bg-red-50 text-red-600',
      onClick: () => navigate('/products'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900">Dashboard</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 shadow-xs"
          >
            <QrCode className="w-4 h-4" /> Scan Barcode Toko / Kasir
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.label}
            onClick={c.onClick}
            className={`bg-white rounded-2xl border border-slate-200 p-5 flex items-start justify-between ${
              c.onClick ? 'cursor-pointer hover:border-orange-300 transition-colors' : ''
            }`}
          >
            <div>
              <p className="text-xs font-medium text-slate-500">{c.label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{c.value}</p>
              <p className="text-xs text-slate-500 mt-1">{c.sub}</p>
            </div>
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${c.color}`}>
              <c.icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Store Orders */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <Bell className="w-4 h-4 text-orange-600" /> Pesanan Toko Terbaru
            </h3>
            <button
              type="button"
              onClick={() => navigate('/orders')}
              className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              Lihat Semua <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.recentOrders || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Belum ada pesanan toko.</p>
            ) : (
              data.recentOrders.map((ord) => (
                <div key={ord.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      {ord.store_name}{' '}
                      {ord.is_read_notif === 0 && (
                        <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-red-100 text-red-700 rounded-full font-bold">
                          BARU
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ord.order_number} • {formatDateTime(ord.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-900">{formatRp(ord.grand_total)}</p>
                    <span className="inline-block px-2 py-0.5 text-[11px] rounded-full bg-orange-50 text-orange-700 font-medium uppercase">
                      {ord.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Expiring Products */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Notifikasi Kadaluarsa (60 Hari)
            </h3>
            <button
              type="button"
              onClick={() => navigate('/products')}
              className="text-xs font-semibold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              Kelola Stok <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data?.expiringProducts || []).length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Tidak ada produk mendekati kadaluarsa.</p>
            ) : (
              data.expiringProducts.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-500">SKU: {p.sku} • Sisa stok: {p.stock}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold">
                    Exp: {formatDate(p.expiry_date)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
