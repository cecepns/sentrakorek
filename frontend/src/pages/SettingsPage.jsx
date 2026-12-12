import { useEffect, useState } from 'react';
import { Settings, Save, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { getImageUrl } from '@/utils/format';
import { TableSkeleton } from '@/components/DataState';

export default function SettingsPage() {
  const [form, setForm] = useState({ site_name: '', address: '', whatsapp_number: '', logo_url: '' });
  const [logoFile, setLogoFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    request({ url: API_ENDPOINTS.SETTINGS.BASE, showErrorToast: false })
      .then((res) => {
        if (res.data) {
          setForm({
            site_name: res.data.site_name || '',
            address: res.data.address || '',
            whatsapp_number: res.data.whatsapp_number || '',
            logo_url: res.data.logo_url || '',
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('site_name', form.site_name);
      fd.append('address', form.address);
      fd.append('whatsapp_number', form.whatsapp_number);
      if (logoFile) fd.append('logo', logoFile);

      const res = await request({ method: 'PUT', url: API_ENDPOINTS.SETTINGS.BASE, data: fd });
      setForm((prev) => ({ ...prev, logo_url: res.data?.logo_url || prev.logo_url }));
      setLogoFile(null);
      toast.success('Pengaturan landing page berhasil disimpan');
    } catch {
      // handled
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <TableSkeleton rows={4} />;

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-5 h-5 text-orange-600" /> Pengaturan Landing Page
        </h2>
        <Link
          to="/katalog"
          target="_blank"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Lihat Katalog
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-sm">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1.5">Logo Toko</label>
          <div className="flex items-center gap-4">
            {logoFile ? (
              <img src={URL.createObjectURL(logoFile)} alt="Preview" className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
            ) : form.logo_url ? (
              <img src={getImageUrl(form.logo_url)} alt="Logo" className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">Default</div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
              className="text-xs text-slate-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Nama Toko / Brand</label>
          <input
            type="text"
            required
            value={form.site_name}
            onChange={(e) => setForm({ ...form, site_name: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Nomor WhatsApp (Floating Button)</label>
          <input
            type="tel"
            value={form.whatsapp_number}
            onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
            placeholder="081111222333"
            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Alamat Lengkap</label>
          <textarea
            rows={3}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>
    </div>
  );
}
