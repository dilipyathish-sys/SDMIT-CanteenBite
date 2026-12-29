import React, { useState } from 'react';
import { ArrowRight, Flame, Layers, PackageCheck, QrCode, RefreshCw } from 'lucide-react';
import { formatPrice } from '../data/sampleOrders';
import {
  CircularQueueSnapshot,
  DynamicArraySnapshot,
  NormalQueueSnapshot,
} from '../dsa/dataStructures';
import { Order, QueueOperationEvent } from '../types/order';

interface DataStructureVisualizerProps {
  dynamicArraySnapshot: DynamicArraySnapshot<Order>;
  normalQueueSnapshot: NormalQueueSnapshot<Order>;
  circularQueueSnapshot: CircularQueueSnapshot<Order>;
  priorityQueueItems: Order[];
  lastServedOrder: Order | null;
  operationLog: QueueOperationEvent[];
  lastHighlight: {
    structure: string;
    orderId?: string;
    action: string;
    timestamp: number;
  } | null;
  onOpenDishMenu: () => void;
  onDequeueCircular: () => Promise<Order | null>;
  onServeNext: () => Promise<Order | null>;
}

type VisualTab = 'all' | 'dynamic-array' | 'normal-queue' | 'circular-queue' | 'priority-queue';

export const DataStructureVisualizer: React.FC<DataStructureVisualizerProps> = ({
  dynamicArraySnapshot,
  normalQueueSnapshot,
  circularQueueSnapshot,
  priorityQueueItems,
  lastServedOrder,
  operationLog,
  lastHighlight,
  onOpenDishMenu,
  onDequeueCircular,
  onServeNext,
}) => {
  const [activeTab, setActiveTab] = useState<VisualTab>('all');

  const tabs: { id: VisualTab; label: string }[] = [
    { id: 'all', label: 'All Structures' },
    { id: 'dynamic-array', label: 'Dynamic Array' },
    { id: 'normal-queue', label: 'Normal Queue' },
    { id: 'circular-queue', label: 'Circular Queue' },
    { id: 'priority-queue', label: 'Priority Queue' },
  ];

  const showDynamic = activeTab === 'all' || activeTab === 'dynamic-array';
  const showNormal = activeTab === 'all' || activeTab === 'normal-queue';
  const showCircular = activeTab === 'all' || activeTab === 'circular-queue';
  const showPriority = activeTab === 'all' || activeTab === 'priority-queue';

  // Circular Queue SVG ring geometry scaled cleanly for 30+ slots
  const cqCap = circularQueueSnapshot.capacity;
  const svgSize = cqCap > 12 ? 420 : 310;
  const center = svgSize / 2;
  const radius = cqCap > 12 ? 172 : 108;

  return (
    <section id="visualizer" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-emerald-950 dark:text-white">
            Canteen Item &amp; Data Structure Visualizations
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Watch live canteen dishes with their images and prices animate across Dynamic Array, FIFO Queue, Circular Queue, and Priority Queue slots.
          </p>
        </div>

        {/* Segmented Filter Control */}
        <div
          role="tablist"
          aria-label="Data Structure Visualization Views"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0F1B16] border border-slate-200 dark:border-emerald-900"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={activeTab === t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-emerald-900 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Canteen Tray Conveyor Strip (Visualizes Priority Dispatch -> Item Handover) */}
      <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Live Canteen Serving Conveyor
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pending trays ordered by serving priority glide left toward counter handover.
            </p>
          </div>
          <button
            type="button"
            onClick={onServeNext}
            className="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Serve Next Tray
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Active Trays */}
          <div className="lg:col-span-8 flex items-center gap-3 overflow-x-auto pb-2">
            {priorityQueueItems.length === 0 ? (
              <div className="w-full py-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-emerald-900 rounded-xl">
                Conveyor belt is clear — scan or place an order to add food trays.
              </div>
            ) : (
              priorityQueueItems.map((order, idx) => (
                <div
                  key={order.id}
                  className={`min-w-[168px] shrink-0 rounded-xl border p-2.5 animate-tray-slide transition-all ${
                    idx === 0
                      ? 'bg-orange-50/90 dark:bg-orange-950/50 border-orange-500 shadow-xs'
                      : 'bg-slate-50 dark:bg-[#0B1310] border-slate-200 dark:border-emerald-900/70'
                  }`}
                >
                  <div className="relative rounded-lg overflow-hidden aspect-[4/3] mb-2 bg-slate-200 dark:bg-emerald-950">
                    <img
                      src={order.itemImage}
                      alt={order.foodItem}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        order.orderType === 'Urgent'
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-900 text-white'
                      }`}
                    >
                      {order.orderType}
                    </span>
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[11px] font-bold tabular-nums">
                      {formatPrice(order.totalPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-900 dark:text-white">
                    <span>{order.id}</span>
                    <span className="text-orange-600 dark:text-orange-400">
                      {idx === 0 ? 'NEXT' : `#${idx + 1}`}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                    {order.foodItem} ×{order.quantity}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {order.customerName}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Counter Handover Slot */}
          <div className="lg:col-span-4 rounded-xl bg-emerald-950 text-white border border-emerald-900 p-3.5 flex flex-col justify-center">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-orange-300 inline-flex items-center gap-1.5">
                <PackageCheck className="w-4 h-4" />
                <span>Counter Handover</span>
              </span>
              {lastServedOrder && (
                <span className="font-mono text-xs font-bold text-emerald-300">
                  {lastServedOrder.id}
                </span>
              )}
            </div>

            {lastServedOrder ? (
              <div
                key={lastServedOrder.id + (lastServedOrder.servedAt || '')}
                className="flex items-center gap-3 animate-serve-handover"
              >
                <img
                  src={lastServedOrder.itemImage}
                  alt={lastServedOrder.foodItem}
                  referrerPolicy="no-referrer"
                  className="w-16 h-14 rounded-lg object-cover shrink-0 border border-emerald-700"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">
                    {lastServedOrder.foodItem} ×{lastServedOrder.quantity}
                  </p>
                  <p className="text-xs text-emerald-200 truncate">
                    Given to {lastServedOrder.customerName}
                  </p>
                  <p className="text-sm font-mono font-extrabold text-orange-300 tabular-nums mt-0.5">
                    Price: {formatPrice(lastServedOrder.totalPrice)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-emerald-200/80 py-3">
                Click &ldquo;Serve Next Tray&rdquo; to animate handing over the dish with its image and price.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* 1. Dynamic Array Visualization */}
        {showDynamic && (
          <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Dynamic Array (Master Order Buffer)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Doubles capacity automatically when length reaches capacity (O(1) amortized push).
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                Len: {dynamicArraySnapshot.length} / Cap: {dynamicArraySnapshot.capacity} · Resizes:{' '}
                {dynamicArraySnapshot.resizeCount}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-80 overflow-y-auto pr-1">
              {dynamicArraySnapshot.buffer.map((slot, idx) => {
                const isHighlighted =
                  slot && lastHighlight?.orderId === slot.id && lastHighlight.action === 'ENQUEUE';
                return (
                  <div
                    key={idx}
                    title={
                      slot
                        ? `${slot.id} · ${slot.foodItem} ×${slot.quantity} · Table ${slot.tableNumber} · ${formatPrice(slot.totalPrice)}`
                        : `Slot [${idx}] empty`
                    }
                    className={`rounded-lg border p-2 transition-all ${
                      slot
                        ? isHighlighted
                          ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-500 animate-tray-slide'
                          : 'bg-slate-50 dark:bg-[#0B1310] border-slate-200 dark:border-emerald-900/70'
                        : 'bg-slate-50/40 dark:bg-[#0B1310]/40 border-dashed border-slate-200 dark:border-emerald-950'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-1">
                      <span className="text-slate-500 dark:text-slate-400">[{idx}]</span>
                      {slot ? (
                        <span
                          className={`font-semibold ${
                            slot.status === 'Completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-orange-600 dark:text-orange-400'
                          }`}
                        >
                          {slot.status === 'Completed' ? 'Done' : 'Pend'}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-600">free</span>
                      )}
                    </div>
                    {slot ? (
                      <div className="flex items-center gap-1.5">
                        <img
                          src={slot.itemImage}
                          alt={slot.foodItem}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono font-bold text-slate-900 dark:text-white truncate">
                            {slot.id.replace('ORD-', '#')}
                          </div>
                          <div className="text-[10px] font-mono font-semibold text-orange-600 dark:text-orange-400 tabular-nums">
                            {formatPrice(slot.totalPrice)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] font-mono text-slate-400 dark:text-slate-600 py-1">
                        null
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. Normal Queue (FIFO) Visualization */}
        {showNormal && (
          <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Normal Queue (Dynamic Array FIFO)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Dequeue advances FRONT; Enqueue advances REAR and compacts/resizes when needed.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                FRONT={normalQueueSnapshot.front} · REAR={normalQueueSnapshot.rear}
              </div>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto pb-2">
              {normalQueueSnapshot.buffer.map((slot, idx) => {
                const isFront = idx === normalQueueSnapshot.front;
                const isRear = idx === normalQueueSnapshot.rear;
                return (
                  <div
                    key={idx}
                    className={`min-w-[132px] shrink-0 rounded-lg border p-2.5 transition-all ${
                      slot
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 animate-tray-slide'
                        : 'bg-slate-50/50 dark:bg-[#0B1310]/50 border-dashed border-slate-200 dark:border-emerald-950'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums mb-1.5">
                      <span className="text-slate-500 dark:text-slate-400">[{idx}]</span>
                      <div className="flex items-center gap-1">
                        {isFront && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-900 text-white text-[10px] font-bold">
                            FRONT
                          </span>
                        )}
                        {isRear && (
                          <span className="px-1.5 py-0.5 rounded bg-orange-600 text-white text-[10px] font-bold">
                            REAR
                          </span>
                        )}
                      </div>
                    </div>
                    {slot ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={slot.itemImage}
                          alt={slot.foodItem}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate">
                            {slot.id}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {formatPrice(slot.totalPrice)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs font-mono text-slate-400 dark:text-slate-600 py-2">
                        empty
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-emerald-900/50 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span>Dequeue from FRONT</span>
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Enqueue at REAR</span>
              </span>
              <span className="font-mono tabular-nums">
                Count: {normalQueueSnapshot.count} / Cap: {normalQueueSnapshot.capacity}
              </span>
            </div>
          </div>
        )}

        {/* 3. Circular Queue Visualization (Ring + Backing Array) */}
        {showCircular && (
          <div className="xl:col-span-2 bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>Circular Queue (Canteen Tray Ring &amp; Dynamic Resize)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Reuses freed slots via <code className="font-mono">(index + 1) % {cqCap}</code>; automatically doubles capacity and unwraps elements when full.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenDishMenu}
                  className="px-3 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Order via Dish QR</span>
                </button>
                <button
                  type="button"
                  onClick={onDequeueCircular}
                  className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Dequeue Front
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* SVG Circular Ring with Food Thumbnails */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center">
                <svg
                  viewBox={`0 0 ${svgSize} ${svgSize}`}
                  className="w-full max-w-[380px] h-auto"
                  role="img"
                  aria-label="Circular Queue Ring Diagram"
                >
                  <defs>
                    {circularQueueSnapshot.buffer.map((slot, idx) =>
                      slot ? (
                        <clipPath key={`clip-${idx}`} id={`cq-clip-${idx}`}>
                          <circle
                            cx={center + radius * Math.cos((idx / cqCap) * 2 * Math.PI - Math.PI / 2)}
                            cy={center + radius * Math.sin((idx / cqCap) * 2 * Math.PI - Math.PI / 2)}
                            r={cqCap > 16 ? 11 : cqCap > 8 ? 16 : 22}
                          />
                        </clipPath>
                      ) : null
                    )}
                  </defs>

                  <circle
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    className="stroke-slate-200 dark:stroke-emerald-900"
                    strokeWidth="2"
                    strokeDasharray="5 5"
                  />

                  <text
                    x={center}
                    y={center - 14}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[12px] font-mono"
                  >
                    CAP {cqCap} · COUNT {circularQueueSnapshot.count}
                  </text>
                  <text
                    x={center}
                    y={center + 6}
                    textAnchor="middle"
                    className="fill-emerald-900 dark:fill-emerald-300 text-sm font-bold font-mono"
                  >
                    F={circularQueueSnapshot.front} | R={circularQueueSnapshot.rear}
                  </text>
                  <text
                    x={center}
                    y={center + 24}
                    textAnchor="middle"
                    className="fill-orange-600 dark:fill-orange-400 text-[12px] font-mono"
                  >
                    Wraps: {circularQueueSnapshot.wrapAroundCount}
                  </text>

                  {circularQueueSnapshot.buffer.map((slot, idx) => {
                    const angle = (idx / cqCap) * 2 * Math.PI - Math.PI / 2;
                    const x = center + radius * Math.cos(angle);
                    const y = center + radius * Math.sin(angle);
                    const isFront = idx === circularQueueSnapshot.front;
                    const isRear = idx === circularQueueSnapshot.rear;
                    const nodeR = cqCap > 16 ? 13 : cqCap > 8 ? 19 : 25;
                    const imgR = nodeR - 2;

                    return (
                      <g key={idx}>
                        <title>
                          {slot
                            ? `Slot [${idx}]: ${slot.id} — ${slot.foodItem} ×${slot.quantity} (Table ${slot.tableNumber}) ${formatPrice(slot.totalPrice)}`
                            : `Slot [${idx}]: empty`}
                        </title>
                        <circle
                          cx={x}
                          cy={y}
                          r={nodeR}
                          className={
                            slot
                              ? isFront
                                ? 'fill-emerald-900 stroke-emerald-500'
                                : isRear
                                ? 'fill-orange-600 stroke-orange-400'
                                : 'fill-emerald-700 dark:fill-emerald-800 stroke-emerald-500'
                              : 'fill-white dark:fill-[#0B1310] stroke-slate-300 dark:stroke-emerald-800'
                          }
                          strokeWidth={slot ? '2.5' : '1.5'}
                        />
                        {slot ? (
                          <>
                            <image
                              href={slot.itemImage}
                              x={x - imgR}
                              y={y - imgR}
                              width={imgR * 2}
                              height={imgR * 2}
                              preserveAspectRatio="xMidYMid slice"
                              clipPath={`url(#cq-clip-${idx})`}
                            />
                            {(isFront || isRear || cqCap <= 12) && (
                              <>
                                <rect
                                  x={x - 12}
                                  y={y + nodeR - 6}
                                  width={24}
                                  height={11}
                                  rx={3}
                                  className={
                                    isFront
                                      ? 'fill-emerald-900'
                                      : isRear
                                      ? 'fill-orange-600'
                                      : 'fill-slate-900'
                                  }
                                />
                                <text
                                  x={x}
                                  y={y + nodeR + 2}
                                  textAnchor="middle"
                                  className="fill-white text-[8px] font-mono font-bold"
                                >
                                  {isFront && isRear
                                    ? `FR`
                                    : isFront
                                    ? `F${idx}`
                                    : isRear
                                    ? `R${idx}`
                                    : `${idx}`}
                                </text>
                              </>
                            )}
                          </>
                        ) : (
                          <text
                            x={x}
                            y={y + 3}
                            textAnchor="middle"
                            className="text-[9px] font-mono font-semibold fill-slate-500 dark:fill-slate-400"
                          >
                            {idx}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                <div className="flex items-center gap-4 text-xs mt-1 text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-emerald-900 inline-block" />
                    <span>FRONT</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-orange-600 inline-block" />
                    <span>REAR</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full border border-slate-400 inline-block" />
                    <span>Empty Slot</span>
                  </span>
                </div>
              </div>

              {/* Linear Backing Array View with Food Thumbnails & Prices */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  <span>Backing Dynamic Array Memory</span>
                  <span>
                    Resizes: {circularQueueSnapshot.resizeCount} · Wrap-Arounds:{' '}
                    {circularQueueSnapshot.wrapAroundCount}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-80 overflow-y-auto pr-1">
                  {circularQueueSnapshot.buffer.map((slot, idx) => {
                    const isFront = idx === circularQueueSnapshot.front;
                    const isRear = idx === circularQueueSnapshot.rear;
                    return (
                      <div
                        key={idx}
                        title={
                          slot
                            ? `${slot.id} · ${slot.foodItem} ×${slot.quantity} · Table ${slot.tableNumber} · ${formatPrice(slot.totalPrice)}`
                            : `Slot [${idx}] available`
                        }
                        className={`rounded-lg border p-2 transition-all ${
                          slot
                            ? isFront && isRear
                              ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-500 animate-tray-slide'
                              : isFront
                              ? 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-700 animate-tray-slide'
                              : isRear
                              ? 'bg-orange-50 dark:bg-orange-950/50 border-orange-500 animate-tray-slide'
                              : 'bg-slate-50 dark:bg-[#0B1310] border-slate-200 dark:border-emerald-900 animate-tray-slide'
                            : 'bg-slate-50/40 dark:bg-[#0B1310]/40 border-dashed border-slate-200 dark:border-emerald-950'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums mb-1">
                          <span className="text-slate-500 dark:text-slate-400">[{idx}]</span>
                          <div className="flex items-center gap-0.5">
                            {isFront && (
                              <span className="px-1 py-0.5 rounded bg-emerald-900 text-white text-[9px] font-bold">
                                F
                              </span>
                            )}
                            {isRear && (
                              <span className="px-1 py-0.5 rounded bg-orange-600 text-white text-[9px] font-bold">
                                R
                              </span>
                            )}
                          </div>
                        </div>
                        {slot ? (
                          <div className="flex items-center gap-1.5">
                            <img
                              src={slot.itemImage}
                              alt={slot.foodItem}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono font-bold text-slate-900 dark:text-white truncate">
                                {slot.id.replace('ORD-', '#')}
                              </div>
                              <div className="text-[10px] font-mono font-semibold text-orange-600 dark:text-orange-400 tabular-nums">
                                {formatPrice(slot.totalPrice)}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] font-mono text-slate-400 dark:text-slate-600 py-1">
                            free
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. Priority Queue Visualization */}
        {showPriority && (
          <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-red-600 dark:text-red-400" />
                  <span>Priority Queue (Serving Order)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Urgent orders (Priority 1) are positioned ahead of Normal orders (Priority 2), preserving FIFO within each tier.
                </p>
              </div>
              <button
                type="button"
                onClick={onServeNext}
                className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Serve Highest
              </button>
            </div>

            {priorityQueueItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-emerald-900 rounded-lg">
                No pending orders in Priority Queue.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {priorityQueueItems.map((order, idx) => (
                  <div
                    key={order.id}
                    className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs animate-tray-slide ${
                      idx === 0
                        ? 'bg-orange-50/70 dark:bg-orange-950/40 border-orange-400 dark:border-orange-700'
                        : 'bg-slate-50 dark:bg-[#0B1310] border-slate-200 dark:border-emerald-900/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-slate-200 dark:bg-emerald-950 text-slate-800 dark:text-slate-200 font-mono font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <img
                        src={order.itemImage}
                        alt={order.foodItem}
                        referrerPolicy="no-referrer"
                        className="w-10 h-9 rounded-md object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {order.id}
                          </span>
                          <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                            {order.customerName}
                          </span>
                          {idx === 0 && (
                            <span className="text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                              Next Out
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 truncate">
                          {order.foodItem} ×{order.quantity} ·{' '}
                          <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
                            {formatPrice(order.totalPrice)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                        order.orderType === 'Urgent'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-800'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      {order.orderType}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. Live Algorithm Execution Trace */}
        <div
          className={`${
            activeTab === 'all' ? '' : 'xl:col-span-2'
          } bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Algorithm Operation Trace
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Step-by-step log of real Enqueue, Dequeue, Wrap-Around, Resize, and Priority operations.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {operationLog.length} events
            </span>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1 font-mono text-xs">
            {operationLog.length === 0 ? (
              <p className="text-xs font-sans text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-emerald-900 rounded-lg">
                No operations yet — customer QR orders will appear here live across all queues.
              </p>
            ) : (
              operationLog.map((ev) => (
                <div
                  key={ev.id}
                  className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-0.5">
                      <span className="font-semibold text-emerald-900 dark:text-emerald-300">
                        {ev.structure}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span
                        className={`font-semibold ${
                          ev.operation === 'WRAP_AROUND' || ev.operation === 'RESIZE'
                            ? 'text-orange-600 dark:text-orange-400'
                            : ev.operation === 'PRIORITY_SERVE' || ev.operation === 'PRIORITY_INSERT'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {ev.operation}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-snug">{ev.summary}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    {ev.timestamp}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
