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
  Download,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import API from '../api/axios';
import { openWhatsApp } from '../whatsapp';

const PLANS = [
  { id: '1_month', label: '1 Month', duration: '30 Days', fees: 500, days: 30 },
  { id: '2_months', label: '2 Months', duration: '60 Days', fees: 900, days: 60 },
  { id: '3_months', label: '3 Months', duration: '90 Days', fees: 1300, days: 90 },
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
  const [activeTab, setActiveTab] = useState('all'); // all | active | expiring | pending
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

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
    village: '',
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

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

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
        village: newMember.village.trim(),
        plan: newMember.plan,
        startDate: newMember.startDate,
        paymentStatus: newMember.paymentStatus,
      });

      showToast(`${res.data.data.name} successfully add ho gaye!`);
      setNewMember({
        name: '',
        phone: '',
        village: '',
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

  // Mark as Paid
  const handleMarkPaid = async (member) => {
    setUpdatingId(member._id);
    try {
      await API.put(`/members/${member._id}`, { paymentStatus: 'paid' });
      showToast(`${member.name} ki fees PAID mark ho gayi!`);
      fetchDashboardData();
    } catch {
      showToast('Backend mein PUT /members/:id route check karein.');
    } finally {
      setUpdatingId(null);
    }
  };

  // One-Click Renew (+plan days)
  const handleRenew = async (member) => {
    setUpdatingId(member._id);
    const planObj = PLANS.find((p) => p.id === member.plan) || PLANS[0];
    const baseDate =
      new Date(member.expiryDate) > new Date()
        ? new Date(member.expiryDate)
        : new Date();
    const newExpiry = new Date(baseDate.getTime() + planObj.days * 86400000);

    try {
      await API.put(`/members/${member._id}`, {
        startDate: new Date().toISOString(),
        expiryDate: newExpiry.toISOString(),
        status: 'active',
        paymentStatus: 'paid',
      });
      showToast(`${member.name} ka plan renew ho gaya!`);
      fetchDashboardData();
    } catch {
      showToast('Backend mein PUT /members/:id route check karein.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Delete Member
  const handleDeleteMember = async (member) => {
    const confirmDelete = window.confirm(
      `Kya aap ${member.name} ko delete karna chahte ho?`
    );
    if (!confirmDelete) return;

    setUpdatingId(member._id);
    try {
      await API.delete(`/members/${member._id}`);
      showToast(`${member.name} delete ho gaye!`);
      fetchDashboardData();
    } catch {
      showToast('Backend mein DELETE /members/:id route check karein.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Export CSV (Excel)
  const handleExportCSV = () => {
    if (members.length === 0) {
      showToast('Export karne ke liye koi member nahi hai.');
      return;
    }
    const headers = [
      'Name',
      'Phone',
      'Village',
      'Plan',
      'Fees (INR)',
      'Start Date',
      'Expiry Date',
      'Status',
      'Payment Status',
    ];
    const rows = members.map((m) => [
      `"${m.name}"`,
      `"${m.phone}"`,
      `"${m.village || ''}"`,
      `"${m.plan.replace('_', ' ')}"`,
      m.fees,
      new Date(m.startDate || m.createdAt).toLocaleDateString('en-IN'),
      new Date(m.expiryDate).toLocaleDateString('en-IN'),
      m.status,
      m.paymentStatus || 'paid',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Brother-Fitness-Members-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Excel (CSV) report download ho gayi!');
  };

  // Smart WhatsApp Message (Pending vs Paid)
  const handleWhatsAppRemind = (member) => {
    const expiry = new Date(member.expiryDate).toLocaleDateString('en-IN');
    const planName = member.plan.replace('_', ' ');

    const message =
      member.paymentStatus === 'pending'
        ? `Hi ${member.name}, aapki Brother Fitness ki ${planName} fees (₹${member.fees}) pending hai. Please pay kar dein! 💪`
        : `Hi ${member.name}, your Brother Fitness membership (${planName} - ₹${member.fees}) is expiring on ${expiry}. Please renew soon to continue your workouts! 💪`;

    openWhatsApp(member.phone, message);
    showToast(`${member.name} ke liye WhatsApp open ho raha hai!`);
  };

  // Helper: Expiring within 3 days
  const isExpiringSoon = (m) => {
    const diffDays = (new Date(m.expiryDate) - new Date()) / 86400000;
    return diffDays <= 3;
  };

  const pendingMembers = members.filter((m) => m.paymentStatus === 'pending');
  const pendingAmount = pendingMembers.reduce(
    (sum, m) => sum + (Number(m.fees) || 0),
    0
  );
  const expiringCount = members.filter(isExpiringSoon).length;

  const filteredMembers = members.filter((m) => {
    const q = search.toLowerCase();
    const matchesSearch =
      m.name.toLowerCase().includes(q) ||
      m.phone.includes(search) ||
      (m.village || '').toLowerCase().includes(q);

    if (!matchesSearch) return false;
    if (activeTab === 'active') return m.status === 'active';
    if (activeTab === 'expiring') return isExpiringSoon(m);
    if (activeTab === 'pending') return m.paymentStatus === 'pending';
    return true;
  });

  const creditBadge = (
    <a
      href="tel:7817822437"
      className="animate-float-up fixed bottom-4 right-4 z-30 group flex items-center gap-2.5 px-4 py-2 rounded-full bg-zinc-950/90 backdrop-blur-xl border border-amber-500/30 shadow-[0_0_25px_rgba(245,158,11,0.18)] hover:shadow-[0_0_35px_rgba(245,158,11,0.4)] hover:border-amber-400/60 hover:-translate-y-0.5 transition-all duration-300"
    >
      {/* Live Pulsing Dot */}
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500" />
      </span>

      <div className="flex flex-col leading-tight">
        <span className="text-[9px] uppercase tracking-[0.2em] text-zinc-400 font-medium">
          Crafted By
        </span>
        <span className="text-xs sm:text-sm font-extrabold tracking-wide founder-shimmer">
          Anurag Chauhan
        </span>
      </div>

      <span className="h-6 w-px bg-zinc-800 mx-0.5" />

      <span className="text-[11px] font-bold text-zinc-300 group-hover:text-amber-300 transition">
        7817822437
      </span>
    </a>
  );

  // PIN Lock Screen
  if (!isUnlocked) {
    return (
      <div className="relative min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center px-4 overflow-hidden">
        <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 bg-amber-500/15 rounded-full blur-[120px]" />
        <div className="relative z-10 w-full max-w-sm bg-zinc-900/80 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-7 shadow-2xl">
          <div className="flex flex-col items-center mb-6">
            <div className="p-3.5 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl mb-3 shadow-lg shadow-amber-500/20">
              <Lock className="w-7 h-7 text-zinc-950" strokeWidth={2.5} />
            </div>
            <h1 className="text-xl font-extrabold">Brother Fitness</h1>
            <p className="text-xs text-zinc-400 mt-0.5">Owner Dashboard Login</p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <input
              type="password"
              maxLength={6}
              required
              placeholder="Enter 4-Digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full text-center tracking-[0.5em] text-lg px-4 py-3 bg-zinc-950/80 border border-zinc-800 rounded-xl focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 transition"
            />
            {pinError && (
              <p className="text-xs text-red-400 text-center">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-extrabold rounded-xl text-sm transition shadow-lg shadow-amber-500/20"
            >
              Unlock Dashboard
            </button>
          </form>
        </div>
        {creditBadge}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#09090b] text-zinc-100 p-4 md:p-6 pb-20 overflow-x-hidden">
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 w-[600px] h-64 bg-amber-500/10 rounded-full blur-[120px]" />

      <div className="relative z-10 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 p-4 bg-zinc-900/70 backdrop-blur-xl border border-zinc-800/80 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl shadow-lg shadow-amber-500/20">
              <Dumbbell className="w-6 h-6 text-zinc-950" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Brother Fitness — Admin
              </h1>
              <p className="text-xs text-zinc-400">Live Members & Renewals</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950/80 border border-zinc-800 hover:border-emerald-500/40 hover:text-emerald-300 rounded-xl text-xs font-medium transition"
              title="Download Excel/CSV Report"
            >
              <Download className="w-4 h-4 text-emerald-400" /> Export CSV
            </button>
            <button
              onClick={() => setShowAdminQR(!showAdminQR)}
              className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950/80 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800 rounded-xl text-xs font-medium transition"
              title="Admin Dashboard QR"
            >
              <QrCode className="w-4 h-4 text-amber-400" /> Admin QR
            </button>
            <button
              onClick={() => {
                setAddError('');
                setShowAddModal(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 rounded-xl text-xs font-bold transition shadow-md shadow-amber-500/20"
            >
              <UserPlus className="w-4 h-4" /> Add Old Member
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950/80 border border-zinc-800 hover:bg-zinc-800 rounded-xl text-xs font-medium transition"
            >
              <LogOut className="w-4 h-4" /> Lock
            </button>
          </div>
        </div>

        {/* Admin QR Code Popup */}
        {showAdminQR && (
          <div className="mb-6 p-5 bg-white rounded-2xl flex flex-col items-center text-zinc-900 max-w-xs mx-auto shadow-2xl">
            <QRCodeCanvas value={adminUrl} size={160} />
            <p className="mt-2.5 text-xs font-bold">Scan to Open Admin Dashboard</p>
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
          <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4">
            <Users className="w-5 h-5 text-amber-400 mb-2" />
            <p className="text-2xl font-extrabold">{stats.totalMembers}</p>
            <p className="text-xs text-zinc-400">Total Members</p>
          </div>
          <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 mb-2" />
            <p className="text-2xl font-extrabold">{stats.activeMembers}</p>
            <p className="text-xs text-zinc-400">Active</p>
          </div>
          <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4">
            <AlertTriangle className="w-5 h-5 text-red-400 mb-2" />
            <p className="text-2xl font-extrabold">{expiringCount}</p>
            <p className="text-xs text-zinc-400">Expiring / Expired</p>
          </div>
          <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4">
            <Clock className="w-5 h-5 text-orange-400 mb-2" />
            <p className="text-2xl font-extrabold">₹{pendingAmount}</p>
            <p className="text-xs text-zinc-400">
              Pending ({pendingMembers.length})
            </p>
          </div>
          <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4 col-span-2 md:col-span-1">
            <IndianRupee className="w-5 h-5 text-amber-400 mb-2" />
            <p className="text-2xl font-extrabold text-amber-400">₹{stats.totalRevenue}</p>
            <p className="text-xs text-zinc-400">Total Fees</p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {[
            { id: 'all', label: `All (${members.length})` },
            {
              id: 'active',
              label: `Active (${members.filter((m) => m.status === 'active').length})`,
            },
            { id: 'expiring', label: `Expiring Soon (${expiringCount})` },
            { id: 'pending', label: `Pending Fees (${pendingMembers.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                activeTab === tab.id
                  ? 'bg-amber-500 text-zinc-950 border-amber-400'
                  : 'bg-zinc-900/80 text-zinc-300 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative mb-4">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder="Search by name, number or village..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/80 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 transition"
          />
        </div>

        {/* Members List */}
        <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl">
          {loading ? (
            <p className="p-6 text-center text-sm text-zinc-400">Loading members...</p>
          ) : filteredMembers.length === 0 ? (
            <p className="p-6 text-center text-sm text-zinc-400">No members found in this tab.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-950/70 text-[11px] uppercase tracking-wider text-zinc-400 border-b border-zinc-800">
                  <tr>
                    <th className="px-4 py-3.5">Member</th>
                    <th className="px-4 py-3.5">Plan / Fees</th>
                    <th className="px-4 py-3.5">Expiry</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {filteredMembers.map((m) => {
                    const isExpired =
                      new Date(m.expiryDate) < new Date() || m.status !== 'active';
                    return (
                      <tr key={m._id} className="hover:bg-zinc-800/40 transition">
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-zinc-100">{m.name}</p>
                          <p className="text-xs text-zinc-400">
                            {m.phone}
                            {m.village ? ` • ${m.village}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="uppercase text-xs font-medium text-zinc-300">
                            {m.plan.replace('_', ' ')}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-amber-400 font-bold">
                              ₹{m.fees}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                m.paymentStatus === 'pending'
                                  ? 'bg-orange-500/15 text-orange-400 border border-orange-500/20'
                                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                              }`}
                            >
                              {m.paymentStatus === 'pending' ? 'Pending' : 'Paid'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-zinc-300">
                          {new Date(m.expiryDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              m.status === 'active'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : 'bg-red-500/10 text-red-400 border border-red-500/20'
                            }`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {m.paymentStatus === 'pending' && (
                              <button
                                onClick={() => handleMarkPaid(m)}
                                disabled={updatingId === m._id}
                                className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-lg text-xs transition disabled:opacity-50"
                              >
                                Mark Paid
                              </button>
                            )}
                            {isExpired && (
                              <button
                                onClick={() => handleRenew(m)}
                                disabled={updatingId === m._id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-zinc-950 font-bold rounded-lg text-xs transition disabled:opacity-50"
                              >
                                <RefreshCw className="w-3 h-3" /> Renew
                              </button>
                            )}
                            <button
                              onClick={() => handleWhatsAppRemind(m)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-lg text-xs transition shadow-sm shadow-emerald-500/20"
                              title={
                                m.paymentStatus === 'pending'
                                  ? 'Send Pending Fees Reminder'
                                  : 'Send Expiry Reminder'
                              }
                            >
                              <Send className="w-3.5 h-3.5" />
                              WhatsApp
                            </button>
                            <button
                              onClick={() => handleDeleteMember(m)}
                              disabled={updatingId === m._id}
                              className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg transition disabled:opacity-50"
                              title="Delete Member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Old Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-extrabold">Add Register Member</h2>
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
                  placeholder="Member Name"
                  value={newMember.name}
                  onChange={(e) =>
                    setNewMember({ ...newMember, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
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
                  placeholder="Mobile Number"
                  value={newMember.phone}
                  onChange={(e) =>
                    setNewMember({
                      ...newMember,
                      phone: e.target.value.replace(/\D/g, ''),
                    })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Village / Area
                </label>
                <input
                  type="text"
                  required
                  placeholder="Village Name"
                  value={newMember.village}
                  onChange={(e) =>
                    setNewMember({ ...newMember, village: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-amber-500"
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
                  className="flex-1 py-2.5 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-bold rounded-xl text-xs transition disabled:opacity-60"
                >
                  {addingMember ? 'Saving...' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {creditBadge}
    </div>
  );
}