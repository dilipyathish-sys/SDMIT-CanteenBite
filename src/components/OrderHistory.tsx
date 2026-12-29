import React, { useState } from 'react';
import { Flame, History, Trash2 } from 'lucide-react';
import { formatPrice } from '../data/sampleOrders';
import { Order } from '../types/order';
import { ConfirmModal } from './ConfirmModal';

interface OrderHistoryProps {
  completedOrders: Order[];
  onClearHistory: () => void;
}

export const OrderHistory: React.FC<OrderHistoryProps> = ({
  completedOrders,
  onClearHistory,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const formatServedTime = (iso: string | null): string => {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <section
      id="history"
      className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <History className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-emerald-950 dark:text-white">
              Completed Order History
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Chronological log of all served canteen items, prices, and handover times.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={completedOrders.length === 0}
          onClick={() => setConfirmOpen(true)}
          className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            completedOrders.length === 0
              ? 'bg-slate-100 dark:bg-emerald-950/60 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              : 'border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Clear History</span>
        </button>
      </div>

      {completedOrders.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 dark:border-emerald-900 rounded-xl">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            No completed orders yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Served orders will appear here with their dish image, price, and completion timestamp.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-emerald-900 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3">Completed Order ID</th>
                <th className="py-3 px-3">Customer Name</th>
                <th className="py-3 px-3">Food Item</th>
                <th className="py-3 px-3 text-right">Price</th>
                <th className="py-3 px-3">Order Type</th>
                <th className="py-3 px-3 text-right">Served Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-emerald-950 text-sm">
              {completedOrders.map((order) => (
                <tr
                  key={order.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-[#0E1A15] transition-colors"
                >
                  <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {order.id}
                  </td>
                  <td className="py-3 px-3">
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {order.customerName}
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 ml-2">
                      Table {order.tableNumber}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={order.itemImage}
                        alt={order.foodItem}
                        referrerPolicy="no-referrer"
                        className="w-9 h-8 rounded-md object-cover shrink-0 bg-slate-200 dark:bg-emerald-950"
                      />
                      <span className="text-slate-700 dark:text-slate-200 font-medium">
                        {order.foodItem}{' '}
                        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          ×{order.quantity}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatPrice(order.totalPrice)}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold ${
                        order.orderType === 'Urgent'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-800'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      {order.orderType === 'Urgent' && <Flame className="w-3 h-3" aria-hidden="true" />}
                      <span>{order.orderType}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {formatServedTime(order.servedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmOpen}
        title="Clear Completed Order History?"
        description={`This will permanently remove ${completedOrders.length} completed order record${
          completedOrders.length === 1 ? '' : 's'
        } from history. Active pending orders in your queues will remain untouched.`}
        confirmLabel="Yes, Clear History"
        onConfirm={() => {
          onClearHistory();
          setConfirmOpen(false);
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
};
