import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, QrCode, Award } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePaginatedFetch } from '@/hooks/usePaginatedFetch';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { request } from '@/utils/request';
import { formatRp } from '@/utils/format';
import SearchInput from '@/components/SearchInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import BarcodePrintModal from '@/components/BarcodePrintModal';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';

const initialForm = {
  store_code: '',
  barcode: '',
  name: '',
  owner_name: '',
  phone: '',
  address: '',
  city: '',
  tier: 'retail',
  credit_limit: '0',
  notes: '',
};

export default function StoresPage() {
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
  } = usePaginatedFetch(API_ENDPOINTS.STORES.LIST);

  const [tab, setTab] = useState('list');
  const [rfmData, setRfmData] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [printStore, setPrintStore] = useState(null);

  useEffect(() => {
    if (tab === 'rfm') {
      request({ url: API_ENDPOINTS.STORES.RFM, showErrorToast: false })
        .then((res) => setRfmData(res.data || []))
        .catch(() => {});
    }
  }, [tab]);

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEdit = (st) => {
    setEditing(st);
    setForm({
      store_code: st.store_code || '',
      barcode: st.barcode || '',
      name: st.name || '',
      owner_name: st.owner_name || '',
      phone: st.phone || '',
      address: st.address || '',
      city: st.city || '',
      tier: st.tier || 'retail',
      credit_limit: String(st.credit_limit || 0),
      notes: st.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Nama toko wajib diisi');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await request({ method: 'PUT', url: API_ENDPOINTS.STORES.DETAIL(editing.id), data: form });
        toast.success('Data toko berhasil diperbarui');
      } else {
        await request({ method: 'POST', url: API_ENDPOINTS.STORES.LIST, data: form });
        toast.success('Toko baru & barcode berhasil dibuat');
      }
      setModalOpen(false);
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
      await request({ method: 'DELETE', url: API_ENDPOINTS.STORES.DETAIL(deleteTarget.id) });
      toast.success('Toko dihapus');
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
        <h2 className="text-xl font-bold text-slate-900">Toko & Barcode</h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700"
        >
          <Plus className="w-4 h-4" /> Tambah Toko
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('list')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'list' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          Daftar Toko & Barcode
        </button>
        <button
          type="button"
          onClick={() => setTab('rfm')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${
            tab === 'rfm' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          <Award className="w-4 h-4" /> Analisis Loyalitas (RFM)
        </button>
      </div>

      {tab === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <SearchInput value={search} onChange={handleSearchChange} placeholder="Cari nama toko, kode, barcode, atau kota..." />

          {loading ? (
            <TableSkeleton rows={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={refetch} />
          ) : data.length === 0 ? (
            <EmptyState title="Belum ada toko" description="Tambahkan toko pelanggan untuk mencetak barcode kunjungan." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 rounded-l-xl">Toko</th>
                    <th className="px-4 py-3">Barcode Toko</th>
                    <th className="px-4 py-3">Tier & Kunjungan</th>
                    <th className="px-4 py-3">Piutang</th>
                    <th className="px-4 py-3 rounded-r-xl text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{st.name}</p>
                        <p className="text-xs text-slate-500">
                          {st.owner_name} • {st.phone} • {st.city}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-slate-800">{st.barcode}</p>
                        <p className="text-xs text-slate-500">{st.store_code}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold uppercase bg-blue-50 text-blue-700">
                          {st.tier}
                        </span>
                        <p className="text-xs text-slate-500 mt-1">{st.visit_count}x kunjungan</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{formatRp(st.total_receivable)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPrintStore(st)}
                            className="px-2.5 py-1.5 rounded-lg bg-orange-50 text-orange-700 text-xs font-semibold hover:bg-orange-100 inline-flex items-center gap-1"
                            title="Buat & Cetak Barcode Toko"
                          >
                            <QrCode className="w-3.5 h-3.5" /> Barcode
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(st)}
                            className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(st)}
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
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
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 rounded-l-xl">Toko</th>
                <th className="px-4 py-3">Recency (Hari)</th>
                <th className="px-4 py-3">Frequency</th>
                <th className="px-4 py-3">Monetary</th>
                <th className="px-4 py-3 rounded-r-xl">Segmen RFM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rfmData.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold text-slate-800">{r.name}</td>
                  <td className="px-4 py-3">{r.recency_days} hari lalu</td>
                  <td className="px-4 py-3">{r.frequency}x transaksi</td>
                  <td className="px-4 py-3 font-semibold">{formatRp(r.monetary)}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                      {r.segment}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Toko' : 'Tambah Toko Baru'} size="md">
        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Toko *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Pemilik</label>
              <input
                type="text"
                value={form.owner_name}
                onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">No HP / WhatsApp</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kota</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tier Harga</label>
              <select
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              >
                <option value="retail">Retail</option>
                <option value="grosir">Grosir</option>
                <option value="vip">VIP</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Limit Piutang (Rp)</label>
              <input
                type="number"
                value={form.credit_limit}
                onChange={(e) => setForm({ ...form, credit_limit: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Alamat Lengkap</label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Toko'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Hapus toko "${deleteTarget?.name}"?`}
      />

      <BarcodePrintModal
        isOpen={!!printStore}
        onClose={() => setPrintStore(null)}
        title={printStore?.name}
        code={printStore?.barcode}
        subtitle={`${printStore?.store_code} • ${printStore?.address || ''}`}
        extraInfo="Scan saat kunjungan untuk langsung transaksi"
      />
    </div>
  );
}
