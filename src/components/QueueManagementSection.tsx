import React, { useState } from 'react';
import {
  ArrowUpRight,
  Eye,
  Flame,
  Layers,
  ListOrdered,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { formatPrice } from '../data/sampleOrders';
import { CircularQueueSnapshot, NormalQueueSnapshot } from '../dsa/dataStructures';
import { Order, QueueOperationEvent } from '../types/order';

interface QueueManagementSectionProps {
  normalQueueItems: Order[];
  normalQueueSnapshot: NormalQueueSnapshot<Order>;
  circularQueueItems: Order[];
  circularQueueSnapshot: CircularQueueSnapshot<Order>;
  priorityQueueItems: Order[];
  onOpenDishMenu: () => void;
  onDequeueNormal: () => Promise<Order | null>;
  onDequeueCircular: () => Promise<Order | null>;
  onRemoveHighestPriority: () => Promise<Order | null>;
  onLogPeek: (structure: QueueOperationEvent['structure'], summary: string, orderId?: string) => void;
}

export const QueueManagementSection: React.FC<QueueManagementSectionProps> = ({
  normalQueueItems,
  normalQueueSnapshot,
  circularQueueItems,
  circularQueueSnapshot,
  priorityQueueItems,
  onOpenDishMenu,
  onDequeueNormal,
  onDequeueCircular,
  onRemoveHighestPriority,
  onLogPeek,
}) => {
  const [normalPeeked, setNormalPeeked] = useState<string | null>(null);
  const [normalShowList, setNormalShowList] = useState<boolean>(true);

  const [circularInspect, setCircularInspect] = useState<string | null>(null);
  const [circularShowList, setCircularShowList] = useState<boolean>(true);

  const [priorityPeeked, setPriorityPeeked] = useState<string | null>(null);
  const [priorityShowList, setPriorityShowList] = useState<boolean>(true);

  const handlePeekNormal = () => {
    const first = normalQueueItems[0];
    if (!first) {
      setNormalPeeked('Normal Queue is empty.');
      onLogPeek('Normal Queue', 'Peeked Normal Queue: Empty (no pending normal orders)');
    } else {
      const msg = `FRONT: ${first.id} — ${first.customerName} (${first.foodItem} ×${first.quantity} · ${formatPrice(
        first.totalPrice
      )})`;
      setNormalPeeked(msg);
      onLogPeek('Normal Queue', `Peeked FRONT of Normal Queue -> ${first.id}`, first.id);
    }
  };

  const handleCircularFront = () => {
    const idx = circularQueueSnapshot.front;
    const item = idx !== -1 ? circularQueueSnapshot.buffer[idx] : null;
    if (!item) {
      setCircularInspect('Circular Queue is empty (FRONT = -1).');
      onLogPeek('Circular Queue', 'Inspected FRONT: Queue is empty (FRONT = -1)');
    } else {
      const msg = `FRONT [${idx}]: ${item.id} — ${item.foodItem} (${formatPrice(item.totalPrice)})`;
      setCircularInspect(msg);
      onLogPeek('Circular Queue', `Inspected FRONT [${idx}] -> ${item.id}`, item.id);
    }
  };

  const handleCircularRear = () => {
    const idx = circularQueueSnapshot.rear;
    const item = idx !== -1 ? circularQueueSnapshot.buffer[idx] : null;
    if (!item) {
      setCircularInspect('Circular Queue is empty (REAR = -1).');
      onLogPeek('Circular Queue', 'Inspected REAR: Queue is empty (REAR = -1)');
    } else {
      const msg = `REAR [${idx}]: ${item.id} — ${item.foodItem} (${formatPrice(item.totalPrice)})`;
      setCircularInspect(msg);
      onLogPeek('Circular Queue', `Inspected REAR [${idx}] -> ${item.id}`, item.id);
    }
  };

  const handlePeekPriority = () => {
    const top = priorityQueueItems[0];
    if (!top) {
      setPriorityPeeked('Priority Queue is empty.');
      onLogPeek('Priority Queue', 'Peeked Highest Priority: Queue is empty');
    } else {
      const msg = `Highest Priority: ${top.id} (${top.orderType}) — ${top.foodItem} (${formatPrice(
        top.totalPrice
      )})`;
      setPriorityPeeked(msg);
      onLogPeek('Priority Queue', `Peeked Highest Priority -> ${top.id} (${top.orderType})`, top.id);
    }
  };

  return (
    <section id="queues" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-emerald-950 dark:text-white">
            Queue Management Controls
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Execute live Enqueue, Dequeue, Peek, Front/Rear, and Priority operations with item previews and prices.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. Normal Queue (FIFO) */}
        <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <ListOrdered className="w-4 h-4" aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Normal Queue (FIFO)
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Size: {normalQueueItems.length}/{normalQueueSnapshot.capacity}
              </span>
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 rounded-lg px-3 py-2 mb-4 flex items-center justify-between">
              <span>FRONT: {normalQueueSnapshot.front}</span>
              <span>REAR: {normalQueueSnapshot.rear}</span>
              <span>Resizes: {normalQueueSnapshot.resizeCount}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={onOpenDishMenu}
                className="px-3 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Order via QR</span>
              </button>
              <button
                type="button"
                onClick={onDequeueNormal}
                className="px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Dequeue</span>
              </button>
              <button
                type="button"
                onClick={handlePeekNormal}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Peek</span>
              </button>
              <button
                type="button"
                onClick={() => setNormalShowList((v) => !v)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{normalShowList ? 'Hide Queue' : 'Display'}</span>
              </button>
            </div>

            {normalPeeked && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 font-medium">
                {normalPeeked}
              </div>
            )}
          </div>

          {normalShowList && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {normalQueueItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-emerald-900 rounded-lg">
                  No pending normal orders in FIFO queue.
                </p>
              ) : (
                normalQueueItems.map((order, idx) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 text-xs animate-tray-slide"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={order.itemImage}
                        alt={order.foodItem}
                        referrerPolicy="no-referrer"
                        className="w-10 h-9 rounded-md object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-emerald-900 dark:text-emerald-300 tabular-nums">
                            {order.id}
                          </span>
                          <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                            {order.customerName}
                          </span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 truncate">
                          {order.foodItem} ×{order.quantity} ·{' '}
                          <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
                            {formatPrice(order.totalPrice)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                      {idx === 0
                        ? 'FRONT'
                        : idx === normalQueueItems.length - 1
                        ? 'REAR'
                        : `#${idx + 1}`}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* 2. Circular Queue */}
        <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300 flex items-center justify-center shrink-0">
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Circular Queue
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Slots: {circularQueueSnapshot.count}/{circularQueueSnapshot.capacity}
              </span>
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 rounded-lg px-3 py-2 mb-4 flex items-center justify-between">
              <span>FRONT: {circularQueueSnapshot.front}</span>
              <span>REAR: {circularQueueSnapshot.rear}</span>
              <span>Wraps: {circularQueueSnapshot.wrapAroundCount}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              <button
                type="button"
                onClick={onOpenDishMenu}
                className="px-2.5 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                QR Order
              </button>
              <button
                type="button"
                onClick={onDequeueCircular}
                className="px-2.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Dequeue
              </button>
              <button
                type="button"
                onClick={handleCircularFront}
                className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Front
              </button>
              <button
                type="button"
                onClick={handleCircularRear}
                className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Rear
              </button>
              <button
                type="button"
                onClick={() => setCircularShowList((v) => !v)}
                className="col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {circularShowList ? 'Hide Display Queue' : 'Display Queue'}
              </button>
            </div>

            {circularInspect && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 text-xs text-orange-900 dark:text-orange-200 font-medium">
                {circularInspect}
              </div>
            )}
          </div>

          {circularShowList && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {circularQueueItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-emerald-900 rounded-lg">
                  Circular buffer is empty. Enqueue normal orders to observe wrap-around.
                </p>
              ) : (
                circularQueueItems.map((order, idx) => {
                  const physicalIndex =
                    (circularQueueSnapshot.front + idx) % circularQueueSnapshot.capacity;
                  return (
                    <div
                      key={order.id}
                      className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 text-xs animate-tray-slide"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={order.itemImage}
                          alt={order.foodItem}
                          referrerPolicy="no-referrer"
                          className="w-10 h-9 rounded-md object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-orange-700 dark:text-orange-300 tabular-nums">
                              [{physicalIndex}]
                            </span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-white">
                              {order.id}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 truncate">
                              {order.customerName}
                            </span>
                          </div>
                          <p className="text-slate-500 dark:text-slate-400 truncate">
                            {order.foodItem} ×{order.quantity} ·{' '}
                            <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
                              {formatPrice(order.totalPrice)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                        {physicalIndex === circularQueueSnapshot.front &&
                        physicalIndex === circularQueueSnapshot.rear
                          ? 'F / R'
                          : physicalIndex === circularQueueSnapshot.front
                          ? 'FRONT'
                          : physicalIndex === circularQueueSnapshot.rear
                          ? 'REAR'
                          : 'SLOT'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* 3. Priority Queue */}
        <div className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Priority Queue
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Active: {priorityQueueItems.length}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 rounded-lg px-3 py-2 mb-4 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Live source: Customer QR Orders
              </span>
              <span className="font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                Urgent first
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={onOpenDishMenu}
                className="px-3 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Order via QR</span>
              </button>
              <button
                type="button"
                onClick={onRemoveHighestPriority}
                className="px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Remove Highest
              </button>
              <button
                type="button"
                onClick={handlePeekPriority}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Peek Highest
              </button>
              <button
                type="button"
                onClick={() => setPriorityShowList((v) => !v)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-emerald-800 hover:bg-slate-50 dark:hover:bg-emerald-950 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {priorityShowList ? 'Hide Queue' : 'Display Priority'}
              </button>
            </div>

            {priorityPeeked && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200 font-medium">
                {priorityPeeked}
              </div>
            )}
          </div>

          {priorityShowList && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {priorityQueueItems.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-emerald-900 rounded-lg">
                  Priority Queue is empty.
                </p>
              ) : (
                priorityQueueItems.map((order, idx) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900/60 text-xs animate-tray-slide"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={order.itemImage}
                        alt={order.foodItem}
                        referrerPolicy="no-referrer"
                        className="w-10 h-9 rounded-md object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            #{idx + 1}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {order.id}
                          </span>
                          <span className="text-slate-700 dark:text-slate-300 truncate">
                            {order.customerName}
                          </span>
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
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                        order.orderType === 'Urgent'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-800'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      {order.orderType}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
