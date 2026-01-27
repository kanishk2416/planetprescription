
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  CheckCircle, Clock, XCircle, Truck, ChevronRight
} from 'lucide-react';
import { QuickActionBar } from '../../components/agent/QuickActionBar';
import { AgentLiveMap } from '../../components/agent/AgentLiveMap';
import { DeliveryStopCard } from '../../components/agent/DeliveryStopCard';
import { RouteProgressBar } from '../../components/agent/RouteProgressBar';
import { EarningsBreakdown } from '../../components/agent/EarningsBreakdown';
import { SmartAiSuggestion } from '../../components/agent/SmartAiSuggestion';
import { CameraScannerModal } from '../../components/agent/CameraScannerModal';
import { NoteEntryModal } from '../../components/agent/NoteEntryModal';

export const CommandCenter = () => {
  const navigate = useNavigate();
  
  // Modal States
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

  const handleScanCapture = (image: string) => {
    console.log("Captured image for processing", selectedStopId ? `for Stop ${selectedStopId}` : 'Generic Scan');
    setIsScannerOpen(false);
    setSelectedStopId(null);
  };

  const handleSaveNote = (note: string) => {
    console.log(`Note saved for stop ${selectedStopId}:`, note);
    setIsNoteModalOpen(false);
    setSelectedStopId(null);
    alert("Note saved successfully!");
  };

  // State for Stops and Stats
  const [activeStops, setActiveStops] = useState([
    { id: '101', name: 'Varsha Patel', phoneNumber: '+919876543210', address: '12, Omni Towers, Sector 4', timeSlot: '09:00 - 09:30', riskLevel: 'Low' as const, distance: '2.1 km' },
    { id: '102', name: 'Jagdish Pillai', phoneNumber: '+919876543211', address: '45/B, Green Heights, Main Rd', timeSlot: '09:45 - 10:15', riskLevel: 'High' as const, distance: '3.4 km' },
    { id: '103', name: 'Ashish Verma', phoneNumber: '+919876543212', address: 'Shop 4, City Center Mall', timeSlot: '10:30 - 11:00', riskLevel: 'Low' as const, distance: '5.2 km' },
    { id: '104', name: 'Meera Deshmukh', phoneNumber: '+919876543213', address: 'B-202, Sunshine Apts', timeSlot: '11:15 - 11:45', riskLevel: 'Low' as const, distance: '6.8 km' },
    { id: '105', name: 'Kunal Shah', phoneNumber: '+919876543214', address: 'Plot 88, Ind. Estate', timeSlot: '12:00 - 12:30', riskLevel: 'High' as const, distance: '8.1 km' },
  ]);

  const [stats, setStats] = useState({ completed: 0, rescheduled: 0, skipped: 0 });

  // Stop Action Handlers
  const handleComplete = (id: string) => {
    setActiveStops(prev => prev.filter(s => s.id !== id));
    setStats(prev => ({ ...prev, completed: prev.completed + 1 }));
  };

  const handleReschedule = (id: string) => {
    if (window.confirm('Confirm Reschedule for later?')) {
        setActiveStops(prev => prev.filter(s => s.id !== id));
        setStats(prev => ({ ...prev, rescheduled: prev.rescheduled + 1 }));
    }
  };

  const handleSkip = (id: string) => {
    if (window.confirm('Mark this stop as Failed/Skipped?')) {
        setActiveStops(prev => prev.filter(s => s.id !== id));
        setStats(prev => ({ ...prev, skipped: prev.skipped + 1 }));
    }
  };

  // Interaction Handlers
  const handleCall = (phoneNumber?: string) => {
    if (phoneNumber) {
      window.location.href = `tel:${phoneNumber}`;
    } else {
      alert("No phone number available for this contact.");
    }
  };

  const handlePhoto = (id: string) => {
    setSelectedStopId(id);
    setIsScannerOpen(true);
  };

  const handleNote = (id: string) => {
    setSelectedStopId(id);
    setIsNoteModalOpen(true);
  };

  return (
    <>
      {/* Modals */}
      <CameraScannerModal 
        isOpen={isScannerOpen} 
        onClose={() => { setIsScannerOpen(false); setSelectedStopId(null); }}
        onCapture={handleScanCapture}
      />
      
      <NoteEntryModal
        isOpen={isNoteModalOpen}
        onClose={() => { setIsNoteModalOpen(false); setSelectedStopId(null); }}
        onSave={handleSaveNote}
        customerName={activeStops.find(s => s.id === selectedStopId)?.name}
      />

      <div className="max-w-7xl mx-auto space-y-6">

        {/* Row 1: Top Control Bar */}
        <div className="grid grid-cols-12 gap-6 h-auto lg:h-24">
          <div className="col-span-12 lg:col-span-8">
            <QuickActionBar onScan={() => { setSelectedStopId(null); setIsScannerOpen(true); }} />
          </div>
          <div className="col-span-12 lg:col-span-4 flex items-center">
            <div className="w-full">
              <RouteProgressBar completed={stats.completed} total={activeStops.length + stats.completed + stats.skipped + stats.rescheduled} />
            </div>
          </div>
        </div>

        {/* Row 2: Main Grid */}
        <div className="grid grid-cols-12 gap-6">
          
          {/* LEFT COLUMN (Map & AI) */}
          <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
            
            {/* 1. Map Container */}
            <div className="relative group w-full h-[450px]">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-orange-500 to-amber-600 rounded-2xl opacity-20 group-hover:opacity-30 transition duration-500 blur"></div>
              <div className="relative bg-slate-900 rounded-2xl p-1 h-full shadow-2xl overflow-hidden z-0">
                <AgentLiveMap isExpanded={true} />
              </div>
            </div>

            {/* 2. AI Suggestion */}
            <div className="relative z-10">
              <SmartAiSuggestion />
            </div>
          </div>

          {/* RIGHT COLUMN (Stats & Stops) */}
          <div className="col-span-12 lg:col-span-4 space-y-6 h-full flex flex-col">
            
            {/* Route Performance Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-lg">
              <h3 className="font-bold text-white text-xs uppercase tracking-wider mb-3 opacity-60 flex items-center gap-2">
                <Truck className="w-3 h-3" /> Route Performance
              </h3>
              <div className="flex justify-between items-center text-center">
                <div className="flex-1 border-r border-slate-800">
                    <CheckCircle className="w-5 h-5 text-green-500 mx-auto mb-1" />
                    <div className="text-xl font-bold text-white">{stats.completed}</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Completed</div>
                </div>
                <div 
                    className="flex-1 border-r border-slate-800 cursor-pointer hover:bg-slate-800/50 rounded-lg py-1 transition-colors group"
                    onClick={() => alert(`Rescheduled ${stats.rescheduled} stops.`)}
                >
                    <Clock className="w-5 h-5 text-amber-500 mx-auto mb-1 group-hover:scale-110 transition-transform" />
                    <div className="text-xl font-bold text-white">{stats.rescheduled}</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Rescheduled</div>
                </div>
                <div 
                    className="flex-1 cursor-pointer hover:bg-slate-800/50 rounded-lg py-1 transition-colors group"
                    onClick={() => alert(`Skipped ${stats.skipped} stops.`)}
                >
                    <XCircle className="w-5 h-5 text-red-500 mx-auto mb-1 group-hover:scale-110 transition-transform" />
                    <div className="text-xl font-bold text-white">{stats.skipped}</div>
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Missed</div>
                </div>
              </div>
            </div>

            <EarningsBreakdown />
            
            {/* Upcoming Stops List Panel */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl flex flex-col flex-1 overflow-hidden shadow-xl max-h-[600px]">
              <div className="p-4 border-b border-slate-800 bg-slate-900 flex justify-between items-center sticky top-0 z-10">
                <h3 className="font-bold text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-orange-500" />
                  Stops Queue
                </h3>
                <span className="text-xs bg-slate-800 text-slate-400 px-2 py-1 rounded font-mono">
                  {activeStops.length} Remaining
                </span>
              </div>
              
              <div className="overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {activeStops.length === 0 ? (
                    <div className="text-center py-10 text-slate-500">
                        <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500/20" />
                        <p className="font-bold">All Stops Completed!</p>
                        <p className="text-xs">Great job today.</p>
                    </div>
                ) : (
                    activeStops.map((stop, idx) => (
                      <div key={stop.id} className="animate-in slide-in-from-right-4 duration-500" style={{ animationDelay: `${idx * 100}ms` }}>
                          <DeliveryStopCard 
                            stop={stop} 
                            onComplete={() => handleComplete(stop.id)}
                            onReschedule={() => handleReschedule(stop.id)}
                            onSkip={() => handleSkip(stop.id)}
                            onCall={() => handleCall(stop.phoneNumber)}
                            onPhoto={() => handlePhoto(stop.id)}
                            onNote={() => handleNote(stop.id)}
                          />
                      </div>
                    ))
                )}
                
                {activeStops.length > 0 && (
                    <button className="w-full py-4 text-sm text-slate-500 hover:text-orange-500 font-bold flex items-center justify-center gap-2 border-t border-slate-800 border-dashed mt-2">
                      View Complete Route <ChevronRight className="w-4 h-4" />
                    </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
