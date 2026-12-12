import { useState } from 'react';
import { Plus, Trash2, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePaginatedFetch } from '@/hooks/usePaginatedFetch';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { request } from '@/utils/request';
import { formatDate, formatRp } from '@/utils/format';
import SearchInput from '@/components/SearchInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';

const initialForm = {
  name: '',
  type: 'tebus_murah',
  min_purchase: '0',
  discount_type: 'fixed',
  discount_value: '0',
  buy_qty: '0',
  free_qty: '0',
  start_date: '',
  end_date: '',
};

export default function PromotionsPage() {
  const {
    data,
    loading,
    error,
    page,
    setPage,
    limit,
    handleLimitChange,
    search,
    handleSearchChange,
    pagination,
    refetch,
  } = usePaginatedFetch(API_ENDPOINTS.PROMOTIONS.LIST);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Nama promo wajib diisi');
      return;
    }
    setSaving(true);
    try {
      await request({ method: 'POST', url: API_ENDPOINTS.PROMOTIONS.LIST, data: form });
      toast.success('Promosi berhasil ditambahkan');
      setModalOpen(false);
      setForm(initialForm);
      refetch();
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await request({ method: 'DELETE', url: API_ENDPOINTS.PROMOTIONS.DETAIL(deleteTarget.id) });
      toast.success('Promosi dihapus');
      setDeleteTarget(null);
      refetch();
    } catch {
      // handled
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Tag className="w-5 h-5 text-orange-600" /> Promosi
        </h2>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700"
        >
          <Plus className="w-4 h-4" /> Buat Promo
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <SearchInput value={search} onChange={handleSearchChange} placeholder="Cari nama promo..." />

        {loading ? (
          <TableSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyState title="Belum ada promo" description="Buat promo untuk meningkatkan penjualan ke toko." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Nama Promo</th>
                  <th className="px-4 py-3">Tipe</th>
                  <th className="px-4 py-3">Ketentuan</th>
                  <th className="px-4 py-3">Periode</th>
                  <th className="px-4 py-3 rounded-r-xl text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((pr) => (
                  <tr key={pr.id}>
                    <td className="px-4 py-3 font-semibold text-slate-800">{pr.name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 uppercase">
                        {pr.type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {pr.type === 'beli_x_gratis_y'
                        ? `Beli ${pr.buy_qty} Gratis ${pr.free_qty}`
                        : `Min. Belanja ${formatRp(pr.min_purchase)} • Diskon ${
                            pr.discount_type === 'percent' ? `${pr.discount_value}%` : formatRp(pr.discount_value)
                          }`}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(pr.start_date)} - {formatDate(pr.end_date)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(pr)}
                        className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={handleLimitChange}
        />
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Buat Promo Baru" size="md">
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama Promo *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tipe Promo</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              >
                <option value="tebus_murah">Tebus Murah</option>
                <option value="beli_x_gratis_y">Beli X Gratis Y</option>
                <option value="harga_bertingkat">Harga Bertingkat</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Min. Belanja (Rp)</label>
              <input
                type="number"
                value={form.min_purchase}
                onChange={(e) => setForm({ ...form, min_purchase: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Diskon</label>
              <input
                type="number"
                value={form.discount_value}
                onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tipe Diskon</label>
              <select
                value={form.discount_type}
                onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              >
                <option value="fixed">Nominal (Rp)</option>
                <option value="percent">Persen (%)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Beli Qty (X)</label>
              <input
                type="number"
                value={form.buy_qty}
                onChange={(e) => setForm({ ...form, buy_qty: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gratis Qty (Y)</label>
              <input
                type="number"
                value={form.free_qty}
                onChange={(e) => setForm({ ...form, free_qty: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Mulai</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Selesai</label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-orange-600 text-white font-semibold">
              {saving ? 'Menyimpan...' : 'Simpan Promo'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Hapus promo "${deleteTarget?.name}"?`}
      />
    </div>
  );
}
