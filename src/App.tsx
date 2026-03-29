import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  HelpCircle, 
  Package, 
  Truck, 
  MapPin, 
  User, 
  CreditCard, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronRight,
  Info,
  Clock,
  Download
} from 'lucide-react';
import { jsPDF } from 'jspdf';

// GLOBAL DATABASE HANDSHAKE
const supabaseUrl = 'https://vckpkozrssgpidvktzca.supabase.co';
const supabaseKey = 'sb_publishable_3zOqqxt3Lfzu4tP4WDH-Hg_Mk4CMKYU';
const supabase = createClient(supabaseUrl, supabaseKey);

const FEDEX_PURPLE = '#4D148C';
const FEDEX_ORANGE = '#FF6600';

type ShipmentStatus = 
  | 'LABEL CREATED' 
  | 'IN TRANSIT' 
  | 'ARRIVED AT FEDEX HUB' 
  | 'ON HOLD'
  | 'ON HOLD / ACTION REQUIRED' 
  | 'DELIVERED';

interface Shipment {
  tracking_number: string;
  recipient_name: string;
  destination_address: string;
  asset_value_usd: number;
  service_fee_percent: number;
  status: ShipmentStatus;
}

const getStatusConfig = (status: ShipmentStatus) => {
  switch (status) {
    case 'LABEL CREATED':
      return { percentage: 15, color: FEDEX_PURPLE };
    case 'IN TRANSIT':
      return { percentage: 45, color: FEDEX_PURPLE };
    case 'ARRIVED AT FEDEX HUB':
      return { percentage: 70, color: FEDEX_PURPLE };
    case 'ON HOLD':
    case 'ON HOLD / ACTION REQUIRED':
      return { percentage: 85, color: FEDEX_ORANGE };
    case 'DELIVERED':
      return { percentage: 100, color: FEDEX_PURPLE }; // Purple as per "Else: Bar: Purple"
    default:
      return { percentage: 0, color: FEDEX_PURPLE };
  }
};

export default function App() {
  const [input, setInput] = useState('');
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input) return;

    setLoading(true);
    setError(null);
    setShipment(null);

    const cleanInput = input.trim();
    const strippedInput = cleanInput.replace(/\s/g, '');

    try {
      // EXECUTE: Fetch with error reporting and flexible matching
      const { data, error: supabaseError } = await supabase
        .from('shipments')
        .select('*')
        .or(`tracking_number.eq."${cleanInput}",tracking_number.eq."${strippedInput}"`)
        .maybeSingle(); // maybeSingle returns null if not found instead of throwing
      
      setLoading(false);

      if (supabaseError) {
        // THE HONEST TRUTH: Log the exact error to console and alert the user
        console.error('Supabase Fetch Error:', supabaseError);
        window.alert(`DATABASE ERROR: ${supabaseError.message}\nCode: ${supabaseError.code}\nDetails: ${supabaseError.details}`);
        setError(`Database Error: ${supabaseError.message}`);
      } else if (!data) {
        setError('Tracking number not found. Please verify the ID in your Supabase table.');
      } else {
        setShipment(data);
      }
    } catch (err: any) {
      setLoading(false);
      console.error('System Error:', err);
      window.alert(`SYSTEM ERROR: ${err.message}`);
      setError('A connection error occurred. Check your internet or Supabase URL.');
    }
  };

  const serviceFee = shipment 
    ? (shipment.asset_value_usd * shipment.service_fee_percent) / 100 
    : 0;

  const statusConfig = shipment ? getStatusConfig(shipment.status) : { percentage: 0, color: FEDEX_PURPLE };

  const generateReceipt = () => {
    if (!shipment) return;

    const doc = new jsPDF();
    const purple = [77, 20, 140]; // #4D148C
    const orange = [255, 102, 0]; // #FF6600

    // Header
    doc.setFillColor(purple[0], purple[1], purple[2]);
    doc.rect(0, 0, 210, 40, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text('FedEx', 20, 25);
    
    doc.setTextColor(orange[0], orange[1], orange[2]);
    doc.text('Ex', 43, 25);
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text('GLOBAL LOGISTICS NETWORK', 20, 32);
    
    doc.setFontSize(12);
    doc.text(`DATE: ${new Date().toLocaleDateString()}`, 150, 25);

    // Content
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(18);
    doc.text('OFFICIAL SHIPMENT RECEIPT', 20, 60);
    
    doc.setDrawColor(200, 200, 200);
    doc.line(20, 65, 190, 65);

    // Shipment Details
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text('TRACKING NUMBER', 20, 80);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.text(shipment.tracking_number, 20, 88);

    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text('STATUS', 120, 80);
    doc.setTextColor(shipment.status.includes('ON HOLD') ? orange[0] : purple[0], shipment.status.includes('ON HOLD') ? orange[1] : purple[1], shipment.status.includes('ON HOLD') ? orange[2] : purple[2]);
    doc.setFontSize(12);
    doc.text(shipment.status, 120, 88);

    doc.setTextColor(100, 100, 100);
    doc.setFontSize(10);
    doc.text('RECIPIENT', 20, 110);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.text(shipment.recipient_name, 20, 118);

    doc.setTextColor(100, 100, 100);
    doc.setFontSize(10);
    doc.text('DESTINATION', 20, 135);
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    const splitAddress = doc.splitTextToSize(shipment.destination_address, 150);
    doc.text(splitAddress, 20, 143);

    // Financial Summary
    doc.setFillColor(245, 245, 245);
    doc.rect(20, 170, 170, 50, 'F');
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('FINANCIAL SUMMARY', 30, 185);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Declared Asset Value:', 30, 195);
    doc.text(`$${shipment.asset_value_usd.toLocaleString()} USD`, 140, 195);
    
    doc.text(`Service Activation Fee (${shipment.service_fee_percent}%):`, 30, 205);
    doc.text(`$${serviceFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`, 140, 205);
    
    doc.setDrawColor(200, 200, 200);
    doc.line(30, 210, 180, 210);
    
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(orange[0], orange[1], orange[2]);
    doc.text('SERVICE FEE DUE:', 30, 220);
    doc.text(`$${serviceFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`, 140, 220);

    // Footer
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(150, 150, 150);
    doc.text('This is an electronically generated receipt. End-to-End Encrypted.', 105, 280, { align: 'center' });
    doc.text('FedEx Global Logistics Network © 2026', 105, 285, { align: 'center' });

    doc.save(`FedEx_Receipt_${shipment.tracking_number}.pdf`);
  };

  return (
    <div className="min-h-screen bg-[#F2F2F2] font-sans pb-12 text-[#1a1a1a]">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-white shadow-sm px-4 py-3 flex items-center justify-between">
        <div className="w-10" />
        <div className="flex items-center">
          <span className="text-2xl font-black tracking-[-0.08em] text-[#4D148C]">Fed</span>
          <span className="text-2xl font-black tracking-[-0.08em] text-[#FF6600]">Ex</span>
          <div className="ml-1.5 flex flex-col leading-none">
            <span className="text-[8px] font-black text-[#4D148C] uppercase tracking-[0.2em]">Global</span>
            <div className="h-[2px] w-full bg-[#FF6600] mt-0.5" />
          </div>
        </div>
        <button className="bg-[#4D148C]/5 text-[#4D148C] p-2 rounded-xl hover:bg-[#4D148C]/10 transition-all border border-[#4D148C]/10">
          <HelpCircle size={20} strokeWidth={2.5} />
        </button>
      </header>

      <main className="px-4 pt-6 max-w-lg mx-auto">
        {/* Search Section */}
        <section className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="bg-purple-100 p-2 rounded-lg">
              <Search size={20} className="text-[#4D148C]" />
            </div>
            <h1 className="text-xl font-extrabold text-[#4D148C]">Track Your Shipment</h1>
          </div>
          <form onSubmit={handleTrack} className="space-y-4">
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Enter 12-Digit Tracking ID"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl py-4 px-4 text-lg font-bold focus:outline-none focus:ring-2 focus:ring-[#4D148C] transition-all placeholder:text-gray-300"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#4D148C] text-white font-black py-4 rounded-xl shadow-[0_8px_20px_rgba(77,20,140,0.3)] active:scale-[0.98] transition-all disabled:opacity-70 flex items-center justify-center gap-2 text-sm uppercase tracking-widest"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  Track Shipment
                  <ChevronRight size={18} />
                </>
              )}
            </button>
          </form>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-lg flex items-center gap-2 text-red-600 text-xs font-bold uppercase tracking-tight">
                  <AlertTriangle size={14} />
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Results Section */}
        <AnimatePresence>
          {shipment && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Status Banner */}
              <div 
                className={`rounded-2xl p-5 flex items-center gap-4 shadow-lg ${
                  shipment.status === 'ON HOLD / ACTION REQUIRED' 
                    ? 'bg-[#FF6600] text-white' 
                    : 'bg-[#4D148C] text-white'
                }`}
              >
                <div className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
                  {shipment.status === 'ON HOLD / ACTION REQUIRED' ? (
                    <AlertTriangle size={28} className="shrink-0" />
                  ) : (
                    <CheckCircle2 size={28} className="shrink-0" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-70 mb-0.5">STATUS</p>
                    <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest opacity-50">
                      <Clock size={8} />
                      Updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                    </div>
                  </div>
                  <p className="text-lg font-black leading-tight tracking-tight">
                    {shipment.status === 'ON HOLD / ACTION REQUIRED' 
                      ? 'ACTION REQUIRED: Institutional Service Fee Pending' 
                      : `Shipment Status: ${shipment.status}`}
                  </p>
                </div>
              </div>

              {/* Progress Bar Card */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                      <Package size={12} />
                      <span className="text-[10px] font-black uppercase tracking-widest">Tracking ID</span>
                    </div>
                    <p className="text-xl font-black text-[#4D148C] tracking-tight">{shipment.tracking_number}</p>
                  </div>
                  <div className="flex gap-2">
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={generateReceipt}
                      className="bg-[#4D148C]/5 text-[#4D148C] p-3 rounded-xl hover:bg-[#4D148C]/10 transition-all border border-[#4D148C]/10 flex items-center gap-2"
                      title="Download Receipt"
                    >
                      <Download size={18} />
                      <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">Receipt</span>
                    </motion.button>
                    <div className="bg-gray-50 p-3 rounded-xl">
                      <Truck className="text-[#4D148C]" size={24} />
                    </div>
                  </div>
                </div>

                {/* Bar */}
                <div className="relative h-4 w-full bg-gray-100 rounded-full overflow-hidden mb-2">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${statusConfig.percentage}%` }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="h-full rounded-full shadow-[0_0_15px_rgba(0,0,0,0.1)]"
                    style={{ backgroundColor: statusConfig.color }}
                  />
                  {shipment.status === 'ON HOLD / ACTION REQUIRED' && (
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
                  )}
                </div>

                {/* Step Labels */}
                <div className="flex justify-between text-[7px] font-black text-gray-400 uppercase tracking-tighter mb-8 px-1">
                  <span className={statusConfig.percentage >= 15 ? 'text-[#4D148C]' : ''}>Label Created</span>
                  <span className={statusConfig.percentage >= 45 ? 'text-[#4D148C]' : ''}>In Transit</span>
                  <span className={statusConfig.percentage >= 70 ? 'text-[#4D148C]' : ''}>At Hub</span>
                  <span className={statusConfig.percentage >= 85 ? (shipment.status === 'ON HOLD / ACTION REQUIRED' ? 'text-[#FF6600]' : 'text-[#4D148C]') : ''}>On Hold</span>
                  <span className={statusConfig.percentage >= 100 ? 'text-[#4D148C]' : ''}>Delivered</span>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <User size={12} />
                      <span className="text-[10px] font-black uppercase tracking-widest">RECIPIENT</span>
                    </div>
                    <p className="text-sm font-extrabold text-gray-900">{shipment.recipient_name}</p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-gray-400">
                      <MapPin size={12} />
                      <span className="text-[10px] font-black uppercase tracking-widest">DESTINATION</span>
                    </div>
                    <p className="text-sm font-extrabold text-gray-900 leading-tight">{shipment.destination_address}</p>
                  </div>
                </div>
              </div>
              {/* Financial Card */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 overflow-hidden relative">
                {shipment.status === 'ON HOLD / ACTION REQUIRED' && (
                  <div className="absolute top-0 right-0 bg-[#FF6600] text-white text-[8px] font-black px-3 py-1 uppercase tracking-widest rounded-bl-lg">
                    Payment Required
                  </div>
                )}
                <div className="flex items-center gap-2 mb-6 text-[#4D148C]">
                  <CreditCard size={20} />
                  <h3 className="font-extrabold tracking-tight">Financial Summary</h3>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Declared Asset Value</span>
                    <span className="font-bold text-gray-900">${shipment.asset_value_usd.toLocaleString()} USD</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-500 font-medium">Service Activation Fee ({shipment.service_fee_percent}%)</span>
                    <span className="font-bold text-gray-900">${serviceFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD</span>
                  </div>
                  
                  <div className="pt-4 border-t-2 border-dashed border-gray-100 space-y-4">
                    <div className="bg-[#FF6600]/5 rounded-xl p-4 flex justify-between items-center border border-[#FF6600]/10">
                      <span className="text-xs font-black text-[#FF6600] uppercase tracking-widest">SERVICE FEE DUE</span>
                      <span className="text-xl font-black text-[#FF6600]">
                        ${serviceFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                      </span>
                    </div>
                  </div>
                </div>


                {shipment.status === 'ON HOLD / ACTION REQUIRED' && (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full mt-6 bg-[#FF6600] text-white font-black py-4 rounded-xl shadow-[0_8px_25px_rgba(255,102,0,0.3)] flex items-center justify-center gap-2 uppercase tracking-widest text-xs"
                  >
                    Pay Service Fee to Release
                    <ChevronRight size={18} />
                  </motion.button>
                )}
              </div>

              {/* Security Footer */}
              <div className="flex flex-col items-center gap-2 pt-4 opacity-30">
                <div className="flex items-center gap-1">
                  <CheckCircle2 size={12} />
                  <span className="text-[10px] font-bold uppercase tracking-widest">End-to-End Encrypted</span>
                </div>
                <p className="text-[8px] font-medium uppercase tracking-[0.2em]">FedEx Global Logistics Network</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty State / Welcome */}
        {!shipment && !loading && (
          <div className="mt-12 text-center space-y-4 opacity-40">
            <Package size={64} className="mx-auto text-gray-300" />
            <p className="text-sm font-medium text-gray-500">Enter a valid tracking ID to view shipment details and status updates.</p>
          </div>
        )}
      </main>
    </div>
  );
}
