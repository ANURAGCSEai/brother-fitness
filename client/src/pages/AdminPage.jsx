import { useState, useEffect } from 'react';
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
} from 'lucide-react';
import API from '../api/axios';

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
  const [sendingId, setSendingId] = useState(null);
  const [toast, setToast] = useState('');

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

  const handleSendRenewalLink = async (memberId, memberName) => {
    setSendingId(memberId);
    setToast('');
    try {
      await API.post(`/payments/create-link/${memberId}`);
      setToast(`${memberName} ko renewal link WhatsApp par bhej diya gaya!`);
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setToast('Error sending link. Check backend terminal.');
    } finally {
      setSendingId(null);
    }
  };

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
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl">
              <Dumbbell className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Brother Fitness — Admin</h1>
              <p className="text-xs text-zinc-400">Live Members & Renewals</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 rounded-xl text-xs font-medium transition"
          >
            <LogOut className="w-4 h-4" /> Lock
          </button>
        </div>

        {/* Toast */}
        {toast && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
            {toast}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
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
                        <p className="text-xs text-amber-400 font-semibold">₹{m.fees}</p>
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
                          onClick={() => handleSendRenewalLink(m._id, m.name)}
                          disabled={sendingId === m._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold rounded-lg text-xs transition disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {sendingId === m._id ? 'Sending...' : 'Send Link'}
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
    </div>
  );
}