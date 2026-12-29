import React from 'react';
import { UtensilsCrossed } from 'lucide-react';

export type DashboardTab =
  | 'overview'
  | 'qr-menu'
  | 'order-serve'
  | 'queues'
  | 'visualizer'
  | 'orders';

interface NavbarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  onServeNext: () => void;
  hasPending: boolean;
  pendingCount?: number;
}

const NAV_TABS: { id: DashboardTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'qr-menu', label: 'QR & Menu' },
  { id: 'order-serve', label: 'Order & Serve' },
  { id: 'queues', label: 'Queues' },
  { id: 'visualizer', label: 'Visualizer' },
  { id: 'orders', label: 'Orders' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  onServeNext,
  hasPending,
  pendingCount = 0,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0F1B16]/95 backdrop-blur-sm border-b border-slate-200 dark:border-emerald-950">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          className="text-lg font-bold tracking-tight text-emerald-950 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-md"
        >
          <span className="w-8 h-8 rounded-lg bg-emerald-900 dark:bg-emerald-800 text-white flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-4 h-4 text-orange-400" aria-hidden="true" />
          </span>
          <span>SDMIT CampusBite</span>
        </button>

        {/* Zone 2: Desktop Dashboard Tab Navigation */}
        <nav
          aria-label="Dashboard Sections"
          className="hidden lg:flex items-center gap-1"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const showCount = tab.id === 'orders' && pendingCount > 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  isActive
                    ? 'bg-emerald-900 text-white dark:bg-emerald-800 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-950/70'
                }`}
              >
                <span>{tab.label}</span>
                {showCount && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums leading-none ${
                      isActive
                        ? 'bg-orange-500 text-white'
                        : 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onServeNext}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F1B16] ${
              hasPending
                ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-sm'
                : 'bg-slate-200 dark:bg-emerald-950 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-emerald-900'
            }`}
          >
            Serve Next Order
          </button>
        </div>
      </div>

      {/* Tablet & Mobile Horizontal Tab Bar */}
      <nav
        aria-label="Mobile Dashboard Sections"
        className="lg:hidden border-t border-slate-200/80 dark:border-emerald-950 px-4 sm:px-6 overflow-x-auto"
      >
        <div className="flex items-center gap-1 py-2 w-max min-w-full">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const showCount = tab.id === 'orders' && pendingCount > 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-emerald-900 text-white dark:bg-emerald-800 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/70'
                }`}
              >
                <span>{tab.label}</span>
                {showCount && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums leading-none ${
                      isActive
                        ? 'bg-orange-500 text-white'
                        : 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
};
