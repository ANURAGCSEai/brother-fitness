import MonthlyAnalyticsChart from '../components/MonthlyAnalyticsChart';
import { useState, useEffect, useMemo } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Dumbbell,
  Lock,
  Users,
  CheckCircle2,
  AlertTriangle,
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
  LayoutDashboard,
  CreditCard,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  TrendingUp,
  PanelLeftClose,
  PanelLeftOpen,
  MapPin,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import API from '../api/axios';
import { openWhatsApp } from '../whatsapp';

const PLANS = [
  { id: '1_month', label: '1 Month', duration: '30 Days', fees: 500, days: 30 },
  { id: '2_months', label: '2 Months', duration: '60 Days', fees: 900, days: 60 },
  { id: '3_months', label: '3 Months', duration: '90 Days', fees: 1300, days: 90 },
];

const ITEMS_PER_PAGE = 6;
const PHONE_REGEX = /^[6-9]\d{9}$/;

export default function AdminPage() {
  const [pin, setPin] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(
    sessionStorage.getItem('bf_admin_unlocked') === 'true'
  );
  const [pinError, setPinError] = useState('');

  // Data state
  const [members, setMembers] = useState([]);
  const [stats, setStats] = useState({
    totalMembers: 0,
    activeMembers: 0,
    expiringOrExpired: 0,
    totalRevenue: 0,
  });
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // all | active | expiring
  const [activeNav, setActiveNav] = useState('overview'); // overview | members | payments | paid | analytics
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [undoTarget, setUndoTarget] = useState(null);

  // Sidebar & UI state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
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

  // Greeting & Date
  const greetingInfo = useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    let greeting = 'Good Morning';
    if (hour >= 12 && hour < 17) greeting = 'Good Afternoon';
    else if (hour >= 17) greeting = 'Good Evening';
    const dateStr = now.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return { greeting, dateStr };
  }, []);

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
    if (isUnlocked) fetchDashboardData();
  }, [isUnlocked]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeTab, activeNav]);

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
    const cleanPhone = (newMember.phone || '').trim();
    if (cleanPhone && !PHONE_REGEX.test(cleanPhone)) {
      setAddError('Valid 10-digit WhatsApp number daalein ya khaali chhod dein.');
      return;
    }
    setAddingMember(true);
    try {
      const res = await API.post('/members', {
        name: newMember.name.trim(),
        phone: cleanPhone || null,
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

  // Mark Pending -> Paid
  const handleMarkPaid = async (member) => {
    if (updatingId === member._id) return;
    setUpdatingId(member._id);
    try {
      await API.put(`/members/${member._id}`, { paymentStatus: 'paid' });
      showToast(`${member.name} ki fees PAID mark ho gayi!`);
      await fetchDashboardData();
    } catch {
      showToast('Failed to update payment status. Check PUT /members/:id route.');
    } finally {
      setUpdatingId(null);
    }
  };

  // Confirm Paid -> Pending (Undo Paid)
  const handleConfirmUndoPaid = async () => {
    if (!undoTarget || updatingId === undoTarget._id) return;
    const target = undoTarget;
    setUpdatingId(target._id);
    try {
      await API.put(`/members/${target._id}`, { paymentStatus: 'pending' });
      setUndoTarget(null);
      showToast('Payment status changed to Pending.');
      await fetchDashboardData();
    } catch {
      showToast('Failed to revert payment status. Please try again.');
    } finally {
      setUpdatingId(null);
    }
  };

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

  const handleDeleteMember = async (member) => {
    if (!window.confirm(`Kya aap ${member.name} ko delete karna chahte ho?`)) return;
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
      `"${m.phone || ''}"`,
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

  const handleWhatsAppRemind = (member) => {
    if (!member.phone) {
      showToast(`${member.name} ka WhatsApp number saved nahi hai.`);
      return;
    }
    const expiry = new Date(member.expiryDate).toLocaleDateString('en-IN');
    const planName = member.plan.replace('_', ' ');
    const message =
      member.paymentStatus === 'pending'
        ? `Hi ${member.name}, aapki Brother Fitness ki ${planName} fees (₹${member.fees}) pending hai. Please pay kar dein! 💪`
        : `Hi ${member.name}, your Brother Fitness membership (${planName} - ₹${member.fees}) is expiring on ${expiry}. Please renew soon to continue your workouts! 💪`;
    openWhatsApp(member.phone, message);
    showToast(`${member.name} ke liye WhatsApp open ho raha hai!`);
  };

  const isExpiringSoon = (m) => {
    const diffDays = (new Date(m.expiryDate) - new Date()) / 86400000;
    return diffDays <= 3;
  };

  const matchesMemberQuery = (m, q) =>
    (m.name || '').toLowerCase().includes(q) ||
    (m.phone || '').includes(q) ||
    (m.village || '').toLowerCase().includes(q);

  // Core Derived Data
  const pendingMembers = members.filter((m) => m.paymentStatus === 'pending');
  const paidMembers = members.filter((m) => m.paymentStatus !== 'pending');
  const expiringMembers = members.filter(isExpiringSoon);
  const pendingAmount = pendingMembers.reduce(
    (sum, m) => sum + (Number(m.fees) || 0),
    0
  );
  const collectedAmount = paidMembers.reduce(
    (sum, m) => sum + (Number(m.fees) || 0),
    0
  );
  const totalCalculatedFees = collectedAmount + pendingAmount;
  const paidPct =
    totalCalculatedFees > 0
      ? Math.round((collectedAmount / totalCalculatedFees) * 100)
      : 0;

  // Analytics: Plan Distribution
  const planBreakdown = useMemo(() => {
    const counts = { '1_month': 0, '2_months': 0, '3_months': 0 };
    const rev = { '1_month': 0, '2_months': 0, '3_months': 0 };
    members.forEach((m) => {
      if (counts[m.plan] !== undefined) {
        counts[m.plan] += 1;
        rev[m.plan] += Number(m.fees) || 0;
      }
    });
    const total = Math.max(members.length, 1);
    return PLANS.map((p) => ({
      ...p,
      count: counts[p.id],
      revenue: rev[p.id],
      pct: Math.round((counts[p.id] / total) * 100),
    }));
  }, [members]);

  // Analytics: Village / Area Breakdown
  const villageBreakdown = useMemo(() => {
    const map = {};
    members.forEach((m) => {
      const key = (m.village || 'Unspecified').trim() || 'Unspecified';
      const normalized = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
      map[normalized] = (map[normalized] || 0) + 1;
    });
    const total = Math.max(members.length, 1);
    return Object.entries(map)
      .map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [members]);

  // Filtered Members for Members Tab
  const filteredMembers = members.filter((m) => {
    const q = search.trim().toLowerCase();
    if (q && !matchesMemberQuery(m, q)) return false;
    if (activeTab === 'active') return m.status === 'active';
    if (activeTab === 'expiring') return isExpiringSoon(m);
    return true;
  });

  // Filtered Pending Members for Payments Tab
  const filteredPending = pendingMembers.filter((m) => {
    const q = search.trim().toLowerCase();
    return !q || matchesMemberQuery(m, q);
  });

  // Filtered Paid Members for Paid Fees Tab (sorted by nearest expiry)
  const filteredPaid = paidMembers
    .filter((m) => {
      const q = search.trim().toLowerCase();
      return !q || matchesMemberQuery(m, q);
    })
    .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / ITEMS_PER_PAGE));
  const paginatedMembers = filteredMembers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Recent 5 Members for Overview
  const recentMembers = useMemo(
    () =>
      [...members]
        .sort((a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate))
        .slice(0, 5),
    [members]
  );

  const creditBadge = (
    <a
      href="tel:7817822437"
      className="hidden sm:flex animate-float-up fixed bottom-4 right-4 z-30 group items-center gap-2.5 px-4 py-2 rounded-full bg-[#111111]/95 backdrop-blur-xl border border-[#FFC928]/30 shadow-[0_0_25px_rgba(255,201,40,0.16)] hover:shadow-[0_0_35px_rgba(255,201,40,0.35)] hover:border-[#FFC928]/60 hover:-translate-y-0.5 transition-all duration-300"
    >
      <span className="relative flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FFC928] opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF7900]" />
      </span>
      <div className="flex flex-col leading-tight">
        <span className="text-[9px] uppercase tracking-[0.2em] text-[#A1A1AA] font-medium">
          Crafted By
        </span>
        <span className="text-xs sm:text-sm font-extrabold tracking-wide founder-shimmer">
          Anurag Chauhan
        </span>
      </div>
      <span className="h-6 w-px bg-zinc-800 mx-0.5" />
      <span className="text-[11px] font-bold text-zinc-300 group-hover:text-[#FFC928] transition">
        7817822437
      </span>
    </a>
  );

  if (!isUnlocked) {
    return (
      <div className="relative min-h-screen w-full bg-[#090909] text-white flex items-center justify-center px-4 py-8 overflow-hidden">
        <div className="pointer-events-none fixed -top-32 left-1/2 -translate-x-1/2 w-[520px] h-[280px] bg-gradient-to-r from-[#FFC928]/15 via-[#FF7900]/15 to-transparent rounded-full blur-[120px]" />
        <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,rgba(255,201,40,0.08),transparent_55%)]" />

        <div className="relative z-10 w-full max-w-md mx-auto bg-[#141414]/95 backdrop-blur-xl border border-white/10 rounded-3xl p-7 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
          <div className="flex justify-center mb-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFC928]/10 border border-[#FFC928]/25 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFC928]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Console
            </span>
          </div>

          <div className="flex flex-col items-center text-center mb-7">
            <div className="p-4 bg-gradient-to-br from-[#FFC928] to-[#FF7900] rounded-2xl mb-4 shadow-lg shadow-[#FFC928]/25">
              <Lock className="w-7 h-7 text-[#090909]" strokeWidth={2.5} />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">
              BROTHER FITNESS
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Authorized Gym Owner Sign-In
            </p>
          </div>

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div className="text-left">
              <label
                htmlFor="admin-pin"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5"
              >
                PIN
              </label>
              <input
                id="admin-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className={`w-full text-center px-4 py-3.5 bg-[#090909] border border-white/15 rounded-2xl focus:outline-none focus:border-[#FFC928] focus:ring-2 focus:ring-[#FFC928]/20 transition ${
                  pin ? 'tracking-[0.35em] text-lg font-bold' : 'tracking-normal text-sm'
                } placeholder:text-zinc-500 placeholder:tracking-normal placeholder:font-normal`}
              />
            </div>

            {pinError && (
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs text-center">
                {pinError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-[#FFC928] to-[#FF7900] hover:brightness-110 active:scale-[0.99] text-[#090909] font-extrabold rounded-2xl text-sm tracking-wide transition shadow-lg shadow-[#FFC928]/25"
            >
              Login
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#A1A1AA]">
            <a
              href="/join"
              className="inline-flex items-center gap-1 hover:text-[#FFC928] transition"
            >
              Member Join Page <ArrowRight className="w-3 h-3" />
            </a>
            <span className="text-zinc-500">Protected Access</span>
          </div>
        </div>

        {creditBadge}
      </div>
    );
  }

  const navItems = [
    { id: 'overview', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
    { id: 'members', label: 'Members', shortLabel: 'Members', icon: Users, badge: members.length },
    { id: 'payments', label: 'Pending Fees', shortLabel: 'Dues', icon: CreditCard, badge: pendingMembers.length, highlight: true },
    { id: 'paid', label: 'Paid Fees', shortLabel: 'Paid', icon: CheckCircle2, badge: paidMembers.length },
    { id: 'analytics', label: 'Analytics', shortLabel: 'Stats', icon: BarChart3 },
  ];

  const handleNavClick = (id) => {
    setActiveNav(id);
    setSearch('');
    if (id === 'members') setActiveTab('all');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#090909] text-white flex overflow-x-hidden">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen bg-[#111111] border-r border-white/[0.06] z-50 flex flex-col transition-all duration-300 ${
          sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'
        } ${mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex items-center justify-between px-4 h-16 border-b border-white/[0.06]">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="p-2 bg-gradient-to-br from-[#FFC928] to-[#FF7900] rounded-xl shrink-0 shadow-md shadow-[#FFC928]/20">
              <Dumbbell className="w-5 h-5 text-[#090909]" strokeWidth={2.5} />
            </div>
            {(!sidebarCollapsed || mobileMenuOpen) && (
              <div className="truncate">
                <p className="text-sm font-extrabold tracking-wide leading-tight">
                  BROTHER FITNESS
                </p>
                <p className="text-[10px] text-[#A1A1AA] uppercase tracking-widest">
                  Admin Suite
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5 transition"
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#A1A1AA] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#FFC928]/15 to-[#FF7900]/10 text-[#FFC928] border border-[#FFC928]/30 shadow-sm'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {(!sidebarCollapsed || mobileMenuOpen) && (
                  <>
                    <span className="flex-1 text-left truncate">{item.label}</span>
                    {item.badge > 0 && (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                          item.highlight
                            ? 'bg-[#FF7900]/20 text-[#FF7900]'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/[0.06] space-y-1.5">
            <button
              onClick={() => {
                setShowAdminQR(true);
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#A1A1AA] hover:text-white hover:bg-white/[0.04] transition"
            >
              <QrCode className="w-4 h-4 shrink-0 text-[#FFC928]" />
              {(!sidebarCollapsed || mobileMenuOpen) && <span>Admin QR</span>}
            </button>
            <button
              onClick={handleExportCSV}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-[#A1A1AA] hover:text-white hover:bg-white/[0.04] transition"
            >
              <Download className="w-4 h-4 shrink-0 text-emerald-400" />
              {(!sidebarCollapsed || mobileMenuOpen) && <span>Export CSV</span>}
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-white/[0.06]">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#171717] border border-white/[0.06]">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#FFC928] to-[#FF7900] text-[#090909] font-extrabold text-sm flex items-center justify-center shrink-0">
              BF
            </div>
            {(!sidebarCollapsed || mobileMenuOpen) && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">Gym Owner</p>
                <p className="text-[10px] text-[#A1A1AA] truncate">Administrator</p>
              </div>
            )}
            <button
              onClick={handleLogout}
              title="Lock Dashboard"
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-red-400 hover:bg-red-500/10 transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-20">
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-3.5 sm:px-6 bg-[#090909]/90 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#171717] border border-white/10 text-zinc-300 active:scale-95 transition"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold truncate">
                {activeNav === 'overview' && (
                  <>
                    {greetingInfo.greeting}, <span className="text-[#FFC928]">Owner</span>
                  </>
                )}
                {activeNav === 'members' && 'Members Directory'}
                {activeNav === 'payments' && 'Pending Fees'}
                {activeNav === 'paid' && 'Paid Fees & Expiry'}
                {activeNav === 'analytics' && 'Business Analytics'}
              </h1>
              <p className="text-[10px] sm:text-[11px] text-[#A1A1AA] truncate">
                {greetingInfo.dateStr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 rounded-full bg-[#171717] border border-white/10 hover:border-[#FFC928]/40 active:scale-95 transition relative"
                title="Alerts"
              >
                <Bell className="w-4 h-4 text-zinc-300" />
                {(pendingMembers.length > 0 || expiringMembers.length > 0) && (
                  <span className="w-2 h-2 rounded-full bg-[#FF7900] absolute top-1.5 right-1.5" />
                )}
              </button>
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-60 bg-[#171717] border border-white/10 rounded-2xl p-3 shadow-2xl z-40">
                  <p className="text-xs font-bold mb-2">Live Alerts</p>
                  <div className="space-y-2 text-xs text-[#A1A1AA]">
                    <p className="flex justify-between">
                      <span>Pending Fees</span>
                      <span className="text-[#FF7900] font-bold">
                        {pendingMembers.length} members
                      </span>
                    </p>
                    <p className="flex justify-between">
                      <span>Expiring Soon</span>
                      <span className="text-red-400 font-bold">
                        {expiringMembers.length} members
                      </span>
                    </p>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setAddError('');
                setShowAddModal(true);
              }}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 bg-gradient-to-r from-[#FFC928] to-[#FF7900] hover:brightness-110 active:scale-95 text-[#090909] rounded-full text-xs font-extrabold transition shadow-md shadow-[#FFC928]/20"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Add Old Member</span>
            </button>
          </div>
        </header>

        <main className="p-3.5 sm:p-5 md:p-6 space-y-5 max-w-7xl w-full mx-auto">
          {toast && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center justify-between gap-2">
              <span className="truncate">{toast}</span>
              <button onClick={() => setToast('')} className="shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeNav === 'overview' && (
            <>
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[
                  {
                    label: 'Total Members',
                    value: stats.totalMembers || members.length,
                    sub: `${stats.activeMembers || members.filter((m) => m.status === 'active').length} active`,
                    icon: Users,
                    accent: 'text-[#FFC928]',
                  },
                  {
                    label: 'Fees Collected',
                    value: `₹${collectedAmount}`,
                    sub: `${paidPct}% of ₹${totalCalculatedFees}`,
                    icon: ShieldCheck,
                    accent: 'text-emerald-400',
                  },
                  {
                    label: 'Pending Dues',
                    value: `₹${pendingAmount}`,
                    sub: `${pendingMembers.length} unpaid`,
                    icon: Clock,
                    accent: 'text-[#FF7900]',
                  },
                  {
                    label: 'Expiring Soon',
                    value: expiringMembers.length,
                    sub: '3 days / expired',
                    icon: AlertTriangle,
                    accent: 'text-red-400',
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="bg-[#171717] border border-white/[0.06] hover:border-[#FFC928]/35 rounded-2xl p-4 sm:p-5 transition-all duration-200 shadow-lg"
                    >
                      <div className="flex items-center justify-between mb-2.5 sm:mb-3">
                        <div className="p-2 rounded-xl bg-white/[0.04]">
                          <Icon className={`w-4 h-4 ${card.accent}`} />
                        </div>
                        <TrendingUp className="w-3.5 h-3.5 text-[#A1A1AA] hidden sm:block" />
                      </div>
                      <p className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                        {card.value}
                      </p>
                      <p className="text-[11px] sm:text-xs font-medium text-zinc-300 mt-1">
                        {card.label}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-[#A1A1AA] mt-0.5 truncate">
                        {card.sub}
                      </p>
                    </div>
                  );
                })}
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#171717] border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-lg">
                  <div className="flex items-center justify-between mb-3.5">
                    <div>
                      <h2 className="text-sm font-bold">Recent Registrations</h2>
                      <p className="text-[11px] text-[#A1A1AA]">Latest 5 members added</p>
                    </div>
                    <button
                      onClick={() => handleNavClick('members')}
                      className="text-xs font-semibold text-[#FFC928] inline-flex items-center gap-1 hover:underline"
                    >
                      View all <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {recentMembers.length === 0 ? (
                    <p className="text-xs text-[#A1A1AA] py-6 text-center">No members yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {recentMembers.map((m) => (
                        <div
                          key={m._id}
                          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#111111] border border-white/[0.04]"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold capitalize truncate">{m.name}</p>
                            <p className="text-[11px] text-[#A1A1AA] truncate">
                              {m.plan.replace('_', ' ').toUpperCase()} • {m.village || m.phone || 'No WhatsApp'}
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                              m.paymentStatus === 'pending'
                                ? 'bg-[#FF7900]/15 text-[#FF7900]'
                                : 'bg-emerald-500/15 text-emerald-400'
                            }`}
                          >
                            {m.paymentStatus === 'pending' ? 'Pending' : 'Paid'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[#171717] border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-lg">
                  <div className="flex items-center justify-between mb-3.5">
                    <div>
                      <h2 className="text-sm font-bold">Action Needed</h2>
                      <p className="text-[11px] text-[#A1A1AA]">Quick fee follow-ups</p>
                    </div>
                    <button
                      onClick={() => handleNavClick('payments')}
                      className="text-xs font-semibold text-[#FF7900] inline-flex items-center gap-1 hover:underline"
                    >
                      Open Dues <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {pendingMembers.length === 0 ? (
                    <div className="py-10 text-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold">All fees are collected!</p>
                      <p className="text-xs text-[#A1A1AA] mt-0.5">No pending dues right now.</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {pendingMembers.slice(0, 5).map((m) => (
                        <div
                          key={m._id}
                          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#111111] border border-[#FF7900]/15"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold capitalize truncate">{m.name}</p>
                            <p className="text-[11px] text-[#FF7900] font-semibold truncate">
                              ₹{m.fees} due • {m.phone || 'No WhatsApp'}
                            </p>
                          </div>
                          {m.phone ? (
                            <button
                              onClick={() => handleWhatsAppRemind(m)}
                              className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-[#090909] text-xs font-bold inline-flex items-center gap-1 transition shrink-0"
                            >
                              <Send className="w-3 h-3" /> Remind
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#A1A1AA] shrink-0">No WhatsApp</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </>
          )}

          {activeNav === 'members' && (
            <section className="space-y-4">
              <div className="bg-[#171717] border border-white/[0.06] rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 md:pb-0">
                  {[
                    { id: 'all', label: `All (${members.length})` },
                    {
                      id: 'active',
                      label: `Active (${members.filter((m) => m.status === 'active').length})`,
                    },
                    { id: 'expiring', label: `Expiring (${expiringMembers.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap transition active:scale-95 ${
                        activeTab === tab.id
                          ? 'bg-gradient-to-r from-[#FFC928] to-[#FF7900] text-[#090909] border-transparent'
                          : 'bg-[#090909] text-[#A1A1AA] border-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search name, phone or village..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-[#090909] border border-white/10 rounded-full text-xs placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FFC928] transition"
                  />
                </div>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-24 bg-white/[0.04] rounded-2xl animate-pulse" />
                  ))}
                </div>
              ) : paginatedMembers.length === 0 ? (
                <div className="bg-[#171717] border border-white/[0.06] rounded-2xl p-12 text-center">
                  <Users className="w-8 h-8 text-[#A1A1AA] mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-medium text-white">No members found</p>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Try adjusting your search or filter tab.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 md:hidden">
                    {paginatedMembers.map((m) => {
                      const isExpired =
                        new Date(m.expiryDate) < new Date() || m.status !== 'active';
                      const initial = (m.name || 'M').trim().charAt(0).toUpperCase();
                      return (
                        <div
                          key={m._id}
                          className="bg-[#171717] border border-white/[0.06] rounded-2xl p-4 space-y-3.5 shadow-md"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFC928]/20 to-[#FF7900]/15 border border-[#FFC928]/25 text-[#FFC928] font-extrabold text-sm flex items-center justify-center shrink-0">
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-sm text-white capitalize truncate">
                                  {m.name}
                                </p>
                                <p className="text-[11px] text-[#A1A1AA] truncate">
                                  {m.phone || 'No WhatsApp'}
                                  {m.village ? ` • ${m.village}` : ''}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                m.paymentStatus === 'pending'
                                  ? 'bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30'
                                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                              }`}
                            >
                              {m.paymentStatus === 'pending' ? 'Pending' : 'Paid'}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#111111] border border-white/[0.04] text-[11px]">
                            <div>
                              <p className="text-[#A1A1AA] text-[10px]">Plan</p>
                              <p className="font-semibold text-zinc-200 uppercase">
                                {m.plan.replace('_', ' ')}
                              </p>
                            </div>
                            <div>
                              <p className="text-[#A1A1AA] text-[10px]">Fees</p>
                              <p className="font-bold text-[#FFC928]">₹{m.fees}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[#A1A1AA] text-[10px]">Expiry</p>
                              <p className="font-semibold text-zinc-200">
                                {new Date(m.expiryDate).toLocaleDateString('en-IN')}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {m.paymentStatus === 'pending' ? (
                              <button
                                onClick={() => handleMarkPaid(m)}
                                disabled={updatingId === m._id}
                                className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-[#090909] font-extrabold rounded-xl text-xs transition disabled:opacity-50"
                              >
                                Mark Paid
                              </button>
                            ) : (
                              <button
                                onClick={() => setUndoTarget(m)}
                                disabled={updatingId === m._id}
                                className="flex-1 py-2.5 bg-[#FF7900]/15 active:scale-95 text-[#FF7900] border border-[#FF7900]/30 font-bold rounded-xl text-xs transition disabled:opacity-50"
                              >
                                Undo Paid
                              </button>
                            )}
                            {isExpired && (
                              <button
                                onClick={() => handleRenew(m)}
                                disabled={updatingId === m._id}
                                className="px-3 py-2.5 bg-sky-500 active:scale-95 text-[#090909] font-bold rounded-xl text-xs inline-flex items-center gap-1 transition disabled:opacity-50"
                              >
                                <RefreshCw className="w-3.5 h-3.5" /> Renew
                              </button>
                            )}
                            {m.phone ? (
                              <button
                                onClick={() => handleWhatsAppRemind(m)}
                                className="px-3.5 py-2.5 bg-emerald-500 active:scale-95 text-[#090909] font-bold rounded-xl text-xs inline-flex items-center gap-1 transition"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-[10px] text-[#A1A1AA] shrink-0">
                                No WA
                              </span>
                            )}
                            <button
                              onClick={() => handleDeleteMember(m)}
                              disabled={updatingId === m._id}
                              className="p-2.5 bg-red-500/10 active:scale-95 text-red-400 border border-red-500/20 rounded-xl transition disabled:opacity-50"
                              aria-label="Delete Member"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="hidden md:block bg-[#171717] border border-white/[0.06] rounded-2xl overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-[#111111] text-[11px] uppercase tracking-wider text-[#A1A1AA] border-b border-white/[0.06]">
                          <tr>
                            <th className="px-4 py-3.5">Member</th>
                            <th className="px-4 py-3.5">Plan / Fees</th>
                            <th className="px-4 py-3.5">Expiry</th>
                            <th className="px-4 py-3.5">Status</th>
                            <th className="px-4 py-3.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05]">
                          {paginatedMembers.map((m) => {
                            const isExpired =
                              new Date(m.expiryDate) < new Date() || m.status !== 'active';
                            return (
                              <tr key={m._id} className="hover:bg-white/[0.03] transition">
                                <td className="px-4 py-3.5">
                                  <p className="font-semibold text-white capitalize">{m.name}</p>
                                  <p className="text-xs text-[#A1A1AA]">
                                    {m.phone || 'No WhatsApp'}
                                    {m.village ? ` • ${m.village}` : ''}
                                  </p>
                                </td>
                                <td className="px-4 py-3.5">
                                  <p className="uppercase text-xs font-medium text-zinc-300">
                                    {m.plan.replace('_', ' ')}
                                  </p>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs text-[#FFC928] font-bold">
                                      ₹{m.fees}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                        m.paymentStatus === 'pending'
                                          ? 'bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/30'
                                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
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
                                    {m.paymentStatus === 'pending' ? (
                                      <button
                                        onClick={() => handleMarkPaid(m)}
                                        disabled={updatingId === m._id}
                                        className="px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#090909] font-bold rounded-lg text-xs transition disabled:opacity-50"
                                      >
                                        Mark Paid
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => setUndoTarget(m)}
                                        disabled={updatingId === m._id}
                                        className="px-2.5 py-1.5 bg-[#FF7900]/15 hover:bg-[#FF7900]/25 text-[#FF7900] border border-[#FF7900]/30 font-bold rounded-lg text-xs transition disabled:opacity-50"
                                      >
                                        Undo Paid
                                      </button>
                                    )}
                                    {isExpired && (
                                      <button
                                        onClick={() => handleRenew(m)}
                                        disabled={updatingId === m._id}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-[#090909] font-bold rounded-lg text-xs transition disabled:opacity-50"
                                      >
                                        <RefreshCw className="w-3 h-3" /> Renew
                                      </button>
                                    )}
                                    {m.phone ? (
                                      <button
                                        onClick={() => handleWhatsAppRemind(m)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#090909] font-bold rounded-lg text-xs transition"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        WhatsApp
                                      </button>
                                    ) : (
                                      <span className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/10 text-[11px] text-[#A1A1AA]">
                                        No WhatsApp
                                      </span>
                                    )}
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
                  </div>
                </>
              )}

              {filteredMembers.length > ITEMS_PER_PAGE && (
                <div className="bg-[#171717] border border-white/[0.06] rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>
                    Page <strong className="text-white">{currentPage}</strong> of{' '}
                    <strong className="text-white">{totalPages}</strong> (
                    {filteredMembers.length} total)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => p - 1)}
                      className="p-2 rounded-lg bg-[#090909] border border-white/10 disabled:opacity-40 hover:border-[#FFC928]/40 transition"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage((p) => p + 1)}
                      className="p-2 rounded-lg bg-[#090909] border border-white/10 disabled:opacity-40 hover:border-[#FFC928]/40 transition"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {activeNav === 'payments' && (
            <div className="space-y-4 sm:space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-[#141414] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#FF7900]/10 border border-[#FF7900]/20 text-[10px] uppercase tracking-widest text-[#FF7900] font-bold mb-2">
                      <Clock className="w-3 h-3" /> Pending Recovery
                    </div>
                    <p className="text-3xl font-extrabold tracking-tight text-white">
                      ₹{pendingAmount.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-[#A1A1AA] mt-1">
                      Across <strong className="text-white">{pendingMembers.length}</strong> unpaid member(s) • Avg due{' '}
                      <strong className="text-zinc-200">
                        ₹{pendingMembers.length ? Math.round(pendingAmount / pendingMembers.length) : 0}
                      </strong>
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search unpaid member..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-[#090909] border border-white/10 rounded-xl text-xs placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#FFC928] transition"
                    />
                  </div>
                </div>

                <div className="bg-[#141414] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col justify-center">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[#A1A1AA] font-medium">Collection Progress</span>
                    <span className="text-[#FFC928] font-bold">{paidPct}%</span>
                  </div>
                  <div className="h-2 w-full bg-[#090909] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FFC928] to-[#FF7900] rounded-full transition-all duration-700"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#A1A1AA] mt-2.5">
                    <span>Paid: <strong className="text-emerald-400">₹{collectedAmount}</strong></span>
                    <span>Due: <strong className="text-[#FF7900]">₹{pendingAmount}</strong></span>
                  </div>
                </div>
              </div>

              {filteredPending.length === 0 ? (
                <div className="bg-[#141414] border border-white/[0.07] rounded-2xl p-12 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
                  <p className="text-base font-bold">Zero Pending Fees!</p>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    Every member has paid their fees. Great job!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                  {filteredPending.map((m) => {
                    const initial = (m.name || 'M').trim().charAt(0).toUpperCase();
                    return (
                      <div
                        key={m._id}
                        className="group bg-[#141414] border border-white/[0.07] hover:border-[#FFC928]/35 rounded-2xl p-4 sm:p-5 transition-all duration-200 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFC928]/20 to-[#FF7900]/15 border border-[#FFC928]/25 text-[#FFC928] font-extrabold text-sm flex items-center justify-center shrink-0">
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold text-white capitalize truncate">
                                  {m.name}
                                </h3>
                                <p className="text-[11px] text-[#A1A1AA] truncate">
                                  {m.phone || 'No WhatsApp'}
                                  {m.village ? ` • ${m.village}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-[#FF7900]/10 text-[#FF7900] border border-[#FF7900]/20 text-[10px] font-bold uppercase shrink-0">
                              Unpaid
                            </span>
                          </div>

                          <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-center justify-between">
                            <div>
                              <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                                Plan
                              </p>
                              <p className="text-xs font-semibold text-zinc-200 capitalize mt-0.5">
                                {m.plan.replace('_', ' ')}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                                Amount Due
                              </p>
                              <p className="text-xl font-extrabold text-[#FFC928] leading-tight">
                                ₹{m.fees}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => handleMarkPaid(m)}
                            disabled={updatingId === m._id}
                            className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-[#090909] font-extrabold rounded-xl text-xs transition disabled:opacity-50"
                          >
                            Mark Paid
                          </button>
                          {m.phone ? (
                            <button
                              onClick={() => handleWhatsAppRemind(m)}
                              className="flex-1 py-2.5 bg-white/[0.04] hover:bg-emerald-500/10 active:scale-95 border border-white/10 hover:border-emerald-500/30 text-zinc-200 hover:text-emerald-400 font-semibold rounded-xl text-xs inline-flex items-center justify-center gap-1.5 transition"
                            >
                              <Send className="w-3.5 h-3.5" /> Remind
                            </button>
                          ) : (
                            <span className="flex-1 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[#A1A1AA] text-xs text-center">
                              No WhatsApp
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeNav === 'paid' && (
            <div className="space-y-4 sm:space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-[#141414] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] uppercase tracking-widest text-emerald-400 font-bold mb-2">
                      <CheckCircle2 className="w-3 h-3" /> Fees Collected
                    </div>
                    <p className="text-3xl font-extrabold tracking-tight text-white">
                      ₹{collectedAmount.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-[#A1A1AA] mt-1">
                      Across <strong className="text-white">{paidMembers.length}</strong> paid member(s) • Sorted by nearest expiry
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search paid member..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-[#090909] border border-white/10 rounded-xl text-xs placeholder:text-[#A1A1AA] focus:outline-none focus:border-emerald-400 transition"
                    />
                  </div>
                </div>

                <div className="bg-[#141414] border border-white/[0.07] rounded-2xl p-4 sm:p-5 flex flex-col justify-center">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-[#A1A1AA] font-medium">Collection Progress</span>
                    <span className="text-emerald-400 font-bold">{paidPct}%</span>
                  </div>
                  <div className="h-2 w-full bg-[#090909] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-[#FFC928] rounded-full transition-all duration-700"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#A1A1AA] mt-2.5">
                    <span>Paid: <strong className="text-emerald-400">₹{collectedAmount}</strong></span>
                    <span>Due: <strong className="text-[#FF7900]">₹{pendingAmount}</strong></span>
                  </div>
                </div>
              </div>

              {filteredPaid.length === 0 ? (
                <div className="bg-[#141414] border border-white/[0.07] rounded-2xl p-12 text-center">
                  <Users className="w-10 h-10 text-[#A1A1AA] mx-auto mb-3 opacity-50" />
                  <p className="text-base font-bold">No Paid Members Found</p>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    Mark pending fees as paid to see them here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                  {filteredPaid.map((m) => {
                    const initial = (m.name || 'M').trim().charAt(0).toUpperCase();
                    const daysLeft = Math.ceil(
                      (new Date(m.expiryDate) - new Date()) / 86400000
                    );
                    const isExpired = daysLeft < 0;
                    const isSoon = daysLeft >= 0 && daysLeft <= 5;
                    const expiryLabel = isExpired
                      ? `Expired ${Math.abs(daysLeft)}d ago`
                      : daysLeft === 0
                        ? 'Expires today'
                        : `${daysLeft} days left`;

                    return (
                      <div
                        key={m._id}
                        className="group bg-[#141414] border border-white/[0.07] hover:border-emerald-500/35 rounded-2xl p-4 sm:p-5 transition-all duration-200 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400 font-extrabold text-sm flex items-center justify-center shrink-0">
                                {initial}
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-sm font-bold text-white capitalize truncate">
                                  {m.name}
                                </h3>
                                <p className="text-[11px] text-[#A1A1AA] truncate">
                                  {m.phone || 'No WhatsApp'}
                                  {m.village ? ` • ${m.village}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold uppercase shrink-0">
                              Paid
                            </span>
                          </div>

                          <div className="mt-4 p-3 rounded-xl bg-[#090909] border border-white/[0.06] flex items-center justify-between">
                            <div>
                              <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">
                                Membership Ends
                              </p>
                              <p className="text-sm font-bold text-white mt-0.5">
                                {new Date(m.expiryDate).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </p>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                isExpired
                                  ? 'bg-red-500/15 text-red-400 border border-red-500/25'
                                  : isSoon
                                    ? 'bg-[#FF7900]/15 text-[#FF7900] border border-[#FF7900]/25'
                                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              }`}
                            >
                              {expiryLabel}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center justify-between text-xs">
                            <span className="text-[#A1A1AA] capitalize">
                              {m.plan.replace('_', ' ')} Plan
                            </span>
                            <span className="font-extrabold text-[#FFC928]">
                              ₹{m.fees} Paid
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          {isExpired && (
                            <button
                              onClick={() => handleRenew(m)}
                              disabled={updatingId === m._id}
                              className="flex-1 py-2.5 bg-sky-500 hover:bg-sky-400 active:scale-95 text-[#090909] font-extrabold rounded-xl text-xs inline-flex items-center justify-center gap-1 transition disabled:opacity-50"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Renew
                            </button>
                          )}
                          <button
                            onClick={() => setUndoTarget(m)}
                            disabled={updatingId === m._id}
                            className="flex-1 py-2.5 bg-[#FF7900]/15 hover:bg-[#FF7900]/25 active:scale-95 text-[#FF7900] border border-[#FF7900]/30 font-bold rounded-xl text-xs transition disabled:opacity-50"
                          >
                            Undo Paid
                          </button>
                          {m.phone ? (
                            <button
                              onClick={() => handleWhatsAppRemind(m)}
                              className="flex-1 py-2.5 bg-white/[0.04] hover:bg-emerald-500/10 active:scale-95 border border-white/10 hover:border-emerald-500/30 text-zinc-200 hover:text-emerald-400 font-semibold rounded-xl text-xs inline-flex items-center justify-center gap-1.5 transition"
                            >
                              <Send className="w-3.5 h-3.5" /> WhatsApp
                            </button>
                          ) : (
                            <span className="flex-1 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-[#A1A1AA] text-xs text-center">
                              No WhatsApp
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeNav === 'analytics' && (
            <div className="space-y-4 sm:space-y-5">
              <MonthlyAnalyticsChart members={members} />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-[#171717] border border-white/[0.06] rounded-2xl p-5 sm:p-6 shadow-lg">
                  <div className="flex items-center justify-between gap-2 mb-5">
                    <div>
                      <h2 className="text-sm font-bold">Plan Revenue Breakdown</h2>
                      <p className="text-xs text-[#A1A1AA]">
                        Performance across 1, 2 & 3 month tiers
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[#FFC928] bg-[#FFC928]/10 px-2.5 py-1 rounded-full shrink-0">
                      ₹{totalCalculatedFees} Total
                    </span>
                  </div>
                  <div className="space-y-5">
                    {planBreakdown.map((p) => (
                      <div key={p.id}>
                        <div className="flex justify-between text-xs mb-2">
                          <span className="font-semibold text-white">
                            {p.label}{' '}
                            <span className="text-[#A1A1AA] font-normal">
                              ({p.count} {p.count === 1 ? 'member' : 'members'})
                            </span>
                          </span>
                          <span className="font-bold text-[#FFC928]">
                            ₹{p.revenue} • {p.pct}%
                          </span>
                        </div>
                        <div className="h-3 w-full bg-[#090909] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#FFC928] to-[#FF7900] rounded-full transition-all duration-700"
                            style={{ width: `${Math.max(p.pct, p.count > 0 ? 6 : 0)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#171717] border border-white/[0.06] rounded-2xl p-5 sm:p-6 shadow-lg flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-bold">Collection Health</h2>
                    <p className="text-xs text-[#A1A1AA]">Paid vs Pending ratio</p>
                  </div>
                  <div className="flex items-center justify-center my-5">
                    <div
                      className="relative w-36 h-36 rounded-full flex items-center justify-center"
                      style={{
                        background: `conic-gradient(#FFC928 ${paidPct}%, #27272a ${paidPct}% 100%)`,
                      }}
                    >
                      <div className="w-28 h-28 rounded-full bg-[#171717] flex flex-col items-center justify-center">
                        <span className="text-2xl font-extrabold text-[#FFC928]">
                          {paidPct}%
                        </span>
                        <span className="text-[10px] text-[#A1A1AA]">Collected</span>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-white/[0.06]">
                    <div>
                      <p className="text-[#A1A1AA]">Paid</p>
                      <p className="font-bold text-emerald-400">₹{collectedAmount}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[#A1A1AA]">Pending</p>
                      <p className="font-bold text-[#FF7900]">₹{pendingAmount}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#171717] border border-white/[0.06] rounded-2xl p-5 sm:p-6 shadow-lg">
                <div className="flex items-center gap-2 mb-4">
                  <MapPin className="w-4 h-4 text-[#FFC928]" />
                  <div>
                    <h2 className="text-sm font-bold">Members by Village / Area</h2>
                    <p className="text-xs text-[#A1A1AA]">
                      Top locations bringing members to Brother Fitness
                    </p>
                  </div>
                </div>
                {villageBreakdown.length === 0 ? (
                  <p className="text-xs text-[#A1A1AA] py-4">No location data yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {villageBreakdown.map((v) => (
                      <div
                        key={v.name}
                        className="p-4 rounded-xl bg-[#111111] border border-white/[0.05]"
                      >
                        <div className="flex justify-between text-xs mb-2">
                          <span className="font-semibold text-white truncate">{v.name}</span>
                          <span className="text-[#FFC928] font-bold">
                            {v.count} ({v.pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-[#090909] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full"
                            style={{ width: `${Math.max(v.pct, 8)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="sm:hidden pt-2 text-center">
            <a
              href="tel:7817822437"
              className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]"
            >
              <span>Crafted by</span>
              <span className="font-bold text-[#FFC928]">Anurag Chauhan</span>
              <span>• 7817822437</span>
            </a>
          </div>
        </main>
      </div>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#111111]/95 backdrop-blur-xl border-t border-white/[0.08] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition active:scale-95 ${
                  isActive ? 'text-[#FFC928] bg-[#FFC928]/10' : 'text-[#A1A1AA]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.highlight && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FF7900] text-[#090909] text-[9px] font-extrabold flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-semibold">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showAdminQR && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl p-6 flex flex-col items-center text-zinc-900 max-w-xs w-full shadow-2xl relative">
            <button
              onClick={() => setShowAdminQR(false)}
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full hover:bg-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-extrabold mb-3">BROTHER FITNESS ADMIN</h3>
            <QRCodeCanvas value={adminUrl} size={180} level="H" />
            <p className="mt-3 text-xs font-bold">Scan to Open Admin Dashboard</p>
            <p className="text-[11px] text-zinc-500 break-all text-center mt-0.5">
              {adminUrl}
            </p>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-50">
          <div className="w-full max-w-md bg-[#171717] border border-white/10 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-extrabold">Add Register Member</h2>
                <p className="text-xs text-[#A1A1AA]">
                  Purane register ki entry seedha yahan se add karein
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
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
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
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
                  className="w-full px-3.5 py-2.5 bg-[#090909] border border-white/10 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-[#FFC928]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                  10-Digit WhatsApp Number (Optional)
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Mobile Number (optional)"
                  value={newMember.phone}
                  onChange={(e) =>
                    setNewMember({
                      ...newMember,
                      phone: e.target.value.replace(/\D/g, ''),
                    })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#090909] border border-white/10 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-[#FFC928]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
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
                  className="w-full px-3.5 py-2.5 bg-[#090909] border border-white/10 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-[#FFC928]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                  Membership Plan
                </label>
                <select
                  value={newMember.plan}
                  onChange={(e) =>
                    setNewMember({ ...newMember, plan: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#090909] border border-white/10 rounded-xl text-sm focus:outline-none focus:border-[#FFC928]"
                >
                  {PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.duration}) — ₹{p.fees}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                  Join / Start Date (Register wali date)
                </label>
                <input
                  type="date"
                  required
                  value={newMember.startDate}
                  onChange={(e) =>
                    setNewMember({ ...newMember, startDate: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 bg-[#090909] border border-white/10 rounded-xl text-sm focus:outline-none focus:border-[#FFC928]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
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
                  className="w-full px-3.5 py-2.5 bg-[#090909] border border-white/10 rounded-xl text-sm focus:outline-none focus:border-[#FFC928]"
                >
                  <option value="paid">Paid (Fees aa gayi)</option>
                  <option value="pending">Pending (Fees baaki hai)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-zinc-200 font-semibold rounded-xl text-xs transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingMember}
                  className="flex-1 py-3 bg-gradient-to-r from-[#FFC928] to-[#FF7900] text-[#090909] font-extrabold rounded-xl text-xs transition disabled:opacity-60"
                >
                  {addingMember ? 'Saving...' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {undoTarget && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-sm bg-[#171717] border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-[#FF7900]/15 text-[#FF7900]">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-base font-extrabold text-white">Undo Paid</h3>
            </div>

            <p className="text-sm text-[#A1A1AA] leading-relaxed mb-5">
              Are you sure you want to change{' '}
              <span className="text-white font-semibold">{undoTarget.name}</span>&apos;s
              payment status back to Pending?
            </p>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setUndoTarget(null)}
                disabled={updatingId === undoTarget._id}
                className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-zinc-200 font-semibold rounded-xl text-xs transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUndoPaid}
                disabled={updatingId === undoTarget._id}
                className="flex-1 py-2.5 bg-gradient-to-r from-[#FF7900] to-red-500 hover:brightness-110 text-white font-bold rounded-xl text-xs transition disabled:opacity-50"
              >
                {updatingId === undoTarget._id ? 'Updating...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {creditBadge}
    </div>
  );
}