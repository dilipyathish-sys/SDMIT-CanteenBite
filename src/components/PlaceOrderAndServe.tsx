import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Flame,
  PackageCheck,
  Plus,
  Utensils,
} from 'lucide-react';
import { CANTEEN_MENU, TABLE_OPTIONS, TOTAL_TABLES, formatPrice, getMenuDetails } from '../data/sampleOrders';
import { PlaceOrderInput } from '../hooks/useCanteenSystem';
import { CanteenMenuItem, Order, OrderType } from '../types/order';

interface PlaceOrderAndServeProps {
  onPlaceOrder: (input: PlaceOrderInput) => Promise<Order | null>;
  onServeNext: () => Promise<Order | null>;
  nextToServe: Order | null;
  lastServedOrder: Order | null;
  pendingUrgentCount: number;
  pendingNormalCount: number;
  preselectedDish?: { item: CanteenMenuItem; nonce: number } | null;
}

interface FormErrors {
  customerName?: string;
  tableNumber?: string;
  foodItem?: string;
  quantity?: string;
  customPrice?: string;
}

export const PlaceOrderAndServe: React.FC<PlaceOrderAndServeProps> = ({
  onPlaceOrder,
  onServeNext,
  nextToServe,
  lastServedOrder,
  pendingUrgentCount,
  pendingNormalCount,
  preselectedDish,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [foodItem, setFoodItem] = useState(CANTEEN_MENU[0].name);
  const [customFoodItem, setCustomFoodItem] = useState('');
  const [customPrice, setCustomPrice] = useState('50');
  const [quantity, setQuantity] = useState<string>('1');
  const [orderType, setOrderType] = useState<OrderType>('Normal');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [lastPlacedBanner, setLastPlacedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedDish) {
      setFoodItem(preselectedDish.item.name);
      setErrors((prev) => ({ ...prev, foodItem: undefined }));
    }
  }, [preselectedDish]);

  const isCustomItem = foodItem === '__custom__';
  const activeDetails = isCustomItem
    ? { price: Math.max(1, Number(customPrice) || 50), image: getMenuDetails(customFoodItem).image }
    : getMenuDetails(foodItem);
  const parsedQty = Math.max(1, Number.isFinite(Number(quantity)) ? Math.floor(Number(quantity)) : 1);
  const estimatedTotal = activeDetails.price * parsedQty;

  const validate = (): boolean => {
    const nextErrors: FormErrors = {};
    const trimmedName = customerName.trim();
    const trimmedTable = tableNumber.trim();
    const resolvedFood = isCustomItem ? customFoodItem.trim() : foodItem.trim();
    const qtyNum = Number(quantity);
    const priceNum = Number(customPrice);

    if (!trimmedName) {
      nextErrors.customerName = 'Customer name is required.';
    } else if (trimmedName.length < 2) {
      nextErrors.customerName = 'Enter at least 2 characters for the customer name.';
    }

    if (!trimmedTable) {
      nextErrors.tableNumber = 'Table number is required.';
    } else if (!/^[A-Za-z0-9\s-]{1,16}$/.test(trimmedTable)) {
      nextErrors.tableNumber = 'Use 1–16 letters, numbers, spaces, or hyphens (e.g. T-04).';
    }

    if (!resolvedFood) {
      nextErrors.foodItem = 'Select or enter a food item.';
    }

    if (!Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > 20) {
      nextErrors.quantity = 'Quantity must be a whole number between 1 and 20.';
    }

    if (isCustomItem && (!Number.isFinite(priceNum) || priceNum < 5 || priceNum > 2000)) {
      nextErrors.customPrice = 'Enter a valid item price between ₹5 and ₹2000.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const resolvedFood = isCustomItem ? customFoodItem.trim() : foodItem.trim();
    const created = await onPlaceOrder({
      customerName,
      tableNumber,
      foodItem: resolvedFood,
      quantity: Number(quantity),
      unitPrice: isCustomItem ? Number(customPrice) : undefined,
      orderType,
      specialInstructions,
      source: 'counter',
    });

    if (!created) return;

    setLastPlacedBanner(
      `${created.id} queued for Table ${created.tableNumber} (${created.orderType}) — ${created.quantity}x ${created.foodItem} (${formatPrice(
        created.totalPrice
      )})`
    );
    setCustomerName('');
    setTableNumber('');
    setCustomFoodItem('');
    setQuantity('1');
    setSpecialInstructions('');
    setErrors({});
  };

  return (
    <section id="place-order" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left: Place Order Form (7 columns) */}
      <div className="lg:col-span-7 bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-xl font-bold text-emerald-950 dark:text-white">
                Manual Order Counter Form
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                Enter customer name and table number, select a dish with live pricing, and enqueue.
              </p>
            </div>
          </div>

          {lastPlacedBanner && (
            <div
              role="status"
              className="mb-5 flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-900 dark:text-emerald-200"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="font-medium truncate">{lastPlacedBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setLastPlacedBanner(null)}
                className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="customerName"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Customer Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="customerName"
                  type="text"
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (errors.customerName) setErrors((prev) => ({ ...prev, customerName: undefined }));
                  }}
                  placeholder="e.g. Aditi Kulkarni"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                    errors.customerName
                      ? 'border-red-500 dark:border-red-500'
                      : 'border-slate-300 dark:border-emerald-900'
                  }`}
                />
                {errors.customerName && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.customerName}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="tableNumber"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Table Number (T-01 – T-{TOTAL_TABLES}) <span className="text-red-600">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="tableNumber"
                    list="counter-table-options"
                    type="text"
                    value={tableNumber}
                    onChange={(e) => {
                      setTableNumber(e.target.value);
                      if (errors.tableNumber) setErrors((prev) => ({ ...prev, tableNumber: undefined }));
                    }}
                    placeholder="e.g. T-01 to T-50"
                    className={`flex-1 px-3.5 py-2.5 rounded-lg border text-sm font-mono bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                      errors.tableNumber
                        ? 'border-red-500 dark:border-red-500'
                        : 'border-slate-300 dark:border-emerald-900'
                    }`}
                  />
                  <datalist id="counter-table-options">
                    {TABLE_OPTIONS.map((tbl) => (
                      <option key={tbl} value={tbl} />
                    ))}
                  </datalist>
                  <select
                    aria-label="Pick table number from T-01 to T-50"
                    value={TABLE_OPTIONS.includes(tableNumber.trim().toUpperCase()) ? tableNumber.trim().toUpperCase() : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setTableNumber(e.target.value);
                        if (errors.tableNumber) setErrors((prev) => ({ ...prev, tableNumber: undefined }));
                      }
                    }}
                    className="w-28 px-2 py-2.5 rounded-lg border border-slate-300 dark:border-emerald-900 text-xs font-mono bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    <option value="">Table...</option>
                    {TABLE_OPTIONS.map((tbl) => (
                      <option key={tbl} value={tbl}>
                        {tbl}
                      </option>
                    ))}
                  </select>
                </div>
                {errors.tableNumber && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.tableNumber}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="foodItem"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Food Item <span className="text-red-600">*</span>
                </label>
                <select
                  id="foodItem"
                  value={foodItem}
                  onChange={(e) => {
                    setFoodItem(e.target.value);
                    if (errors.foodItem) setErrors((prev) => ({ ...prev, foodItem: undefined }));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {CANTEEN_MENU.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name} — {formatPrice(item.price)} (~{item.prepMinutes}m)
                    </option>
                  ))}
                  <option value="__custom__">Custom Menu Item...</option>
                </select>

                {isCustomItem && (
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={customFoodItem}
                      onChange={(e) => {
                        setCustomFoodItem(e.target.value);
                        if (errors.foodItem) setErrors((prev) => ({ ...prev, foodItem: undefined }));
                      }}
                      placeholder="Custom item name"
                      className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    <input
                      type="number"
                      min={5}
                      max={2000}
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      placeholder="Price ₹"
                      aria-label="Custom item price"
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-mono bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                )}

                {errors.foodItem && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.foodItem}</span>
                  </p>
                )}
                {errors.customPrice && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.customPrice}</span>
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="quantity"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Quantity <span className="text-red-600">*</span>
                </label>
                <input
                  id="quantity"
                  type="number"
                  min={1}
                  max={20}
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    if (errors.quantity) setErrors((prev) => ({ ...prev, quantity: undefined }));
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono tabular-nums bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                    errors.quantity
                      ? 'border-red-500 dark:border-red-500'
                      : 'border-slate-300 dark:border-emerald-900'
                  }`}
                />
                {errors.quantity && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.quantity}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Live Selected Item Preview with Image & Price */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/70">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={activeDetails.image}
                  alt={isCustomItem ? customFoodItem || 'Custom canteen dish' : foodItem}
                  referrerPolicy="no-referrer"
                  className="w-14 h-12 rounded-lg object-cover shrink-0 bg-slate-200 dark:bg-emerald-950"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {isCustomItem ? customFoodItem || 'Custom Menu Item' : foodItem}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Unit Price: {formatPrice(activeDetails.price)} × {parsedQty}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Order Total
                </span>
                <span className="text-lg font-bold font-mono text-orange-600 dark:text-orange-400 tabular-nums">
                  {formatPrice(estimatedTotal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Order Type <span className="text-red-600">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900">
                  <button
                    type="button"
                    onClick={() => setOrderType('Normal')}
                    className={`px-3 py-2 rounded-md text-sm font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      orderType === 'Normal'
                        ? 'bg-emerald-800 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>Normal (FIFO)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('Urgent')}
                    className={`px-3 py-2 rounded-md text-sm font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      orderType === 'Urgent'
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Urgent</span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="specialInstructions"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Special Instructions <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="specialInstructions"
                  type="text"
                  maxLength={80}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g. Less spicy, pack to go"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {orderType === 'Urgent'
                  ? 'Urgent orders enter the Priority Queue ahead of normal orders.'
                  : 'Normal orders enter both the Normal FIFO Queue and Circular Queue.'}
              </p>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-semibold text-sm transition-all inline-flex items-center gap-2 whitespace-nowrap shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#12201A]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Place Order · {formatPrice(estimatedTotal)}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Right: Serve Order Dispatch & Item Handover Card (5 columns) */}
      <div className="lg:col-span-5 bg-emerald-950 text-white rounded-xl p-6 flex flex-col justify-between border border-emerald-900 gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-white">Serve &amp; Hand Over Item</h2>
            <span className="text-xs font-mono tabular-nums text-emerald-200">
              {pendingUrgentCount} Urgent · {pendingNormalCount} Normal
            </span>
          </div>

          <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
            Checks urgent orders first in FIFO order, then serves normal FIFO orders and hands over the item with its image and price.
          </p>

          {/* Up Next to Serve with Dish Image & Price */}
          {nextToServe ? (
            <div className="rounded-xl bg-emerald-900/70 border border-emerald-800 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-emerald-200">Up Next to Serve</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold ${
                    nextToServe.orderType === 'Urgent'
                      ? 'bg-red-600 text-white'
                      : 'bg-emerald-700 text-emerald-50'
                  }`}
                >
                  {nextToServe.orderType === 'Urgent' && <Flame className="w-3 h-3" />}
                  {nextToServe.orderType}
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <img
                  src={nextToServe.itemImage}
                  alt={nextToServe.foodItem}
                  referrerPolicy="no-referrer"
                  className="w-20 h-16 rounded-lg object-cover shrink-0 border border-emerald-700 bg-emerald-950"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold font-mono text-orange-300 tabular-nums">
                      {nextToServe.id}
                    </span>
                    <span className="text-base font-bold font-mono text-white tabular-nums">
                      {formatPrice(nextToServe.totalPrice)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white truncate mt-0.5 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span className="truncate">
                      {nextToServe.foodItem} ×{nextToServe.quantity}
                    </span>
                  </p>
                  <p className="text-xs text-emerald-200/85 truncate mt-0.5">
                    {nextToServe.customerName} · Table {nextToServe.tableNumber}
                  </p>
                </div>
              </div>
              {nextToServe.specialInstructions && (
                <p className="mt-2 pt-2 border-t border-emerald-800/70 text-xs text-emerald-200/80 truncate">
                  Note: {nextToServe.specialInstructions}
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-emerald-900/40 border border-emerald-800/80 p-5 text-center">
              <p className="text-base font-semibold text-white">No Pending Orders</p>
              <p className="text-xs text-emerald-200/80 mt-1">
                Scan a dish above or place a new order to test serving.
              </p>
            </div>
          )}

          {/* Animated Last Served / Handed Over Tray Card */}
          {lastServedOrder && (
            <div
              key={lastServedOrder.id + (lastServedOrder.servedAt || '')}
              className="rounded-xl bg-white text-slate-900 p-3.5 border-2 border-orange-400 shadow-lg animate-serve-handover"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <PackageCheck className="w-4 h-4 text-orange-600" aria-hidden="true" />
                  <span>Item Handed Over</span>
                </span>
                <span className="font-mono text-xs font-bold text-orange-600 tabular-nums">
                  {lastServedOrder.id}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <img
                  src={lastServedOrder.itemImage}
                  alt={lastServedOrder.foodItem}
                  referrerPolicy="no-referrer"
                  className="w-16 h-14 rounded-lg object-cover shrink-0 border border-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {lastServedOrder.foodItem} ×{lastServedOrder.quantity}
                  </p>
                  <p className="text-xs text-slate-600 truncate">
                    To: {lastServedOrder.customerName} · Table {lastServedOrder.tableNumber}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-500 block">Price</span>
                  <span className="text-base font-extrabold font-mono text-emerald-900 tabular-nums">
                    {formatPrice(lastServedOrder.totalPrice)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onServeNext}
          className="w-full py-4 px-6 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-[0.99] text-white font-bold text-base transition-all flex items-center justify-center gap-2.5 shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300"
        >
          <BellRing className="w-5 h-5" aria-hidden="true" />
          <span>Serve Next Order</span>
        </button>
      </div>
    </section>
  );
};
