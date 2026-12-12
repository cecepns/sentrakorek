import { useState } from 'react';
import { Users, Plus, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePaginatedFetch } from '@/hooks/usePaginatedFetch';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { request } from '@/utils/request';
import SearchInput from '@/components/SearchInput';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { AsyncApiSelect, SelectInput } from '@/components/SelectInput';
import { TableSkeleton, EmptyState, ErrorState } from '@/components/DataState';
import { useAuth } from '@/context/AuthContext';

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Semua Role' },
  { value: 'admin', label: 'Admin' },
  { value: 'sales', label: 'Sales / Kasir' },
  { value: 'toko', label: 'Akun Toko' },
];

const ROLE_OPTIONS = ROLE_FILTER_OPTIONS.filter((o) => o.value !== '');

const initialForm = {
  name: '',
  email: '',
  password: '',
  role: 'sales',
  phone: '',
  selectedStore: null,
  is_active: true,
};

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [roleFilter, setRoleFilter] = useState('');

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
  } = usePaginatedFetch(API_ENDPOINTS.USERS.LIST);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleRoleFilter = (val) => {
    setRoleFilter(val);
    setFilters(val ? { role: val } : {});
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name || '',
      email: u.email || '',
      password: '',
      role: u.role || 'sales',
      phone: u.phone || '',
      selectedStore: u.store_id ? { value: u.store_id, label: u.store_name || `Toko #${u.store_id}` } : null,
      is_active: u.is_active === 1,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      return toast.error('Nama dan No HP/WA wajib diisi');
    }
    if (!editing && !form.password.trim()) {
      return toast.error('Password wajib diisi untuk user baru');
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password || undefined,
        role: form.role,
        phone: form.phone,
        store_id: form.role === 'toko' ? form.selectedStore?.value || null : null,
        is_active: form.is_active,
      };
      if (editing) {
        await request({ method: 'PUT', url: API_ENDPOINTS.USERS.DETAIL(editing.id), data: payload });
        toast.success('User berhasil diperbarui');
      } else {
        await request({ method: 'POST', url: API_ENDPOINTS.USERS.LIST, data: payload });
        toast.success('User baru berhasil ditambahkan');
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
      await request({ method: 'DELETE', url: API_ENDPOINTS.USERS.DETAIL(deleteTarget.id) });
      toast.success('User berhasil dihapus');
      setDeleteTarget(null);
      refetch();
    } catch {
      // handled
    } finally {
      setDeleting(false);
    }
  };

  const roleBadge = {
    admin: 'bg-purple-100 text-purple-700',
    sales: 'bg-blue-100 text-blue-700',
    toko: 'bg-orange-100 text-orange-700',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-orange-600" /> Manajemen Users
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 shadow-xs"
        >
          <Plus className="w-4 h-4" /> Tambah User
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <SearchInput
            value={search}
            onChange={handleSearchChange}
            placeholder="Cari nama, email, atau no HP..."
            className="flex-1"
          />
          <SelectInput
            isSearchable={false}
            value={roleFilter}
            onChange={handleRoleFilter}
            options={ROLE_FILTER_OPTIONS}
            className="sm:w-48"
          />
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={refetch} />
        ) : data.length === 0 ? (
          <EmptyState title="Belum ada user" description="Tambahkan akun admin, sales, atau toko." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 rounded-l-xl">Nama & Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Toko Terkait</th>
                  <th className="px-4 py-3">No HP</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 rounded-r-xl text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${roleBadge[u.role] || 'bg-slate-100 text-slate-700'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.store_name || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.phone || '-'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                          title="Edit User"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {u.id !== currentUser?.id && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                            title="Hapus User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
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
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit User' : 'Tambah User Baru'} size="md">
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">No HP / WhatsApp *</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0812xxxxxxxx"
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email (Opsional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="opsional@toko.id"
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {editing ? 'Password Baru (kosongkan jika tetap)' : 'Password *'}
              </label>
              <input
                type="password"
                required={!editing}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full border border-slate-200 rounded-xl px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Role</label>
              <SelectInput
                isSearchable={false}
                value={form.role}
                onChange={(val) => setForm({ ...form, role: val })}
                options={ROLE_OPTIONS}
              />
            </div>
            {form.role === 'toko' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Hubungkan ke Toko</label>
                <AsyncApiSelect
                  endpoint={API_ENDPOINTS.STORES.LIST}
                  mapOption={(s) => ({ value: s.id, label: `${s.name} (${s.store_code})` })}
                  value={form.selectedStore}
                  onChange={(opt) => setForm({ ...form, selectedStore: opt })}
                  placeholder="Pilih toko..."
                />
              </div>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            Akun Aktif
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan User'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus User"
        message={`Hapus akun "${deleteTarget?.name}" (${deleteTarget?.email})?`}
      />
    </div>
  );
}
