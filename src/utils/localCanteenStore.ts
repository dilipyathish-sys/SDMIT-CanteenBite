import { ARRAY_CAPACITY, getMenuDetails } from '../data/sampleOrders';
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
import { Order, OrderType, QueueOperationEvent } from '../types/order';

export const LOCAL_STORAGE_KEY = 'sdmit_campusbite_local_state_v1';
export const SYNC_CHANNEL_NAME = 'sdmit_campusbite_sync_v1';

export interface LocalStoreStatePayload {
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

export interface LocalSyncMessage {
  state: LocalStoreStatePayload;
  meta?: {
    event: 'order_created' | 'order_served' | 'peek' | 'history_cleared' | 'all_cleared';
    order?: Order;
  };
}

interface PlaceOrderLocalInput {
  customerName: string;
  tableNumber: string;
  foodItem: string;
  quantity: number;
  unitPrice?: number;
  orderType: OrderType;
  specialInstructions: string;
  clientRequestId?: string;
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function makeLog(
  structure: QueueOperationEvent['structure'],
  operation: QueueOperationEvent['operation'],
  summary: string,
  orderId?: string
): QueueOperationEvent {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: nowTime(),
    structure,
    operation,
    summary,
    orderId,
  };
}

class LocalCanteenStore {
  private dynamicArray = new DynamicArray<Order>(ARRAY_CAPACITY);
  private normalQueue = new NormalQueue<Order>(ARRAY_CAPACITY);
  private circularQueue = new CircularQueue<Order>(ARRAY_CAPACITY);
  private priorityQueue = new PriorityQueue<Order>(ARRAY_CAPACITY);
  private nextOrderNumber = 1001;
  private nextSequence = 1;
  private operationLog: QueueOperationEvent[] = [];
  private lastServedOrder: Order | null = null;
  private lastHighlight: LocalStoreStatePayload['lastHighlight'] = null;
  private version = 1;
  private requestIds = new Map<string, Order>();

  constructor() {
    this.load();
  }

  /**
   * Reload latest persisted state from localStorage so multiple browser tabs
   * never overwrite each other's orders.
   */
  public load() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as LocalStoreStatePayload;
      if (
        !parsed.dynamicArray ||
        !parsed.normalQueue ||
        !parsed.circularQueue ||
        !parsed.priorityQueue
      ) {
        return;
      }
      this.dynamicArray = DynamicArray.fromSnapshot<Order>(parsed.dynamicArray);
      this.normalQueue = NormalQueue.fromSnapshot<Order>(parsed.normalQueue);
      this.circularQueue = CircularQueue.fromSnapshot<Order>(parsed.circularQueue);
      this.priorityQueue = PriorityQueue.fromSnapshot<Order>(parsed.priorityQueue);
      this.nextOrderNumber = parsed.nextOrderNumber || 1001;
      this.nextSequence = parsed.nextSequence || 1;
      this.operationLog = Array.isArray(parsed.operationLog) ? parsed.operationLog : [];
      this.lastServedOrder = parsed.lastServedOrder || null;
      this.lastHighlight = parsed.lastHighlight || null;
      this.version = typeof parsed.version === 'number' ? parsed.version : 1;
    } catch {
      // Ignore corrupt local storage
    }
  }

  private saveAndBroadcast(meta?: LocalSyncMessage['meta']) {
    this.version++;
    const state = this.getState();
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.postMessage({ state, meta } satisfies LocalSyncMessage);
        channel.close();
      }
    } catch {
      // BroadcastChannel may be unavailable in restricted contexts
    }
  }

  private pushLog(event: QueueOperationEvent) {
    this.operationLog = [event, ...this.operationLog].slice(0, 60);
  }

  getState(): LocalStoreStatePayload {
    return {
      dynamicArray: this.dynamicArray.getSnapshot(),
      normalQueue: this.normalQueue.getSnapshot(),
      circularQueue: this.circularQueue.getSnapshot(),
      priorityQueue: this.priorityQueue.getSnapshot(),
      nextOrderNumber: this.nextOrderNumber,
      nextSequence: this.nextSequence,
      operationLog: [...this.operationLog],
      lastServedOrder: this.lastServedOrder,
      lastHighlight: this.lastHighlight,
      version: this.version,
    };
  }

  placeOrder(input: PlaceOrderLocalInput): { order: Order; state: LocalStoreStatePayload } {
    this.load();

    if (input.clientRequestId && this.requestIds.has(input.clientRequestId)) {
      return {
        order: this.requestIds.get(input.clientRequestId)!,
        state: this.getState(),
      };
    }

    const details = getMenuDetails(input.foodItem);
    const unitPrice = details.price;
    const quantity = Math.min(20, Math.max(1, Math.round(Number(input.quantity) || 1)));
    const order: Order = {
      id: `ORD-${this.nextOrderNumber++}`,
      sequence: this.nextSequence++,
      customerName: input.customerName.trim() || 'Guest',
      tableNumber: input.tableNumber.trim().toUpperCase() || 'T-01',
      foodItem: input.foodItem.trim(),
      quantity,
      unitPrice,
      totalPrice: unitPrice * quantity,
      itemImage: details.image,
      orderType: input.orderType === 'Urgent' ? 'Urgent' : 'Normal',
      specialInstructions: (input.specialInstructions || '').trim(),
      status: 'Pending',
      createdAt: new Date().toISOString(),
      servedAt: null,
    };

    const arrRes = this.dynamicArray.push(order);
    this.pushLog(
      makeLog(
        'Dynamic Array',
        arrRes.resized ? 'RESIZE' : 'ENQUEUE',
        arrRes.resized
          ? `Resized ${arrRes.oldCapacity} -> ${arrRes.newCapacity} & stored ${order.id} at [${arrRes.index}]`
          : `Stored ${order.id} (${order.foodItem}) at index [${arrRes.index}]`,
        order.id
      )
    );

    if (order.orderType === 'Normal') {
      const nq = this.normalQueue.enqueue(order);
      this.pushLog(
        makeLog('Normal Queue', 'ENQUEUE', `Enqueued ${order.id} at slot [${nq.index}]`, order.id)
      );
      const cq = this.circularQueue.enqueue(order);
      this.pushLog(
        makeLog(
          'Circular Queue',
          cq.wrappedAround ? 'WRAP_AROUND' : 'ENQUEUE',
          cq.wrappedAround
            ? `Wrapped REAR to [${cq.index}] for ${order.id}`
            : `Enqueued ${order.id} at circular slot [${cq.index}]`,
          order.id
        )
      );
      this.lastHighlight = {
        structure: 'Normal Queue',
        orderId: order.id,
        action: 'ENQUEUE',
        timestamp: Date.now(),
      };
    } else {
      this.lastHighlight = {
        structure: 'Priority Queue',
        orderId: order.id,
        action: 'PRIORITY_INSERT',
        timestamp: Date.now(),
      };
    }

    const pq = this.priorityQueue.insertPriorityOrder(order);
    this.pushLog(
      makeLog(
        'Priority Queue',
        'PRIORITY_INSERT',
        `Inserted ${order.id} (${order.orderType}) at priority rank [${pq.insertedIndex}]`,
        order.id
      )
    );

    if (input.clientRequestId) {
      this.requestIds.set(input.clientRequestId, order);
    }

    this.saveAndBroadcast({ event: 'order_created', order });
    return { order, state: this.getState() };
  }

  private finalizeServed(target: Order, structure: QueueOperationEvent['structure']): Order {
    const completed: Order = {
      ...target,
      status: 'Completed',
      servedAt: new Date().toISOString(),
    };
    this.dynamicArray.updateWhere(
      (o) => o.id === target.id,
      () => completed
    );
    this.lastServedOrder = completed;
    this.lastHighlight = {
      structure,
      orderId: target.id,
      action: 'SERVE',
      timestamp: Date.now(),
    };
    return completed;
  }

  serveNext(): { served: Order | null; state: LocalStoreStatePayload } {
    this.load();
    const highest = this.priorityQueue.removeHighestPriorityOrder();
    if (!highest) {
      return { served: null, state: this.getState() };
    }
    if (highest.orderType === 'Normal') {
      this.normalQueue.removeWhere((o) => o.id === highest.id);
      this.circularQueue.removeWhere((o) => o.id === highest.id);
    }
    const completed = this.finalizeServed(highest, 'Serve Engine');
    this.pushLog(
      makeLog(
        'Serve Engine',
        'PRIORITY_SERVE',
        `Served ${completed.id} (${completed.orderType}) for Table ${completed.tableNumber}`,
        completed.id
      )
    );
    this.saveAndBroadcast({ event: 'order_served', order: completed });
    return { served: completed, state: this.getState() };
  }

  dequeueNormal(): { served: Order | null; state: LocalStoreStatePayload } {
    this.load();
    const item = this.normalQueue.dequeue();
    if (!item) return { served: null, state: this.getState() };
    this.circularQueue.removeWhere((o) => o.id === item.id);
    this.priorityQueue.removeWhere((o) => o.id === item.id);
    const completed = this.finalizeServed(item, 'Normal Queue');
    this.pushLog(makeLog('Normal Queue', 'DEQUEUE', `Dequeued ${completed.id}`, completed.id));
    this.saveAndBroadcast({ event: 'order_served', order: completed });
    return { served: completed, state: this.getState() };
  }

  dequeueCircular(): {
    served: Order | null;
    removedIndex: number;
    wrappedAround: boolean;
    state: LocalStoreStatePayload;
  } {
    this.load();
    const res = this.circularQueue.dequeue();
    if (!res.item) {
      return { served: null, removedIndex: -1, wrappedAround: false, state: this.getState() };
    }
    this.normalQueue.removeWhere((o) => o.id === res.item!.id);
    this.priorityQueue.removeWhere((o) => o.id === res.item!.id);
    const completed = this.finalizeServed(res.item, 'Circular Queue');
    this.pushLog(
      makeLog(
        'Circular Queue',
        res.wrappedAround ? 'WRAP_AROUND' : 'DEQUEUE',
        `Dequeued ${completed.id} from slot [${res.removedIndex}]`,
        completed.id
      )
    );
    this.saveAndBroadcast({ event: 'order_served', order: completed });
    return {
      served: completed,
      removedIndex: res.removedIndex,
      wrappedAround: res.wrappedAround,
      state: this.getState(),
    };
  }

  removeHighestPriority(): { served: Order | null; state: LocalStoreStatePayload } {
    return this.serveNext();
  }

  serveSpecific(orderId: string): {
    served: Order | null;
    reason?: string;
    state: LocalStoreStatePayload;
  } {
    this.load();
    const idx = this.dynamicArray.findIndex((o) => o.id === orderId);
    if (idx === -1) return { served: null, reason: 'not_found', state: this.getState() };
    const existing = this.dynamicArray.get(idx);
    if (!existing) return { served: null, reason: 'not_found', state: this.getState() };
    if (existing.status === 'Completed') {
      return { served: null, reason: 'already_completed', state: this.getState() };
    }
    this.priorityQueue.removeWhere((o) => o.id === orderId);
    this.normalQueue.removeWhere((o) => o.id === orderId);
    this.circularQueue.removeWhere((o) => o.id === orderId);
    const completed = this.finalizeServed(existing, 'Serve Engine');
    this.pushLog(makeLog('Serve Engine', 'DEQUEUE', `Served ${completed.id}`, completed.id));
    this.saveAndBroadcast({ event: 'order_served', order: completed });
    return { served: completed, state: this.getState() };
  }

  logPeek(structure: QueueOperationEvent['structure'], summary: string, orderId?: string) {
    this.load();
    this.pushLog(makeLog(structure, 'PEEK', summary, orderId));
    this.saveAndBroadcast({ event: 'peek' });
    return this.getState();
  }

  clearHistory(): { state: LocalStoreStatePayload } {
    this.load();
    const pending = this.dynamicArray.toArray().filter((o) => o.status === 'Pending');
    this.dynamicArray.clear();
    pending.forEach((o) => this.dynamicArray.push(o));
    this.pushLog(makeLog('Dynamic Array', 'RESET', 'Cleared completed order history.'));
    this.saveAndBroadcast({ event: 'history_cleared' });
    return { state: this.getState() };
  }

  clearAll(): LocalStoreStatePayload {
    this.dynamicArray.clear();
    this.normalQueue.clear();
    this.circularQueue.clear();
    this.priorityQueue.clear();
    this.nextOrderNumber = 1001;
    this.nextSequence = 1;
    this.operationLog = [];
    this.lastServedOrder = null;
    this.lastHighlight = null;
    this.requestIds.clear();
    this.saveAndBroadcast({ event: 'all_cleared' });
    return this.getState();
  }
}

export const localCanteenStore = new LocalCanteenStore();
