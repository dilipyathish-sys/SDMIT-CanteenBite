import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  CircularQueue,
  DynamicArray,
  NormalQueue,
  PriorityQueue,
} from './src/dsa/dataStructures.ts';
import type {
  CircularQueueSnapshot,
  DynamicArraySnapshot,
  NormalQueueSnapshot,
  PriorityQueueSnapshot,
} from './src/dsa/dataStructures.ts';
import type { OperationType, Order, OrderType, QueueOperationEvent } from './src/types/order.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ARRAY_CAPACITY = 30;
const ORDER_ID_PATTERN = /^ORD-\d{1,8}$/;
const TABLE_PATTERN = /^[A-Za-z0-9\s-]{1,16}$/;
const ALLOWED_STRUCTURES = new Set<QueueOperationEvent['structure']>([
  'Dynamic Array',
  'Normal Queue',
  'Circular Queue',
  'Priority Queue',
  'Serve Engine',
]);

// Trusted server-side menu catalog (authoritative prices & images)
const SERVER_MENU: Array<{ name: string; price: number; image: string; scanCode: string }> = [
  { name: 'Masala Dosa', price: 60, image: './src/assets/images/food_masala_dosa_1797436072020.jpg', scanCode: 'MENU-101' },
  { name: 'Veg Dum Biryani', price: 110, image: './src/assets/images/food_veg_biryani_1797436071792.jpg', scanCode: 'MENU-102' },
  { name: 'Paneer Tikka Roll', price: 85, image: './src/assets/images/food_paneer_roll_1797436070751.jpg', scanCode: 'MENU-103' },
  { name: 'Crispy Samosa Plate (2 pcs)', price: 35, image: './src/assets/images/food_samosa_plate_1797436072331.jpg', scanCode: 'MENU-104' },
  { name: 'Grilled Cheese Sandwich', price: 70, image: './src/assets/images/food_grilled_sandwich_1797436071640.jpg', scanCode: 'MENU-105' },
  { name: 'Iced Cold Coffee', price: 55, image: './src/assets/images/food_cold_coffee_1797436072046.jpg', scanCode: 'MENU-106' },
  { name: 'Chole Bhature Platter', price: 95, image: './src/assets/images/food_chole_bhature_1797436714902.jpg', scanCode: 'MENU-107' },
  { name: 'Idli Vada Sambar', price: 50, image: './src/assets/images/food_idli_vada_1797436715397.jpg', scanCode: 'MENU-108' },
  { name: 'Veg Hakka Noodles', price: 100, image: './src/assets/images/food_hakka_noodles_1797436716211.jpg', scanCode: 'MENU-109' },
  { name: 'Paneer Butter Masala & Naan', price: 140, image: './src/assets/images/food_paneer_masala_1797436717808.jpg', scanCode: 'MENU-110' },
  { name: 'Kulhad Masala Chai & Biscuits', price: 30, image: './src/assets/images/food_masala_chai_1797436716453.jpg', scanCode: 'MENU-111' },
];

const DEFAULT_IMAGE = SERVER_MENU[0].image;

interface PersistedServerState {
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

const DATA_DIR = path.resolve(__dirname, 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'canteen-state.json');

// Confine persistence path strictly inside DATA_DIR
if (!STATE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid state persistence path');
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function createLogEvent(
  structure: QueueOperationEvent['structure'],
  operation: OperationType,
  summary: string,
  orderId?: string
): QueueOperationEvent {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: formatTimeNow(),
    structure,
    operation,
    summary,
    orderId,
  };
}

function lookupMenu(foodItem: string): { name: string; price: number; image: string } | null {
  const lower = foodItem.trim().toLowerCase();
  const matched = SERVER_MENU.find((item) => item.name.toLowerCase() === lower);
  if (!matched) return null;
  return { name: matched.name, price: matched.price, image: matched.image };
}

class ServerCanteenStore {
  dynamicArray = new DynamicArray<Order>(ARRAY_CAPACITY);
  normalQueue = new NormalQueue<Order>(ARRAY_CAPACITY);
  circularQueue = new CircularQueue<Order>(ARRAY_CAPACITY);
  priorityQueue = new PriorityQueue<Order>(ARRAY_CAPACITY);
  nextOrderNumber = 1001;
  nextSequence = 1;
  operationLog: QueueOperationEvent[] = [];
  lastServedOrder: Order | null = null;
  lastHighlight: PersistedServerState['lastHighlight'] = null;
  version = 1;

  // Rolling deduplication map for idempotent mobile QR submissions
  private recentRequests = new Map<string, Order>();

  constructor() {
    this.loadFromDisk();
  }

  getSnapshot(): PersistedServerState {
    return {
      dynamicArray: this.dynamicArray.getSnapshot(),
      normalQueue: this.normalQueue.getSnapshot(),
      circularQueue: this.circularQueue.getSnapshot(),
      priorityQueue: this.priorityQueue.getSnapshot(),
      nextOrderNumber: this.nextOrderNumber,
      nextSequence: this.nextSequence,
      operationLog: this.operationLog.slice(0, 40),
      lastServedOrder: this.lastServedOrder,
      lastHighlight: this.lastHighlight,
      version: this.version,
    };
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(STATE_FILE)) return;
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedServerState>;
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
      this.nextOrderNumber = typeof parsed.nextOrderNumber === 'number' ? parsed.nextOrderNumber : 1001;
      this.nextSequence = typeof parsed.nextSequence === 'number' ? parsed.nextSequence : 1;
      this.operationLog = Array.isArray(parsed.operationLog) ? parsed.operationLog.slice(0, 40) : [];
      this.lastServedOrder = parsed.lastServedOrder || null;
      this.lastHighlight = parsed.lastHighlight || null;
      this.version = typeof parsed.version === 'number' ? parsed.version : 1;
    } catch {
      // Fall back to clean empty 30-slot queues if file is unreadable
    }
  }

  private saveToDisk(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tempFile = `${STATE_FILE}.tmp`;
      fs.writeFileSync(tempFile, JSON.stringify(this.getSnapshot()), 'utf8');
      fs.renameSync(tempFile, STATE_FILE);
    } catch {
      // Continue running in-memory if filesystem write fails
    }
  }

  private commit(): PersistedServerState {
    this.version += 1;
    this.saveToDisk();
    return this.getSnapshot();
  }

  placeOrder(params: {
    customerName: string;
    tableNumber: string;
    foodItem: string;
    quantity: number;
    orderType: OrderType;
    specialInstructions: string;
    customUnitPrice?: number;
    source: 'mobile-qr' | 'scanner' | 'counter';
    clientRequestId?: string;
  }): { order: Order; state: PersistedServerState; duplicate: boolean } {
    // Idempotency guard against mobile double-taps / retries
    if (params.clientRequestId && this.recentRequests.has(params.clientRequestId)) {
      const existing = this.recentRequests.get(params.clientRequestId)!;
      return { order: existing, state: this.getSnapshot(), duplicate: true };
    }

    const menuMatch = lookupMenu(params.foodItem);
    const resolvedName = menuMatch ? menuMatch.name : params.foodItem;
    const unitPrice = menuMatch
      ? menuMatch.price
      : Math.max(5, Math.min(2000, Math.round(params.customUnitPrice || 50)));
    const itemImage = menuMatch ? menuMatch.image : DEFAULT_IMAGE;

    const orderId = `ORD-${this.nextOrderNumber}`;
    const newOrder: Order = {
      id: orderId,
      sequence: this.nextSequence,
      customerName: params.customerName,
      tableNumber: params.tableNumber.toUpperCase(),
      foodItem: resolvedName,
      quantity: params.quantity,
      unitPrice,
      totalPrice: unitPrice * params.quantity,
      itemImage,
      orderType: params.orderType,
      specialInstructions: params.specialInstructions,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      servedAt: null,
    };

    const logs: QueueOperationEvent[] = [];
    const sourceTag =
      params.source === 'mobile-qr'
        ? ' [Mobile QR]'
        : params.source === 'scanner'
        ? ' [Scanner]'
        : '';

    const daRes = this.dynamicArray.push(newOrder);
    if (daRes.resized) {
      logs.push(
        createLogEvent(
          'Dynamic Array',
          'RESIZE',
          `Dynamic Array resized ${daRes.oldCapacity} -> ${daRes.newCapacity} before ${orderId}`,
          orderId
        )
      );
    }
    logs.push(
      createLogEvent(
        'Dynamic Array',
        'ENQUEUE',
        `Stored ${orderId}${sourceTag} (Table ${newOrder.tableNumber}) at index [${daRes.index}]`,
        orderId
      )
    );

    const pqRes = this.priorityQueue.insertPriorityOrder(newOrder);
    if (pqRes.resized) {
      logs.push(
        createLogEvent(
          'Priority Queue',
          'RESIZE',
          `Priority Queue capacity doubled ${pqRes.oldCapacity} -> ${pqRes.newCapacity}`,
          orderId
        )
      );
    }
    logs.push(
      createLogEvent(
        'Priority Queue',
        'PRIORITY_INSERT',
        `Inserted ${orderId} (${newOrder.orderType}) at priority index [${pqRes.insertedIndex}]`,
        orderId
      )
    );

    if (newOrder.orderType === 'Normal') {
      const nqRes = this.normalQueue.enqueue(newOrder);
      if (nqRes.resized) {
        logs.push(
          createLogEvent(
            'Normal Queue',
            'RESIZE',
            `Normal Queue capacity doubled ${nqRes.oldCapacity} -> ${nqRes.newCapacity}`,
            orderId
          )
        );
      }
      logs.push(
        createLogEvent(
          'Normal Queue',
          'ENQUEUE',
          `Enqueued ${orderId} at Normal Queue REAR=[${nqRes.index}]`,
          orderId
        )
      );

      const cqRes = this.circularQueue.enqueue(newOrder);
      if (cqRes.resized) {
        logs.push(
          createLogEvent(
            'Circular Queue',
            'RESIZE',
            `Circular Queue resized ${cqRes.oldCapacity} -> ${cqRes.newCapacity}`,
            orderId
          )
        );
      }
      if (cqRes.wrappedAround) {
        logs.push(
          createLogEvent(
            'Circular Queue',
            'WRAP_AROUND',
            `Circular wrap-around! REAR wrapped to index [${cqRes.index}] for ${orderId}`,
            orderId
          )
        );
      } else {
        logs.push(
          createLogEvent(
            'Circular Queue',
            'ENQUEUE',
            `Enqueued ${orderId} into Circular Queue slot [${cqRes.index}]`,
            orderId
          )
        );
      }
    }

    this.nextOrderNumber += 1;
    this.nextSequence += 1;
    this.operationLog = [...logs.reverse(), ...this.operationLog].slice(0, 40);
    this.lastHighlight = {
      structure: newOrder.orderType === 'Urgent' ? 'Priority Queue' : 'Circular Queue',
      orderId,
      action: 'ENQUEUE',
      timestamp: Date.now(),
    };

    if (params.clientRequestId) {
      this.recentRequests.set(params.clientRequestId, newOrder);
      if (this.recentRequests.size > 150) {
        const oldestKey = this.recentRequests.keys().next().value;
        if (oldestKey) this.recentRequests.delete(oldestKey);
      }
    }

    return { order: newOrder, state: this.commit(), duplicate: false };
  }

  private markCompletedAndSync(
    order: Order,
    sourceStructure: QueueOperationEvent['structure'],
    logs: QueueOperationEvent[]
  ): Order | null {
    const servedAt = new Date().toISOString();
    const completedOrder: Order = { ...order, status: 'Completed', servedAt };
    const updated = this.dynamicArray.updateWhere(
      (o) => o.id === order.id && o.status === 'Pending',
      () => completedOrder
    );
    if (!updated) return null;

    this.priorityQueue.removeWhere((o) => o.id === order.id);

    if (order.orderType === 'Normal') {
      const nqFront = this.normalQueue.peek();
      if (nqFront && nqFront.id === order.id) {
        this.normalQueue.dequeue();
      } else {
        this.normalQueue.removeWhere((o) => o.id === order.id);
      }

      const cqFront = this.circularQueue.peekFront();
      if (cqFront && cqFront.id === order.id) {
        const cqDeq = this.circularQueue.dequeue();
        if (cqDeq.wrappedAround) {
          logs.push(
            createLogEvent(
              'Circular Queue',
              'WRAP_AROUND',
              `Circular FRONT wrapped to [0] after serving ${order.id}`,
              order.id
            )
          );
        }
      } else {
        this.circularQueue.removeWhere((o) => o.id === order.id);
      }
    }

    logs.push(
      createLogEvent(
        sourceStructure,
        order.orderType === 'Urgent' ? 'PRIORITY_SERVE' : 'DEQUEUE',
        `Served ${order.id} (${order.orderType} - ${order.foodItem} · Table ${order.tableNumber})`,
        order.id
      )
    );
    return completedOrder;
  }

  serveNextOrder(): { served: Order | null; state: PersistedServerState } {
    const peeked = this.priorityQueue.peekHighestPriority();
    if (!peeked) return { served: null, state: this.getSnapshot() };

    const logs: QueueOperationEvent[] = [];
    const removed = this.priorityQueue.removeHighestPriorityOrder();
    if (!removed) return { served: null, state: this.getSnapshot() };

    const completed = this.markCompletedAndSync(removed, 'Serve Engine', logs);
    if (!completed) return { served: null, state: this.getSnapshot() };

    this.operationLog = [...logs.reverse(), ...this.operationLog].slice(0, 40);
    this.lastServedOrder = completed;
    this.lastHighlight = {
      structure: 'Serve Engine',
      orderId: completed.id,
      action: 'SERVE',
      timestamp: Date.now(),
    };
    return { served: completed, state: this.commit() };
  }

  serveSpecificOrder(orderId: string): { served: Order | null; state: PersistedServerState; reason?: string } {
    const idx = this.dynamicArray.findIndex((o) => o.id === orderId);
    const target = idx !== -1 ? this.dynamicArray.get(idx) : null;
    if (!target) return { served: null, state: this.getSnapshot(), reason: 'not_found' };
    if (target.status === 'Completed') {
      return { served: null, state: this.getSnapshot(), reason: 'already_completed' };
    }

    const logs: QueueOperationEvent[] = [];
    const completed = this.markCompletedAndSync(target, 'Serve Engine', logs);
    if (!completed) return { served: null, state: this.getSnapshot(), reason: 'already_completed' };

    this.operationLog = [...logs.reverse(), ...this.operationLog].slice(0, 40);
    this.lastServedOrder = completed;
    this.lastHighlight = {
      structure: 'Serve Engine',
      orderId: completed.id,
      action: 'SERVE',
      timestamp: Date.now(),
    };
    return { served: completed, state: this.commit() };
  }

  dequeueNormal(): { served: Order | null; state: PersistedServerState } {
    if (!this.normalQueue.peek()) return { served: null, state: this.getSnapshot() };
    const logs: QueueOperationEvent[] = [];
    const dequeued = this.normalQueue.dequeue();
    if (!dequeued) return { served: null, state: this.getSnapshot() };

    const completed = this.markCompletedAndSync(dequeued, 'Normal Queue', logs);
    this.operationLog = [...logs.reverse(), ...this.operationLog].slice(0, 40);
    if (completed) this.lastServedOrder = completed;
    this.lastHighlight = {
      structure: 'Normal Queue',
      orderId: dequeued.id,
      action: 'DEQUEUE',
      timestamp: Date.now(),
    };
    return { served: completed || dequeued, state: this.commit() };
  }

  dequeueCircular(): {
    served: Order | null;
    removedIndex: number;
    wrappedAround: boolean;
    state: PersistedServerState;
  } {
    if (!this.circularQueue.peekFront()) {
      return { served: null, removedIndex: -1, wrappedAround: false, state: this.getSnapshot() };
    }
    const logs: QueueOperationEvent[] = [];
    const deqRes = this.circularQueue.dequeue();
    if (!deqRes.item) {
      return { served: null, removedIndex: -1, wrappedAround: false, state: this.getSnapshot() };
    }

    if (deqRes.wrappedAround) {
      logs.push(
        createLogEvent(
          'Circular Queue',
          'WRAP_AROUND',
          `Circular Queue FRONT wrapped to [0] after dequeuing ${deqRes.item.id}`,
          deqRes.item.id
        )
      );
    }

    const completed = this.markCompletedAndSync(deqRes.item, 'Circular Queue', logs);
    this.operationLog = [...logs.reverse(), ...this.operationLog].slice(0, 40);
    if (completed) this.lastServedOrder = completed;
    this.lastHighlight = {
      structure: 'Circular Queue',
      orderId: deqRes.item.id,
      action: deqRes.wrappedAround ? 'WRAP_AROUND' : 'DEQUEUE',
      timestamp: Date.now(),
    };
    return {
      served: completed || deqRes.item,
      removedIndex: deqRes.removedIndex,
      wrappedAround: deqRes.wrappedAround,
      state: this.commit(),
    };
  }

  removeHighestPriority(): { served: Order | null; state: PersistedServerState } {
    if (!this.priorityQueue.peekHighestPriority()) return { served: null, state: this.getSnapshot() };
    const logs: QueueOperationEvent[] = [];
    const removed = this.priorityQueue.removeHighestPriorityOrder();
    if (!removed) return { served: null, state: this.getSnapshot() };

    const completed = this.markCompletedAndSync(removed, 'Priority Queue', logs);
    this.operationLog = [...logs.reverse(), ...this.operationLog].slice(0, 40);
    if (completed) this.lastServedOrder = completed;
    this.lastHighlight = {
      structure: 'Priority Queue',
      orderId: removed.id,
      action: 'PRIORITY_SERVE',
      timestamp: Date.now(),
    };
    return { served: completed || removed, state: this.commit() };
  }

  logPeek(structure: QueueOperationEvent['structure'], summary: string, orderId?: string): PersistedServerState {
    this.operationLog = [createLogEvent(structure, 'PEEK', summary, orderId), ...this.operationLog].slice(0, 40);
    return this.commit();
  }

  clearHistory(): { remainingCount: number; state: PersistedServerState } {
    const remainingPending = this.dynamicArray.toArray().filter((o) => o.status === 'Pending');
    this.dynamicArray.clear();
    for (const p of remainingPending) {
      this.dynamicArray.push(p);
    }
    this.operationLog = [
      createLogEvent(
        'Dynamic Array',
        'RESET',
        `Cleared completed order history; ${remainingPending.length} pending orders preserved.`
      ),
      ...this.operationLog,
    ].slice(0, 40);
    return { remainingCount: remainingPending.length, state: this.commit() };
  }

  clearAll(): PersistedServerState {
    this.dynamicArray = new DynamicArray<Order>(ARRAY_CAPACITY);
    this.normalQueue = new NormalQueue<Order>(ARRAY_CAPACITY);
    this.circularQueue = new CircularQueue<Order>(ARRAY_CAPACITY);
    this.priorityQueue = new PriorityQueue<Order>(ARRAY_CAPACITY);
    this.nextOrderNumber = 1001;
    this.nextSequence = 1;
    this.operationLog = [];
    this.lastServedOrder = null;
    this.lastHighlight = {
      structure: 'Dynamic Array',
      action: 'RESET',
      timestamp: Date.now(),
    };
    this.recentRequests.clear();
    return this.commit();
  }
}

const store = new ServerCanteenStore();
const sseClients = new Set<express.Response>();

function broadcastSync(state: PersistedServerState, meta?: { event: string; order?: Order }): void {
  const payload = JSON.stringify({ state, meta: meta || { event: 'sync' } });
  const message = `event: sync\ndata: ${payload}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(message);
    } catch {
      sseClients.delete(res);
    }
  }
}

// Keep SSE connections open through reverse proxies
setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 25000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Current authoritative queue state
  app.get('/api/state', (_req, res) => {
    res.json({ state: store.getSnapshot() });
  });

  // Live Server-Sent Events stream for laptops, digital screens, and phones
  app.get('/api/orders/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const initialPayload = JSON.stringify({
      state: store.getSnapshot(),
      meta: { event: 'init' },
    });
    res.write(`event: sync\ndata: ${initialPayload}\n\n`);

    sseClients.add(res);
    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  // Create order (from mobile QR menu, scanner, or laptop counter form)
  app.post('/api/orders', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }

    const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const tableNumber = typeof body.tableNumber === 'string' ? body.tableNumber.trim() : '';
    const foodItem = typeof body.foodItem === 'string' ? body.foodItem.trim() : '';
    const quantity = Number(body.quantity);
    const orderTypeRaw = body.orderType;
    const specialInstructions =
      typeof body.specialInstructions === 'string' ? body.specialInstructions.trim().slice(0, 120) : '';
    const sourceRaw = body.source;
    const source: 'mobile-qr' | 'scanner' | 'counter' =
      sourceRaw === 'mobile-qr' || sourceRaw === 'scanner' ? sourceRaw : 'counter';
    const clientRequestId =
      typeof body.clientRequestId === 'string' && body.clientRequestId.length <= 64
        ? body.clientRequestId.trim()
        : undefined;

    if (customerName.length < 2 || customerName.length > 60) {
      res.status(400).json({ error: 'Customer name must be 2–60 characters.' });
      return;
    }
    if (!TABLE_PATTERN.test(tableNumber)) {
      res.status(400).json({ error: 'Enter a valid table number (e.g. T-01 to T-50).' });
      return;
    }
    if (!foodItem || foodItem.length > 80) {
      res.status(400).json({ error: 'Please select a valid food item.' });
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      res.status(400).json({ error: 'Quantity must be a whole number between 1 and 20.' });
      return;
    }
    if (orderTypeRaw !== 'Normal' && orderTypeRaw !== 'Urgent') {
      res.status(400).json({ error: 'Order type must be Normal or Urgent.' });
      return;
    }

    // Mobile QR orders must select from the trusted server menu catalog
    const menuMatch = lookupMenu(foodItem);
    if (!menuMatch && source === 'mobile-qr') {
      res.status(400).json({ error: 'Selected dish is not on the canteen menu.' });
      return;
    }

    const customUnitPrice =
      !menuMatch && typeof body.unitPrice === 'number' && Number.isFinite(body.unitPrice)
        ? body.unitPrice
        : undefined;

    const result = store.placeOrder({
      customerName,
      tableNumber,
      foodItem,
      quantity,
      orderType: orderTypeRaw,
      specialInstructions,
      customUnitPrice,
      source,
      clientRequestId,
    });

    if (!result.duplicate) {
      broadcastSync(result.state, { event: 'order_created', order: result.order });
    }
    res.status(result.duplicate ? 200 : 201).json(result);
  });

  app.post('/api/orders/serve-next', (_req, res) => {
    const result = store.serveNextOrder();
    if (result.served) {
      broadcastSync(result.state, { event: 'order_served', order: result.served });
    }
    res.json(result);
  });

  app.post('/api/orders/serve', (req, res) => {
    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
    if (!ORDER_ID_PATTERN.test(orderId)) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const result = store.serveSpecificOrder(orderId);
    if (result.served) {
      broadcastSync(result.state, { event: 'order_served', order: result.served });
    }
    res.json(result);
  });

  app.post('/api/orders/dequeue-normal', (_req, res) => {
    const result = store.dequeueNormal();
    if (result.served) {
      broadcastSync(result.state, { event: 'order_served', order: result.served });
    }
    res.json(result);
  });

  app.post('/api/orders/dequeue-circular', (_req, res) => {
    const result = store.dequeueCircular();
    if (result.served) {
      broadcastSync(result.state, { event: 'order_served', order: result.served });
    }
    res.json(result);
  });

  app.post('/api/orders/remove-highest-priority', (_req, res) => {
    const result = store.removeHighestPriority();
    if (result.served) {
      broadcastSync(result.state, { event: 'order_served', order: result.served });
    }
    res.json(result);
  });

  app.post('/api/orders/peek', (req, res) => {
    const structure = req.body?.structure;
    const summary = typeof req.body?.summary === 'string' ? req.body.summary.trim().slice(0, 180) : '';
    const orderId =
      typeof req.body?.orderId === 'string' && ORDER_ID_PATTERN.test(req.body.orderId)
        ? req.body.orderId
        : undefined;
    if (!ALLOWED_STRUCTURES.has(structure) || !summary) {
      res.status(400).json({ error: 'Invalid peek log payload.' });
      return;
    }
    const state = store.logPeek(structure, summary, orderId);
    broadcastSync(state, { event: 'peek' });
    res.json({ state });
  });

  app.post('/api/orders/clear-history', (_req, res) => {
    const result = store.clearHistory();
    broadcastSync(result.state, { event: 'history_cleared' });
    res.json(result);
  });

  app.post('/api/orders/clear-all', (_req, res) => {
    const state = store.clearAll();
    broadcastSync(state, { event: 'all_cleared' });
    res.json({ state });
  });

  // Frontend static/dev middleware
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SDMIT CampusBite live server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SDMIT CampusBite server:', err);
  process.exit(1);
});
