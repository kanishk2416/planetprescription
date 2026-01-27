
import React, { useEffect, useState } from 'react';
import { 
  Users, Truck, Scale, Settings, 
  BarChart3, LogOut, ChevronDown, Bell
} from 'lucide-react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { getActiveUser, setActiveUser, AdminProfile } from '../../utils/storage';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [admin, setAdmin] = useState<AdminProfile | null>(null);

  useEffect(() => {
    const activeUser = getActiveUser();
    if (activeUser && 'email' in activeUser) {
      setAdmin(activeUser as AdminProfile);
    } else {
      navigate('/auth/admin');
    }
  }, [navigate]);

  const handleLogout = () => {
    setActiveUser(null);
    navigate('/');
  };

  const isActive = (path: string) => {
    if (path === '/admin') {
        return location.pathname === '/admin';
    }
    return location.pathname.startsWith(path);
  }

  if (!admin) {
    return null; // Or a loading spinner
  }

  return (
    <div className="flex h-screen bg-slate-900 text-white font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-800/50 backdrop-blur-sm border-r border-slate-700 flex flex-col">
        <div className="p-6 text-center border-b border-slate-700">
          <div className="flex items-center justify-center gap-2">
            <Logo className="h-8 w-auto" />
            <span className="text-xl font-bold tracking-tight">Control Tower</span>
          </div>
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-2">
          <AdminNavItem 
            icon={BarChart3} 
            label="Overview" 
            active={isActive('/admin')} 
            onClick={() => navigate('/admin')} 
          />
          <AdminNavItem 
            icon={Users} 
            label="User Management" 
            active={isActive('/admin/users')} 
            onClick={() => navigate('/admin/users')} 
          />
          <AdminNavItem 
            icon={Truck} 
            label="Agent Fleet" 
            active={isActive('/admin/fleet')} 
            onClick={() => navigate('/admin/fleet')} 
          />
          <AdminNavItem 
            icon={Scale} 
            label="Waste Analytics" 
            active={isActive('/admin/analytics')} 
            onClick={() => navigate('/admin/analytics')} 
          />
          <AdminNavItem 
            icon={Settings} 
            label="System Settings"
            active={isActive('/admin/settings')}
            onClick={() => navigate('/admin/settings')}
          />
        </nav>

        <div className="p-4 border-t border-slate-700">
          <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20">
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        <header className="flex items-center justify-between p-4 border-b border-slate-700 bg-slate-900/50 backdrop-blur-sm">
          <div>
             <h1 className="text-lg font-bold text-slate-200">Welcome, {admin.name}!</h1>
             <p className="text-sm text-slate-400">Here's the pulse of the Planet Prescription platform.</p>
          </div>
          <div className="flex items-center gap-4">
            <button className="relative text-slate-400 hover:text-white">
              <Bell className="w-6 h-6" />
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full border-2 border-slate-900"></span>
            </button>
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-500/50 flex items-center justify-center font-bold">
                 {admin.name.charAt(0)}
               </div>
               <div>
                  <p className="font-bold text-sm">{admin.name}</p>
                  <p className="text-xs text-slate-400">{admin.email}</p>
               </div>
               <ChevronDown className="w-4 h-4 text-slate-500" />
            </div>
          </div>
        </header>
        
        <div className="flex-1 p-8 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

// Nav Item Component
interface AdminNavItemProps {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}

const AdminNavItem: React.FC<AdminNavItemProps> = ({ icon: Icon, label, active, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-blue-500/10 text-blue-300'
          : 'text-slate-400 hover:bg-slate-700/50 hover:text-slate-200'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span>{label}</span>
    </button>
  );
};
