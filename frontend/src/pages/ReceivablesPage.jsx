import { useState } from 'react';
import { Wallet, CheckCircle, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePaginatedFetch } from '@/hooks/usePaginatedFetch';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { request } from '@/utils/request';
import { formatRp } from '@/utils/format';
import SearchInput from '@/components/SearchInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';
import { SelectInput } from '@/components/SelectInput';

const PAYMENT_OPTIONS = [
  { value: 'tunai', label: 'Tunai' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'qris', label: 'QRIS' },
];

export default function ReceivablesPage() {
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
  } = usePaginatedFetch(API_ENDPOINTS.RECEIVABLES.LIST);

  const [payStore, setPayStore] = useState(null);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('tunai');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [editStore, setEditStore] = useState(null);
  const [editForm, setEditForm] = useState({ total_receivable: '0', credit_limit: '0' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handlePay = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      toast.error('Nominal pembayaran harus lebih dari 0');
      return;
    }
    setSaving(true);
    try {
      await request({
        method: 'POST',
        url: API_ENDPOINTS.RECEIVABLES.PAY,
        data: { store_id: payStore.id, amount: Number(amount), payment_method: paymentMethod, notes },
      });
      toast.success('Pembayaran piutang berhasil dicatat');
      setPayStore(null);
      setAmount('');
      setNotes('');
      refetch();
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (st) => {
    setEditStore(st);
    setEditForm({
      total_receivable: String(st.total_receivable || 0),
      credit_limit: String(st.credit_limit || 0),
    });
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await request({
        method: 'PUT',
        url: API_ENDPOINTS.RECEIVABLES.DETAIL(editStore.id),
        data: {
          total_receivable: Number(editForm.total_receivable || 0),
          credit_limit: Number(editForm.credit_limit || 0),
        },
      });
      toast.success('Data piutang berhasil diperbarui');
      setEditStore(null);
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
      await request({
        method: 'DELETE',
        url: API_ENDPOINTS.RECEIVABLES.DETAIL(deleteTarget.id),
      });
      toast.success('Piutang toko berhasil dihapus');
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
      <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
        <Wallet className="w-5 h-5 text-orange-600" /> Piutang Toko
      </h2>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <SearchInput value={search} onChange={handleSearchChange} placeholder="Cari nama atau kode toko..." />

        {loading ? (
          <TableSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyState title="Tidak ada piutang aktif" description="Semua tagihan toko sudah lunas." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Toko</th>
                  <th className="px-4 py-3">Kontak</th>
                  <th className="px-4 py-3">Limit Kredit</th>
                  <th className="px-4 py-3">Sisa Piutang</th>
                  <th className="px-4 py-3 rounded-r-xl text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{st.name}</p>
                      <p className="text-xs text-slate-500">{st.store_code}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{st.owner_name}</p>
                      <p>{st.phone}</p>
                    </td>
                    <td className="px-4 py-3">{formatRp(st.credit_limit)}</td>
                    <td className="px-4 py-3 font-bold text-red-600">{formatRp(st.total_receivable)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setPayStore(st);
                            setAmount(String(st.total_receivable));
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Bayar
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(st)}
                          className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Edit Piutang"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(st)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          title="Hapus Piutang"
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

      {/* Modal Bayar Piutang */}
      <Modal isOpen={!!payStore} onClose={() => setPayStore(null)} title={`Pelunasan Piutang - ${payStore?.name}`} size="sm">
        <form onSubmit={handlePay} className="space-y-3 text-sm">
          <div className="p-3 rounded-xl bg-slate-50 text-xs">
            Sisa Piutang: <strong className="text-red-600">{formatRp(payStore?.total_receivable)}</strong>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nominal Bayar (Rp)</label>
            <input
              type="number"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Metode</label>
            <SelectInput
              isSearchable={false}
              value={paymentMethod}
              onChange={setPaymentMethod}
              options={PAYMENT_OPTIONS}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayStore(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pembayaran'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Piutang */}
      <Modal isOpen={!!editStore} onClose={() => setEditStore(null)} title={`Edit Piutang - ${editStore?.name}`} size="sm">
        <form onSubmit={handleEditSave} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sisa Piutang (Rp)</label>
            <input
              type="number"
              min="0"
              required
              value={editForm.total_receivable}
              onChange={(e) => setEditForm({ ...editForm, total_receivable: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Limit Kredit (Rp)</label>
            <input
              type="number"
              min="0"
              required
              value={editForm.credit_limit}
              onChange={(e) => setEditForm({ ...editForm, credit_limit: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditStore(null)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Piutang */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus Piutang Toko"
        message={`Hapus dan reset sisa piutang toko "${deleteTarget?.name}" (${formatRp(deleteTarget?.total_receivable)}) menjadi Rp 0?`}
      />
    </div>
  );
}
