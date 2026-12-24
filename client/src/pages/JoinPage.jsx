import { useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Dumbbell, CheckCircle2, AlertCircle, QrCode, Send } from 'lucide-react';
import API from '../api/axios';
import { openWhatsApp } from '../whatsapp';

const PLANS = [
  { id: '1_month', label: '1 Month', duration: '30 Days', fees: 500 },
  { id: '2_months', label: '2 Months', duration: '60 Days', fees: 900 },
  { id: '3_months', label: '3 Months', duration: '90 Days', fees: 1200 },
];

export default function JoinPage() {
  const today = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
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
        name: formData.name,
        phone: formData.phone,
        plan: formData.plan,
        startDate: formData.startDate,
        paymentStatus: 'pending',
      });

      const saved = res.data.data;
      const expiryFormatted = new Date(saved.expiryDate).toLocaleDateString('en-IN');

      setLastRegistered({
        name: saved.name,
        phone: saved.phone,
        plan: selectedPlan?.label || formData.plan.replace('_', ' '),
        fees: selectedPlan?.fees || saved.fees,
        expiryDate: expiryFormatted,
      });

      setMessage({
        type: 'success',
        text: `Welcome to Brother Fitness, ${saved.name}! Membership active till ${expiryFormatted}.`,
      });

      setFormData({
        name: '',
        phone: '',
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

  const handleSendWhatsApp = () => {
    if (!lastRegistered) return;
    const text = `Welcome to Brother Fitness, ${lastRegistered.name}! 💪\nYour ${lastRegistered.plan} membership (₹${lastRegistered.fees}) is active till ${lastRegistered.expiryDate}.`;
    openWhatsApp(lastRegistered.phone, text);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl">
              <Dumbbell className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Brother Fitness</h1>
              <p className="text-xs text-zinc-400">Quick Member Registration</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowQR(!showQR)}
            className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition"
            title="Toggle Reception QR"
          >
            <QrCode className="w-5 h-5" />
          </button>
        </div>

        {showQR && (
          <div className="mb-6 p-4 bg-white rounded-xl flex flex-col items-center text-zinc-900">
            <QRCodeCanvas value={joinUrl} size={160} />
            <p className="mt-2 text-xs font-semibold">Scan to Join Brother Fitness</p>
            <p className="text-[11px] text-zinc-500 break-all text-center">{joinUrl}</p>
          </div>
        )}

        {message && (
          <div
            className={`mb-4 p-3 rounded-xl text-sm flex flex-col gap-3 ${
              message.type === 'success'
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/10 border border-red-500/30 text-red-300'
            }`}
          >
            <div className="flex items-start gap-2">
              {message.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <span>{message.text}</span>
            </div>

            {message.type === 'success' && lastRegistered && (
              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-lg text-xs flex items-center justify-center gap-2 transition"
              >
                <Send className="w-4 h-4" />
                Send Confirmation on WhatsApp
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Anurag Chauhan"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              10-Digit WhatsApp Number
            </label>
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="9876543210"
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })
              }
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Membership Plan
            </label>
            <select
              value={formData.plan}
              onChange={(e) => setFormData({ ...formData, plan: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
            >
              {PLANS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.duration}) — ₹{p.fees}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Start Date</label>
            <input
              type="date"
              required
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Membership Fees (Auto-filled)
            </label>
            <input
              type="text"
              readOnly
              value={`₹${selectedPlan?.fees || 0}`}
              className="w-full px-3.5 py-2.5 bg-zinc-800/60 border border-zinc-700 rounded-xl text-sm font-semibold text-amber-400 cursor-not-allowed"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 mt-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl text-sm transition disabled:opacity-60"
          >
            {loading ? 'Registering...' : 'Join Brother Fitness'}
          </button>
        </form>
      </div>
    </div>
  );
}