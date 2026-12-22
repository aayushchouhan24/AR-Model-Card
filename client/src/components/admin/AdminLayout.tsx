import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import { LayoutDashboard, PlusCircle, LogOut, ChevronDown, Users } from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
  noScroll?: boolean;
}

const baseNav = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/dashboard/new', label: 'Create', icon: PlusCircle },
];

export default function AdminLayout({ children, noScroll = false }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useAuthStore();
  const navItems = user?.role === 'admin' ? [...baseNav, { path: '/dashboard/admin', label: 'Users', icon: Users }] : baseNav;

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="flex h-screen w-full screentone overflow-hidden text-foreground font-sans">

      {/* Sidebar (Desktop only) */}
      <aside className="ink-panel hidden md:flex w-72 sky shadow-[3px_0_0_#1d2142] flex-col shrink-0 relative z-10">
        <div className="p-8">
          <h1 className="manga-logo">AR <span>Studio</span></h1>
          <p className="pixel-label text-[10px] text-white/80 mt-3">Studio · control room</p>
        </div>

        <nav className="flex-1 px-4 mt-4 space-y-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`group flex items-center gap-3 px-4 py-2.5 pixel-label text-xs transition-all duration-200
                  ${isActive
                        ? 'bg-[#fff] text-[#1d2142] shadow-[0_0_0_3px_#1d2142]'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                      }`}
              >
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isActive ? 'text-[#e5383b]' : 'text-white'}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 mt-auto space-y-4">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 pixel-label text-xs
              text-white hover:bg-white/15 shadow-[0_0_0_2px_#fff] transition-all duration-200"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
          
          <div className="flex items-center gap-3 px-4 py-2 border-t border-white/5 pt-4">
            <div className="w-9 h-9 rounded-full bg-manga-red flex items-center justify-center text-sm font-bold text-white shrink-0">
              {(user?.name || user?.email || '?')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white truncate">{user?.name || user?.email || 'Account'}</div>
              <div className="text-xs text-zinc-500 truncate">{user?.role === 'admin' ? 'Admin · unlimited' : 'Free plan'}</div>
            </div>
            <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`flex-1 relative z-10 bg-transparent flex flex-col mb-16 md:mb-0 ${noScroll ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        <div className={`p-4 md:p-8 ${noScroll ? 'h-full flex flex-col overflow-hidden' : 'space-y-4 md:space-y-8'}`}>{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <div className="ink-panel md:hidden fixed bottom-0 left-0 right-0 h-16 sky-flat shadow-[0_-3px_0_#1d2142] z-50 flex items-center justify-around px-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
          const Icon = item.icon;
          return (
            <Link key={item.path} to={item.path} className={`flex flex-col items-center justify-center w-16 h-full transition-colors ${isActive ? 'text-[#ffd23f]' : 'text-white'}`}>
              <Icon className="w-5 h-5 mb-1" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
        <button onClick={handleLogout} className="flex flex-col items-center justify-center w-16 h-full text-zinc-500 hover:text-white transition-colors">
          <LogOut className="w-5 h-5 mb-1" />
          <span className="text-[10px] font-medium">Logout</span>
        </button>
      </div>
    </div>
  );
}

