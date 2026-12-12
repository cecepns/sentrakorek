import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Phone, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import Logo from '@/components/Logo';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('081111222333');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!phone || !password) {
      toast.error('Nomor HP/WA dan password wajib diisi');
      return;
    }
    setLoading(true);
    try {
      const user = await login(phone, password);
      toast.success(`Selamat datang, ${user.name}!`);
      navigate(user.role === 'toko' ? '/toko-order' : '/');
    } catch {
      // handled in request util
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 space-y-6">
        <div className="flex flex-col items-center space-y-2">
          <Logo size="lg" dark />
          <p className="text-xs text-slate-500">Masuk dengan Nomor HP / WhatsApp</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Nomor HP / WhatsApp</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="0812xxxxxxxx"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-orange-600 text-white font-semibold text-sm hover:bg-orange-700 disabled:opacity-50 transition-colors shadow-md shadow-orange-600/20"
          >
            {loading ? 'Memproses...' : 'Masuk ke Aplikasi'}
          </button>
        </form>

        <div className="bg-slate-50 rounded-2xl p-4 text-xs text-slate-600 space-y-1.5 border border-slate-100">
          <p className="font-semibold text-slate-700">Akun Demo (Password: password123):</p>
          <div className="flex justify-between">
            <span>Admin:</span>
            <button type="button" onClick={() => setPhone('081111222333')} className="text-orange-600 font-medium hover:underline">
              081111222333
            </button>
          </div>
          <div className="flex justify-between">
            <span>Sales Lapangan:</span>
            <button type="button" onClick={() => setPhone('081222333444')} className="text-orange-600 font-medium hover:underline">
              081222333444
            </button>
          </div>
          <div className="flex justify-between">
            <span>Akun Toko:</span>
            <button type="button" onClick={() => setPhone('081234567890')} className="text-orange-600 font-medium hover:underline">
              081234567890
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link to="/katalog" className="text-slate-600 font-medium hover:underline">
            Lihat Katalog Produk
          </Link>
          <Link to="/register" className="text-orange-600 font-semibold hover:underline">
            Daftar Akun Baru
          </Link>
        </div>
      </div>
    </div>
  );
}
