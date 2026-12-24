import { useState, useEffect } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Dumbbell,
  Lock,
  Users,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  Send,
  Search,
  LogOut,
  UserPlus,
  X,
  QrCode,
  Clock,
} from 'lucide-react';
import API from '../api/axios';
import { openWhatsApp } from '../whatsapp';

const PLANS = [
  { id: '1_month', label: '1 Month', duration: '30 Days', fees: 500 },
  { id: '2_months', label: '2 Months', duration: '60 Days', fees: 900 },
  { id: '3_months', label: '3 Months', duration: '90 Days', fees: 1200 },
];

export default function AdminPage() {
  const [pin, setPin] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(
    sessionStorage.getItem('bf_admin_unlocked') === 'true'
  );
  const [pinError, setPinError] = useState('');

  const [members, setMembers] = useState([]);
  const [stats, setStats] = useState({
    totalMembers: 0,
    activeMembers: 0,
    expiringOrExpired: 0,
    totalRevenue: 0,
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  // Admin QR State
  const [showAdminQR, setShowAdminQR] = useState(false);
  const adminUrl = window.location.href;

  // Add Old Member Modal State
  const today = new Date().toISOString().split('T')[0];
  const [showAddModal, setShowAddModal] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [addError, setAddError] = useState('');
  const [newMember, setNewMember] = useState({
    name: '',
    phone: '',
    plan: '1_month',
    startDate: today,
    paymentStatus: 'paid',
  });

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [membersRes, statsRes] = await Promise.all([
        API.get('/members'),
        API.get('/members/admin/stats'),
      ]);
      setMembers(membersRes.data.data || []);
      setStats(statsRes.data.data || {});
    } catch (err) {
      console.error('Error fetching dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isUnlocked) {
      fetchDashboardData();
    }
  }, [isUnlocked]);

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    setPinError('');
    try {
      const res = await API.post('/members/admin/verify', { pin });
      if (res.data.success) {
        sessionStorage.setItem('bf_admin_unlocked', 'true');
        setIsUnlocked(true);
      }
    } catch {
      setPinError('Galat PIN hai! Dobara try karein.');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('bf_admin_unlocked');
    setIsUnlocked(false);
    setPin('');
  };

  const handleAddOldMember = async (e) => {
    e.preventDefault();
    setAddError('');

    if (!/^[6-9]\d{9}$/.test(newMember.phone)) {
      setAddError('Valid 10-digit WhatsApp number daalein.');
      return;
    }

    setAddingMember(true);
    try {
      const res = await API.post('/members', {
        name: newMember.name.trim(),
        phone: newMember.phone,
        plan: newMember.plan,
        startDate: newMember.startDate,
        paymentStatus: newMember.paymentStatus,
      });

      const saved = res.data.data;
      setToast(`${saved.name} successfully add ho gaye!`);
      setTimeout(() => setToast(''), 4000);

      setNewMember({
        name: '',
        phone: '',
        plan: '1_month',
        startDate: today,
        paymentStatus: 'paid',
      });
      setShowAddModal(false);
      fetchDashboardData();
    } catch (err) {
      setAddError(
        err.response?.data?.message || 'Member add nahi ho paya. Dobara try karein.'
      );
    } finally {
      setAddingMember(false);
    }
  };

  const handleWhatsAppRemind = (member) => {
    const expiry = new Date(member.expiryDate).toLocaleDateString('en-IN');
    const planName = member.plan.replace('_', ' ');
    const message = `Hi ${member.name}, your Brother Fitness membership (${planName} - ₹${member.fees}) is expiring on ${expiry}. Please renew soon to continue your workouts! 💪`;

    openWhatsApp(member.phone, message);
    setToast(`${member.name} ke liye WhatsApp open ho raha hai!`);
    setTimeout(() => setToast(''), 3000);
  };

  // Pending Fees calculation (frontend side)
  const pendingMembers = members.filter((m) => m.paymentStatus === 'pending');
  const pendingAmount = pendingMembers.reduce(
    (sum, m) => sum + (Number(m.fees) || 0),
    0
  );

  const filteredMembers = members.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.phone.includes(search)
  );

  // PIN Lock Screen
  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
          <div className="flex flex-col items-center mb-6">
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl mb-3">
              <Lock className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-xl font-bold">Brother Fitness</h1>
            <p className="text-xs text-zinc-400">Owner Dashboard Login</p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <input
              type="password"
              maxLength={6}
              required
              placeholder="Enter 4-Digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full text-center tracking-[0.5em] text-lg px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-xl focus:outline-none focus:border-amber-500"
            />
            {pinError && (
              <p className="text-xs text-red-400 text-center">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl text-sm transition"
            >
              Unlock Dashboard
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl">
              <Dumbbell className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Brother Fitness — Admin</h1>
              <p className="text-xs text-zinc-400">Live Members & Renewals</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAdminQR(!showAdminQR)}
              className="flex items-center gap-1.5 px-3 py-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 rounded-xl text-xs font-medium transition"
              title="Admin Dashboard QR"
            >
              <QrCode className="w-4 h-4" /> Admin QR
            </button>
            <button
              onClick={() => {
                setAddError('');
                setShowAddModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-bold transition"
            >
              <UserPlus className="w-4 h-4" /> Add Old Member
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 rounded-xl text-xs font-medium transition"
            >
              <LogOut className="w-4 h-4" /> Lock
            </button>
          </div>
        </div>

        {/* Admin QR Code Popup */}
        {showAdminQR && (
          <div className="mb-6 p-4 bg-white rounded-2xl flex flex-col items-center text-zinc-900 max-w-xs mx-auto shadow-xl">
            <QRCodeCanvas value={adminUrl} size={160} />
            <p className="mt-2 text-xs font-bold">Scan to Open Admin Dashboard</p>
            <p className="text-[11px] text-zinc-500 break-all text-center mt-0.5">{adminUrl}</p>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
            {toast}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <Users className="w-5 h-5 text-amber-400 mb-2" />
            <p className="text-2xl font-bold">{stats.totalMembers}</p>
            <p className="text-xs text-zinc-400">Total Members</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-2" />
            <p className="text-2xl font-bold">{stats.activeMembers}</p>
            <p className="text-xs text-zinc-400">Active</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <AlertTriangle className="w-5 h-5 text-red-400 mb-2" />
            <p className="text-2xl font-bold">{stats.expiringOrExpired}</p>
            <p className="text-xs text-zinc-400">Expiring / Expired</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <Clock className="w-5 h-5 text-orange-400 mb-2" />
            <p className="text-2xl font-bold">₹{pendingAmount}</p>
            <p className="text-xs text-zinc-400">
              Pending ({pendingMembers.length})
            </p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 col-span-2 md:col-span-1">
            <IndianRupee className="w-5 h-5 text-amber-400 mb-2" />
            <p className="text-2xl font-bold">₹{stats.totalRevenue}</p>
            <p className="text-xs text-zinc-400">Total Fees</p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="Search by name or WhatsApp number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Members List */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          {loading ? (
            <p className="p-6 text-center text-sm text-zinc-400">Loading members...</p>
          ) : filteredMembers.length === 0 ? (
            <p className="p-6 text-center text-sm text-zinc-400">No members found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-950/60 text-xs text-zinc-400 border-b border-zinc-800">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Plan / Fees</th>
                    <th className="px-4 py-3">Expiry</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {filteredMembers.map((m) => (
                    <tr key={m._id} className="hover:bg-zinc-800/40 transition">
                      <td className="px-4 py-3">
                        <p className="font-semibold">{m.name}</p>
                        <p className="text-xs text-zinc-400">{m.phone}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="uppercase text-xs font-medium">
                          {m.plan.replace('_', ' ')}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-amber-400 font-semibold">
                            ₹{m.fees}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              m.paymentStatus === 'pending'
                                ? 'bg-orange-500/15 text-orange-400'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            {m.paymentStatus === 'pending' ? 'Pending' : 'Paid'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300">
                        {new Date(m.expiryDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            m.status === 'active'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-red-500/10 text-red-400'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleWhatsAppRemind(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold rounded-lg text-xs transition"
                        >
                          <Send className="w-3.5 h-3.5" />
                          WhatsApp
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Old Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold">Add Register Member</h2>
                <p className="text-xs text-zinc-400">
                  Purane register ki entry seedha yahan se add karein
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {addError && (
              <div className="mb-4 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {addError}
              </div>
            )}

            <form onSubmit={handleAddOldMember} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={newMember.name}
                  onChange={(e) =>
                    setNewMember({ ...newMember, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  10-Digit WhatsApp Number
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={newMember.phone}
                  onChange={(e) =>
                    setNewMember({
                      ...newMember,
                      phone: e.target.value.replace(/\D/g, ''),
                    })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Membership Plan
                </label>
                <select
                  value={newMember.plan}
                  onChange={(e) =>
                    setNewMember({ ...newMember, plan: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
                >
                  {PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.duration}) — ₹{p.fees}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Join / Start Date (Register wali date)
                </label>
                <input
                  type="date"
                  required
                  value={newMember.startDate}
                  onChange={(e) =>
                    setNewMember({ ...newMember, startDate: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Payment Status
                </label>
                <select
                  value={newMember.paymentStatus}
                  onChange={(e) =>
                    setNewMember({
                      ...newMember,
                      paymentStatus: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
                >
                  <option value="paid">Paid (Fees aa gayi)</option>
                  <option value="pending">Pending (Fees baaki hai)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold rounded-xl text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl text-xs transition disabled:opacity-60"
                >
                  {addingMember ? 'Saving...' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}