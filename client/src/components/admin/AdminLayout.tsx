import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import { LayoutDashboard, PlusCircle, LogOut, ChevronDown } from 'lucide-react';

interface AdminLayoutProps {
  children: React.ReactNode;
  noScroll?: boolean;
}

const navItems = [
  { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/admin/experiences/new', label: 'Create', icon: PlusCircle },
];

export default function AdminLayout({ children, noScroll = false }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuthStore();

  function handleLogout() {
    logout();
    navigate('/admin/login');
  }

  return (
    <div className="flex h-screen w-full bg-[#0A0A0C] overflow-hidden text-foreground font-sans">
      {/* Background ambient radial glows */}
      <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-[600px] h-[600px] bg-indigo-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Sidebar (Desktop only) */}
      <aside className="hidden md:flex w-72 bg-gradient-to-b from-[#0b0b10] to-[#0f0f13] border-r border-white/5 flex-col shrink-0 relative z-10">
        <div className="p-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-transparent gradient-text">
            AR Studio
          </h1>
          <p className="text-[11px] font-semibold tracking-widest text-zinc-500 uppercase mt-1">
            Control Center
          </p>
        </div>

        <nav className="flex-1 px-4 mt-4 space-y-2">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/admin' && location.pathname.startsWith(item.path));
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`group flex items-center gap-3 px-4 py-2.5 rounded-full text-sm font-medium transition-all duration-200
                  ${isActive
                        ? 'bg-white/5 text-white border border-white/6 shadow-sm'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                      }`}
              >
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isActive ? 'bg-zinc-700 text-white' : 'bg-transparent text-zinc-400 group-hover:bg-white/5 group-hover:text-white'}`}>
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
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium
              text-zinc-300 hover:bg-white/5 hover:text-white border border-white/10 transition-all duration-200"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
          
          <div className="flex items-center gap-3 px-4 py-2 border-t border-white/5 pt-4">
            <div className="w-9 h-9 rounded-full bg-violet-600 flex items-center justify-center text-sm font-bold text-white shrink-0">
              A
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white truncate">admin</div>
              <div className="text-xs text-zinc-500 truncate">Administrator</div>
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
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-[#0b0b10] border-t border-white/5 z-50 flex items-center justify-around px-2">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || (item.path !== '/admin' && location.pathname.startsWith(item.path));
          const Icon = item.icon;
          return (
            <Link key={item.path} to={item.path} className={`flex flex-col items-center justify-center w-16 h-full transition-colors ${isActive ? 'text-primary' : 'text-zinc-500 hover:text-white'}`}>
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

