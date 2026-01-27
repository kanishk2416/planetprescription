
import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Navbar } from './components/common/Navbar';
import { LandingPage } from './pages/public/LandingPage';
import { UserAuth } from './pages/auth/UserAuth';
import { AgentAuth } from './pages/auth/AgentAuth';
import { AdminAuth } from './pages/auth/AdminAuth';
import { ScanPage } from './pages/user/ScanPage';
import DashboardPage from './pages/user/DashboardPage';
import { HomePage } from './pages/user/HomePage';
import { AgentDashboard } from './pages/agent/AgentDashboard';
import { CommandCenter } from './pages/agent/CommandCenter';
import { EarningsPage } from './pages/agent/EarningsPage';
import { SupportPage } from './pages/agent/SupportPage';
import { PickupHistoryPage } from './pages/agent/PickupHistoryPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminOverview } from './pages/admin/sections/AdminOverview';
import { AdminUsers } from './pages/admin/sections/AdminUsers';
import { AdminFleet } from './pages/admin/sections/AdminFleet';
import { AdminAnalytics } from './pages/admin/sections/AdminAnalytics';
import { AdminSettings } from './pages/admin/sections/AdminSettings';
import { MedicineAnalysis } from './types';
import { Calendar } from 'lucide-react';
import { saveUserPickup } from './utils/storage';

const App: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [pendingAnalysis, setPendingAnalysis] = useState<MedicineAnalysis | null>(null);
  const [selectedDate, setSelectedDate] = useState('');

  const hideNavbarRoutes = ['/', '/user-login', '/agent-login', '/admin-login'];
  const isAgentPortal = location.pathname.startsWith('/agent');
  const isAdminPortal = location.pathname.startsWith('/admin');
  const shouldShowNavbar = !hideNavbarRoutes.includes(location.pathname) && !isAgentPortal && !isAdminPortal;

  const handleSchedulePickup = (analysis: MedicineAnalysis) => {
    setPendingAnalysis(analysis);
    setShowScheduleModal(true);
  };

  const confirmSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAnalysis) return;

    const newRequest = {
      id: Date.now().toString(),
      medicineName: pendingAnalysis.name,
      pickupDate: selectedDate || new Date().toISOString().split('T')[0],
      timeSlot: '10:00 AM - 12:00 PM',
      status: 'Scheduled',
      riskLevel: pendingAnalysis.riskLevel,
      timestamp: new Date().toISOString()
    };

    saveUserPickup(newRequest);
    setShowScheduleModal(false);
    setPendingAnalysis(null);
    setSelectedDate('');
    navigate('/dashboard');
  };

  return (
    <div className={`min-h-screen font-sans ${isAgentPortal || isAdminPortal ? 'bg-slate-900' : 'bg-slate-50 text-slate-900'}`}>
      {shouldShowNavbar && <Navbar />}
      <main className="min-h-screen">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/user-login" element={<UserAuth />} />
          <Route path="/agent-login" element={<AgentAuth />} />
          <Route path="/admin-login" element={<AdminAuth />} />
          
          {/* User App Routes */}
          <Route path="/user-home" element={<HomePage onStart={() => navigate('/scan')} />} />
          <Route path="/scan" element={<ScanPage onSchedulePickup={handleSchedulePickup} />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          
          {/* Agent App Routes */}
          <Route path="/agent" element={<AgentDashboard />}>
            <Route index element={<CommandCenter />} />
            <Route path="command-center" element={<CommandCenter />} />
            <Route path="earnings" element={<EarningsPage />} />
            <Route path="support" element={<SupportPage />} />
            <Route path="history" element={<PickupHistoryPage />} />
          </Route>

          {/* Admin App Routes */}
          <Route path="/admin" element={<AdminDashboard />}>
             <Route index element={<AdminOverview />} />
             <Route path="users" element={<AdminUsers />} />
             <Route path="fleet" element={<AdminFleet />} />
             <Route path="analytics" element={<AdminAnalytics />} />
             <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Routes>
      </main>

      {showScheduleModal && pendingAnalysis && (
        <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="bg-teal-600 px-6 py-4 text-white flex items-center gap-3">
              <Calendar className="w-6 h-6" />
              <h2 className="text-lg font-bold">Confirm Pickup</h2>
            </div>
            <form onSubmit={confirmSchedule} className="p-6 space-y-4">
              {/* Form content */}
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
