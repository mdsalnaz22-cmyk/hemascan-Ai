import React from 'react';
import { Activity, CircleDot, Disc, Sparkles } from 'lucide-react';
import { useCountUp } from '../hooks/useCountUp';
import { SummaryMetrics } from '../types/hematology';

interface SummaryCardsProps {
  metrics: SummaryMetrics;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ metrics }) => {
  const totalAnimated = useCountUp(metrics.totalCells);
  const rbcAnimated = useCountUp(metrics.rbcCount);
  const wbcAnimated = useCountUp(metrics.wbcCount);
  const pltAnimated = useCountUp(metrics.plateletCount);

  const cards = [
    {
      label: 'Total Cells',
      value: totalAnimated,
      colorClass: 'text-teal-300',
      iconBg: 'bg-teal-500/15 text-teal-400 border-teal-500/25',
      Icon: Activity,
    },
    {
      label: 'RBC',
      value: rbcAnimated,
      colorClass: 'text-rose-400',
      iconBg: 'bg-rose-500/15 text-rose-400 border-rose-500/25',
      Icon: Disc,
    },
    {
      label: 'WBC',
      value: wbcAnimated,
      colorClass: 'text-violet-400',
      iconBg: 'bg-violet-500/15 text-violet-400 border-violet-500/25',
      Icon: CircleDot,
    },
    {
      label: 'Platelets',
      value: pltAnimated,
      colorClass: 'text-amber-400',
      iconBg: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
      Icon: Sparkles,
    },
  ];

  return (
    <section
      aria-label="Cell Count Summary"
      className="grid grid-cols-2 gap-4 lg:grid-cols-4"
    >
      {cards.map(({ label, value, colorClass, iconBg, Icon }) => (
        <div key={label} className="glass-card p-5 transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">{label}</span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl border ${iconBg}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className={`mt-3 text-3xl font-bold tabular-nums sm:text-4xl ${colorClass}`}>
            {value}
          </div>
        </div>
      ))}
    </section>
  );
};
