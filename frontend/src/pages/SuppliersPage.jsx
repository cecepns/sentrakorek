import { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Truck, PackageCheck } from 'lucide-react';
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

export default function SuppliersPage() {
  const [tab, setTab] = useState('suppliers');
  const suppliersFetch = usePaginatedFetch(API_ENDPOINTS.SUPPLIERS.LIST);
  const poFetch = usePaginatedFetch(API_ENDPOINTS.PURCHASE_ORDERS.LIST);

  const [supModal, setSupModal] = useState(false);
  const [editingSup, setEditingSup] = useState(null);
  const [supForm, setSupForm] = useState({ name: '', contact_person: '', phone: '', email: '', address: '' });
  const [deleteSup, setDeleteSup] = useState(null);

  const [poModal, setPoModal] = useState(false);
  const [products, setProducts] = useState([]);
  const [poForm, setPoForm] = useState({ supplier_id: '', product_id: '', qty: '50', buy_price: '1500', paid_amount: '0', notes: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    request({ url: API_ENDPOINTS.PRODUCTS.LIST, params: { limit: 100 }, showErrorToast: false })
      .then((res) => setProducts(res.data || []))
      .catch(() => {});
  }, []);

  const handleSaveSup = async (e) => {
    e.preventDefault();
    if (!supForm.name.trim()) return toast.error('Nama supplier wajib diisi');
    setSaving(true);
    try {
      if (editingSup) {
        await request({ method: 'PUT', url: API_ENDPOINTS.SUPPLIERS.DETAIL(editingSup.id), data: supForm });
        toast.success('Supplier diperbarui');
      } else {
        await request({ method: 'POST', url: API_ENDPOINTS.SUPPLIERS.LIST, data: supForm });
        toast.success('Supplier ditambahkan');
      }
      setSupModal(false);
      suppliersFetch.refetch();
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSup = async () => {
    if (!deleteSup) return;
    try {
      await request({ method: 'DELETE', url: API_ENDPOINTS.SUPPLIERS.DETAIL(deleteSup.id) });
      toast.success('Supplier dihapus');
      setDeleteSup(null);
      suppliersFetch.refetch();
    } catch {
      // handled
    }
  };

  const handleCreatePO = async (e) => {
    e.preventDefault();
    if (!poForm.supplier_id || !poForm.product_id) return toast.error('Pilih supplier dan produk');
    setSaving(true);
    try {
      await request({
        method: 'POST',
        url: API_ENDPOINTS.PURCHASE_ORDERS.LIST,
        data: {
          supplier_id: poForm.supplier_id,
          paid_amount: Number(poForm.paid_amount || 0),
          notes: poForm.notes,
          items: [{ product_id: poForm.product_id, qty: Number(poForm.qty), buy_price: Number(poForm.buy_price) }],
        },
      });
      toast.success('Purchase Order berhasil dibuat');
      setPoModal(false);
      poFetch.refetch();
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  const handleReceivePO = async (poId) => {
    try {
      await request({ method: 'PUT', url: API_ENDPOINTS.PURCHASE_ORDERS.RECEIVE(poId) });
      toast.success('Barang PO diterima & stok bertambah!');
      poFetch.refetch();
    } catch {
      // handled
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Truck className="w-5 h-5 text-orange-600" /> Supplier & PO
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingSup(null);
              setSupForm({ name: '', contact_person: '', phone: '', email: '', address: '' });
              setSupModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-4 h-4" /> Tambah Supplier
          </button>
          <button
            type="button"
            onClick={() => setPoModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700"
          >
            <Plus className="w-4 h-4" /> Buat PO Baru
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('suppliers')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'suppliers' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          Daftar Supplier
        </button>
        <button
          type="button"
          onClick={() => setTab('po')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold ${
            tab === 'po' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          Purchase Order (PO)
        </button>
      </div>

      {tab === 'suppliers' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <SearchInput value={suppliersFetch.search} onChange={suppliersFetch.handleSearchChange} placeholder="Cari supplier..." />
          {suppliersFetch.loading ? (
            <TableSkeleton rows={4} />
          ) : suppliersFetch.error ? (
            <ErrorState message={suppliersFetch.error} onRetry={suppliersFetch.refetch} />
          ) : suppliersFetch.data.length === 0 ? (
            <EmptyState title="Belum ada supplier" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Kontak</th>
                    <th className="px-4 py-3">Hutang PO</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliersFetch.data.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.address}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <p>{s.contact_person}</p>
                        <p>{s.phone}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{formatRp(s.total_debt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSup(s);
                            setSupForm(s);
                            setSupModal(true);
                          }}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteSup(s)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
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
            page={suppliersFetch.page}
            totalPages={suppliersFetch.pagination.totalPages}
            total={suppliersFetch.pagination.total}
            limit={suppliersFetch.limit}
            onPageChange={suppliersFetch.setPage}
            onLimitChange={suppliersFetch.handleLimitChange}
          />
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
          <SearchInput value={poFetch.search} onChange={poFetch.handleSearchChange} placeholder="Cari nomor PO atau supplier..." />
          {poFetch.loading ? (
            <TableSkeleton rows={4} />
          ) : poFetch.data.length === 0 ? (
            <EmptyState title="Belum ada Purchase Order" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">No. PO</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {poFetch.data.map((po) => (
                    <tr key={po.id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold">{po.po_number}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{po.supplier_name}</p>
                        <p className="text-xs text-slate-500">{formatDate(po.created_at)}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatRp(po.total_amount)}</td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold uppercase bg-blue-50 text-blue-700">
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {po.status !== 'diterima' && (
                          <button
                            type="button"
                            onClick={() => handleReceivePO(po.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                          >
                            <PackageCheck className="w-3.5 h-3.5" /> Terima Barang
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={poFetch.page}
            totalPages={poFetch.pagination.totalPages}
            total={poFetch.pagination.total}
            limit={poFetch.limit}
            onPageChange={poFetch.setPage}
            onLimitChange={poFetch.handleLimitChange}
          />
        </div>
      )}

      <Modal isOpen={supModal} onClose={() => setSupModal(false)} title={editingSup ? 'Edit Supplier' : 'Tambah Supplier'} size="sm">
        <form onSubmit={handleSaveSup} className="space-y-3 text-sm">
          <input
            type="text"
            required
            placeholder="Nama Supplier *"
            value={supForm.name}
            onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2"
          />
          <input
            type="text"
            placeholder="Contact Person"
            value={supForm.contact_person}
            onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2"
          />
          <input
            type="text"
            placeholder="Telepon"
            value={supForm.phone}
            onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2"
          />
          <textarea
            rows={2}
            placeholder="Alamat"
            value={supForm.address}
            onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSupModal(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-orange-600 text-white font-semibold">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={poModal} onClose={() => setPoModal(false)} title="Buat Purchase Order (PO)" size="sm">
        <form onSubmit={handleCreatePO} className="space-y-3 text-sm">
          <select
            required
            value={poForm.supplier_id}
            onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
          >
            <option value="">-- Pilih Supplier --</option>
            {suppliersFetch.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            required
            value={poForm.product_id}
            onChange={(e) => setPoForm({ ...poForm, product_id: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
          >
            <option value="">-- Pilih Produk --</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Stok: {p.stock})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-slate-600">Qty Beli</label>
              <input
                type="number"
                required
                value={poForm.qty}
                onChange={(e) => setPoForm({ ...poForm, qty: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="text-xs text-slate-600">Harga Beli/Unit</label>
              <input
                type="number"
                required
                value={poForm.buy_price}
                onChange={(e) => setPoForm({ ...poForm, buy_price: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-slate-600">Dibayar Dimuka (Rp)</label>
            <input
              type="number"
              value={poForm.paid_amount}
              onChange={(e) => setPoForm({ ...poForm, paid_amount: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPoModal(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-orange-600 text-white font-semibold">
              Buat PO
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteSup}
        onClose={() => setDeleteSup(null)}
        onConfirm={handleDeleteSup}
        message={`Hapus supplier "${deleteSup?.name}"?`}
      />
    </div>
  );
}
