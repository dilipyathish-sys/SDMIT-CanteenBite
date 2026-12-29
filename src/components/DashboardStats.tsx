import React from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  ListChecks,
} from 'lucide-react';

interface DashboardStatsProps {
  stats: {
    totalOrders: number;
    pendingOrders: number;
    normalOrders: number;
    pendingNormalOrders: number;
    urgentOrders: number;
    pendingUrgentOrders: number;
    completedOrders: number;
  };
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({ stats }) => {
  const cards = [
    {
      label: 'Total Orders',
      value: stats.totalOrders,
      detail: 'Dynamic Array records',
      icon: Layers,
      accentClass: 'text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80',
    },
    {
      label: 'Pending Orders',
      value: stats.pendingOrders,
      detail: 'Awaiting preparation',
      icon: Clock,
      accentClass: 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60',
    },
    {
      label: 'Normal Orders',
      value: stats.normalOrders,
      detail: `${stats.pendingNormalOrders} pending in FIFO`,
      icon: ListChecks,
      accentClass: 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80',
    },
    {
      label: 'Urgent Orders',
      value: stats.urgentOrders,
      detail: `${stats.pendingUrgentOrders} priority pending`,
      icon: Flame,
      accentClass: 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60',
    },
    {
      label: 'Completed Orders',
      value: stats.completedOrders,
      detail: 'Served & logged',
      icon: CheckCircle2,
      accentClass: 'text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/80',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-4 sm:p-5 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                {card.label}
              </span>
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.accentClass}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums">
              {card.value}
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              {card.detail}
            </p>
          </div>
        );
      })}
    </div>
  );
};
