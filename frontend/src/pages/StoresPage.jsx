import { useState, useEffect, useMemo } from 'react';
import { Plus, Edit2, Trash2, QrCode, Award, MapPin, Route } from 'lucide-react';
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
import { SelectInput } from '@/components/SelectInput';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';

const TIER_OPTIONS = [
  { value: 'retail', label: 'Retail' },
  { value: 'grosir', label: 'Grosir' },
  { value: 'vip', label: 'VIP' },
];

const initialForm = {
  store_code: '',
  barcode: '',
  name: '',
  owner_name: '',
  phone: '',
  address: '',
  city: '',
  province_code: '',
  province_name: '',
  regency_code: '',
  regency_name: '',
  district_code: '',
  district_name: '',
  village_code: '',
  village_name: '',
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
  const [routeStores, setRouteStores] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [printStore, setPrintStore] = useState(null);

  // Wilayah cascading options
  const [provinces, setProvinces] = useState([]);
  const [regencies, setRegencies] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [villages, setVillages] = useState([]);

  useEffect(() => {
    if (tab === 'rfm') {
      request({ url: API_ENDPOINTS.STORES.RFM, showErrorToast: false })
        .then((res) => setRfmData(res.data || []))
        .catch(() => {});
    } else if (tab === 'routes') {
      request({ url: API_ENDPOINTS.STORES.LIST, params: { limit: 100 }, showErrorToast: false })
        .then((res) => setRouteStores(res.data || []))
        .catch(() => {});
    }
  }, [tab]);

  useEffect(() => {
    if (!modalOpen || provinces.length > 0) return;
    request({ url: API_ENDPOINTS.WILAYAH.PROVINCES, showErrorToast: false })
      .then((res) => setProvinces((res.data || []).map((p) => ({ value: p.code, label: p.name }))))
      .catch(() => {});
  }, [modalOpen, provinces.length]);

  useEffect(() => {
    if (!modalOpen || !form.province_code) {
      setRegencies([]);
      return;
    }
    request({ url: API_ENDPOINTS.WILAYAH.REGENCIES(form.province_code), showErrorToast: false })
      .then((res) => setRegencies((res.data || []).map((r) => ({ value: r.code, label: r.name }))))
      .catch(() => setRegencies([]));
  }, [modalOpen, form.province_code]);

  useEffect(() => {
    if (!modalOpen || !form.regency_code) {
      setDistricts([]);
      return;
    }
    request({ url: API_ENDPOINTS.WILAYAH.DISTRICTS(form.regency_code), showErrorToast: false })
      .then((res) => setDistricts((res.data || []).map((d) => ({ value: d.code, label: d.name }))))
      .catch(() => setDistricts([]));
  }, [modalOpen, form.regency_code]);

  useEffect(() => {
    if (!modalOpen || !form.district_code) {
      setVillages([]);
      return;
    }
    request({ url: API_ENDPOINTS.WILAYAH.VILLAGES(form.district_code), showErrorToast: false })
      .then((res) => setVillages((res.data || []).map((v) => ({ value: v.code, label: v.name }))))
      .catch(() => setVillages([]));
  }, [modalOpen, form.district_code]);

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
      province_code: st.province_code || '',
      province_name: st.province_name || '',
      regency_code: st.regency_code || '',
      regency_name: st.regency_name || '',
      district_code: st.district_code || '',
      district_name: st.district_name || '',
      village_code: st.village_code || '',
      village_name: st.village_name || '',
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

  const groupedByDistrict = useMemo(() => {
    const groups = new Map();
    routeStores.forEach((st) => {
      const key = st.district_name ? `${st.district_name}${st.regency_name ? ` (${st.regency_name})` : ''}` : 'Belum Diatur Kecamatannya';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(st);
    });
    return Array.from(groups.entries());
  }, [routeStores]);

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

      <div className="flex flex-wrap gap-2">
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
          onClick={() => setTab('routes')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 ${
            tab === 'routes' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'
          }`}
        >
          <Route className="w-4 h-4" /> Rute per Kecamatan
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
          <SearchInput value={search} onChange={handleSearchChange} placeholder="Cari nama toko, kode, barcode, atau kecamatan..." />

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
                    <th className="px-4 py-3">Wilayah (Kecamatan)</th>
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
                          {st.owner_name} • {st.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {st.district_name ? (
                          <div>
                            <p className="font-semibold text-slate-800">
                              Kec. {st.district_name}
                              {st.village_name ? `, Kel. ${st.village_name}` : ''}
                            </p>
                            <p>{st.regency_name}</p>
                          </div>
                        ) : (
                          <span>{st.city || '-'}</span>
                        )}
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
      ) : tab === 'routes' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {groupedByDistrict.map(([districtLabel, storesInGroup]) => (
            <div key={districtLabel} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-orange-600 shrink-0" />
                  <span>{districtLabel}</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 text-xs font-bold">
                  {storesInGroup.length} toko
                </span>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {storesInGroup.map((st) => (
                  <div key={st.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-800 truncate">{st.name}</p>
                      <p className="text-xs text-slate-500 truncate">{st.address || st.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrintStore(st)}
                      className="p-2 rounded-lg bg-white border border-slate-200 text-orange-600 hover:bg-orange-50 shrink-0"
                      title="Barcode Toko"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Tier Harga</label>
              <SelectInput
                isSearchable={false}
                value={form.tier}
                onChange={(val) => setForm({ ...form, tier: val })}
                options={TIER_OPTIONS}
              />
            </div>

            {/* Wilayah Cascading: Provinsi -> Kabupaten -> Kecamatan */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Provinsi</label>
              <SelectInput
                value={form.province_code}
                onChange={(val) => {
                  const found = provinces.find((p) => p.value === val);
                  setForm({
                    ...form,
                    province_code: val,
                    province_name: found?.label || '',
                    regency_code: '',
                    regency_name: '',
                    district_code: '',
                    district_name: '',
                    village_code: '',
                    village_name: '',
                  });
                }}
                options={provinces}
                placeholder="Pilih Provinsi..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kabupaten / Kota</label>
              <SelectInput
                value={form.regency_code}
                onChange={(val) => {
                  const found = regencies.find((r) => r.value === val);
                  setForm({
                    ...form,
                    regency_code: val,
                    regency_name: found?.label || '',
                    city: found?.label || form.city,
                    district_code: '',
                    district_name: '',
                    village_code: '',
                    village_name: '',
                  });
                }}
                options={regencies}
                placeholder={form.province_code ? 'Pilih Kabupaten/Kota...' : 'Pilih Provinsi dulu'}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kecamatan (Rute)</label>
              <SelectInput
                value={form.district_code}
                onChange={(val) => {
                  const found = districts.find((d) => d.value === val);
                  setForm({
                    ...form,
                    district_code: val,
                    district_name: found?.label || '',
                    village_code: '',
                    village_name: '',
                  });
                }}
                options={districts}
                placeholder={form.regency_code ? 'Pilih Kecamatan...' : 'Pilih Kabupaten dulu'}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Kelurahan / Desa</label>
              <SelectInput
                value={form.village_code}
                onChange={(val) => {
                  const found = villages.find((v) => v.value === val);
                  setForm({
                    ...form,
                    village_code: val,
                    village_name: found?.label || '',
                  });
                }}
                options={villages}
                placeholder={form.district_code ? 'Pilih Kelurahan/Desa...' : 'Pilih Kecamatan dulu'}
              />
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
        subtitle={`${printStore?.store_code}${printStore?.district_name ? ` • Kec. ${printStore.district_name}` : ''}`}
        extraInfo="Scan saat kunjungan untuk langsung transaksi"
      />
    </div>
  );
}
