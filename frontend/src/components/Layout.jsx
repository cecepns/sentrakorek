import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  Bell,
  Package,
  Store,
  Tag,
  Truck,
  BarChart3,
  Wallet,
  Users,
  Settings,
  Globe,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '@/context/AuthContext';
import { request } from '@/utils/request';
import { API_ENDPOINTS } from '@/utils/endpoints';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [unreadOrders, setUnreadOrders] = useState(0);

  const isToko = user?.role === 'toko';

  useEffect(() => {
    if (isToko) return;
    const fetchNotif = async () => {
      try {
        const res = await request({ url: API_ENDPOINTS.ORDERS.NOTIFICATIONS, showErrorToast: false });
        setUnreadOrders(res.data?.unreadCount || 0);
      } catch {
        // silent
      }
    };
    fetchNotif();
    const interval = setInterval(fetchNotif, 15000);
    return () => clearInterval(interval);
  }, [isToko]);

  const navItems = isToko
    ? [
        { to: '/toko-order', icon: ShoppingBag, label: 'Order Barang' },
        { to: '/orders', icon: Bell, label: 'Riwayat Pesanan' },
      ]
    : [
        { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/pos', icon: ShoppingCart, label: 'Kasir & Kunjungan' },
        { to: '/orders', icon: Bell, label: 'Pesanan Toko', badge: unreadOrders },
        { to: '/toko-order', icon: ShoppingBag, label: 'Portal Order Toko' },
        { to: '/products', icon: Package, label: 'Produk & Stok' },
        { to: '/stores', icon: Store, label: 'Toko & Barcode' },
        { to: '/receivables', icon: Wallet, label: 'Piutang Toko' },
        { to: '/promotions', icon: Tag, label: 'Promosi' },
        { to: '/suppliers', icon: Truck, label: 'Supplier & PO' },
        { to: '/reports', icon: BarChart3, label: 'Laporan Lengkap' },
        { to: '/katalog', icon: Globe, label: 'Katalog Publik' },
        ...(user?.role === 'admin'
          ? [
              { to: '/users', icon: Users, label: 'Manajemen Users' },
              { to: '/settings', icon: Settings, label: 'Pengaturan' },
            ]
          : []),
      ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-dvh bg-slate-900 text-slate-100 flex flex-col transition-all duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-20' : 'w-64'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
          <Logo size="md" showText={!collapsed} />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            title="Collapse Sidebar"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <item.icon className="w-5 h-5 shrink-0" />
              {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
              {!collapsed && item.badge > 0 && (
                <span className="px-2 py-0.5 text-xs font-bold bg-red-500 text-white rounded-full">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800">
          {!collapsed && (
            <div className="px-3 py-2 mb-2 rounded-xl bg-slate-800/70">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-400 uppercase">{user?.role}</p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-semibold text-slate-800 truncate">
              Cahaya Mulur Barokah
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {!isToko && (
              <button
                type="button"
                onClick={() => navigate('/orders')}
                className="relative p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Notifikasi Pesanan Masuk"
              >
                <Bell className="w-5 h-5" />
                {unreadOrders > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadOrders}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold transition-colors"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
