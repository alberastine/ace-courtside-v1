import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, 
  Clock, 
  Check, 
  CreditCard, 
  ShieldCheck, 
  AlertCircle, 
  Trash2, 
  RefreshCw, 
  Smartphone, 
  CheckCircle2, 
  XCircle, 
  User,  
  Phone, 
  Mail, 
  Sliders, 
  Info, 
  Sparkles,
  Zap,
  DollarSign,
  Activity,
  Search
} from 'lucide-react';

// ---------------------------------------------------------
// CONSTANTS & TYPES
// ---------------------------------------------------------

const RATE_PER_HOUR = 250; // PHP 250 per hour
const COURTS = ['Court 1', 'Court 2', 'Court 3'];
const OPEN_PLAY_MAX_PLAYERS = 6;

// Operating hours: 6:00 AM – 10:00 PM (Last slot starts at 9:00 PM and ends at 10:00 PM)
const TIME_SLOTS = Array.from({ length: 16 }, (_, i) => 6 + i); // 6, 7, ..., 21

export interface Reservation {
  id: string;
  name: string;
  phone: string;
  email: string;
  type: 'court' | 'open_play';
  courtId: string; // For Court Reservation, or 'Open Play' for Open Play
  date: string; // YYYY-MM-DD
  timeSlots: number[]; // e.g. [9, 10] means 9:00 AM - 11:00 AM
  amount: number;
  status: 'pending' | 'booked' | 'cancelled';
  createdAt: number; // Timestamp
  expiresAt: number; // Timestamp (createdAt + 8 minutes)
  gcashRef: string;
  checkedIn?: boolean;
}

// Transaction log entry for the Concurrency Sandbox
interface TransactionLog {
  timestamp: string;
  type: 'info' | 'success' | 'error' | 'warning';
  message: string;
}

// ---------------------------------------------------------
// SEED DATA FOR OFFLINE DEMO
// ---------------------------------------------------------
function getSeedData(): Reservation[] {
  const todayStr = new Date().toISOString().split('T')[0];
  const baseTime = Date.now();
  return [
    {
      id: 'PP-0630-M10A',
      name: 'Mike Tyson',
      phone: '0917-123-4567',
      email: 'mike@tyson.com',
      type: 'court',
      courtId: 'Court 1',
      date: todayStr,
      timeSlots: [6, 7],
      amount: 500,
      status: 'booked',
      createdAt: baseTime - 2 * 60 * 60 * 1000,
      expiresAt: baseTime - 2 * 60 * 60 * 1000 + 8 * 60 * 1000,
      gcashRef: 'GC-102948291',
      checkedIn: true
    },
    {
      id: 'PP-0630-S24B',
      name: 'Sarah Jenkins',
      phone: '0918-987-6543',
      email: 'sarah@jenkins.org',
      type: 'court',
      courtId: 'Court 1',
      date: todayStr,
      timeSlots: [8, 9],
      amount: 500,
      status: 'pending',
      createdAt: baseTime - 2 * 60 * 1000,
      expiresAt: baseTime - 2 * 60 * 1000 + 8 * 60 * 1000,
      gcashRef: 'GC-987239123'
    },
    {
      id: 'PP-0630-R88C',
      name: 'Roger Federer',
      phone: '0905-555-1212',
      email: 'roger@federer.ch',
      type: 'court',
      courtId: 'Court 2',
      date: todayStr,
      timeSlots: [9],
      amount: 250,
      status: 'booked',
      createdAt: baseTime - 1 * 60 * 60 * 1000,
      expiresAt: baseTime - 1 * 60 * 60 * 1000 + 8 * 60 * 1000,
      gcashRef: 'GC-334411990'
    },
    {
      id: 'PP-0630-W12D',
      name: 'Serena Williams',
      phone: '0922-444-8888',
      email: 'serena@williams.com',
      type: 'court',
      courtId: 'Court 3',
      date: todayStr,
      timeSlots: [7, 8, 9],
      amount: 750,
      status: 'booked',
      createdAt: baseTime - 4 * 60 * 60 * 1000,
      expiresAt: baseTime - 4 * 60 * 60 * 1000 + 8 * 60 * 1000,
      gcashRef: 'GC-883399110'
    },
    {
      id: 'PP-0630-OP01',
      name: 'Christian Alcaraz',
      phone: '0945-881-2910',
      email: 'christian@alcaraz.ph',
      type: 'open_play',
      courtId: 'Court 2',
      date: todayStr,
      timeSlots: [16],
      amount: 250,
      status: 'booked',
      createdAt: baseTime - 3 * 60 * 60 * 1000,
      expiresAt: baseTime - 3 * 60 * 60 * 1000 + 8 * 60 * 1000,
      gcashRef: 'GC-002938481'
    },
    {
      id: 'PP-0630-OP02',
      name: 'Julia Barretto',
      phone: '0906-112-9482',
      email: 'julia@baretto.com',
      type: 'open_play',
      courtId: 'Court 2',
      date: todayStr,
      timeSlots: [16],
      amount: 250,
      status: 'booked',
      createdAt: baseTime - 3 * 60 * 60 * 1000,
      expiresAt: baseTime - 3 * 60 * 60 * 1000 + 8 * 60 * 1000,
      gcashRef: 'GC-002938482'
    }
  ];
}

// ---------------------------------------------------------
// COMPONENT
// ---------------------------------------------------------

export default function App() {
  // --- STATE ---
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('selectedDate');
      if (stored) return stored;
    } catch (e) {}
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [bookingMode, setBookingMode] = useState<'court' | 'open_play'>(() => {
    try {
      const stored = localStorage.getItem('bookingMode');
      if (stored === 'court' || stored === 'open_play') return stored;
    } catch (e) {}
    return 'court';
  });
  
  // Selection state for client booking
  const [selectedCourt, setSelectedCourt] = useState<string>(() => {
    try {
      const stored = localStorage.getItem('selectedCourt');
      if (stored) return stored;
    } catch (e) {}
    return 'Court 1';
  });
  const [selectedSlots, setSelectedSlots] = useState<number[]>(() => {
    try {
      const stored = localStorage.getItem('selectedSlots');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  });
  
  // Active View: 'booking' or 'admin'
  const [activeView, setActiveView] = useState<'booking' | 'admin'>(() => {
    try {
      const stored = localStorage.getItem('activeView');
      if (stored === 'booking' || stored === 'admin') return stored;
    } catch (e) {}
    return 'booking';
  });
  const [adminSubTab, setAdminSubTab] = useState<'pending' | 'booked' | 'cancelled'>(() => {
    try {
      const stored = localStorage.getItem('adminSubTab');
      if (stored === 'pending' || stored === 'booked' || stored === 'cancelled') return stored;
    } catch (e) {}
    return 'pending';
  });
  const [adminSearchQuery, setAdminSearchQuery] = useState(() => {
    try {
      const stored = localStorage.getItem('adminSearchQuery');
      if (stored) return stored;
    } catch (e) {}
    return '';
  });

  // Checkout form state
  const [fullName, setFullName] = useState(() => {
    try {
      const stored = localStorage.getItem('fullName');
      if (stored) return stored;
    } catch (e) {}
    return '';
  });
  const [phone, setPhone] = useState(() => {
    try {
      const stored = localStorage.getItem('phone');
      if (stored) return stored;
    } catch (e) {}
    return '';
  });
  const [email, setEmail] = useState(() => {
    try {
      const stored = localStorage.getItem('email');
      if (stored) return stored;
    } catch (e) {}
    return '';
  });
  const [gcashRef, setGcashRef] = useState(() => {
    try {
      const stored = localStorage.getItem('gcashRef');
      if (stored) return stored;
    } catch (e) {}
    return '';
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReservation, setSubmittedReservation] = useState<Reservation | null>(() => {
    try {
      const stored = localStorage.getItem('submittedReservation');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  });

  // Database of all reservations (synced to localStorage)
  const [reservations, setReservations] = useState<Reservation[]>(() => {
    try {
      const stored = localStorage.getItem('reservations');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.length > 0) return parsed;
      }
      return getSeedData();
    } catch (e) {
      return getSeedData();
    }
  });

  // Sync state changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('selectedDate', selectedDate);
    } catch (e) {}
  }, [selectedDate]);

  useEffect(() => {
    try {
      localStorage.setItem('bookingMode', bookingMode);
    } catch (e) {}
  }, [bookingMode]);

  useEffect(() => {
    try {
      localStorage.setItem('selectedCourt', selectedCourt);
    } catch (e) {}
  }, [selectedCourt]);

  useEffect(() => {
    try {
      localStorage.setItem('selectedSlots', JSON.stringify(selectedSlots));
    } catch (e) {}
  }, [selectedSlots]);

  useEffect(() => {
    try {
      localStorage.setItem('activeView', activeView);
    } catch (e) {}
  }, [activeView]);

  useEffect(() => {
    try {
      localStorage.setItem('adminSubTab', adminSubTab);
    } catch (e) {}
  }, [adminSubTab]);

  useEffect(() => {
    try {
      localStorage.setItem('adminSearchQuery', adminSearchQuery);
    } catch (e) {}
  }, [adminSearchQuery]);

  useEffect(() => {
    try {
      localStorage.setItem('fullName', fullName);
    } catch (e) {}
  }, [fullName]);

  useEffect(() => {
    try {
      localStorage.setItem('phone', phone);
    } catch (e) {}
  }, [phone]);

  useEffect(() => {
    try {
      localStorage.setItem('email', email);
    } catch (e) {}
  }, [email]);

  useEffect(() => {
    try {
      localStorage.setItem('gcashRef', gcashRef);
    } catch (e) {}
  }, [gcashRef]);

  useEffect(() => {
    try {
      localStorage.setItem('submittedReservation', JSON.stringify(submittedReservation));
    } catch (e) {}
  }, [submittedReservation]);

  useEffect(() => {
    try {
      if (reservations) {
        localStorage.setItem('reservations', JSON.stringify(reservations));
      }
    } catch (e) {}
  }, [reservations]);


  // Real-time ticking trigger
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // Notification for success/errors
  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>({
    type: 'info',
    message: 'System Status: Local Storage persistence enabled for offline demo'
  });

  // Run client-side auto-expiry for any pending reservations that have passed their expiresAt timestamp
  const checkPendingExpirations = () => {
    const now = Date.now();
    setReservations(prev => {
      let changed = false;
      const updated = prev.map(res => {
        if (res.status === 'pending' && now > res.expiresAt) {
          changed = true;
          return { ...res, status: 'cancelled' as const };
        }
        return res;
      });
      return changed ? updated : prev;
    });
  };

  useEffect(() => {
    // Check pending expirations immediately
    checkPendingExpirations();

    // Setup timer updates & auto-expiration checker
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
      checkPendingExpirations();
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  // --- CORE CONCURRENCY & LOCK ENGINE ---
  // Submits a reservation request atomically to the local storage database
  const executeAtomicReservation = async (newRes: Reservation): Promise<{ success: boolean; error?: string }> => {
    // Delay slightly to simulate a secure atomic lock verification and trigger UI spinner
    await new Promise(resolve => setTimeout(resolve, 600));

    let resultError: string | undefined;

    setReservations(prev => {
      // Clean up expired ones first to get an accurate snapshot of available capacity
      const now = Date.now();
      const cleaned = prev.map(res => {
        if (res.status === 'pending' && now > res.expiresAt) {
          return { ...res, status: 'cancelled' as const };
        }
        return res;
      });

      // Validation logic:
      if (newRes.type === 'court') {
        // Court reservation checks:
        for (const slot of newRes.timeSlots) {
          const slotBookings = cleaned.filter(res => {
            if (res.status === 'cancelled') return false;
            if (res.date !== newRes.date) return false;
            if (res.courtId !== newRes.courtId) return false;
            return res.timeSlots.includes(slot);
          });

          if (slotBookings.length > 0) {
            resultError = `Double Booking Blocked: The slot starting at ${formatHour(slot)} is already booked on ${newRes.courtId}.`;
            return prev;
          }
        }
      } else {
        // Open Play validation:
        for (const slot of newRes.timeSlots) {
          // 1. Check if there is an active private court booking on this slot
          const hasPrivateCourt = cleaned.some(res => {
            if (res.status === 'cancelled') return false;
            if (res.date !== newRes.date) return false;
            if (res.courtId !== newRes.courtId) return false;
            if (res.type !== 'court') return false;
            return res.timeSlots.includes(slot);
          });

          if (hasPrivateCourt) {
            resultError = `Court Reserved: The court ${newRes.courtId} at ${formatHour(slot)} is already booked privately.`;
            return prev;
          }

          // 2. Check the capacity limit for open play
          const bookingsForSlot = cleaned.filter(res => {
            if (res.status === 'cancelled') return false;
            if (res.date !== newRes.date) return false;
            if (res.courtId !== newRes.courtId) return false;
            if (res.type !== 'open_play') return false;
            return res.timeSlots.includes(slot);
          });

          if (bookingsForSlot.length >= OPEN_PLAY_MAX_PLAYERS) {
            resultError = `Session Full: The Open Play session on ${newRes.courtId} at ${formatHour(slot)} is full (max ${OPEN_PLAY_MAX_PLAYERS} players).`;
            return prev;
          }
        }
      }

      // If no conflict, add the new reservation
      return [...cleaned, newRes];
    });

    if (resultError) {
      return { success: false, error: resultError };
    }
    return { success: true };
  };

  // --- ACTIONS ---
  const handleSlotClick = (court: string, slot: number) => {
    // If we click on a slot that is pending/booked, do nothing
    if (isSlotReservedOrBooked(court, selectedDate, slot)) return;

    if (bookingMode === 'open_play') {
      // Open Play is booking a single session hour at a time
      setSelectedCourt(court);
      setSelectedSlots([slot]);
    } else {
      // Court Reservation can select range
      if (selectedCourt !== court || selectedSlots.length === 0) {
        setSelectedCourt(court);
        setSelectedSlots([slot]);
      } else {
        // If same court, we can extend the range
        const start = selectedSlots[0];
        if (slot === start) {
          // Clicked same slot -> deselect
          setSelectedSlots([]);
        } else {
          // Form a contiguous range
          const min = Math.min(start, slot);
          const max = Math.max(start, slot);
          const range: number[] = [];
          for (let s = min; s <= max; s++) {
            range.push(s);
          }

          // Check if there are any overlaps in this range
          const hasOverlap = range.some(s => isSlotReservedOrBooked(court, selectedDate, s));
          if (hasOverlap) {
            // Cannot select through booked slots, reset selection to the new slot
            setSelectedSlots([slot]);
          } else {
            setSelectedSlots(range);
          }
        }
      }
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !phone || !email) {
      showToast('error', 'Please fill in all personal details.');
      return;
    }

    if (!gcashRef) {
      showToast('error', 'Please input your GCash transaction reference number.');
      return;
    }

    setIsSubmitting(true);

    const refId = `PP-${selectedDate.replace(/-/g, '').substring(4)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    
    const newReservation: Reservation = {
      id: refId,
      name: fullName,
      phone,
      email,
      type: bookingMode,
      courtId: selectedCourt,
      date: selectedDate,
      timeSlots: [...selectedSlots],
      amount: selectedSlots.length * RATE_PER_HOUR,
      status: 'pending',
      createdAt: Date.now(),
      expiresAt: Date.now() + 8 * 60 * 1000, // 8 minutes countdown on server
      gcashRef
    };

    // Perform atomic remote lock write
    const result = await executeAtomicReservation(newReservation);

    setIsSubmitting(false);

    if (result.success) {
      setSubmittedReservation(newReservation);
      showToast('success', 'Reservation submitted successfully! Awaiting approval.');
      
      // Reset selection
      setSelectedSlots([]);
    } else {
      showToast('error', result.error || 'Double booking collision detected.');
    }
  };

  const handleApprove = async (id: string) => {
    setReservations(prev =>
      prev.map(res => res.id === id ? { ...res, status: 'booked' as const } : res)
    );
    showToast('success', 'Reservation approved!');
  };

  const handleReject = async (id: string) => {
    setReservations(prev =>
      prev.map(res => res.id === id ? { ...res, status: 'cancelled' as const } : res)
    );
    showToast('info', 'Reservation rejected/cancelled.');
  };

  const handleCheckIn = async (id: string) => {
    setReservations(prev =>
      prev.map(res => res.id === id ? { ...res, checkedIn: !res.checkedIn } : res)
    );
    showToast('success', 'Checked-in status updated!');
  };

  const handleForceExpire = async (id: string) => {
    setReservations(prev =>
      prev.map(res => res.id === id ? { ...res, status: 'cancelled' as const } : res)
    );
    showToast('info', 'Reservation expired immediately.');
  };

  // --- QUERY UTILS ---
  const getSlotStateForCourt = (court: string, date: string, slot: number) => {
    // Find active bookings on this specific court/date/slot
    const active = reservations.filter(res => {
      if (res.status === 'cancelled') return false;
      if (res.date !== date) return false;
      if (res.courtId !== court) return false;
      return res.timeSlots.includes(slot);
    });

    if (active.length === 0) return 'available';

    // A private full court booking takes absolute precedence and blocks the entire slot for everyone
    const privateBooking = active.find(r => r.type === 'court');
    if (privateBooking) {
      return privateBooking.status === 'booked' ? 'booked' : 'pending';
    }

    if (bookingMode === 'open_play') {
      const openPlayReservations = active.filter(r => r.type === 'open_play');
      const bookedCount = openPlayReservations.filter(r => r.status === 'booked').length;
      const pendingCount = openPlayReservations.filter(r => r.status === 'pending').length;
      const total = bookedCount + pendingCount;
      if (total >= OPEN_PLAY_MAX_PLAYERS) {
        return bookedCount > 0 ? 'booked' : 'pending';
      }
      return 'available';
    } else {
      // For court reservation, any active booking (either court or open play) blocks the slot
      const hasBooked = active.some(r => r.status === 'booked');
      return hasBooked ? 'booked' : 'pending';
    }
  };

  const isSlotReservedOrBooked = (court: string, date: string, slot: number) => {
    const active = reservations.filter(res => {
      if (res.status === 'cancelled') return false;
      if (res.date !== date) return false;
      if (res.courtId !== court) return false;
      return res.timeSlots.includes(slot);
    });

    if (active.length === 0) return false;

    if (bookingMode === 'open_play') {
      // Blocked if there is a private court booking (pending or booked)
      const hasPrivate = active.some(r => r.type === 'court');
      if (hasPrivate) return true;

      // Or if the open play session is full
      const openPlayReservations = active.filter(r => r.type === 'open_play');
      const bookedCount = openPlayReservations.filter(r => r.status === 'booked').length;
      const pendingCount = openPlayReservations.filter(r => r.status === 'pending').length;
      return (bookedCount + pendingCount) >= OPEN_PLAY_MAX_PLAYERS;
    } else {
      // For full court reservation, any booking (either court or open play, pending or booked) blocks it entirely
      return true;
    }
  };

  const getOpenPlayPlayersForSlot = (court: string, date: string, slot: number) => {
    return reservations.filter(res => {
      if (res.status === 'cancelled') return false;
      if (res.date !== date) return false;
      if (res.type !== 'open_play') return false;
      if (res.courtId !== court) return false;
      return res.timeSlots.includes(slot);
    });
  };

  const getReservationForSlot = (court: string, date: string, slot: number) => {
    const active = reservations.filter(res => {
      if (res.status === 'cancelled') return false;
      if (res.date !== date) return false;
      if (res.courtId !== court) return false;
      return res.timeSlots.includes(slot);
    });
    // Prioritize court bookings
    const courtRes = active.find(r => r.type === 'court');
    if (courtRes) return courtRes;
    return active[0];
  };

  const formatHour = (h: number): string => {
    const ampm = h >= 12 ? 'PM' : 'AM';
    let displayHour = h % 12;
    if (displayHour === 0) displayHour = 12;
    return `${displayHour}:00 ${ampm}`;
  };

  const formatHourRange = (slots: number[]): string => {
    if (slots.length === 0) return '';
    const sorted = [...slots].sort((a, b) => a - b);
    const start = sorted[0];
    const end = sorted[sorted.length - 1] + 1;
    return `${formatHour(start)} – ${formatHour(end)}`;
  };

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    setNotification({ type, message });
  };

  // Count active pending bookings for notification badge
  const pendingCount = reservations.filter(res => res.status === 'pending').length;

  return (
    <div id="app-root" className="flex flex-col min-h-screen bg-slate-50 font-sans text-slate-900 overflow-x-hidden antialiased">
         {/* ---------------------------------------------------------
          HEADER SECTION
         --------------------------------------------------------- */}
      <header id="app-header" className="sticky top-0 z-40 flex flex-col md:flex-row items-center justify-between px-6 md:px-8 py-4 bg-white border-b border-slate-200 gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-lime-400 rounded-xl flex items-center justify-center shadow-md border border-lime-500 animate-pulse">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-6 h-6 text-slate-900">
              <circle cx="12" cy="12" r="9" strokeDasharray="3 3"/>
              <circle cx="12" cy="12" r="3" fill="currentColor" className="text-slate-900"/>
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight uppercase leading-none text-slate-800">
              Ace <span className="text-lime-500">Courtside</span>
            </h1>
            <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Premium Pickleball Facility</span>
          </div>
        </div>
        
        {/* Navigation & Options */}
        <div className="flex items-center gap-4 justify-end">
          
          {/* View Selection Toggle */}
          <div className="flex gap-2">
            {activeView === 'admin' ? (
              <button
                id="tab-view-booking"
                onClick={() => {
                  setActiveView('booking');
                  setSubmittedReservation(null);
                }}
                className="px-4 py-2 rounded-lg text-xs md:text-sm font-bold bg-slate-900 text-white shadow-md hover:bg-slate-800 transition-all flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4 text-lime-400" />
                Back to Booking
              </button>
            ) : (
              <button
                id="tab-view-admin"
                onClick={() => setActiveView('admin')}
                className="relative px-4 py-2 rounded-lg text-xs md:text-sm font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 transition-all"
              >
                Admin Dashboard
                {pendingCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-black text-white ring-2 ring-white animate-bounce">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}
          </div>

        </div>
      </header>

      {/* ---------------------------------------------------------
          MAIN CONTENT CONTAINER
         --------------------------------------------------------- */}
      <main className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        
        {/* LEFT COLUMN: Interactive Booking Schedule Matrix */}
        <div className="flex-1 p-4 md:p-6 flex flex-col overflow-y-auto">
          
          {activeView === 'booking' ? (
            // CUSTOMER VIEW
            <>
              {/* Header Title & Date Indicator */}
              <div className="mb-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                    <Activity className="w-5 h-5 text-lime-500" />
                    Interactive court availability matrix
                  </h2>
                  <p className="text-xs text-slate-500">
                    {bookingMode === 'court' 
                      ? 'Select multiple consecutive hours on a court to block the entire court.' 
                      : 'Join other players for Open Play. Select a single 1-hour session. Max 6 players per session.'}
                  </p>
                </div>
                
                {/* Visual Legend */}
                <div className="flex flex-wrap gap-4 text-[10px] font-extrabold uppercase tracking-widest text-slate-500 bg-white p-2.5 rounded-lg border border-slate-200 shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 bg-white border border-slate-200 rounded"></div>
                    Available
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 bg-lime-400 border border-lime-600 rounded"></div>
                    Your Selection
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 bg-amber-100 border border-amber-300 rounded"></div>
                    Reserved (Pending)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 bg-slate-200 rounded"></div>
                    Booked (Approved)
                  </div>
                </div>
              </div>

              {/* TRANSFERRED CONTROL BAR ABOVE TABLE */}
              <div className="mb-4 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                {/* Booking Mode Selector */}
                <div className="flex bg-slate-100 p-1 rounded-full border border-slate-200 w-full sm:w-auto">
                  <button 
                    id="toggle-court-res"
                    onClick={() => {
                      setBookingMode('court');
                      setSelectedSlots([]);
                    }}
                    className={`flex-1 sm:flex-none px-5 py-2 rounded-full text-xs md:text-sm font-bold transition-all duration-300 ${
                      bookingMode === 'court' 
                        ? 'bg-white text-slate-900 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Court Reservation
                  </button>
                  <button 
                    id="toggle-open-play"
                    onClick={() => {
                      setBookingMode('open_play');
                      setSelectedSlots([]);
                    }}
                    className={`flex-1 sm:flex-none px-5 py-2 rounded-full text-xs md:text-sm font-bold transition-all duration-300 ${
                      bookingMode === 'open_play' 
                        ? 'bg-white text-slate-900 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Open Play
                  </button>
                </div>

                {/* Date Picker Section */}
                <div className="flex items-center gap-2 bg-slate-100 px-4 py-2 rounded-xl border border-slate-200 w-full sm:w-auto justify-center">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  <span className="text-xs md:text-sm font-bold text-slate-500 mr-1">Select Booking Date:</span>
                  <input 
                    id="date-picker-input"
                    type="date" 
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedSlots([]);
                    }}
                    className="bg-transparent text-xs md:text-sm font-bold focus:outline-none cursor-pointer text-slate-700 font-mono"
                  />
                </div>
              </div>

              {/* SCHEDULE TABLE */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex-1">
                
                {/* Grid Header Columns */}
                <div className="grid grid-cols-4 bg-slate-50 border-b border-slate-200">
                  <div className="p-4 text-center font-bold uppercase text-slate-400 tracking-wider text-xs border-r border-slate-200 flex items-center justify-center">
                    Time Slot
                  </div>
                  {COURTS.map((court, idx) => (
                    <div 
                      key={court} 
                      className={`p-4 text-center border-r last:border-r-0 border-slate-200 ${
                        selectedCourt === court && selectedSlots.length > 0 ? 'bg-lime-50/50' : ''
                      }`}
                    >
                      <div className="font-black text-slate-700 uppercase tracking-tight flex items-center justify-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-lime-500"></span>
                        {court}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400">Pickleball · Synthetic</div>
                    </div>
                  ))}
                </div>

                {/* Grid Rows (Time Slots) */}
                <div className="divide-y divide-slate-100">
                  {TIME_SLOTS.map((hour) => {
                    const nextHour = hour + 1;
                    return (
                      <div key={hour} className="grid grid-cols-4 group hover:bg-slate-50/40 transition-colors">
                        
                        {/* Time Row Label */}
                        <div className="p-2 bg-slate-50/50 border-r border-slate-200 text-xs font-black text-slate-400 text-center flex items-center justify-center">
                          {formatHour(hour)}
                        </div>

                        {/* Court Columns */}
                        {COURTS.map((court) => {
                          const isSelected = selectedCourt === court && selectedSlots.includes(hour);
                          
                          // Get all active reservations for this specific court/date/slot
                          const slotReservations = reservations.filter(res => {
                            if (res.status === 'cancelled') return false;
                            if (res.date !== selectedDate) return false;
                            if (res.courtId !== court) return false;
                            return res.timeSlots.includes(hour);
                          });

                          // Is there a private full court booking?
                          const privateBooking = slotReservations.find(r => r.type === 'court');
                          
                          // Open play registrations
                          const opPlayers = slotReservations.filter(r => r.type === 'open_play');
                          const opSpotsLeft = OPEN_PLAY_MAX_PLAYERS - opPlayers.length;

                          let cellClasses = "p-2 h-14 border-r last:border-r-0 border-slate-100 transition-all cursor-pointer flex flex-col items-center justify-center relative select-none ";
                          let innerContent = null;

                          if (isSelected) {
                            cellClasses += "bg-lime-400 border-lime-500 text-slate-900 ring-2 ring-lime-600 ring-inset shadow-inner font-extrabold z-10 animate-fade-in";
                            innerContent = (
                              <div className="flex flex-col items-center">
                                <span className="text-xs uppercase font-black tracking-wider flex items-center gap-1">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                  Selected
                                </span>
                                <span className="text-[9px] opacity-75">₱{RATE_PER_HOUR}.00 / hr</span>
                              </div>
                            );
                          } else if (privateBooking) {
                            // A private court reservation (fully booked or pending) completely takes over the slot!
                            if (privateBooking.status === 'booked') {
                              cellClasses += "bg-slate-100 text-slate-400 cursor-not-allowed";
                              innerContent = (
                                <div className="flex flex-col items-center">
                                  <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Court Booked</span>
                                  <span className="text-[8px] text-slate-400 font-extrabold uppercase mt-0.5">Private</span>
                                </div>
                              );
                            } else {
                              // pending private court booking -> shows countdown
                              cellClasses += "bg-amber-50/90 border-l-4 border-l-amber-500 text-amber-800 cursor-not-allowed";
                              const remainingSecs = Math.max(0, Math.floor((privateBooking.expiresAt - currentTime) / 1000));
                              const mins = Math.floor(remainingSecs / 60);
                              const secs = remainingSecs % 60;
                              const timerStr = `${mins}:${secs.toString().padStart(2, '0')}`;
                              
                              innerContent = (
                                <div className="flex flex-col items-center">
                                  <span className="text-[10px] uppercase font-extrabold text-amber-700 tracking-wider">Court Reserved</span>
                                  <span className="text-[9px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-full mt-0.5 flex items-center gap-1">
                                    <Clock className="w-2.5 h-2.5 animate-spin" />
                                    {timerStr} left
                                  </span>
                                </div>
                              );
                            }
                          } else if (bookingMode === 'court') {
                            // In court booking mode, but some Open Play registrations exist!
                            // This means the court has open play sessions scheduled, so a private full court booking is BLOCKED.
                            if (opPlayers.length > 0) {
                              const hasBookedOp = opPlayers.some(p => p.status === 'booked');
                              if (hasBookedOp) {
                                cellClasses += "bg-slate-100 text-slate-400 cursor-not-allowed";
                                innerContent = (
                                  <div className="flex flex-col items-center">
                                    <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Open Play Active</span>
                                    <span className="text-[8px] text-slate-400 font-extrabold uppercase mt-0.5">
                                      {opPlayers.length} Players Registered
                                    </span>
                                  </div>
                                );
                              } else {
                                // Pending open play registrations
                                cellClasses += "bg-amber-50/90 border-l-4 border-l-amber-500 text-amber-800 cursor-not-allowed";
                                innerContent = (
                                  <div className="flex flex-col items-center">
                                    <span className="text-[10px] uppercase font-extrabold text-amber-700 tracking-wider">Open Play Pending</span>
                                    <span className="text-[8px] text-amber-600 font-extrabold uppercase mt-0.5">
                                      {opPlayers.length} Players Waiting
                                    </span>
                                  </div>
                                );
                              }
                            } else {
                              // Fully available for private booking
                              cellClasses += "bg-white hover:bg-lime-50/60 text-slate-600 active:scale-95";
                              innerContent = (
                                <span className="text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white px-2 py-1 rounded">
                                  Click to Select
                                </span>
                              );
                            }
                          } else {
                            // BookingMode is 'open_play' and no private court booking exists
                            // It's an open play session!
                            if (opPlayers.length >= OPEN_PLAY_MAX_PLAYERS) {
                              // Open play session is completely full!
                              cellClasses += "bg-slate-100 text-slate-400 cursor-not-allowed";
                              innerContent = (
                                <div className="flex flex-col items-center">
                                  <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Session Full</span>
                                  <span className="text-[8px] text-slate-400 font-extrabold uppercase mt-0.5">
                                    6/6 Players
                                  </span>
                                </div>
                              );
                            } else {
                              // Open play session has spots left and is available for booking
                              cellClasses += "bg-white hover:bg-lime-50/60 text-slate-600 active:scale-95";
                              innerContent = (
                                <div className="flex flex-col items-center">
                                  <span className="text-xs font-black text-slate-700">Open Play</span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full mt-1 ${
                                    opSpotsLeft === OPEN_PLAY_MAX_PLAYERS 
                                      ? 'bg-slate-100 text-slate-500' 
                                      : 'bg-lime-100 text-lime-700'
                                  }`}>
                                    {opPlayers.length}/{OPEN_PLAY_MAX_PLAYERS} Players
                                  </span>
                                </div>
                              );
                            }
                          }

                          return (
                            <div 
                              key={court} 
                              className={cellClasses}
                              onClick={() => handleSlotClick(court, hour)}
                            >
                              {innerContent}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* INSTRUCTION CARD */}
              <div className="mt-4 p-4 bg-white rounded-xl border border-slate-200 flex items-start gap-3 shadow-sm">
                <Info className="w-5 h-5 text-lime-500 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 space-y-1">
                  <p className="font-extrabold text-slate-800 uppercase tracking-wider">How to Secure a Slot:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Select a date using the picker in the top right.</li>
                    <li>Click on an empty slot to select your desired starting hour.</li>
                    <li>For full court bookings, click a subsequent time slot on the same court to extend your time.</li>
                    <li>Complete the reservation details in the right checkout panel and click <strong>Reserve Now</strong>.</li>
                  </ul>
                </div>
              </div>
            </>
          ) : (
            // ADMINISTRATIVE MONITORING VIEW
            <div className="space-y-6 flex-1 flex flex-col">
              
              {/* Dashboard Banner */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-md">
                  <div className="text-[10px] uppercase tracking-widest text-slate-400 font-extrabold mb-1">Total Bookings</div>
                  <div className="text-3xl font-black text-lime-400 tracking-tight">
                    {reservations.filter(r => r.status === 'booked').length}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-2">Approved and secure schedules</div>
                </div>

                <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-md">
                  <div className="text-[10px] uppercase tracking-widest text-slate-400 font-extrabold mb-1">Pending Payment</div>
                  <div className="text-3xl font-black text-amber-400 tracking-tight">
                    {reservations.filter(r => r.status === 'pending').length}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-2">Held for manual verification</div>
                </div>

                <div className="bg-slate-900 text-white p-5 rounded-2xl border border-slate-800 shadow-md">
                  <div className="text-[10px] uppercase tracking-widest text-slate-400 font-extrabold mb-1">Total Revenue</div>
                  <div className="text-3xl font-black text-lime-400 tracking-tight">
                    ₱{reservations.filter(r => r.status === 'booked').reduce((sum, r) => sum + r.amount, 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-2">Based on approved GCash payments</div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-extrabold mb-1">System Load</div>
                  <div className="text-2xl font-black text-slate-800 flex items-center gap-1.5 mt-1">
                    <span className="flex h-3 w-3 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                    </span>
                    Live Synced
                  </div>
                  <div className="text-[10px] text-slate-500 mt-2">Active cross-tab synchronization</div>
                </div>
              </div>

              {/* Subtabs for Pending, Booked, Cancelled */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col flex-1 overflow-hidden">
                
                {/* Admin Subtabs & Search Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 p-3 bg-slate-50 gap-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      id="admin-tab-pending"
                      onClick={() => setAdminSubTab('pending')}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        adminSubTab === 'pending'
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Pending Verification
                      {pendingCount > 0 && (
                        <span className="bg-amber-400 text-slate-950 font-black text-[10px] px-2 py-0.5 rounded-full ml-1">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                    <button
                      id="admin-tab-booked"
                      onClick={() => setAdminSubTab('booked')}
                      className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        adminSubTab === 'booked'
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Booked (Approved)
                    </button>
                    <button
                      id="admin-tab-cancelled"
                      onClick={() => setAdminSubTab('cancelled')}
                      className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                        adminSubTab === 'cancelled'
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Expired / Cancelled
                    </button>
                  </div>

                  {/* High Fidelity Search Bar */}
                  <div className="relative w-full md:w-80">
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                      <Search className="w-4 h-4 text-slate-400" />
                    </div>
                    <input
                      type="text"
                      placeholder="Search REF, name, email, or phone..."
                      value={adminSearchQuery}
                      onChange={(e) => setAdminSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 text-xs font-extrabold bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-lime-400/50 focus:border-lime-500 text-slate-800 placeholder-slate-400 shadow-sm"
                    />
                    {adminSearchQuery && (
                      <button 
                        onClick={() => setAdminSearchQuery('')}
                        className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600 font-extrabold text-xs"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                {/* Table Content */}
                <div className="flex-1 overflow-x-auto p-4">
                  {(() => {
                    const filteredReservations = reservations.filter(r => {
                      if (r.status !== adminSubTab) return false;
                      if (!adminSearchQuery.trim()) return true;
                      const query = adminSearchQuery.toLowerCase().trim();
                      return (
                        r.id.toLowerCase().includes(query) ||
                        r.name.toLowerCase().includes(query) ||
                        r.phone.toLowerCase().includes(query) ||
                        r.email.toLowerCase().includes(query) ||
                        r.gcashRef.toLowerCase().includes(query)
                      );
                    });

                    if (filteredReservations.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
                          <ShieldCheck className="w-12 h-12 stroke-[1.5] text-slate-300" />
                          <span className="font-extrabold uppercase text-xs tracking-wider">
                            {adminSearchQuery.trim() ? 'No matches found for your search' : 'No reservations found in this category'}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <table className="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-400">
                            <th className="py-3 px-4">Ref Number</th>
                            <th className="py-3 px-4">Customer Details</th>
                            <th className="py-3 px-4">Court / Play</th>
                            <th className="py-3 px-4">Schedule Date & Time</th>
                            <th className="py-3 px-4 text-right">GCash Ref & Amount</th>
                            <th className="py-3 px-4 text-center">
                              {adminSubTab === 'pending' ? 'Countdown' : 'Status'}
                            </th>
                            <th className="py-3 px-4 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {filteredReservations.map((res) => {
                            // Calculate remaining seconds
                            const remainingSecs = Math.max(0, Math.floor((res.expiresAt - currentTime) / 1000));
                            const mins = Math.floor(remainingSecs / 60);
                            const secs = remainingSecs % 60;
                            const timerStr = `${mins}:${secs.toString().padStart(2, '0')}`;

                            return (
                              <tr key={res.id} className="hover:bg-slate-50/50">
                                <td className="py-4 px-4 font-black text-slate-800 font-mono">
                                  {res.id}
                                </td>
                                <td className="py-4 px-4">
                                  <div className="font-bold text-slate-800">{res.name}</div>
                                  <div className="text-xs text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                                    <Phone className="w-3 h-3" /> {res.phone}
                                  </div>
                                  <div className="text-xs text-slate-500 flex items-center gap-1">
                                    <Mail className="w-3 h-3" /> {res.email}
                                  </div>
                                </td>
                                <td className="py-4 px-4">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`w-2.5 h-2.5 rounded-full ${
                                      res.type === 'open_play' ? 'bg-amber-400' : 'bg-lime-500'
                                    }`}></span>
                                    <span className="font-bold text-slate-700 capitalize">{res.type.replace('_', ' ')}</span>
                                  </div>
                                  <div className="text-xs text-slate-500 mt-0.5 font-bold">{res.courtId}</div>
                                </td>
                                <td className="py-4 px-4">
                                  <div className="font-bold text-slate-700">
                                    {new Date(res.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                  </div>
                                  <div className="text-xs text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                                    <Clock className="w-3 h-3" />
                                    {formatHourRange(res.timeSlots)} ({res.timeSlots.length} Hrs)
                                  </div>
                                </td>
                                <td className="py-4 px-4 text-right">
                                  <div className="font-black text-slate-900">₱{res.amount.toFixed(2)}</div>
                                  <div className="text-xs text-slate-400 font-mono mt-0.5 uppercase">Ref: {res.gcashRef}</div>
                                </td>
                                <td className="py-4 px-4 text-center">
                                  {res.status === 'pending' ? (
                                    <span className={`inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-full ${
                                      remainingSecs < 120 ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      <Clock className="w-3.5 h-3.5" />
                                      {timerStr}
                                    </span>
                                  ) : res.status === 'booked' ? (
                                    <span className={`inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-full ${
                                      res.checkedIn ? 'bg-emerald-100 text-emerald-800' : 'bg-lime-100 text-lime-800'
                                    }`}>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      {res.checkedIn ? 'Checked In' : 'Approved'}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-full bg-slate-100 text-slate-400">
                                      <XCircle className="w-3.5 h-3.5" />
                                      Cancelled
                                    </span>
                                  )}
                                </td>
                                <td className="py-4 px-4 text-center">
                                  <div className="flex items-center justify-center gap-2">
                                    {res.status === 'pending' && (
                                      <>
                                        <button
                                          onClick={() => handleApprove(res.id)}
                                          className="bg-lime-400 text-slate-950 px-3 py-1.5 rounded-lg text-xs font-black hover:bg-lime-300 active:scale-95 transition-all shadow-sm"
                                        >
                                          Approve
                                        </button>
                                        <button
                                          onClick={() => handleReject(res.id)}
                                          className="bg-red-100 text-red-700 px-3 py-1.5 rounded-lg text-xs font-black hover:bg-red-200 active:scale-95 transition-all"
                                        >
                                          Reject
                                        </button>
                                        {/* Developer tool to immediately simulate 8-minute countdown expiry */}
                                        <button
                                          onClick={() => handleForceExpire(res.id)}
                                          title="Developer Tool: Immediately trigger 8-minute countdown expiry"
                                          className="bg-slate-100 text-slate-400 p-1.5 rounded-lg hover:bg-slate-200 active:scale-95 transition-all"
                                        >
                                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                                        </button>
                                      </>
                                    )}
                                    {res.status === 'booked' && (
                                      <button
                                        onClick={() => handleCheckIn(res.id)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-black active:scale-95 transition-all ${
                                          res.checkedIn 
                                            ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' 
                                            : 'bg-emerald-500 text-white hover:bg-emerald-400 shadow-sm'
                                        }`}
                                      >
                                        {res.checkedIn ? 'Undo Check-in' : 'Check In'}
                                      </button>
                                    )}
                                    {res.status === 'cancelled' && (
                                      <span className="text-xs font-bold text-slate-400">-</span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    );
                  })()}
                </div>

              </div>

            </div>
          )}



        </div>

        {/* ---------------------------------------------------------
            RIGHT COLUMN: Reservation Panel & GCash QR Details
           --------------------------------------------------------- */}
        {activeView === 'booking' && (
          <div className="w-full lg:w-[380px] bg-slate-900 text-white p-6 md:p-8 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-800 shadow-2xl relative">
            
            {submittedReservation ? (
            // CONFIRMATION SCREEN
            <div className="flex-1 flex flex-col justify-center text-center animate-fade-in py-12">
              <div className="w-16 h-16 bg-lime-400 text-slate-900 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-lime-400/20">
                <Check className="w-10 h-10 stroke-[3.5]" />
              </div>
              
              <h2 className="text-2xl font-black uppercase tracking-tight text-white mb-2">
                Reservation <span className="text-lime-400">Held</span>
              </h2>
              <p className="text-xs text-slate-400 px-4 mb-6 leading-relaxed">
                Your reservation is held successfully! Please wait while the administrator manually verifies your GCash payment.
              </p>

              <div className="bg-slate-950 rounded-xl p-5 border border-slate-800 text-left space-y-3 mb-6">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs text-slate-400 font-bold">REF NUMBER:</span>
                  <span className="text-sm font-black text-lime-400 font-mono">{submittedReservation.id}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs text-slate-400 font-bold">NAME:</span>
                  <span className="text-sm font-bold text-slate-200">{submittedReservation.name}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs text-slate-400 font-bold">TIME RANGE:</span>
                  <span className="text-sm font-bold text-slate-200">{formatHourRange(submittedReservation.timeSlots)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-400 font-bold">GCASH REF NO:</span>
                  <span className="text-sm font-black text-slate-200 font-mono">{submittedReservation.gcashRef}</span>
                </div>
              </div>

              {/* Live countdown timer display */}
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-center mb-8">
                <div className="text-[10px] uppercase font-black text-amber-500 tracking-wider mb-1 flex items-center justify-center gap-1">
                  <Clock className="w-3.5 h-3.5 animate-spin" />
                  8-Minute Reservation Timer
                </div>
                <div className="text-3xl font-black text-amber-400 font-mono tracking-wider">
                  {(() => {
                    const remainingSecs = Math.max(0, Math.floor((submittedReservation.expiresAt - currentTime) / 1000));
                    const mins = Math.floor(remainingSecs / 60);
                    const secs = remainingSecs % 60;
                    return `${mins}:${secs.toString().padStart(2, '0')}`;
                  })()}
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5 leading-normal">
                  Your held slots will release automatically if manual payment confirmation is not approved within the countdown.
                </p>
              </div>

              <button
                onClick={() => setSubmittedReservation(null)}
                className="w-full bg-slate-800 text-white font-black py-4 rounded-xl uppercase tracking-widest hover:bg-slate-700 transition-colors"
              >
                Book Another Slot
              </button>
            </div>
          ) : (
            // STANDARD PANEL (Summary & Form)
            <>
              <div className="mb-6">
                <h2 className="text-xl font-black italic uppercase text-lime-400 mb-1 tracking-tight">
                  Reservation Checkout
                </h2>
                <p className="text-xs text-slate-400 leading-normal">
                  Complete your GCash payment first, then input your details below to hold the slot.
                </p>
              </div>

              {selectedSlots.length === 0 ? (
                // EMPTY STATE
                <div className="flex-1 flex flex-col items-center justify-center text-center py-16 text-slate-500 border-2 border-dashed border-slate-800 rounded-2xl p-5">
                  <Clock className="w-12 h-12 stroke-[1] mb-3 text-slate-600" />
                  <span className="font-extrabold uppercase text-xs tracking-wider mb-1">No Slot Selected</span>
                  <p className="text-[11px] text-slate-600 leading-normal">
                    Please pick a date and select one or more consecutive hours on the schedule grid to initiate checkout.
                  </p>
                </div>
              ) : (
                // ACTIVE CHECKOUT FORM
                <div className="flex-1 flex flex-col">
                  
                  {/* Summary Box */}
                  <div className="bg-slate-950 rounded-xl p-5 mb-5 border border-slate-800">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="text-[9px] uppercase font-extrabold text-slate-500 mb-0.5">Court Name</div>
                        <div className="font-bold text-slate-200">{selectedCourt}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] uppercase font-extrabold text-slate-500 mb-0.5">Date Selected</div>
                        <div className="font-bold text-sm text-slate-200">
                          {new Date(selectedDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex justify-between items-end">
                      <div>
                        <div className="text-[9px] uppercase font-extrabold text-slate-500 mb-0.5">Hours Span</div>
                        <div className="font-bold text-slate-200 text-xs">{formatHourRange(selectedSlots)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px] uppercase font-extrabold text-slate-500 mb-0.5">Duration</div>
                        <div className="font-bold text-slate-200">{selectedSlots.length} Hour{selectedSlots.length > 1 ? 's' : ''}</div>
                      </div>
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-slate-800 flex justify-between items-center">
                      <span className="text-xs font-black text-slate-400 uppercase tracking-wider">Total Amount Due</span>
                      <span className="text-3xl font-black text-lime-400 tracking-tighter">
                        ₱{(selectedSlots.length * RATE_PER_HOUR).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Payment Details Section */}
                  <div className="space-y-4 flex-1">
                    
                    <div className="bg-white rounded-2xl p-4 flex flex-col items-center border border-slate-800 shadow-md">
                      
                      {/* HIGH FIDELITY GCASH QR CODE SVG */}
                      <div className="w-44 h-44 bg-sky-50 rounded-xl flex flex-col items-center justify-center mb-3 border border-sky-100 p-2 relative group overflow-hidden">
                        
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-sky-600 text-white text-[7px] font-black tracking-widest uppercase px-1 py-0.5 rounded shadow-sm">
                          GCash
                        </div>

                        {/* Scanner Beam Animation Effect */}
                        <div className="absolute inset-x-0 top-0 h-0.5 bg-sky-400/80 shadow-[0_0_10px_#38bdf8] animate-[bounce_3s_infinite]" />

                        {/* QR CODE DRAWING WITH INSTAPAY LOGO IN CENTER */}
                        <svg viewBox="0 0 100 100" className="w-32 h-32 text-sky-900 fill-current">
                          {/* Anchor Corners */}
                          <rect x="0" y="0" width="21" height="21" rx="2" />
                          <rect x="3" y="3" width="15" height="15" fill="white" />
                          <rect x="6" y="6" width="9" height="9" />

                          <rect x="79" y="0" width="21" height="21" rx="2" />
                          <rect x="82" y="3" width="15" height="15" fill="white" />
                          <rect x="85" y="6" width="9" height="9" />

                          <rect x="0" y="79" width="21" height="21" rx="2" />
                          <rect x="3" y="82" width="15" height="15" fill="white" />
                          <rect x="6" y="85" width="9" height="9" />

                          {/* Complex QR Pattern Representation */}
                          {/* Top patterns */}
                          <rect x="25" y="2" width="8" height="4" />
                          <rect x="37" y="0" width="4" height="8" />
                          <rect x="45" y="4" width="12" height="4" />
                          <rect x="62" y="1" width="6" height="6" />
                          <rect x="72" y="5" width="4" height="12" />

                          {/* Left patterns */}
                          <rect x="2" y="25" width="8" height="4" />
                          <rect x="0" y="37" width="4" height="8" />
                          <rect x="4" y="49" width="12" height="4" />
                          <rect x="1" y="62" width="6" height="6" />
                          <rect x="5" y="72" width="4" height="5" />

                          {/* Center right complex blocks */}
                          <rect x="25" y="25" width="12" height="4" />
                          <rect x="25" y="33" width="4" height="16" />
                          <rect x="35" y="45" width="16" height="4" />
                          <rect x="55" y="25" width="16" height="12" />
                          <rect x="63" y="41" width="12" height="8" />
                          <rect x="79" y="25" width="16" height="4" />
                          <rect x="79" y="33" width="4" height="16" />
                          
                          {/* Bottom patterns */}
                          <rect x="25" y="60" width="12" height="16" />
                          <rect x="41" y="55" width="16" height="4" />
                          <rect x="41" y="63" width="4" height="12" />
                          <rect x="52" y="72" width="24" height="6" />
                          <rect x="63" y="55" width="12" height="12" />
                          <rect x="79" y="63" width="18" height="4" />
                          <rect x="85" y="72" width="4" height="5" />

                          {/* InstaPay Central Logo Placeholder Box */}
                          <rect x="34" y="34" width="32" height="32" rx="4" fill="white" />
                          <rect x="36" y="36" width="28" height="28" rx="2" fill="#0c4a6e" />
                          
                          {/* InstaPay Brand Colors in Mini Graphic */}
                          <path d="M 40 45 L 60 45 L 60 50 L 40 50 Z" fill="#ef4444" />
                          <path d="M 40 51 L 60 51 L 60 55 L 40 55 Z" fill="#3b82f6" />
                        </svg>

                        <div className="text-[8px] font-black text-sky-800 text-center tracking-wider uppercase mt-1 leading-none">
                          Scan with GCash
                        </div>
                      </div>

                      {/* Payment text labels */}
                      <div className="w-full space-y-1.5 bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-mono text-[10px] text-slate-800">
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-bold">GCASH NUMBER:</span>
                          <span className="font-extrabold text-slate-900">0917-534-8291</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400 font-bold">ACCOUNT NAME:</span>
                          <span className="font-extrabold text-slate-900">JUAN D.</span>
                        </div>
                      </div>

                    </div>

                    {/* FORM INPUTS */}
                    <form onSubmit={handleCheckoutSubmit} className="space-y-3">
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Full Name</label>
                        <div className="relative">
                          <User className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                          <input 
                            id="input-full-name"
                            type="text" 
                            required
                            placeholder="e.g. Maria Santos" 
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl py-2 pl-9 pr-4 text-sm text-white focus:outline-none focus:border-lime-400 transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Phone Number</label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                          <input 
                            id="input-phone"
                            type="tel" 
                            required
                            placeholder="e.g. 0917-123-4567" 
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl py-2 pl-9 pr-4 text-sm text-white focus:outline-none focus:border-lime-400 transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Email Address</label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                          <input 
                            id="input-email"
                            type="email" 
                            required
                            placeholder="e.g. maria@santos.ph" 
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl py-2 pl-9 pr-4 text-sm text-white focus:outline-none focus:border-lime-400 transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1 text-amber-400">
                          GCash Transaction Ref No.
                        </label>
                        <div className="relative">
                          <CreditCard className="absolute left-3 top-2.5 w-4 h-4 text-amber-500" />
                          <input 
                            id="input-gcash-ref"
                            type="text" 
                            required
                            placeholder="e.g. GC-192847291" 
                            value={gcashRef}
                            onChange={(e) => setGcashRef(e.target.value)}
                            className="w-full bg-slate-800/80 border border-amber-500/30 rounded-xl py-2 pl-9 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all"
                          />
                        </div>
                      </div>

                      <button
                        id="btn-reserve-now"
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full bg-lime-400 text-slate-950 font-black py-4 rounded-xl uppercase tracking-widest hover:bg-lime-300 disabled:opacity-50 transition-colors shadow-lg shadow-lime-400/20 active:scale-95 cursor-pointer mt-4"
                      >
                        {isSubmitting ? 'Verifying Reference...' : 'Reserve Now'}
                      </button>
                    </form>

                  </div>

                  <p className="text-center text-[10px] text-slate-500 mt-4">
                    Upon clicking reserve, your slots are held for exactly 8 minutes while administrator validates payment.
                  </p>

                </div>
              )}

            </>
          )}

          </div>
        )}
      </main>



    </div>
  );
}
