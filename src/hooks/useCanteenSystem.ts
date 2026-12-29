import { useCallback, useEffect, useRef, useState } from 'react';
import { ARRAY_CAPACITY, formatPrice, getMenuDetails } from '../data/sampleOrders';
import {
  CircularQueue,
  CircularQueueSnapshot,
  DynamicArray,
  DynamicArraySnapshot,
  NormalQueue,
  NormalQueueSnapshot,
  PriorityQueue,
  PriorityQueueSnapshot,
} from '../dsa/dataStructures';
import {
  Order,
  OrderType,
  QueueOperationEvent,
  ToastNotification,
} from '../types/order';
import {
  LOCAL_STORAGE_KEY,
  LocalSyncMessage,
  SYNC_CHANNEL_NAME,
  localCanteenStore,
} from '../utils/localCanteenStore';
import {
  PeerHostStatus,
  getKitchenIdFromUrl,
  getOrCreateKitchenId,
  sendOrderToKitchen,
  startKitchenHost,
} from '../utils/peerSync';

const THEME_STORAGE_KEY = 'canteen_theme_v1';

interface ServerStatePayload {
  dynamicArray: DynamicArraySnapshot<Order>;
  normalQueue: NormalQueueSnapshot<Order>;
  circularQueue: CircularQueueSnapshot<Order>;
  priorityQueue: PriorityQueueSnapshot<Order>;
  nextOrderNumber: number;
  nextSequence: number;
  operationLog: QueueOperationEvent[];
  lastServedOrder: Order | null;
  lastHighlight: {
    structure: string;
    orderId?: string;
    action: string;
    timestamp: number;
  } | null;
  version: number;
}

export interface PlaceOrderInput {
  customerName: string;
  tableNumber: string;
  foodItem: string;
  quantity: number;
  unitPrice?: number;
  orderType: OrderType;
  specialInstructions: string;
  source?: 'mobile-qr' | 'scanner' | 'counter';
  clientRequestId?: string;
}

interface SystemEngines {
  dynamicArray: DynamicArray<Order>;
  normalQueue: NormalQueue<Order>;
  circularQueue: CircularQueue<Order>;
  priorityQueue: PriorityQueue<Order>;
  nextOrderNumber: number;
  nextSequence: number;
  operationLog: QueueOperationEvent[];
  version: number;
}

function buildEmptyEngines(): SystemEngines {
  return {
    dynamicArray: new DynamicArray<Order>(ARRAY_CAPACITY),
    normalQueue: new NormalQueue<Order>(ARRAY_CAPACITY),
    circularQueue: new CircularQueue<Order>(ARRAY_CAPACITY),
    priorityQueue: new PriorityQueue<Order>(ARRAY_CAPACITY),
    nextOrderNumber: 1001,
    nextSequence: 1,
    operationLog: [],
    version: 0,
  };
}

function enrichOrder(order: Order & { studentId?: string }): Order {
  const details = getMenuDetails(order.foodItem);
  const unitPrice = typeof order.unitPrice === 'number' && order.unitPrice > 0 ? order.unitPrice : details.price;
  const tableNumber = order.tableNumber || order.studentId || 'T-01';
  return {
    ...order,
    tableNumber,
    unitPrice,
    totalPrice:
      typeof order.totalPrice === 'number' && order.totalPrice > 0
        ? order.totalPrice
        : unitPrice * order.quantity,
    itemImage: details.image,
  };
}

function enrichSnapshot<T extends { buffer: (Order | null)[] }>(snap: T): T {
  return {
    ...snap,
    buffer: snap.buffer.map((item) => (item ? enrichOrder(item) : null)),
  };
}

function hydrateFromServer(payload: ServerStatePayload): SystemEngines {
  return {
    dynamicArray: DynamicArray.fromSnapshot<Order>(enrichSnapshot(payload.dynamicArray)),
    normalQueue: NormalQueue.fromSnapshot<Order>(enrichSnapshot(payload.normalQueue)),
    circularQueue: CircularQueue.fromSnapshot<Order>(enrichSnapshot(payload.circularQueue)),
    priorityQueue: PriorityQueue.fromSnapshot<Order>(enrichSnapshot(payload.priorityQueue)),
    nextOrderNumber: payload.nextOrderNumber || 1001,
    nextSequence: payload.nextSequence || 1,
    operationLog: Array.isArray(payload.operationLog) ? payload.operationLog : [],
    version: typeof payload.version === 'number' ? payload.version : 0,
  };
}

async function fetchJsonOrNull<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null; unreachable: boolean }> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, status: res.status, data: null, unreachable: true };
    }
    const data = (await res.json()) as T;
    return { ok: res.ok, status: res.status, data, unreachable: false };
  } catch {
    return { ok: false, status: 0, data: null, unreachable: true };
  }
}

export function useCanteenSystem() {
  const [engines, setEngines] = useState<SystemEngines>(() => buildEmptyEngines());
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [lastServedOrder, setLastServedOrder] = useState<Order | null>(null);
  const [lastHighlight, setLastHighlight] = useState<ServerStatePayload['lastHighlight']>(null);
  const [syncMode, setSyncMode] = useState<'server' | 'local'>('server');
  const [kitchenId] = useState<string>(() => getOrCreateKitchenId());
  const [peerStatus, setPeerStatus] = useState<PeerHostStatus>('idle');

  const localCreatedIdsRef = useRef<Set<string>>(new Set());
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const hasHydratedRef = useRef<boolean>(false);
  const localVersionRef = useRef<number>(0);
  const useLocalModeRef = useRef<boolean>(false);
  const targetKitchenIdRef = useRef<string | null>(getKitchenIdFromUrl());

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved !== null) return saved === 'dark';
    } catch {
      // ignore storage access issues
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, message: string, variant: ToastNotification['variant'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const applyServerState = useCallback(
    (payload: ServerStatePayload, force = false, notifyNew = false) => {
      if (
        !payload ||
        !payload.dynamicArray ||
        !payload.normalQueue ||
        !payload.circularQueue ||
        !payload.priorityQueue
      ) {
        return;
      }
      if (!force && typeof payload.version === 'number' && payload.version < localVersionRef.current) {
        return;
      }

      const incomingOrders = (payload.dynamicArray.buffer || []).filter(
        (o): o is Order => Boolean(o && o.id)
      );

      if (notifyNew && hasHydratedRef.current) {
        for (const raw of incomingOrders) {
          if (
            raw.status === 'Pending' &&
            !seenOrderIdsRef.current.has(raw.id) &&
            !localCreatedIdsRef.current.has(raw.id)
          ) {
            const incoming = enrichOrder(raw);
            pushToast(
              `New QR Order · ${incoming.id}`,
              `${incoming.quantity}x ${incoming.foodItem} (${formatPrice(
                incoming.totalPrice
              )}) for ${incoming.customerName} · Table ${incoming.tableNumber}`,
              incoming.orderType === 'Urgent' ? 'urgent' : 'success'
            );
          }
        }
      }

      seenOrderIdsRef.current = new Set(incomingOrders.map((o) => o.id));
      hasHydratedRef.current = true;

      localVersionRef.current = payload.version || 0;
      setEngines(hydrateFromServer(payload));
      if (payload.lastServedOrder) {
        setLastServedOrder(enrichOrder(payload.lastServedOrder));
      } else {
        setLastServedOrder(null);
      }
      if (payload.lastHighlight) {
        setLastHighlight(payload.lastHighlight);
      }
    },
    [pushToast]
  );

  // Probe live backend; connect SSE when available, otherwise run seamlessly in local browser mode (GitHub Pages)
  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const connectSse = () => {
      if (closed || useLocalModeRef.current) return;
      try {
        source = new EventSource('./api/orders/stream');
        source.addEventListener('sync', (event) => {
          try {
            const parsed = JSON.parse((event as MessageEvent).data) as {
              state: ServerStatePayload;
              meta?: { event: string; order?: Order };
            };
            if (parsed.state) {
              applyServerState(parsed.state, false, true);
            }
          } catch {
            // ignore malformed SSE event
          }
        });

        source.onerror = () => {
          source?.close();
          source = null;
          if (!closed && !useLocalModeRef.current && reconnectTimer === null) {
            reconnectTimer = window.setTimeout(() => {
              reconnectTimer = null;
              connectSse();
            }, 3000);
          }
        };
      } catch {
        // ignore transient SSE error
      }
    };

    // Cross-tab real-time sync for static hosting (GitHub Pages / localStorage mode)
    let broadcastChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        broadcastChannel.onmessage = (event: MessageEvent<LocalSyncMessage>) => {
          if (!useLocalModeRef.current) return;
          const payload = event.data;
          if (!payload?.state) return;
          localCanteenStore.load();
          applyServerState(payload.state, true, true);
        };
      }
    } catch {
      // ignore BroadcastChannel failures
    }

    const handleStorage = (event: StorageEvent) => {
      if (!useLocalModeRef.current || event.key !== LOCAL_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as ServerStatePayload;
        localCanteenStore.load();
        applyServerState(parsed, true, true);
      } catch {
        // ignore malformed storage update
      }
    };
    window.addEventListener('storage', handleStorage);

    let pollTimer: number | null = null;

    const unwrapState = (
      data: ServerStatePayload | { state?: ServerStatePayload } | null
    ): ServerStatePayload | null => {
      if (!data) return null;
      if ('state' in data && data.state && data.state.dynamicArray) {
        return data.state;
      }
      if ('dynamicArray' in data && data.dynamicArray) {
        return data;
      }
      return null;
    };

    const startBackupPoll = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(async () => {
        if (closed || useLocalModeRef.current) return;
        const latest = await fetchJsonOrNull<ServerStatePayload | { state?: ServerStatePayload }>(
          './api/state'
        );
        const unwrapped = unwrapState(latest.data);
        if (latest.ok && unwrapped && unwrapped.version > localVersionRef.current) {
          applyServerState(unwrapped, false, true);
        }
      }, 3000);
    };

    let stopPeerHost: (() => void) | null = null;

    const isCustomerQrView = () => {
      if (typeof window === 'undefined') return false;
      const params = new URLSearchParams(window.location.search);
      return params.get('view') === 'dishes' || Boolean(params.get('kitchen'));
    };

    const startPeerHostIfNeeded = () => {
      if (closed || stopPeerHost || isCustomerQrView()) return;
      stopPeerHost = startKitchenHost(kitchenId, {
        onStatusChange: (status) => {
          if (!closed) setPeerStatus(status);
        },
        onIncomingOrder: (payload) => {
          const localRes = localCanteenStore.placeOrder(payload);
          const created = enrichOrder(localRes.order);
          applyServerState(localRes.state, true, true);
          return created;
        },
      });
    };

    (async () => {
      const probe = await fetchJsonOrNull<ServerStatePayload | { state?: ServerStatePayload }>(
        './api/state'
      );
      if (closed) return;
      const serverState = unwrapState(probe.data);
      if (probe.ok && serverState) {
        useLocalModeRef.current = false;
        setSyncMode('server');
        setPeerStatus('idle');
        applyServerState(serverState, true, false);
        connectSse();
        startBackupPoll();
      } else {
        useLocalModeRef.current = true;
        setSyncMode('local');
        localCanteenStore.load();
        applyServerState(localCanteenStore.getState(), true, false);
        startPeerHostIfNeeded();
      }
    })();

    return () => {
      closed = true;
      source?.close();
      stopPeerHost?.();
      broadcastChannel?.close();
      window.removeEventListener('storage', handleStorage);
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
    };
  }, [applyServerState, kitchenId]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<Order | null> => {
      const notifyCreated = (created: Order) => {
        pushToast(
          `${created.id} Placed (${created.orderType})`,
          `${created.quantity}x ${created.foodItem} (${formatPrice(
            created.totalPrice
          )}) for Table ${created.tableNumber} added to ${
            created.orderType === 'Urgent' ? 'Priority Queue' : 'Normal & Circular Queues'
          }.`,
          created.orderType === 'Urgent' ? 'urgent' : 'success'
        );
      };

      if (!useLocalModeRef.current) {
        const res = await fetchJsonOrNull<{
          order?: Order;
          state?: ServerStatePayload;
          error?: string;
        }>('./api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: input.customerName.trim(),
            tableNumber: input.tableNumber.trim().toUpperCase(),
            foodItem: input.foodItem.trim(),
            quantity: input.quantity,
            unitPrice: input.unitPrice,
            orderType: input.orderType,
            specialInstructions: input.specialInstructions.trim(),
            source: input.source || 'counter',
            clientRequestId: input.clientRequestId,
          }),
        });

        if (!res.unreachable) {
          if (!res.ok || !res.data?.order || !res.data?.state) {
            pushToast(
              'Order Failed',
              res.data?.error || 'Could not place order. Please check your details.',
              'error'
            );
            return null;
          }
          const created = enrichOrder(res.data.order);
          localCreatedIdsRef.current.add(created.id);
          if (localCreatedIdsRef.current.size > 100) {
            const oldest = localCreatedIdsRef.current.values().next().value;
            if (oldest) localCreatedIdsRef.current.delete(oldest);
          }
          applyServerState(res.data.state);
          notifyCreated(created);
          return created;
        }
        useLocalModeRef.current = true;
      }

      // On static hosts (GitHub Pages), send customer phone QR orders directly to the paired laptop via WebRTC
      const targetKitchen = targetKitchenIdRef.current;
      if (targetKitchen && targetKitchen !== kitchenId) {
        const peerResult = await sendOrderToKitchen(targetKitchen, {
          customerName: input.customerName.trim(),
          tableNumber: input.tableNumber.trim().toUpperCase(),
          foodItem: input.foodItem.trim(),
          quantity: input.quantity,
          unitPrice: input.unitPrice,
          orderType: input.orderType,
          specialInstructions: input.specialInstructions.trim(),
          clientRequestId: input.clientRequestId,
        });
        if (!peerResult.ok) {
          pushToast('Display Not Reached', peerResult.error, 'error');
          return null;
        }
        const confirmed = enrichOrder(peerResult.order);
        pushToast(
          `${confirmed.id} Sent to Display`,
          `${confirmed.quantity}x ${confirmed.foodItem} (${formatPrice(
            confirmed.totalPrice
          )}) for Table ${confirmed.tableNumber} received by the canteen counter.`,
          confirmed.orderType === 'Urgent' ? 'urgent' : 'success'
        );
        return confirmed;
      }

      const localRes = localCanteenStore.placeOrder(input);
      const created = enrichOrder(localRes.order);
      localCreatedIdsRef.current.add(created.id);
      setSyncMode('local');
      applyServerState(localRes.state, true);
      notifyCreated(created);
      return created;
    },
    [applyServerState, kitchenId, pushToast]
  );

  const serveNextOrder = useCallback(async (): Promise<Order | null> => {
    const handleResult = (servedRaw: Order | null, state?: ServerStatePayload, force = false) => {
      if (state) applyServerState(state, force);
      if (!servedRaw) {
        pushToast('No Pending Orders', 'All canteen orders have already been served.', 'info');
        return null;
      }
      const served = enrichOrder(servedRaw);
      pushToast(
        `Served ${served.id} · ${formatPrice(served.totalPrice)}`,
        `${served.orderType} order: ${served.quantity}x ${served.foodItem} handed over to ${served.customerName} (Table ${served.tableNumber}).`,
        served.orderType === 'Urgent' ? 'urgent' : 'success'
      );
      return served;
    };

    if (!useLocalModeRef.current) {
      const res = await fetchJsonOrNull<{ served: Order | null; state: ServerStatePayload }>(
        './api/orders/serve-next',
        { method: 'POST' }
      );
      if (!res.unreachable && res.data) {
        return handleResult(res.data.served, res.data.state);
      }
      useLocalModeRef.current = true;
    }

    const localRes = localCanteenStore.serveNext();
    return handleResult(localRes.served, localRes.state, true);
  }, [applyServerState, pushToast]);

  const dequeueNormalOrder = useCallback(async (): Promise<Order | null> => {
    const handleResult = (servedRaw: Order | null, state?: ServerStatePayload, force = false) => {
      if (state) applyServerState(state, force);
      if (!servedRaw) {
        pushToast('Normal Queue Empty', 'No pending Normal orders to dequeue.', 'info');
        return null;
      }
      const served = enrichOrder(servedRaw);
      pushToast(
        `Normal Queue Dequeued ${served.id}`,
        `Served ${served.foodItem} (${formatPrice(served.totalPrice)}) for Table ${served.tableNumber}.`,
        'success'
      );
      return served;
    };

    if (!useLocalModeRef.current) {
      const res = await fetchJsonOrNull<{ served: Order | null; state: ServerStatePayload }>(
        './api/orders/dequeue-normal',
        { method: 'POST' }
      );
      if (!res.unreachable && res.data) {
        return handleResult(res.data.served, res.data.state);
      }
      useLocalModeRef.current = true;
    }

    const localRes = localCanteenStore.dequeueNormal();
    return handleResult(localRes.served, localRes.state, true);
  }, [applyServerState, pushToast]);

  const dequeueCircularOrder = useCallback(async (): Promise<Order | null> => {
    const handleResult = (
      data: {
        served: Order | null;
        removedIndex: number;
        wrappedAround: boolean;
        state: ServerStatePayload;
      },
      force = false
    ) => {
      if (data.state) applyServerState(data.state, force);
      if (!data.served) {
        pushToast('Circular Queue Empty', 'No pending Normal orders in the Circular Queue.', 'info');
        return null;
      }
      const served = enrichOrder(data.served);
      pushToast(
        `Circular Queue Dequeued ${served.id}`,
        `Handed over ${served.foodItem} (${formatPrice(served.totalPrice)}) from slot [${data.removedIndex}]${
          data.wrappedAround ? ' with FRONT wrap-around!' : '.'
        }`,
        'success'
      );
      return served;
    };

    if (!useLocalModeRef.current) {
      const res = await fetchJsonOrNull<{
        served: Order | null;
        removedIndex: number;
        wrappedAround: boolean;
        state: ServerStatePayload;
      }>('./api/orders/dequeue-circular', { method: 'POST' });
      if (!res.unreachable && res.data) {
        return handleResult(res.data);
      }
      useLocalModeRef.current = true;
    }

    return handleResult(localCanteenStore.dequeueCircular(), true);
  }, [applyServerState, pushToast]);

  const removeHighestPriorityOrder = useCallback(async (): Promise<Order | null> => {
    const handleResult = (servedRaw: Order | null, state?: ServerStatePayload, force = false) => {
      if (state) applyServerState(state, force);
      if (!servedRaw) {
        pushToast('Priority Queue Empty', 'No pending orders in the Priority Queue.', 'info');
        return null;
      }
      const served = enrichOrder(servedRaw);
      pushToast(
        `Highest Priority Served: ${served.id}`,
        `${served.orderType} order for Table ${served.tableNumber} (${served.foodItem} · ${formatPrice(
          served.totalPrice
        )}).`,
        served.orderType === 'Urgent' ? 'urgent' : 'success'
      );
      return served;
    };

    if (!useLocalModeRef.current) {
      const res = await fetchJsonOrNull<{ served: Order | null; state: ServerStatePayload }>(
        './api/orders/remove-highest-priority',
        { method: 'POST' }
      );
      if (!res.unreachable && res.data) {
        return handleResult(res.data.served, res.data.state);
      }
      useLocalModeRef.current = true;
    }

    const localRes = localCanteenStore.removeHighestPriority();
    return handleResult(localRes.served, localRes.state, true);
  }, [applyServerState, pushToast]);

  const serveSpecificOrder = useCallback(
    async (orderId: string): Promise<boolean> => {
      const handleResult = (
        data: { served: Order | null; state: ServerStatePayload; reason?: string },
        force = false
      ) => {
        if (data.state) applyServerState(data.state, force);
        if (!data.served) {
          if (data.reason === 'already_completed') {
            pushToast('Already Completed', `${orderId} has already been served.`, 'info');
          }
          return false;
        }
        const served = enrichOrder(data.served);
        pushToast(
          `Served ${served.id} · ${formatPrice(served.totalPrice)}`,
          `${served.foodItem} handed over to ${served.customerName} (Table ${served.tableNumber}).`,
          served.orderType === 'Urgent' ? 'urgent' : 'success'
        );
        return true;
      };

      if (!useLocalModeRef.current) {
        const res = await fetchJsonOrNull<{
          served: Order | null;
          state: ServerStatePayload;
          reason?: string;
        }>('./api/orders/serve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId }),
        });
        if (!res.unreachable && res.data) {
          return handleResult(res.data);
        }
        useLocalModeRef.current = true;
      }

      return handleResult(localCanteenStore.serveSpecific(orderId), true);
    },
    [applyServerState, pushToast]
  );

  const logPeekOperation = useCallback(
    (structure: QueueOperationEvent['structure'], summary: string, orderId?: string) => {
      if (useLocalModeRef.current) {
        applyServerState(localCanteenStore.logPeek(structure, summary, orderId), true);
        return;
      }
      fetchJsonOrNull<{ state?: ServerStatePayload }>('./api/orders/peek', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ structure, summary, orderId }),
      }).then((res) => {
        if (res.data?.state) applyServerState(res.data.state);
      });
    },
    [applyServerState]
  );

  const clearHistory = useCallback(async () => {
    if (!useLocalModeRef.current) {
      const res = await fetchJsonOrNull<{ state: ServerStatePayload }>(
        './api/orders/clear-history',
        { method: 'POST' }
      );
      if (!res.unreachable && res.data?.state) {
        applyServerState(res.data.state);
        pushToast('Order History Cleared', 'Completed order records have been removed.', 'info');
        return;
      }
      useLocalModeRef.current = true;
    }

    const localRes = localCanteenStore.clearHistory();
    applyServerState(localRes.state, true);
    pushToast('Order History Cleared', 'Completed order records have been removed.', 'info');
  }, [applyServerState, pushToast]);

  const clearAllOrders = useCallback(async () => {
    if (!useLocalModeRef.current) {
      const res = await fetchJsonOrNull<{ state: ServerStatePayload }>('./api/orders/clear-all', {
        method: 'POST',
      });
      if (!res.unreachable && res.data?.state) {
        applyServerState(res.data.state);
        localCreatedIdsRef.current.clear();
        pushToast(
          'All Orders Cleared',
          'All queues (capacity 30) are now empty and ready for live QR orders.',
          'info'
        );
        return;
      }
      useLocalModeRef.current = true;
    }

    const nextState = localCanteenStore.clearAll();
    applyServerState(nextState, true);
    localCreatedIdsRef.current.clear();
    pushToast(
      'All Orders Cleared',
      'All queues (capacity 30) are now empty and ready for orders.',
      'info'
    );
  }, [applyServerState, pushToast]);

  // Derived synchronized snapshots and metrics
  const allOrders = engines.dynamicArray.toArray();
  const pendingOrders = allOrders.filter((o) => o.status === 'Pending');
  const completedOrders = allOrders
    .filter((o) => o.status === 'Completed')
    .sort((a, b) => {
      const ta = a.servedAt ? new Date(a.servedAt).getTime() : 0;
      const tb = b.servedAt ? new Date(b.servedAt).getTime() : 0;
      return tb - ta;
    });

  const stats = {
    totalOrders: allOrders.length,
    pendingOrders: pendingOrders.length,
    normalOrders: allOrders.filter((o) => o.orderType === 'Normal').length,
    pendingNormalOrders: pendingOrders.filter((o) => o.orderType === 'Normal').length,
    urgentOrders: allOrders.filter((o) => o.orderType === 'Urgent').length,
    pendingUrgentOrders: pendingOrders.filter((o) => o.orderType === 'Urgent').length,
    completedOrders: completedOrders.length,
  };

  return {
    isDark,
    toggleTheme,
    syncMode,
    kitchenId,
    peerStatus,
    toasts,
    dismissToast,
    lastHighlight,
    lastServedOrder,
    allOrders,
    pendingOrders,
    completedOrders,
    stats,
    dynamicArraySnapshot: engines.dynamicArray.getSnapshot(),
    normalQueueSnapshot: engines.normalQueue.getSnapshot(),
    normalQueueItems: engines.normalQueue.display(),
    circularQueueSnapshot: engines.circularQueue.getSnapshot(),
    circularQueueItems: engines.circularQueue.displayQueue(),
    priorityQueueSnapshot: engines.priorityQueue.getSnapshot(),
    priorityQueueItems: engines.priorityQueue.displayPriorityQueue(),
    nextToServe: engines.priorityQueue.peekHighestPriority(),
    operationLog: engines.operationLog,
    placeOrder,
    serveNextOrder,
    dequeueNormalOrder,
    dequeueCircularOrder,
    removeHighestPriorityOrder,
    serveSpecificOrder,
    logPeekOperation,
    clearHistory,
    clearAllOrders,
  };
}
