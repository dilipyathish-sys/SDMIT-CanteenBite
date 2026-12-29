import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Flame, Search, X } from 'lucide-react';
import { formatPrice } from '../data/sampleOrders';
import { Order } from '../types/order';

interface OrdersTableProps {
  orders: Order[];
  onServeOrder: (orderId: string) => Promise<boolean>;
}

type OrderFilter = 'all' | 'normal' | 'urgent' | 'completed';

export const OrdersTable: React.FC<OrdersTableProps> = ({ orders, onServeOrder }) => {
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter === 'normal' && order.orderType !== 'Normal') return false;
      if (filter === 'urgent' && order.orderType !== 'Urgent') return false;
      if (filter === 'completed' && order.status !== 'Completed') return false;

      if (q) {
        const matchesId = order.id.toLowerCase().includes(q);
        const matchesName = order.customerName.toLowerCase().includes(q);
        const matchesTable = order.tableNumber.toLowerCase().includes(q);
        return matchesId || matchesName || matchesTable;
      }
      return true;
    });
  }, [orders, filter, searchQuery]);

  const filterButtons: { id: OrderFilter; label: string }[] = [
    { id: 'all', label: 'All Orders' },
    { id: 'normal', label: 'Normal Orders' },
    { id: 'urgent', label: 'Urgent Orders' },
    { id: 'completed', label: 'Completed Orders' },
  ];

  return (
    <section
      id="orders-table"
      className="bg-white dark:bg-[#12201A] border border-slate-200 dark:border-emerald-900/70 rounded-xl p-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-bold text-emerald-950 dark:text-white">
            All Canteen Orders
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Backed by the master Dynamic Array. Filter by type/status or search by Order ID or Customer Name.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Order ID, Name, or Table..."
              aria-label="Search orders by Order ID, Customer Name, or Table Number"
              className="w-full sm:w-64 pl-9 pr-8 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm bg-white dark:bg-[#0B1310] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter Orders"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1310] border border-slate-200 dark:border-emerald-900"
          >
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                role="tab"
                aria-selected={filter === btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === btn.id
                    ? 'bg-emerald-900 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[840px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-emerald-900 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-3">Order ID</th>
              <th className="py-3 px-3">Customer Name</th>
              <th className="py-3 px-3">Food Item</th>
              <th className="py-3 px-3 text-right">Quantity</th>
              <th className="py-3 px-3 text-right">Price</th>
              <th className="py-3 px-3">Order Type</th>
              <th className="py-3 px-3">Order Status</th>
              <th className="py-3 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-emerald-950 text-sm">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                  {orders.length === 0
                    ? 'No orders yet — scan the Dish Menu QR code to receive live customer orders across all queues.'
                    : 'No orders match your current filter or search query.'}
                </td>
              </tr>
            ) : (
              filteredOrders.map((order) => (
                <tr
                  key={order.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-[#0E1A15] transition-colors"
                >
                  <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {order.id}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {order.customerName}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      Table {order.tableNumber}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={order.itemImage}
                        alt={order.foodItem}
                        referrerPolicy="no-referrer"
                        className="w-10 h-9 rounded-md object-cover shrink-0 bg-slate-200 dark:bg-emerald-950"
                      />
                      <div className="min-w-0">
                        <div className="text-slate-800 dark:text-slate-200 font-medium">
                          {order.foodItem}
                        </div>
                        {order.specialInstructions && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                            {order.specialInstructions}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {order.quantity}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatPrice(order.totalPrice)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatPrice(order.unitPrice)} ea
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold ${
                        order.orderType === 'Urgent'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-800'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      }`}
                    >
                      {order.orderType === 'Urgent' && <Flame className="w-3 h-3" aria-hidden="true" />}
                      <span>{order.orderType}</span>
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {order.status === 'Completed' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Completed</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 dark:text-orange-400">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pending</span>
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {order.status === 'Pending' ? (
                      <button
                        type="button"
                        onClick={() => onServeOrder(order.id)}
                        className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors"
                      >
                        Serve Order
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        Served
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
