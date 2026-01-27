
import React, { useEffect, useState } from 'react';
import { useNavigate, Outlet, useLocation } from 'react-router-dom';
import { Home, List, BarChart2, User, LogOut, Truck, DollarSign, LifeBuoy } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { getActiveUser, setActiveUser, AgentProfile } from '../../utils/storage';
import { ConnectivityBadge } from '../../components/agent/ConnectivityBadge';

export const AgentDashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<AgentProfile | null>(null);

  useEffect(() => {
    const activeUser = getActiveUser();
    if (activeUser && 'vehicleId' in activeUser) {
      setUser(activeUser as AgentProfile);
    } else {
      navigate('/agent-login', { replace: true });
    }
  }, [navigate]);

  const handleLogout = () => {
    setActiveUser(null);
    navigate('/');
  };

  if (!user) {
    return (
        <div className="flex h-screen w-full items-center justify-center bg-slate-900">
            <p className="text-white animate-pulse">Authenticating...</p>
        </div>
    );
  }

  const isCurrentPage = (path: string) => {
    // Check for exact match or if it's the index route of the dashboard
    return location.pathname === path || (path === '/agent/command-center' && location.pathname === '/agent');
  }

  return (
    <div className="flex h-screen bg-slate-900 text-white font-sans">
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col">
        <div className="p-4 text-center border-b border-slate-800">
          <Logo className="h-10 w-auto mx-auto" monochrome />
        </div>
        
        <nav className="flex-1 px-4 py-6 space-y-2">
          <AgentNavItem 
            icon={Truck} 
            label="Command Center" 
            active={isCurrentPage('/agent/command-center')}
            onClick={() => navigate('/agent/command-center')} 
          />
          <AgentNavItem 
            icon={DollarSign} 
            label="Earnings" 
            active={isCurrentPage('/agent/earnings')}
            onClick={() => navigate('/agent/earnings')} 
          />
          <AgentNavItem 
            icon={List} 
            label="Pickup History" 
            active={isCurrentPage('/agent/history')}
            onClick={() => navigate('/agent/history')} 
          />
          <AgentNavItem 
            icon={LifeBuoy} 
            label="Support" 
            active={isCurrentPage('/agent/support')}
            onClick={() => navigate('/agent/support')} 
          />
        </nav>

        <div className="p-4 border-t border-slate-800">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold border border-orange-500/30">
                  {user.name.charAt(0)}
              </div>
              <div>
                  <p className="font-bold text-sm text-slate-200">{user.name}</p>
                  <p className="text-xs text-slate-400">Vehicle: {user.vehicleId}</p>
              </div>
            </div>
            <button 
              onClick={handleLogout} 
              className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-semibold bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors">
                <LogOut className="w-4 h-4" />
                Logout
            </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col bg-slate-800/50">
        <header className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm z-10">
            <h1 className="text-lg font-bold text-slate-200">Agent Command Center</h1>
            <ConnectivityBadge />
        </header>
        
        <div className="flex-1 p-6 overflow-y-auto bg-slate-800/30">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

interface AgentNavItemProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick: () => void;
}

const AgentNavItem: React.FC<AgentNavItemProps> = ({ icon: Icon, label, active, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-orange-500/10 text-orange-400 shadow-inner shadow-orange-500/10'
          : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
      }`}
    >
      <Icon className="w-5 h-5" />
      <span>{label}</span>
    </button>
  );
};
