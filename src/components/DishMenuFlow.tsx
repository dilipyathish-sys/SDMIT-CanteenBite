import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flame,
  Hash,
  LayoutDashboard,
  Minus,
  Plus,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { CANTEEN_MENU, HOTEL_BACKDROP_IMAGE, TABLE_OPTIONS, TOTAL_TABLES, formatPrice } from '../data/sampleOrders';
import { PlaceOrderInput } from '../hooks/useCanteenSystem';
import { CanteenMenuItem, Order, OrderType } from '../types/order';

interface DishMenuFlowProps {
  onPlaceOrder: (input: PlaceOrderInput) => Promise<Order | null>;
  initialDish?: CanteenMenuItem | null;
  isStandalone?: boolean;
  onClose?: () => void;
  onGoToDashboard?: () => void;
}

type FlowStep = 'dishes' | 'form' | 'success';
type MenuCategory = 'All' | 'Meals' | 'Snacks' | 'Beverages';

export const DishMenuFlow: React.FC<DishMenuFlowProps> = ({
  onPlaceOrder,
  initialDish = null,
  isStandalone = false,
  onClose,
  onGoToDashboard,
}) => {
  const [step, setStep] = useState<FlowStep>(initialDish ? 'form' : 'dishes');
  const [category, setCategory] = useState<MenuCategory>('All');
  const [selectedDish, setSelectedDish] = useState<CanteenMenuItem | null>(initialDish);

  // Manual Order Counter Form fields
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [orderType, setOrderType] = useState<OrderType>('Normal');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialDish) {
      setSelectedDish(initialDish);
      setStep('form');
      setErrors({});
    }
  }, [initialDish]);

  const filteredMenu = useMemo(() => {
    if (category === 'All') return CANTEEN_MENU;
    return CANTEEN_MENU.filter((item) => item.category === category);
  }, [category]);

  const handleSelectDish = (dish: CanteenMenuItem) => {
    setSelectedDish(dish);
    setQuantity(1);
    setErrors({});
    setStep('form');
    if (isStandalone) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBackToDishes = () => {
    setStep('dishes');
    setErrors({});
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const trimmedName = customerName.trim();
    const trimmedTable = tableNumber.trim();

    if (trimmedName.length < 2) {
      nextErrors.customerName = 'Please enter your name (at least 2 characters).';
    }
    if (!trimmedTable) {
      nextErrors.tableNumber = 'Please enter or select your table number.';
    } else if (!/^[A-Za-z0-9\s-]{1,16}$/.test(trimmedTable)) {
      nextErrors.tableNumber = 'Use letters, numbers, spaces, or hyphens (e.g. T-04).';
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      nextErrors.quantity = 'Quantity must be between 1 and 20.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDish || isSubmitting || !validateForm()) return;

    setIsSubmitting(true);
    const requestId = `qr-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    try {
      const order = await onPlaceOrder({
        customerName: customerName.trim(),
        tableNumber: tableNumber.trim().toUpperCase(),
        foodItem: selectedDish.name,
        quantity,
        unitPrice: selectedDish.price,
        orderType,
        specialInstructions: specialInstructions.trim(),
        source: isStandalone ? 'mobile-qr' : 'scanner',
        clientRequestId: requestId,
      });

      if (!order) return;

      setCreatedOrder(order);
      setStep('success');
      if (isStandalone) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOrderAnother = () => {
    setSelectedDish(null);
    setQuantity(1);
    setOrderType('Normal');
    setSpecialInstructions('');
    setErrors({});
    setCreatedOrder(null);
    setStep('dishes');
  };

  const innerContent = (
    <div className="w-full max-w-5xl mx-auto">
      {/* Step Header */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-900/25 dark:border-emerald-800/70 shadow-lg mb-6">
        <img
          src={HOTEL_BACKDROP_IMAGE}
          alt="SDMIT CampusBite dining hall"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/95 via-emerald-950/88 to-emerald-950/75" />

        <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="w-11 h-11 rounded-xl bg-orange-600 text-white flex items-center justify-center shadow-md shrink-0">
              <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
                SDMIT CampusBite QR Dish Menu
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                {step === 'dishes' && 'Choose Your Dish'}
                {step === 'form' && 'Manual Order Counter Form'}
                {step === 'success' && 'Order Sent to Kitchen'}
              </h1>
              <p className="text-xs text-emerald-100/85 mt-0.5">
                {step === 'dishes' &&
                  'Tap any dish below to open the manual order counter form for your table.'}
                {step === 'form' &&
                  'Confirm your dish quantity, enter your name and table number, and place your order.'}
                {step === 'success' &&
                  'Your order is queued and will be prepared for your table shortly.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onGoToDashboard && !isStandalone && (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="px-3.5 py-2 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-orange-300" aria-hidden="true" />
                <span>Full Dashboard</span>
              </button>
            )}
            {onClose && !isStandalone && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dish menu"
                className="p-2 rounded-lg border border-white/25 bg-white/15 hover:bg-white/25 text-white transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* 2-Step Progress Indicator */}
        <div className="relative z-10 px-5 sm:px-6 pb-4 flex items-center gap-3 text-xs font-semibold">
          <button
            type="button"
            onClick={handleBackToDishes}
            className={`inline-flex items-center gap-1.5 transition-colors ${
              step === 'dishes'
                ? 'text-orange-300'
                : 'text-emerald-200 hover:text-white'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                step === 'dishes'
                  ? 'bg-orange-500 text-white'
                  : 'bg-emerald-700 text-white'
              }`}
            >
              1
            </span>
            <span>Select Dish</span>
          </button>

          <span className="h-px flex-1 max-w-12 bg-emerald-700" aria-hidden="true" />

          <span
            className={`inline-flex items-center gap-1.5 ${
              step === 'form'
                ? 'text-orange-300'
                : step === 'success'
                ? 'text-emerald-200'
                : 'text-emerald-400/70'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                step === 'form'
                  ? 'bg-orange-500 text-white'
                  : step === 'success'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-900 border border-emerald-700 text-emerald-300'
              }`}
            >
              2
            </span>
            <span>Order Form</span>
          </span>
        </div>
      </div>

      {/* STEP 1: Dishes Only Grid */}
      {step === 'dishes' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Available Dishes ({filteredMenu.length})
            </span>

            <div
              role="tablist"
              aria-label="Filter dishes by category"
              className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-white/95 dark:bg-[#12201A]/95 border border-slate-200 dark:border-emerald-900 shadow-xs"
            >
              {(['All', 'Meals', 'Snacks', 'Beverages'] as const).map((cat) => (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={category === cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    category === cat
                      ? 'bg-emerald-900 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat === 'All' ? `All (${CANTEEN_MENU.length})` : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMenu.map((item) => (
              <div
                key={item.scanCode}
                onClick={() => handleSelectDish(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectDish(item);
                  }
                }}
                className="group cursor-pointer bg-white/95 dark:bg-[#12201A]/95 border border-slate-200 dark:border-emerald-900/80 hover:border-orange-500 dark:hover:border-orange-500 rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <div className="relative aspect-[4/3] bg-slate-100 dark:bg-[#0B1310] overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                    <span className="text-[11px] font-semibold bg-black/50 backdrop-blur-xs px-2 py-0.5 rounded-md">
                      {item.category}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-950/95 border border-emerald-700 font-mono text-sm font-bold text-white tabular-nums">
                      {formatPrice(item.price)}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>~{item.prepMinutes} min · {item.scanCode}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectDish(item);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Select Dish
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 2: Manual Order Counter Form */}
      {step === 'form' && selectedDish && (
        <div className="bg-white/98 dark:bg-[#12201A]/98 border border-slate-200 dark:border-emerald-900/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="px-5 sm:px-6 py-4 bg-slate-50 dark:bg-[#0B1310] border-b border-slate-200 dark:border-emerald-900/70 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToDishes}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Dishes</span>
            </button>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {selectedDish.scanCode} · {selectedDish.category}
            </span>
          </div>

          <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Selected Dish Summary Card */}
            <div className="md:col-span-5 space-y-4">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-emerald-900 bg-slate-50 dark:bg-[#0B1310]">
                <img
                  src={selectedDish.image}
                  alt={selectedDish.name}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-[4/3] object-cover"
                />
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        {selectedDish.name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Estimated prep time: ~{selectedDish.prepMinutes} min
                      </p>
                    </div>
                    <span className="font-mono text-base font-bold text-emerald-900 dark:text-emerald-300 tabular-nums shrink-0">
                      {formatPrice(selectedDish.price)}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-emerald-900 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Total ({quantity} × {formatPrice(selectedDish.price)})
                    </span>
                    <span className="text-xl font-extrabold font-mono text-orange-600 dark:text-orange-400 tabular-nums">
                      {formatPrice(selectedDish.price * quantity)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Manual Order Counter Form */}
            <form onSubmit={handleSubmit} className="md:col-span-7 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="dish-flow-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="dish-flow-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (errors.customerName) {
                      setErrors((prev) => ({ ...prev, customerName: '' }));
                    }
                  }}
                  placeholder="Enter your name"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                    errors.customerName
                      ? 'border-red-500'
                      : 'border-slate-300 dark:border-emerald-800'
                  }`}
                />
                {errors.customerName && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.customerName}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="dish-flow-table"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Table Number (T-01 – T-{TOTAL_TABLES}) <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {TOTAL_TABLES} tables
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative">
                    <Hash
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="dish-flow-table"
                      list="dish-flow-table-options"
                      type="text"
                      value={tableNumber}
                      onChange={(e) => {
                        setTableNumber(e.target.value);
                        if (errors.tableNumber) {
                          setErrors((prev) => ({ ...prev, tableNumber: '' }));
                        }
                      }}
                      placeholder="e.g. T-01 to T-50"
                      className={`w-full pl-9 pr-3.5 py-2.5 rounded-lg border text-sm font-mono bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                        errors.tableNumber
                          ? 'border-red-500'
                          : 'border-slate-300 dark:border-emerald-800'
                      }`}
                    />
                    <datalist id="dish-flow-table-options">
                      {TABLE_OPTIONS.map((tbl) => (
                        <option key={tbl} value={tbl} />
                      ))}
                    </datalist>
                  </div>

                  <select
                    aria-label="Choose table from list"
                    value={TABLE_OPTIONS.includes(tableNumber.trim().toUpperCase()) ? tableNumber.trim().toUpperCase() : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setTableNumber(e.target.value);
                        if (errors.tableNumber) {
                          setErrors((prev) => ({ ...prev, tableNumber: '' }));
                        }
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-emerald-800 text-sm font-mono bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="">Select table (1–{TOTAL_TABLES})...</option>
                    {TABLE_OPTIONS.map((tbl) => (
                      <option key={tbl} value={tbl}>
                        Table {tbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="max-h-24 overflow-y-auto flex flex-wrap gap-1.5 mt-2 p-2 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50/70 dark:bg-[#0B1310]/70">
                  {TABLE_OPTIONS.map((tbl) => (
                    <button
                      key={tbl}
                      type="button"
                      onClick={() => {
                        setTableNumber(tbl);
                        if (errors.tableNumber) {
                          setErrors((prev) => ({ ...prev, tableNumber: '' }));
                        }
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors ${
                        tableNumber.trim().toUpperCase() === tbl
                          ? 'bg-emerald-900 text-white'
                          : 'bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900 text-slate-700 dark:text-slate-300 hover:border-orange-500'
                      }`}
                    >
                      {tbl}
                    </button>
                  ))}
                </div>
                {errors.tableNumber && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {errors.tableNumber}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Quantity
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-10 rounded-lg border border-slate-300 dark:border-emerald-800 bg-white dark:bg-[#0B1310] hover:bg-slate-50 dark:hover:bg-emerald-950 flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={quantity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (Number.isInteger(val)) setQuantity(Math.min(20, Math.max(1, val)));
                      }}
                      aria-label="Quantity"
                      className="w-16 h-10 text-center font-mono font-bold text-sm rounded-lg border border-slate-300 dark:border-emerald-800 bg-white dark:bg-[#0B1310] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      aria-label="Increase quantity"
                      className="w-10 h-10 rounded-lg border border-slate-300 dark:border-emerald-800 bg-white dark:bg-[#0B1310] hover:bg-slate-50 dark:hover:bg-emerald-950 flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Order Type
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900">
                    <button
                      type="button"
                      onClick={() => setOrderType('Normal')}
                      className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors ${
                        orderType === 'Normal'
                          ? 'bg-emerald-800 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Normal (FIFO)
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderType('Urgent')}
                      className={`py-2 px-2 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                        orderType === 'Urgent'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Urgent</span>
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="dish-flow-notes"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Special Instructions <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <textarea
                  id="dish-flow-notes"
                  rows={2}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Less spicy, extra chutney, no onions..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-emerald-800 bg-white dark:bg-[#0B1310] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? 'Sending Order to Kitchen...'
                    : `Place Order · ${formatPrice(selectedDish.price * quantity)}`}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* STEP 3: Confirmation Screen */}
      {step === 'success' && createdOrder && (
        <div className="bg-white/98 dark:bg-[#12201A]/98 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-6 sm:p-8 shadow-lg max-w-xl mx-auto text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>

          <div>
            <p className="text-xs font-mono font-bold text-orange-600 dark:text-orange-400">
              {createdOrder.id}
            </p>
            <h2 className="text-2xl font-extrabold text-emerald-950 dark:text-white mt-1">
              Sent to Canteen Display!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Serving <span className="font-semibold text-slate-900 dark:text-white">{createdOrder.customerName}</span> at{' '}
              <span className="font-mono font-bold text-emerald-900 dark:text-emerald-300">
                Table {createdOrder.tableNumber}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900 text-left">
            <img
              src={createdOrder.itemImage}
              alt={createdOrder.foodItem}
              referrerPolicy="no-referrer"
              className="w-20 h-16 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white truncate">
                  {createdOrder.quantity}× {createdOrder.foodItem}
                </span>
                <span className="font-mono font-bold text-orange-600 dark:text-orange-400 tabular-nums shrink-0">
                  {formatPrice(createdOrder.totalPrice)}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2 py-0.5 rounded font-semibold ${
                    createdOrder.orderType === 'Urgent'
                      ? 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300'
                      : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {createdOrder.orderType} Queue
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-mono">
                  Table {createdOrder.tableNumber}
                </span>
              </div>
            </div>
          </div>

          <div className={`grid grid-cols-1 ${!isStandalone && (onGoToDashboard || onClose) ? 'sm:grid-cols-2' : ''} gap-3 pt-1`}>
            <button
              type="button"
              onClick={handleOrderAnother}
              className="py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-colors"
            >
              Order Another Item
            </button>
            {!isStandalone && onGoToDashboard ? (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="py-2.5 px-4 rounded-lg border border-slate-300 dark:border-emerald-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950 text-sm font-semibold transition-colors"
              >
                View Dashboard
              </button>
            ) : !isStandalone && onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-4 rounded-lg border border-slate-300 dark:border-emerald-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950 text-sm font-semibold transition-colors"
              >
                Done
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );

  if (isStandalone) {
    return (
      <div className="relative min-h-screen flex flex-col text-slate-900 dark:text-slate-100 px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden" aria-hidden="true">
          <img
            src={HOTEL_BACKDROP_IMAGE}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-105"
          />
          <div className="absolute inset-0 bg-[#FAF7F2]/90 dark:bg-[#07110C]/92 backdrop-blur-[3px]" />
        </div>
        {innerContent}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dish Menu and Manual Order Form"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-xs p-4 sm:p-6 flex items-start justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl my-4 bg-[#FAF7F2] dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-800 rounded-2xl p-4 sm:p-6 shadow-2xl animate-node-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {innerContent}
      </div>
    </div>
  );
};
