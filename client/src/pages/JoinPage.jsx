import { useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Dumbbell,
  CheckCircle2,
  AlertCircle,
  QrCode,
  User,
  Phone,
  Calendar,
  Sparkles,
  Download,
  MapPin,
  ArrowLeft,
} from 'lucide-react';
import API from '../api/axios';

const PLANS = [
  { id: '1_month', label: '1 Month', duration: '30 Days', fees: 500 },
  { id: '2_months', label: '2 Months', duration: '60 Days', fees: 900 },
  { id: '3_months', label: '3 Months', duration: '90 Days', fees: 1300 },
];

export default function JoinPage() {
  const today = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    village: '',
    plan: '1_month',
    startDate: today,
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [lastRegistered, setLastRegistered] = useState(null);
  const [showQR, setShowQR] = useState(false);

  const selectedPlan = PLANS.find((p) => p.id === formData.plan);
  const joinUrl =
    import.meta.env.VITE_PUBLIC_JOIN_URL || `${window.location.origin}/join`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    setLastRegistered(null);

    if (!/^[6-9]\d{9}$/.test(formData.phone)) {
      setMessage({
        type: 'error',
        text: 'Please enter a valid 10-digit WhatsApp number.',
      });
      return;
    }

    setLoading(true);
    try {
      const res = await API.post('/members', {
        name: formData.name.trim(),
        phone: formData.phone,
        village: formData.village.trim(),
        plan: formData.plan,
        startDate: formData.startDate,
        paymentStatus: 'pending',
      });

      const saved = res.data.data;
      const expiryFormatted = new Date(saved.expiryDate).toLocaleDateString('en-IN');

      setLastRegistered({
        name: saved.name,
        phone: saved.phone,
        village: saved.village || formData.village.trim(),
        plan: selectedPlan?.label || formData.plan.replace('_', ' '),
        fees: selectedPlan?.fees || saved.fees,
        expiryDate: expiryFormatted,
      });

      setFormData({
        name: '',
        phone: '',
        village: '',
        plan: '1_month',
        startDate: today,
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text:
          err.response?.data?.message ||
          'Something went wrong. Please check if backend is running.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadQR = () => {
    const qrCanvas = document.getElementById('reception-qr-canvas');
    if (!qrCanvas) return;

    // HD Poster Size (4:5 ratio - print & WhatsApp ready)
    const width = 1080;
    const height = 1350;
    const poster = document.createElement('canvas');
    poster.width = width;
    poster.height = height;
    const ctx = poster.getContext('2d');

    // Helper: Rounded Rectangle
    const drawRoundRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    // 1. Dark Premium Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#111111');
    bgGrad.addColorStop(1, '#090909');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle Golden Glow behind QR
    const glow = ctx.createRadialGradient(width / 2, 620, 60, width / 2, 620, 420);
    glow.addColorStop(0, 'rgba(255, 201, 40, 0.22)');
    glow.addColorStop(1, 'rgba(9, 9, 9, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // 2. Outer Gold Accent Border
    drawRoundRect(42, 42, width - 84, height - 84, 48);
    ctx.strokeStyle = 'rgba(255, 201, 40, 0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 3. Brand Title (Yellow-Orange Gradient)
    ctx.textAlign = 'center';
    const titleGrad = ctx.createLinearGradient(250, 0, width - 250, 0);
    titleGrad.addColorStop(0, '#FFC928');
    titleGrad.addColorStop(1, '#FF7900');
    ctx.fillStyle = titleGrad;
    ctx.font = '900 76px system-ui, -apple-system, sans-serif';
    ctx.fillText('BROTHER FITNESS', width / 2, 190);

    // Subtitle
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 30px system-ui, -apple-system, sans-serif';
    ctx.fillText('QUICK MEMBER REGISTRATION', width / 2, 250);

    // 4. White Rounded Card for QR Code (High Scan Contrast)
    const boxSize = 620;
    const boxX = (width - boxSize) / 2;
    const boxY = 330;
    drawRoundRect(boxX, boxY, boxSize, boxSize, 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Draw QR inside with clean quiet-zone padding
    const qrPadding = 52;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      qrCanvas,
      boxX + qrPadding,
      boxY + qrPadding,
      boxSize - qrPadding * 2,
      boxSize - qrPadding * 2
    );

    // 5. Call To Action
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 50px system-ui, -apple-system, sans-serif';
    ctx.fillText('Scan to Join Now', width / 2, 1055);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('Open your phone camera & scan this code', width / 2, 1110);

    // 6. URL Pill at Bottom
    drawRoundRect(160, 1160, width - 320, 74, 37);
    ctx.fillStyle = '#171717';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFC928';
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(joinUrl, width / 2, 1207);

    // Download HD Poster
    const link = document.createElement('a');
    link.href = poster.toDataURL('image/png', 1.0);
    link.download = 'Brother-Fitness-Reception-Poster.png';
    link.click();
  };

  const creditBadge = (
    <a
      href="tel:7817822437"
      className="animate-float-up fixed bottom-4 right-4 z-30 group flex items-center gap-2.5 px-4 py-2 rounded-full bg-zinc-950/90 backdrop-blur-xl border border-amber-500/30 shadow-[0_0_25px_rgba(245,158,11,0.18)] hover:shadow-[0_0_35px_rgba(245,158,11,0.4)] hover:border-amber-400/60 hover:-translate-y-0.5 transition-all duration-300"
    >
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

  // Separate Welcome Screen after successful registration
  if (lastRegistered) {
    return (
      <div className="relative min-h-screen bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center px-4 py-10 pb-20 overflow-hidden">
        <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px]" />
        <div className="pointer-events-none fixed -bottom-32 -right-32 w-96 h-96 bg-amber-500/10 rounded-full blur-[120px]" />

        <div className="relative z-10 w-full max-w-md bg-zinc-900/80 backdrop-blur-xl border border-emerald-500/25 rounded-3xl p-6 sm:p-8 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] animate-float-up">
          {/* Success Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Welcome, {lastRegistered.name}!
            </h1>
            <p className="text-xs text-zinc-400 mt-1.5 max-w-xs">
              You are now registered with{' '}
              <span className="text-amber-400 font-semibold">Brother Fitness</span>. Please show
              this Digital ID at the reception to complete your fees.
            </p>
          </div>

          {/* Digital Membership ID Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-amber-950/40 border border-amber-500/30 text-zinc-100 shadow-lg mb-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-extrabold tracking-wider text-amber-400">
                  BROTHER FITNESS
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 text-[10px] font-bold uppercase">
                Fees Pending
              </span>
            </div>

            <p className="text-xl font-extrabold tracking-tight">
              {lastRegistered.name}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              {lastRegistered.phone}
              {lastRegistered.village ? ` • ${lastRegistered.village}` : ''}
            </p>

            <div className="grid grid-cols-2 gap-2 mt-4 pt-3.5 border-t border-zinc-800/80 text-xs">
              <div>
                <p className="text-[10px] text-zinc-500 uppercase">Plan & Fees</p>
                <p className="font-bold text-zinc-100 mt-0.5">
                  {lastRegistered.plan} • ₹{lastRegistered.fees}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-zinc-500 uppercase">Valid Till</p>
                <p className="font-bold text-emerald-400 mt-0.5">
                  {lastRegistered.expiryDate}
                </p>
              </div>
            </div>

            <p className="mt-3.5 text-[10px] text-center text-zinc-500">
              Take a screenshot to save your Digital ID Card
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setLastRegistered(null);
              setMessage(null);
            }}
            className="w-full py-3 bg-zinc-950/80 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Register Another Member
          </button>
        </div>

        {creditBadge}
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center px-4 py-10 pb-20 overflow-hidden">
      {/* Background Glow Effects */}
      <div className="pointer-events-none fixed -top-32 -left-32 w-96 h-96 bg-amber-500/15 rounded-full blur-[120px]" />
      <div className="pointer-events-none fixed -bottom-32 -right-32 w-96 h-96 bg-orange-600/10 rounded-full blur-[120px]" />

      {/* Main Card */}
      <div className="relative z-10 w-full max-w-md bg-zinc-900/80 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-6 sm:p-7 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl shadow-lg shadow-amber-500/20">
              <Dumbbell className="w-6 h-6 text-zinc-950" strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-white to-zinc-300 bg-clip-text text-transparent">
                Brother Fitness
              </h1>
              <p className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5">
                <Sparkles className="w-3 h-3 text-amber-400" /> Quick Member Registration
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowQR(!showQR)}
            className={`p-2.5 rounded-xl border transition ${
              showQR
                ? 'bg-amber-500 text-zinc-950 border-amber-400'
                : 'bg-zinc-950/70 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
            }`}
            title="Toggle Reception QR"
          >
            <QrCode className="w-5 h-5" />
          </button>
        </div>

        {/* Reception QR Poster */}
        {showQR && (
          <div className="mb-6 p-5 bg-white rounded-2xl flex flex-col items-center text-zinc-900 shadow-xl">
            <h2 className="text-base font-extrabold tracking-tight text-zinc-900 mb-2">
              BROTHER FITNESS
            </h2>
            <QRCodeCanvas
              id="reception-qr-canvas"
              value={joinUrl}
              size={220}
              level="H"
              marginSize={1}
            />
            <p className="mt-2.5 text-xs font-bold">Scan to Join Brother Fitness</p>
            <p className="text-[11px] text-zinc-500 break-all text-center mt-0.5">{joinUrl}</p>
            <button
              type="button"
              onClick={handleDownloadQR}
              className="mt-3 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" /> Download HD QR Poster
            </button>
          </div>
        )}

        {/* Error Alert */}
        {message && message.type === 'error' && (
          <div className="mb-5 p-3.5 rounded-2xl text-sm flex items-start gap-2.5 border bg-red-500/10 border-red-500/30 text-red-300">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
            <span className="leading-snug font-medium">{message.text}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                placeholder="Member Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              10-Digit WhatsApp Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="Mobile Number"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })
                }
                className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Village / Area
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                required
                placeholder="Village Name"
                value={formData.village}
                onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl text-sm placeholder:text-zinc-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 transition"
              />
            </div>
          </div>

          {/* Interactive Plan Selector Cards */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Select Membership Plan
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {PLANS.map((p) => {
                const isSelected = formData.plan === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, plan: p.id })}
                    className={`p-3 rounded-xl border text-center transition ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-400 text-amber-300 shadow-lg shadow-amber-500/10'
                        : 'bg-zinc-950/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <p className="text-xs font-bold">{p.label}</p>
                    <p className="text-[10px] text-zinc-400 mt-0.5">{p.duration}</p>
                    <p
                      className={`text-sm font-extrabold mt-1 ${
                        isSelected ? 'text-amber-400' : 'text-zinc-100'
                      }`}
                    >
                      ₹{p.fees}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Start Date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5 pointer-events-none" />
              <input
                type="date"
                required
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full pl-10 pr-3.5 py-2.5 bg-zinc-950/80 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/40 transition"
              />
            </div>
          </div>

          {/* Summary Fees Bar */}
          <div className="flex items-center justify-between px-4 py-3 bg-zinc-950/60 border border-zinc-800/80 rounded-xl">
            <span className="text-xs font-medium text-zinc-400">
              Total Fees ({selectedPlan?.label})
            </span>
            <span className="text-lg font-extrabold text-amber-400">
              ₹{selectedPlan?.fees || 0}
            </span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-2 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-zinc-950 font-extrabold rounded-xl text-sm transition shadow-lg shadow-amber-500/25 disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Registering...' : 'Join Brother Fitness'}
          </button>
        </form>
      </div>

      {creditBadge}
    </div>
  );
}