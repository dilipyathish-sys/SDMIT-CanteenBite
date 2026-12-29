import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Layers,
  Moon,
  Network,
  QrCode,
  RotateCcw,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardStats } from './components/DashboardStats';
import { DataStructureVisualizer } from './components/DataStructureVisualizer';
import { DishMenuFlow } from './components/DishMenuFlow';
import { DashboardTab, Navbar } from './components/Navbar';
import { OrderHistory } from './components/OrderHistory';
import { OrdersTable } from './components/OrdersTable';
import { PlaceOrderAndServe } from './components/PlaceOrderAndServe';
import { QueueManagementSection } from './components/QueueManagementSection';
import { ScannerOrderSection } from './components/ScannerOrderSection';
import { ToastContainer } from './components/ToastContainer';
import {
  ARRAY_CAPACITY,
  CANTEEN_MENU,
  HOTEL_BACKDROP_IMAGE,
  TOTAL_TABLES,
} from './data/sampleOrders';
import { useCanteenSystem } from './hooks/useCanteenSystem';
import { CanteenMenuItem } from './types/order';

function parseDishMenuLaunch(): { standalone: boolean; dish: CanteenMenuItem | null } {
  if (typeof window === 'undefined') return { standalone: false, dish: null };
  try {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const scanParam = params.get('scan');
    const isDishView = viewParam === 'dishes' || Boolean(scanParam);
    if (!isDishView) return { standalone: false, dish: null };

    if (scanParam) {
      const token = scanParam.trim().toUpperCase();
      const matched = CANTEEN_MENU.find(
        (m) => m.scanCode.toUpperCase() === token || m.name.toUpperCase() === token
      );
      if (matched) return { standalone: true, dish: matched };
    }

    return { standalone: true, dish: null };
  } catch {
    return { standalone: false, dish: null };
  }
}

export default function App() {
  const {
    isDark,
    toggleTheme,
    syncMode,
    toasts,
    dismissToast,
    lastHighlight,
    lastServedOrder,
    allOrders,
    completedOrders,
    stats,
    dynamicArraySnapshot,
    normalQueueSnapshot,
    normalQueueItems,
    circularQueueSnapshot,
    circularQueueItems,
    priorityQueueItems,
    nextToServe,
    operationLog,
    placeOrder,
    serveNextOrder,
    dequeueNormalOrder,
    dequeueCircularOrder,
    removeHighestPriorityOrder,
    serveSpecificOrder,
    logPeekOperation,
    clearHistory,
    clearAllOrders,
  } = useCanteenSystem();

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [standaloneDishMode, setStandaloneDishMode] = useState<boolean>(
    () => parseDishMenuLaunch().standalone
  );
  const [dishMenuOpen, setDishMenuOpen] = useState<boolean>(
    () => parseDishMenuLaunch().standalone
  );
  const [dishMenuInitialDish, setDishMenuInitialDish] = useState<CanteenMenuItem | null>(
    () => parseDishMenuLaunch().dish
  );
  const [preselectedDish, setPreselectedDish] = useState<{
    item: CanteenMenuItem;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseDishMenuLaunch();
      setStandaloneDishMode(parsed.standalone);
      setDishMenuOpen(parsed.standalone);
      setDishMenuInitialDish(parsed.dish);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectTab = (tab: DashboardTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenDishMenu = (dish: CanteenMenuItem | null = null) => {
    setDishMenuInitialDish(dish);
    setDishMenuOpen(true);
  };

  const handleGoToDashboard = () => {
    setStandaloneDishMode(false);
    setDishMenuOpen(false);
    setDishMenuInitialDish(null);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('view');
        url.searchParams.delete('scan');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Ignore history errors
      }
    }
  };

  const handleSelectDishForManualForm = (item: CanteenMenuItem) => {
    setPreselectedDish({ item, nonce: Date.now() });
    setActiveTab('order-serve');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (standaloneDishMode) {
    return (
      <>
        <DishMenuFlow
          onPlaceOrder={placeOrder}
          initialDish={dishMenuInitialDish}
          isStandalone
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const quickNavCards: {
    tab: DashboardTab;
    title: string;
    description: string;
    meta: string;
    icon: React.FC<{ className?: string }>;
    accent: string;
  }[] = [
    {
      tab: 'qr-menu',
      title: 'QR & Menu',
      description: 'Display the mobile ordering QR code and browse hotel dishes.',
      meta: `${CANTEEN_MENU.length} dishes`,
      icon: QrCode,
      accent: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    },
    {
      tab: 'order-serve',
      title: 'Order & Serve',
      description: `Take manual counter orders (Tables T-01 to T-${TOTAL_TABLES}) and serve next.`,
      meta: `${stats.pendingOrders} pending`,
      icon: ShoppingBag,
      accent: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
    },
    {
      tab: 'queues',
      title: 'Queues',
      description: 'Operate Normal FIFO, Circular, and Priority queues directly.',
      meta: `${ARRAY_CAPACITY}-slot capacity`,
      icon: Layers,
      accent: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    },
    {
      tab: 'visualizer',
      title: 'Visualizer',
      description: 'Inspect array indexes, FRONT/REAR pointers, and live operations.',
      meta: `${operationLog.length} logged ops`,
      icon: Network,
      accent: 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300',
    },
    {
      tab: 'orders',
      title: 'Orders & History',
      description: 'Search, filter all orders, and review completed serving history.',
      meta: `${stats.completedOrders} completed`,
      icon: ClipboardList,
      accent: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    },
  ];

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900 dark:text-slate-100 transition-colors">
      {/* Hotel-Style Ambient Dining Hall Background Layer */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
        <img
          src={HOTEL_BACKDROP_IMAGE}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-105"
        />
        <div className="absolute inset-0 bg-[#FAF7F2]/88 dark:bg-[#07110C]/90 backdrop-blur-[3px]" />
      </div>

      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onServeNext={serveNextOrder}
        hasPending={stats.pendingOrders > 0}
        pendingCount={stats.pendingOrders}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {activeTab === 'overview' && (
          <section id="overview" className="space-y-6">
            <div className="relative overflow-hidden rounded-2xl border border-emerald-900/20 dark:border-emerald-800/60 shadow-md">
              <img
                src={HOTEL_BACKDROP_IMAGE}
                alt="SDMIT College campus canteen dining hall in Ujire"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-emerald-950/65 to-emerald-950/25" />

              <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold text-orange-300 tracking-wide mb-1.5">
                    SDM Institute of Technology · Canteen Order Management System
                  </p>
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                    SDMIT CampusBite
                  </h1>
                </div>

                {/* Secondary Workspace Controls (Theme Toggle + Clear All Orders) */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="px-3.5 py-2 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    {isDark ? (
                      <>
                        <Sun className="w-4 h-4 text-orange-300" aria-hidden="true" />
                        <span>Light Mode</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4 text-orange-300" aria-hidden="true" />
                        <span>Dark Mode</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setClearModalOpen(true)}
                    className="px-3.5 py-2 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4 text-orange-300" aria-hidden="true" />
                    <span>Clear All Orders</span>
                  </button>
                </div>
              </div>
            </div>

            <DashboardStats stats={stats} />

            {/* Quick Section Switcher Cards */}
            <div className="pt-2 space-y-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-emerald-950 dark:text-white">
                    Open Workspace Section
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    Select any tab above or choose a section below to view it on its own screen.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {quickNavCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.tab}
                      type="button"
                      onClick={() => handleSelectTab(card.tab)}
                      className="group text-left bg-white/95 dark:bg-[#12201A]/95 border border-slate-200 dark:border-emerald-900/70 hover:border-orange-500 dark:hover:border-orange-500 rounded-xl p-5 transition-all flex flex-col justify-between gap-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${card.accent}`}
                          >
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                            {card.meta}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-emerald-950 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {card.description}
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-orange-300">
                        <span>Open {card.title}</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'qr-menu' && (
          <ScannerOrderSection
            onSelectDishForManualForm={handleSelectDishForManualForm}
            onOpenDishMenu={handleOpenDishMenu}
            syncMode={syncMode}
          />
        )}

        {activeTab === 'order-serve' && (
          <PlaceOrderAndServe
            onPlaceOrder={placeOrder}
            onServeNext={serveNextOrder}
            nextToServe={nextToServe}
            lastServedOrder={lastServedOrder}
            pendingUrgentCount={stats.pendingUrgentOrders}
            pendingNormalCount={stats.pendingNormalOrders}
            preselectedDish={preselectedDish}
          />
        )}

        {activeTab === 'queues' && (
          <QueueManagementSection
            normalQueueItems={normalQueueItems}
            normalQueueSnapshot={normalQueueSnapshot}
            circularQueueItems={circularQueueItems}
            circularQueueSnapshot={circularQueueSnapshot}
            priorityQueueItems={priorityQueueItems}
            onOpenDishMenu={() => handleOpenDishMenu(null)}
            onDequeueNormal={dequeueNormalOrder}
            onDequeueCircular={dequeueCircularOrder}
            onRemoveHighestPriority={removeHighestPriorityOrder}
            onLogPeek={logPeekOperation}
          />
        )}

        {activeTab === 'visualizer' && (
          <DataStructureVisualizer
            dynamicArraySnapshot={dynamicArraySnapshot}
            normalQueueSnapshot={normalQueueSnapshot}
            circularQueueSnapshot={circularQueueSnapshot}
            priorityQueueItems={priorityQueueItems}
            lastServedOrder={lastServedOrder}
            operationLog={operationLog}
            lastHighlight={lastHighlight}
            onOpenDishMenu={() => handleOpenDishMenu(null)}
            onDequeueCircular={dequeueCircularOrder}
            onServeNext={serveNextOrder}
          />
        )}

        {activeTab === 'orders' && (
          <div className="space-y-8">
            <OrdersTable orders={allOrders} onServeOrder={serveSpecificOrder} />
            <OrderHistory completedOrders={completedOrders} onClearHistory={clearHistory} />
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-emerald-950 bg-white dark:bg-[#0F1B16] mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            SDMIT CampusBite · Canteen Order Management System · {ARRAY_CAPACITY}-Slot Dynamic Queues &amp; {TOTAL_TABLES} Tables
          </span>
          <span>Dynamic Array · Normal FIFO Queue · Circular Queue · Priority Queue</span>
        </div>
      </footer>

      {dishMenuOpen && (
        <DishMenuFlow
          onPlaceOrder={placeOrder}
          initialDish={dishMenuInitialDish}
          onClose={() => {
            setDishMenuOpen(false);
            setDishMenuInitialDish(null);
          }}
          onGoToDashboard={handleGoToDashboard}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <ConfirmModal
        isOpen={clearModalOpen}
        title="Clear All Orders?"
        description="This will remove all pending and completed orders and reset the 30-slot Dynamic Array, Normal Queue, Circular Queue, and Priority Queue back to empty, ready for live QR customer orders."
        confirmLabel="Clear All Orders"
        onConfirm={() => {
          clearAllOrders();
          setClearModalOpen(false);
        }}
        onCancel={() => setClearModalOpen(false)}
      />
    </div>
  );
}
