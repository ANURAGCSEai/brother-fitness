import React, { useMemo, useState } from 'react';

function getMonthKey(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  });
}

export default function MonthlyAnalyticsChart({ members = [] }) {
  const [mode, setMode] = useState('revenue');

  const bars = useMemo(() => {
    const map = new Map();
    const now = new Date();

    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      map.set(key, { key, label: formatMonthLabel(key), revenue: 0, joins: 0 });
    }

    for (const m of members) {
      const key = getMonthKey(m?.startDate || m?.createdAt);
      if (!key) continue;
      if (!map.has(key)) {
        map.set(key, { key, label: formatMonthLabel(key), revenue: 0, joins: 0 });
      }
      const row = map.get(key);
      row.joins += 1;
      if (m?.paymentStatus !== 'pending') {
        row.revenue += Number(m?.fees) || 0;
      }
    }

    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-6);
  }, [members]);

  const maxVal = Math.max(
    ...bars.map((b) => (mode === 'revenue' ? b.revenue : b.joins)),
    1
  );

  const totalVal = bars.reduce(
    (sum, b) => sum + (mode === 'revenue' ? b.revenue : b.joins),
    0
  );

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 text-zinc-100">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">
            {mode === 'revenue' ? 'Monthly Fees Collection' : 'Monthly New Joins'}
          </h3>
          <p className="text-xs text-zinc-400">
            Last 6 months •{' '}
            <span className="font-semibold text-amber-400">
              {mode === 'revenue'
                ? `₹${totalVal.toLocaleString('en-IN')}`
                : `${totalVal} members`}
            </span>
          </p>
        </div>

        <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('revenue')}
            className={`rounded-lg px-3 py-1 font-medium ${
              mode === 'revenue' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300'
            }`}
          >
            Revenue (₹)
          </button>
          <button
            type="button"
            onClick={() => setMode('joins')}
            className={`rounded-lg px-3 py-1 font-medium ${
              mode === 'joins' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-300'
            }`}
          >
            Joins
          </button>
        </div>
      </div>

      <div className="grid grid-cols-6 items-end gap-2 sm:gap-4 pt-3">
        {bars.map((b) => {
          const val = mode === 'revenue' ? b.revenue : b.joins;
          const pct = val === 0 ? 3 : Math.max(10, Math.round((val / maxVal) * 100));

          return (
            <div key={b.key} className="flex flex-col items-center gap-1.5">
              <span className="text-[11px] text-zinc-300">
                {mode === 'revenue' ? `₹${val}` : val}
              </span>
              <div className="flex h-36 w-full items-end rounded-xl bg-zinc-900 p-1">
                <div
                  style={{ height: `${pct}%` }}
                  className="w-full rounded-lg bg-gradient-to-t from-amber-600 to-amber-400"
                />
              </div>
              <span className="text-[11px] text-zinc-400">{b.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}