import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Truck, ShoppingCart, PackageCheck, Printer, Bluetooth, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePaginatedFetch } from '@/hooks/usePaginatedFetch';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { request } from '@/utils/request';
import { formatDateTime, formatRp } from '@/utils/format';
import { printReceiptThermal } from '@/utils/bluetoothPrinter';
import SearchInput from '@/components/SearchInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import ThermalReceiptModal from '@/components/ThermalReceiptModal';
import { AsyncApiSelect, SelectInput } from '@/components/SelectInput';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';
import { useAuth } from '@/context/AuthContext';

const STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'pending', label: 'Pending (Baru)' },
  { value: 'diproses', label: 'Diproses' },
  { value: 'dikirim', label: 'Dikirim' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
];

const EDIT_STATUS_OPTIONS = STATUS_OPTIONS.filter((o) => o.value !== '');

export default function OrdersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isToko = user?.role === 'toko';
  const [statusFilter, setStatusFilter] = useState('');

  const [printOrder, setPrintOrder] = useState(null);
  const [editOrder, setEditOrder] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'pending', discount_total: 0, shipping_cost: 0, notes: '', items: [] });
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
    setFilters,
    pagination,
    refetch,
  } = usePaginatedFetch(API_ENDPOINTS.ORDERS.LIST);

  const handleStatusFilter = (val) => {
    setStatusFilter(val);
    setFilters(val ? { status: val } : {});
    setPage(1);
  };

  const handleUpdateStatus = async (orderId, status) => {
    try {
      await request({ method: 'PUT', url: API_ENDPOINTS.ORDERS.STATUS(orderId), data: { status } });
      toast.success(`Status pesanan diubah ke ${status}`);
      refetch();
    } catch {
      // handled
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await request({ method: 'PUT', url: API_ENDPOINTS.ORDERS.READ_ALL_NOTIF });
      toast.success('Semua notifikasi ditandai sudah dibaca');
      refetch();
    } catch {
      // handled
    }
  };

  const openPrintReceipt = (ord) => {
    setPrintOrder({
      invoice_number: ord.order_number,
      store_name: ord.store_name,
      payment_method: 'Order Toko',
      created_at: ord.created_at,
      subtotal: ord.subtotal,
      discount_amount: ord.discount_total,
      tax_percent: 0,
      tax_amount: 0,
      shipping_cost: ord.shipping_cost,
      grand_total: ord.grand_total,
      paid_amount: 0,
      change_amount: 0,
      items: ord.items || [],
    });
  };

  const handleDirectBluetoothPrint = async (ord) => {
    try {
      const txPayload = {
        invoice_number: ord.order_number,
        store_name: ord.store_name,
        payment_method: 'Order Toko',
        created_at: ord.created_at,
        subtotal: ord.subtotal,
        discount_amount: ord.discount_total,
        shipping_cost: ord.shipping_cost,
        grand_total: ord.grand_total,
        paid_amount: 0,
        change_amount: 0,
        items: ord.items || [],
      };
      const deviceName = await printReceiptThermal({ transaction: txPayload, paperSize: '58' });
      toast.success(`Struk order dicetak ke ${deviceName}`);
    } catch (err) {
      toast.error(err.message || 'Gagal mencetak ke printer Bluetooth');
    }
  };

  const openEditModal = (ord) => {
    setEditOrder(ord);
    setEditForm({
      status: ord.status,
      discount_total: Number(ord.discount_total || 0),
      shipping_cost: Number(ord.shipping_cost || 0),
      notes: ord.notes || '',
      items: (ord.items || []).map((it) => ({ ...it })),
    });
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await request({
        method: 'PUT',
        url: API_ENDPOINTS.ORDERS.DETAIL(editOrder.id),
        data: editForm,
      });
      toast.success('Pesanan berhasil diperbarui');
      setEditOrder(null);
      refetch();
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await request({ method: 'DELETE', url: API_ENDPOINTS.ORDERS.DETAIL(deleteTarget.id) });
      toast.success('Pesanan berhasil dihapus');
      setDeleteTarget(null);
      refetch();
    } catch {
      // handled
    } finally {
      setDeleting(false);
    }
  };

  const statusBadge = {
    pending: 'bg-amber-100 text-amber-800',
    diproses: 'bg-blue-100 text-blue-800',
    dikirim: 'bg-indigo-100 text-indigo-800',
    selesai: 'bg-emerald-100 text-emerald-800',
    dibatalkan: 'bg-red-100 text-red-800',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-orange-600" />
          {isToko ? 'Riwayat Pesanan' : 'Pesanan Toko'}
        </h2>

        {!isToko && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600" /> Tandai Semua Dibaca
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={handleSearchChange}
            placeholder="Cari no order atau nama toko..."
            className="flex-1"
          />
          <SelectInput
            isSearchable={false}
            value={statusFilter}
            onChange={handleStatusFilter}
            options={STATUS_OPTIONS}
            className="sm:w-52"
          />
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyState title="Belum ada pesanan" description="Pesanan dari toko akan muncul di sini." />
        ) : (
          <div className="space-y-3">
            {data.map((ord) => (
              <div
                key={ord.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  ord.is_read_notif === 0 && !isToko
                    ? 'border-orange-400 bg-orange-50/30'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900">{ord.order_number}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${statusBadge[ord.status]}`}>
                        {ord.status}
                      </span>
                      {ord.is_read_notif === 0 && !isToko && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white">
                          BARU
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-700 mt-0.5">
                      {ord.store_name} ({ord.store_code}) • {ord.store_phone}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(ord.created_at)}</p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-500">Total Pesanan</p>
                    <p className="text-lg font-bold text-slate-900">{formatRp(ord.grand_total)}</p>
                  </div>
                </div>

                {/* Items */}
                <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-xs">
                  {(ord.items || []).map((it) => (
                    <div key={it.id} className="space-y-0.5">
                      <div className="flex justify-between items-center">
                        <span>
                          <strong className="text-slate-800">{it.product_name}</strong> ({it.qty} {it.unit}) •{' '}
                          <span className="uppercase text-slate-500">[{it.price_type}]</span>
                        </span>
                        <span className="font-semibold text-slate-800">{formatRp(it.subtotal)}</span>
                      </div>
                      {Number(it.bonus_qty) > 0 && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          + Bonus: {it.bonus_note || it.product_name} - {it.bonus_qty} pcs
                        </p>
                      )}
                    </div>
                  ))}
                  {ord.notes && <p className="text-slate-500 italic pt-1 border-t border-slate-200">Catatan: {ord.notes}</p>}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleDirectBluetoothPrint(ord)}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
                    >
                      <Bluetooth className="w-3.5 h-3.5" /> Thermal Bluetooth
                    </button>
                    <button
                      type="button"
                      onClick={() => openPrintReceipt(ord)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Preview / Cetak
                    </button>

                    {!isToko && ord.status !== 'selesai' && ord.status !== 'dibatalkan' && (
                      <>
                        {ord.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(ord.id, 'diproses')}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5"
                          >
                            <PackageCheck className="w-3.5 h-3.5" /> Proses
                          </button>
                        )}
                        {(ord.status === 'pending' || ord.status === 'diproses') && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(ord.id, 'dikirim')}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 inline-flex items-center gap-1.5"
                          >
                            <Truck className="w-3.5 h-3.5" /> Dikirim
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigate('/pos', { state: { order: ord } })}
                          className="px-3 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 inline-flex items-center gap-1.5"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" /> Checkout Kasir
                        </button>
                      </>
                    )}
                  </div>

                  {!isToko && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(ord)}
                        className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                        title="Edit Pesanan"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ord)}
                        className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                        title="Hapus Pesanan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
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

      {/* Modal Edit Pesanan */}
      <Modal isOpen={!!editOrder} onClose={() => setEditOrder(null)} title={`Edit Pesanan ${editOrder?.order_number}`} size="md">
        <form onSubmit={handleEditSave} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Status Pesanan</label>
            <SelectInput
              isSearchable={false}
              value={editForm.status}
              onChange={(val) => setEditForm({ ...editForm, status: val })}
              options={EDIT_STATUS_OPTIONS}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600">Item Pesanan</label>
            {editForm.items.map((it, idx) => (
              <div key={it.id || idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800 truncate">{it.product_name}</p>
                    <p className="text-xs text-slate-500">{formatRp(it.unit_price)} / {it.unit}</p>
                  </div>
                  <input
                    type="number"
                    min="1"
                    value={it.qty}
                    onChange={(e) => {
                      const qty = Math.max(1, parseInt(e.target.value, 10) || 1);
                      setEditForm((prev) => ({
                        ...prev,
                        items: prev.items.map((row, i) => (i === idx ? { ...row, qty } : row)),
                      }));
                    }}
                    className="w-20 border border-slate-200 rounded-lg px-2.5 py-1.5 text-center font-semibold bg-white"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="col-span-2">
                    <AsyncApiSelect
                      compact
                      endpoint={API_ENDPOINTS.PRODUCTS.LIST}
                      mapOption={(p) => ({ value: p.id, label: p.name })}
                      value={
                        it.bonus_product_id
                          ? { value: it.bonus_product_id, label: it.bonus_note || 'Produk Bonus' }
                          : null
                      }
                      onChange={(opt) =>
                        setEditForm((prev) => ({
                          ...prev,
                          items: prev.items.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  bonus_product_id: opt ? opt.value : null,
                                  bonus_note: opt ? opt.label : '',
                                }
                              : row
                          ),
                        }))
                      }
                      placeholder="Pilih barang bonus (opsional)..."
                    />
                  </div>
                  <input
                    type="number"
                    min="0"
                    placeholder="Bonus pcs"
                    value={it.bonus_qty || ''}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        items: prev.items.map((row, i) =>
                          i === idx ? { ...row, bonus_qty: Math.max(0, parseInt(e.target.value, 10) || 0) } : row
                        ),
                      }))
                    }
                    className="h-[34px] border border-slate-200 rounded-lg px-2 text-center font-semibold bg-white"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Diskon (Rp)</label>
              <input
                type="number"
                min="0"
                value={editForm.discount_total}
                onChange={(e) => setEditForm({ ...editForm, discount_total: Number(e.target.value || 0) })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ongkir (Rp)</label>
              <input
                type="number"
                min="0"
                value={editForm.shipping_cost}
                onChange={(e) => setEditForm({ ...editForm, shipping_cost: Number(e.target.value || 0) })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
            <textarea
              rows={2}
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full border border-slate-200 rounded-xl px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditOrder(null)} className="px-4 py-2 rounded-xl border border-slate-200">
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

      {/* Confirm Delete Pesanan */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteOrder}
        loading={deleting}
        title="Hapus Pesanan"
        message={`Hapus pesanan "${deleteTarget?.order_number}" dari ${deleteTarget?.store_name}?`}
      />

      {/* Cetak Struk Pesanan */}
      <ThermalReceiptModal isOpen={!!printOrder} onClose={() => setPrintOrder(null)} transaction={printOrder} />
    </div>
  );
}
