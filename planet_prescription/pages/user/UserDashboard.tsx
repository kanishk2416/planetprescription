
import React, { useEffect, useState } from 'react';
import { useNavigate, Outlet } from 'react-router-dom';
import { Home, List, BarChart2, User, LogOut } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { getActiveUser, setActiveUser, UserProfile } from '../../utils/storage';

export const UserDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const activeUser = getActiveUser();
    if (activeUser && 'pincode' in activeUser) {
      setUser(activeUser as UserProfile);
    } else {
      navigate('/auth/user');
    }
  }, [navigate]);

  const handleLogout = () => {
    setActiveUser(null);
    navigate('/auth/user');
  };

  if (!user) {
    return null; // Or a loading spinner
  }

  return (
    <div className="flex h-screen bg-slate-100 font-sans">
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-6 text-center border-b border-slate-200">
            <Logo className="h-12 w-auto mx-auto" />
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-2">
          <UserNavItem icon={Home} label="Home" active onClick={() => navigate('/user-home')} />
          <UserNavItem icon={List} label="My Pickups" onClick={() => navigate('/user-home/pickups')} />
          <UserNavItem icon={BarChart2} label="Usage Stats" onClick={() => navigate('/user-home/stats')} />
        </nav>

        <div className="p-4 border-t border-slate-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-teal-500/20 text-teal-700 flex items-center justify-center font-bold">
                  {user.name.charAt(0)}
              </div>
              <div>
                  <p className="font-bold text-sm text-slate-800">{user.name}</p>
                  <p className="text-xs text-slate-500">{user.phone}</p>
              </div>
            </div>
            <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-semibold bg-red-500/10 text-red-500 hover:bg-red-500/20">
                <LogOut className="w-4 h-4" />
                Logout
            </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col">
        <header className="flex items-center justify-between p-4 border-b border-slate-200 bg-white/50 backdrop-blur-sm">
            <h1 className="text-lg font-bold text-slate-800">Welcome, {user.name}!</h1>
            <User className="w-6 h-6 text-slate-500" />
        </header>
        
        <div className="flex-1 p-8 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

interface UserNavItemProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick: () => void;
}

const UserNavItem: React.FC<UserNavItemProps> = ({ icon: Icon, label, active, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-teal-500/10 text-teal-700'
          : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-800'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span>{label}</span>
    </button>
  );
};
