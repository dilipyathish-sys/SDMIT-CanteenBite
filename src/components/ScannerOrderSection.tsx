import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Globe,
  Maximize2,
  Printer,
  QrCode,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Table2,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import {
  ARRAY_CAPACITY,
  CANTEEN_MENU,
  TOTAL_TABLES,
  formatPrice,
} from '../data/sampleOrders';
import { CanteenMenuItem } from '../types/order';
import { RealQrCode, downloadQrPng } from './RealQrCode';

import { PeerHostStatus } from '../utils/peerSync';

interface ScannerOrderSectionProps {
  onSelectDishForManualForm?: (item: CanteenMenuItem) => void;
  onOpenDishMenu?: (dish?: CanteenMenuItem | null) => void;
  syncMode?: 'server' | 'local';
  kitchenId?: string;
  peerStatus?: PeerHostStatus;
}

const PUBLIC_QR_STORAGE_KEY = 'sdmit_campusbite_public_qr_url';

function getBaseWebsiteUrl(): string {
  if (typeof window === 'undefined') return 'https://sdmit-campusbite.canteen';
  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return window.location.origin || window.location.href;
  }
}

function isPrivatePreviewUrl(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host.startsWith('ais-dev-') ||
      host.startsWith('ais-pre-') ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0'
    );
  } catch {
    return false;
  }
}

function normalizeHttpUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

export const ScannerOrderSection: React.FC<ScannerOrderSectionProps> = ({
  onSelectDishForManualForm,
  onOpenDishMenu,
  syncMode = 'server',
  kitchenId,
  peerStatus = 'idle',
}) => {
  const [selectedItem, setSelectedItem] = useState<CanteenMenuItem>(CANTEEN_MENU[0]);
  const [menuCategory, setMenuCategory] = useState<'All' | 'Meals' | 'Snacks' | 'Beverages'>('All');
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [downloadedFeedback, setDownloadedFeedback] = useState(false);

  const detectedSiteUrl = useMemo(() => getBaseWebsiteUrl(), []);
  const [customPublicUrl, setCustomPublicUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(PUBLIC_QR_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [publicUrlDraft, setPublicUrlDraft] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(PUBLIC_QR_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [urlError, setUrlError] = useState<string | null>(null);
  const [urlSavedFeedback, setUrlSavedFeedback] = useState(false);

  const activeBaseUrl = useMemo(() => {
    const validCustom = normalizeHttpUrl(customPublicUrl);
    if (validCustom) return validCustom;
    return detectedSiteUrl;
  }, [customPublicUrl, detectedSiteUrl]);

  const usingPrivateUrl = isPrivatePreviewUrl(activeBaseUrl);

  const filteredMenu = useMemo(() => {
    if (menuCategory === 'All') return CANTEEN_MENU;
    return CANTEEN_MENU.filter((item) => item.category === menuCategory);
  }, [menuCategory]);

  const dishMenuQrUrl = useMemo(() => {
    try {
      const url = new URL(activeBaseUrl);
      url.searchParams.set('view', 'dishes');
      if (syncMode === 'local' && kitchenId) {
        url.searchParams.set('kitchen', kitchenId);
      }
      return url.toString();
    } catch {
      const extra = syncMode === 'local' && kitchenId ? `&kitchen=${encodeURIComponent(kitchenId)}` : '';
      return `${activeBaseUrl}?view=dishes${extra}`;
    }
  }, [activeBaseUrl, kitchenId, syncMode]);

  const activeKioskLabel = 'SDMIT CampusBite · Public Menu QR';

  const handleSavePublicUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = publicUrlDraft.trim();
    if (!trimmed) {
      handleResetPublicUrl();
      return;
    }
    const normalized = normalizeHttpUrl(trimmed);
    if (!normalized) {
      setUrlError('Enter a valid public website URL starting with https://');
      return;
    }
    setUrlError(null);
    setCustomPublicUrl(normalized);
    setPublicUrlDraft(normalized);
    try {
      window.localStorage.setItem(PUBLIC_QR_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
    setUrlSavedFeedback(true);
    window.setTimeout(() => setUrlSavedFeedback(false), 2000);
  };

  const handleResetPublicUrl = () => {
    setUrlError(null);
    setCustomPublicUrl('');
    setPublicUrlDraft('');
    try {
      window.localStorage.removeItem(PUBLIC_QR_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleOrderFromMenuCard = (item: CanteenMenuItem) => {
    setSelectedItem(item);
    onSelectDishForManualForm?.(item);
  };

  const handleCopyActiveUrl = async () => {
    try {
      await navigator.clipboard.writeText(dishMenuQrUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const handleDownloadQr = async (value: string, name: string) => {
    const ok = await downloadQrPng(value, name);
    if (ok) {
      setDownloadedFeedback(true);
      window.setTimeout(() => setDownloadedFeedback(false), 2000);
    }
  };

  return (
    <section id="qr-menu" className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-emerald-950 dark:text-white">
          Mobile Dish QR &amp; Canteen Menu
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
          Customers scan the kiosk QR code on their mobile to view and order items only. Orders appear live on this screen across all queues.
        </p>
      </div>

      {/* Mobile Dish Menu QR Kiosk Display + How It Works */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Kiosk QR Card (5 cols) */}
        <div className="lg:col-span-5 bg-emerald-950 text-white border border-emerald-900 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold text-orange-300 tracking-wide">
                Canteen Kiosk Display
              </span>
              <QrCode className="w-4 h-4 text-orange-400" aria-hidden="true" />
            </div>

            <h3 className="text-lg font-bold text-white">
              Scan on Mobile to Order Items
            </h3>
            <p className="text-xs text-emerald-200/85 mt-1 leading-relaxed">
              Shows <strong>only the dishes to order</strong> on mobile phones (never the full dashboard).
            </p>
          </div>

          <div className="my-5 flex flex-col items-center justify-center">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              title="Click to enlarge QR code for easier scanning"
              className="group relative p-3.5 bg-white rounded-xl shadow-md transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <RealQrCode
                value={dishMenuQrUrl}
                size={360}
                className="w-44 h-44"
                alt={`Scannable QR code for ${activeKioskLabel}`}
              />
            </button>
            <p className="mt-2.5 text-[11px] font-mono text-emerald-200 break-all text-center max-w-full px-2">
              {dishMenuQrUrl}
            </p>
            {usingPrivateUrl ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300 text-center">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Private preview link — publish app for public phones</span>
              </p>
            ) : (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300 text-center">
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Public ordering link ready to print &amp; share</span>
              </p>
            )}
          </div>

          <div className="space-y-2">
            {onOpenDishMenu && (
              <button
                type="button"
                onClick={() => onOpenDishMenu(null)}
                className="w-full py-2.5 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <UtensilsCrossed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview Mobile Menu</span>
              </button>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopyActiveUrl}
                className="py-2 px-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 text-xs font-semibold text-white inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDownloadQr(dishMenuQrUrl, 'sdmit-campusbite-mobile-menu-qr.png')
                }
                className="py-2 px-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 text-xs font-semibold text-white inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                {downloadedFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                    <span>PNG</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="py-2 px-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 text-xs font-semibold text-white inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
                <span>Full QR</span>
              </button>
            </div>
          </div>
        </div>

        {/* How Mobile QR Ordering Works (7 cols) */}
        <div className="lg:col-span-7 bg-white/95 dark:bg-[#12201A]/95 border border-slate-200 dark:border-emerald-900/70 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <span className="text-xs font-semibold text-orange-600 dark:text-orange-400 tracking-wide">
              Table Ordering Flow
            </span>
            <h3 className="text-xl font-bold text-emerald-950 dark:text-white mt-1">
              How Customers Place Orders via QR
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              Display or print this QR code on tables or at the canteen counter. Every mobile order automatically populates this screen&apos;s Dynamic Array, Normal FIFO Queue, Circular Queue, and Priority Queue in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/70 p-4">
              <span className="w-9 h-9 rounded-lg bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-3">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                1. Scan on Mobile
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Opens the clean items-only ordering menu directly in the customer&apos;s phone browser.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/70 p-4">
              <span className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 flex items-center justify-center mb-3">
                <Table2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Choose Dish &amp; Table
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Customers select food items, quantity, order priority, and table T-01 to T-{TOTAL_TABLES}.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/70 p-4">
              <span className="w-9 h-9 rounded-lg bg-orange-100 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400 flex items-center justify-center mb-3">
                <Zap className="w-4 h-4" aria-hidden="true" />
              </span>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                3. Live Display Sync
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Orders stream instantly to this laptop/screen across all {ARRAY_CAPACITY}-slot data structures.
              </p>
            </div>
          </div>

          {/* Public QR URL Configuration */}
          <form
            onSubmit={handleSavePublicUrl}
            className="rounded-xl bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/70 p-4 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="public-qr-url-input"
                className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Public QR Website URL</span>
              </label>
              {customPublicUrl && (
                <button
                  type="button"
                  onClick={handleResetPublicUrl}
                  className="text-[11px] font-semibold text-slate-500 hover:text-orange-600 dark:text-slate-400 dark:hover:text-orange-400 inline-flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Use Current URL</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="public-qr-url-input"
                type="text"
                value={publicUrlDraft}
                onChange={(e) => {
                  setPublicUrlDraft(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder="Paste your published public link (e.g. https://your-app.run.app)"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#12201A] text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                {urlSavedFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-orange-300" aria-hidden="true" />
                    <span>Updated QR</span>
                  </>
                ) : (
                  <span>Update QR</span>
                )}
              </button>
            </div>

            {urlError ? (
              <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
                {urlError}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {usingPrivateUrl
                  ? 'Publish the app first so anyone can open it without signing in, then paste the published URL here (or open the published app directly) to generate your printable public QR.'
                  : 'Every scan opens the items-only mobile ordering menu at this URL with ?view=dishes.'}
              </p>
            )}
            {syncMode === 'local' && (
              <p
                className={`text-[11px] font-medium rounded-lg px-2.5 py-2 leading-relaxed border ${
                  peerStatus === 'ready'
                    ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70'
                    : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70'
                }`}
              >
                {peerStatus === 'ready'
                  ? `Direct Mobile-to-Laptop Sync Ready (Room: ${kitchenId}). Keep this dashboard open on the laptop and any phone scanning this QR sends orders straight to this display.`
                  : peerStatus === 'connecting'
                    ? `Connecting direct Mobile-to-Laptop sync (Room: ${kitchenId})...`
                    : `Direct sync reconnecting (Room: ${kitchenId}). Re-open or refresh this tab if mobile orders cannot reach this screen.`}
              </p>
            )}
          </form>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-200 dark:border-emerald-900/70">
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-950 dark:text-white">
                {CANTEEN_MENU.length}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Menu Dishes
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-950 dark:text-white">
                {TOTAL_TABLES}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Dining Tables
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums text-orange-600 dark:text-orange-400">
                {ARRAY_CAPACITY}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Slots per Queue
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Menu Category Filter Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-bold text-emerald-950 dark:text-white">
            Hotel &amp; Canteen Menu
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ({filteredMenu.length} items)
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Filter Menu Categories"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white/90 dark:bg-[#0F1B16]/90 border border-slate-200 dark:border-emerald-900"
        >
          {(['All', 'Meals', 'Snacks', 'Beverages'] as const).map((cat) => (
            <button
              key={cat}
              role="tab"
              aria-selected={menuCategory === cat}
              type="button"
              onClick={() => setMenuCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                menuCategory === cat
                  ? 'bg-emerald-900 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat === 'All' ? `All Items (${CANTEEN_MENU.length})` : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Photographed Hotel & Canteen Menu Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredMenu.map((item) => {
          const isSelected = selectedItem.scanCode === item.scanCode;
          return (
            <div
              key={item.scanCode}
              className={`bg-white/95 dark:bg-[#12201A]/95 border rounded-xl overflow-hidden transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-orange-500 ring-1 ring-orange-500/40'
                  : 'border-slate-200 dark:border-emerald-900/70 hover:border-emerald-700 dark:hover:border-emerald-700'
              }`}
            >
              <div className="relative aspect-[4/3] bg-slate-100 dark:bg-[#0B1310] overflow-hidden">
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                  <span className="font-mono text-xs font-semibold text-orange-200">
                    {item.scanCode}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-950/90 border border-emerald-700 font-mono text-sm font-bold text-white tabular-nums">
                    {formatPrice(item.price)}
                  </span>
                </div>
              </div>

              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {item.name}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.category} · ~{item.prepMinutes} min
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOrderFromMenuCard(item)}
                  className="px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Order</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Fullscreen Scannable QR Modal */}
      {qrModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl animate-node-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3
                  id="qr-modal-title"
                  className="text-lg font-bold text-emerald-950 dark:text-white"
                >
                  {activeKioskLabel}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Scan this high-contrast QR code with any mobile camera or QR reader.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="Close QR dialog"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-white rounded-xl border border-slate-200 flex items-center justify-center mx-auto w-fit shadow-xs">
              <RealQrCode
                value={dishMenuQrUrl}
                size={512}
                className="w-64 h-64"
                alt={`Large scannable QR code for ${activeKioskLabel}`}
              />
            </div>

            <p className="mt-3 text-[11px] font-mono text-slate-500 dark:text-slate-400 text-center break-all">
              {dishMenuQrUrl}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  handleDownloadQr(dishMenuQrUrl, 'sdmit-campusbite-mobile-menu-qr.png')
                }
                className="py-2.5 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-lg border border-slate-300 dark:border-emerald-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print QR</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
