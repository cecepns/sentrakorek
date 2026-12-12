import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Barcode, Download, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePaginatedFetch } from '@/hooks/usePaginatedFetch';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { request } from '@/utils/request';
import { formatDate, formatRp, getImageUrl } from '@/utils/format';
import SearchInput from '@/components/SearchInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import BarcodePrintModal from '@/components/BarcodePrintModal';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';

const initialForm = {
  sku: '',
  barcode: '',
  name: '',
  category_id: '',
  unit: 'pcs',
  buy_price: '',
  retail_price: '',
  stock: '',
  min_stock: '10',
  batch_number: '',
  expiry_date: '',
  has_serial_number: false,
  variants_text: '',
  wholesale_min_qty: '25',
  wholesale_price: '',
};

export default function ProductsPage() {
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
  } = usePaginatedFetch(API_ENDPOINTS.PRODUCTS.LIST);

  const [categories, setCategories] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [printProduct, setPrintProduct] = useState(null);

  useEffect(() => {
    request({ url: API_ENDPOINTS.CATEGORIES.LIST, params: { limit: 100 }, showErrorToast: false })
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setEditingItem(null);
    setForm(initialForm);
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setForm({
      sku: item.sku || '',
      barcode: item.barcode || '',
      name: item.name || '',
      category_id: item.category_id || '',
      unit: item.unit || 'pcs',
      buy_price: item.buy_price || '',
      retail_price: item.retail_price || '',
      stock: item.stock || '',
      min_stock: item.min_stock || '10',
      batch_number: item.batch_number || '',
      expiry_date: item.expiry_date ? item.expiry_date.slice(0, 10) : '',
      has_serial_number: !!item.has_serial_number,
      variants_text: (item.variants || []).join(', '),
      wholesale_min_qty: item.wholesale_tiers?.[0]?.min_qty || '',
      wholesale_price: item.wholesale_tiers?.[0]?.price || '',
    });
    setImageFile(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Nama produk wajib diisi');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('sku', form.sku);
      fd.append('barcode', form.barcode);
      fd.append('name', form.name);
      if (form.category_id) fd.append('category_id', form.category_id);
      fd.append('unit', form.unit);
      fd.append('buy_price', form.buy_price || 0);
      fd.append('retail_price', form.retail_price || 0);
      fd.append('stock', form.stock || 0);
      fd.append('min_stock', form.min_stock || 10);
      fd.append('batch_number', form.batch_number);
      if (form.expiry_date) fd.append('expiry_date', form.expiry_date);
      fd.append('has_serial_number', form.has_serial_number);
      const variantsArr = form.variants_text
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
      fd.append('variants', JSON.stringify(variantsArr));
      const tiers =
        form.wholesale_min_qty && form.wholesale_price
          ? [{ min_qty: Number(form.wholesale_min_qty), price: Number(form.wholesale_price) }]
          : [];
      fd.append('wholesale_tiers', JSON.stringify(tiers));
      if (imageFile) fd.append('image', imageFile);

      if (editingItem) {
        await request({ method: 'PUT', url: API_ENDPOINTS.PRODUCTS.DETAIL(editingItem.id), data: fd });
        toast.success('Produk berhasil diperbarui');
      } else {
        await request({ method: 'POST', url: API_ENDPOINTS.PRODUCTS.LIST, data: fd });
        toast.success('Produk berhasil ditambahkan');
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
      await request({ method: 'DELETE', url: API_ENDPOINTS.PRODUCTS.DETAIL(deleteTarget.id) });
      toast.success('Produk berhasil dihapus');
      setDeleteTarget(null);
      refetch();
    } catch {
      // handled
    } finally {
      setDeleting(false);
    }
  };

  const exportCsv = () => {
    const header = ['SKU', 'Barcode', 'Nama', 'Kategori', 'Stok', 'Harga Beli', 'Harga Ecer'];
    const rows = data.map((p) => [p.sku, p.barcode, `"${p.name}"`, p.category_name || '-', p.stock, p.buy_price, p.retail_price]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'produk-sentrakorekapi.csv';
    a.click();
    toast.success('Data produk diekspor ke CSV');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900">Produk & Stok</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> Ekspor CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Tambah Produk
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <SearchInput value={search} onChange={handleSearchChange} placeholder="Cari nama produk, SKU, atau barcode..." />

        {loading ? (
          <TableSkeleton rows={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyState title="Produk tidak ditemukan" description="Tambahkan produk baru atau ubah kata kunci pencarian." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Produk</th>
                  <th className="px-4 py-3">SKU / Barcode</th>
                  <th className="px-4 py-3">Harga Ecer & Grosir</th>
                  <th className="px-4 py-3">Stok</th>
                  <th className="px-4 py-3">Batch / Exp</th>
                  <th className="px-4 py-3 rounded-r-xl text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.image_url ? (
                          <img src={getImageUrl(p.image_url)} alt={p.name} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-800">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.category_name || 'Tanpa Kategori'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-slate-700">{p.sku}</p>
                      <p className="font-mono text-xs text-slate-500">{p.barcode}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{formatRp(p.retail_price)}</p>
                      {p.wholesale_tiers?.length > 0 && (
                        <p className="text-xs text-blue-600">
                          Grosir ≥{p.wholesale_tiers[0].min_qty}: {formatRp(p.wholesale_tiers[0].price)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          p.stock <= p.min_stock ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.stock} {p.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{p.batch_number || '-'}</p>
                      <p>{p.expiry_date ? formatDate(p.expiry_date) : '-'}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintProduct(p)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Cetak Barcode"
                        >
                          <Barcode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                          title="Hapus"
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

      {/* Create / Edit Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editingItem ? 'Edit Produk' : 'Tambah Produk Baru'} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Produk *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kategori</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
              >
                <option value="">-- Pilih Kategori --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">SKU (Opsional, auto jika kosong)</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Barcode (Opsional, auto jika kosong)</label>
              <input
                type="text"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Harga Beli (Modal)</label>
              <input
                type="number"
                value={form.buy_price}
                onChange={(e) => setForm({ ...form, buy_price: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Harga Jual Ecer *</label>
              <input
                type="number"
                required
                value={form.retail_price}
                onChange={(e) => setForm({ ...form, retail_price: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Min Qty Grosir</label>
              <input
                type="number"
                value={form.wholesale_min_qty}
                onChange={(e) => setForm({ ...form, wholesale_min_qty: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Harga Grosir</label>
              <input
                type="number"
                value={form.wholesale_price}
                onChange={(e) => setForm({ ...form, wholesale_price: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Stok Saat Ini</label>
              <input
                type="number"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Satuan Dasar</label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Batch Produksi</label>
              <input
                type="text"
                value={form.batch_number}
                onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal Kadaluarsa</label>
              <input
                type="date"
                value={form.expiry_date}
                onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Varian (pisahkan koma, cth: Merah, Biru, Hitam)</label>
              <input
                type="text"
                value={form.variants_text}
                onChange={(e) => setForm({ ...form, variants_text: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Foto Produk</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        message={`Hapus produk "${deleteTarget?.name}"?`}
      />

      <BarcodePrintModal
        isOpen={!!printProduct}
        onClose={() => setPrintProduct(null)}
        title={printProduct?.name}
        code={printProduct?.barcode}
        subtitle={`SKU: ${printProduct?.sku}`}
        extraInfo={`Ecer: ${formatRp(printProduct?.retail_price)}`}
      />
    </div>
  );
}
