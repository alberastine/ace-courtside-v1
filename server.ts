import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), 'reservations-db.json');

app.use(express.json());

// ---------------------------------------------------------
// MUTEX LOCK (To guarantee single-threaded reservation commits)
// ---------------------------------------------------------
class Mutex {
  private queue: (() => void)[] = [];
  private locked = false;

  async acquire(): Promise<() => void> {
    return new Promise<() => void>((resolve) => {
      const release = () => {
        if (this.queue.length > 0) {
          const next = this.queue.shift();
          if (next) next();
        } else {
          this.locked = false;
        }
      };

      if (this.locked) {
        this.queue.push(() => resolve(release));
      } else {
        this.locked = true;
        resolve(release);
      }
    });
  }
}

const dbMutex = new Mutex();

// ---------------------------------------------------------
// TYPES & DATABASE MANAGEMENT
// ---------------------------------------------------------
export interface Reservation {
  id: string;
  name: string;
  phone: string;
  email: string;
  type: 'court' | 'open_play';
  courtId: string;
  date: string;
  timeSlots: number[];
  amount: number;
  status: 'pending' | 'booked' | 'cancelled';
  createdAt: number;
  expiresAt: number;
  gcashRef: string;
  checkedIn?: boolean;
}

const OPEN_PLAY_MAX_PLAYERS = 6;

// Seed data function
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

// Read database file safely
function readDatabase(): Reservation[] {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = getSeedData();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading database file:', error);
    return [];
  }
}

// Write database file safely
function writeDatabase(data: Reservation[]): void {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error writing database file:', error);
  }
}

// Auto-expiry routine on reading
function cleanExpired(reservations: Reservation[]): { data: Reservation[]; changed: boolean } {
  const now = Date.now();
  let changed = false;
  const cleaned = reservations.map(res => {
    if (res.status === 'pending' && now >= res.expiresAt) {
      changed = true;
      return { ...res, status: 'cancelled' as const };
    }
    return res;
  });
  return { data: cleaned, changed };
}

// ---------------------------------------------------------
// API ENDPOINTS
// ---------------------------------------------------------

// GET all reservations with active expired checks
app.get('/api/reservations', (req, res) => {
  const current = readDatabase();
  const { data, changed } = cleanExpired(current);
  if (changed) {
    writeDatabase(data);
  }
  res.json(data);
});

// POST to request/create an atomic reservation
app.post('/api/reservations', async (req, res) => {
  const newRes = req.body as Reservation;
  
  if (!newRes || !newRes.courtId || !newRes.date || !newRes.timeSlots || !newRes.timeSlots.length) {
    res.status(400).json({ error: 'Invalid reservation request format.' });
    return;
  }

  // Acquire sequential process lock
  const release = await dbMutex.acquire();
  try {
    const current = readDatabase();
    const { data: cleanedDb, changed } = cleanExpired(current);

    // Collision Check
    if (newRes.type === 'court') {
      const isOverlap = cleanedDb.some(res => {
        if (res.status === 'cancelled') return false;
        if (res.date !== newRes.date) return false;
        if (res.courtId !== newRes.courtId) return false;
        return res.timeSlots.some(slot => newRes.timeSlots.includes(slot));
      });

      if (isOverlap) {
        res.status(409).json({ error: `Double Booking Blocked: The requested slots on ${newRes.courtId} are already taken by another user.` });
        return;
      }
    } else {
      // Open Play Limit validation
      for (const slot of newRes.timeSlots) {
        // 1. Check if there is an active private court booking on this slot
        const hasPrivateCourt = cleanedDb.some(res => {
          if (res.status === 'cancelled') return false;
          if (res.date !== newRes.date) return false;
          if (res.courtId !== newRes.courtId) return false;
          if (res.type !== 'court') return false;
          return res.timeSlots.includes(slot);
        });

        if (hasPrivateCourt) {
          res.status(409).json({ error: `Court Reserved: The court ${newRes.courtId} at ${slot}:00 is already booked privately.` });
          return;
        }

        // 2. Check the capacity limit for open play
        const bookingsForSlot = cleanedDb.filter(res => {
          if (res.status === 'cancelled') return false;
          if (res.date !== newRes.date) return false;
          if (res.type !== 'open_play') return false;
          if (res.courtId !== newRes.courtId) return false;
          return res.timeSlots.includes(slot);
        });

        if (bookingsForSlot.length >= OPEN_PLAY_MAX_PLAYERS) {
          res.status(409).json({ error: `Session Full: The Open Play session at ${slot}:00 on ${newRes.courtId} is full.` });
          return;
        }
      }
    }

    // Add new reservation to database
    const updatedDb = [newRes, ...cleanedDb];
    writeDatabase(updatedDb);

    res.status(201).json({ success: true, reservation: newRes });
  } catch (err) {
    console.error('Error processing atomic booking:', err);
    res.status(500).json({ error: 'Internal server error while reserving slots.' });
  } finally {
    release();
  }
});

// POST to Approve a pending booking (Admin function)
app.post('/api/reservations/approve', async (req, res) => {
  const { id } = req.body;
  if (!id) {
    res.status(400).json({ error: 'Missing reservation ID.' });
    return;
  }

  const release = await dbMutex.acquire();
  try {
    const current = readDatabase();
    const targetIdx = current.findIndex(r => r.id === id);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }

    current[targetIdx].status = 'booked';
    writeDatabase(current);
    res.json({ success: true, reservation: current[targetIdx] });
  } finally {
    release();
  }
});

// POST to Check In a booking (Admin function)
app.post('/api/reservations/checkin', async (req, res) => {
  const { id } = req.body;
  if (!id) {
    res.status(400).json({ error: 'Missing reservation ID.' });
    return;
  }

  const release = await dbMutex.acquire();
  try {
    const current = readDatabase();
    const targetIdx = current.findIndex(r => r.id === id);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }

    current[targetIdx].checkedIn = true;
    writeDatabase(current);
    res.json({ success: true, reservation: current[targetIdx] });
  } finally {
    release();
  }
});

// POST to Cancel a booking
app.post('/api/reservations/cancel', async (req, res) => {
  const { id } = req.body;
  if (!id) {
    res.status(400).json({ error: 'Missing reservation ID.' });
    return;
  }

  const release = await dbMutex.acquire();
  try {
    const current = readDatabase();
    const targetIdx = current.findIndex(r => r.id === id);
    if (targetIdx === -1) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }

    current[targetIdx].status = 'cancelled';
    writeDatabase(current);
    res.json({ success: true, reservation: current[targetIdx] });
  } finally {
    release();
  }
});

// POST to permanently Delete a booking
app.post('/api/reservations/delete', async (req, res) => {
  const { id } = req.body;
  if (!id) {
    res.status(400).json({ error: 'Missing reservation ID.' });
    return;
  }

  const release = await dbMutex.acquire();
  try {
    const current = readDatabase();
    const filtered = current.filter(r => r.id !== id);
    writeDatabase(filtered);
    res.json({ success: true });
  } finally {
    release();
  }
});

// ---------------------------------------------------------
// VITE OR STATIC SERVING MIDDLEWARE
// ---------------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
