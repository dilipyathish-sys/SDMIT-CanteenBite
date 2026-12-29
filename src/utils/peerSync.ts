import Peer, { DataConnection } from 'peerjs';
import type { Order, OrderType } from '../types/order';

const KITCHEN_ID_STORAGE_KEY = 'sdmit_campusbite_kitchen_id_v1';
const KITCHEN_ID_PATTERN = /^[a-z0-9][a-z0-9-]{3,46}[a-z0-9]$/i;

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  },
};

export type PeerHostStatus = 'idle' | 'connecting' | 'ready' | 'error';

export interface PeerOrderPayload {
  customerName: string;
  tableNumber: string;
  foodItem: string;
  quantity: number;
  unitPrice?: number;
  orderType: OrderType;
  specialInstructions: string;
  clientRequestId?: string;
}

type PeerInboundMessage =
  | { type: 'PLACE_ORDER'; payload: PeerOrderPayload }
  | { type: 'PING' };

type PeerOutboundMessage =
  | { type: 'ORDER_ACK'; order: Order; requestId?: string }
  | { type: 'ORDER_ERROR'; error: string; requestId?: string }
  | { type: 'PONG' };

function generateKitchenId(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `sdmit-cb-${suffix}`;
}

export function getOrCreateKitchenId(): string {
  if (typeof window === 'undefined') return 'sdmit-cb-display';
  try {
    const saved = window.localStorage.getItem(KITCHEN_ID_STORAGE_KEY);
    if (saved && KITCHEN_ID_PATTERN.test(saved)) {
      return saved.toLowerCase();
    }
    const created = generateKitchenId();
    window.localStorage.setItem(KITCHEN_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateKitchenId();
  }
}

export function getKitchenIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('kitchen');
    if (!raw) return null;
    const trimmed = raw.trim().toLowerCase();
    if (!KITCHEN_ID_PATTERN.test(trimmed)) return null;
    return trimmed;
  } catch {
    return null;
  }
}

function sanitizeIncomingOrder(raw: unknown): PeerOrderPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const customerName = typeof obj.customerName === 'string' ? obj.customerName.trim().slice(0, 60) : '';
  const tableNumber = typeof obj.tableNumber === 'string' ? obj.tableNumber.trim().toUpperCase().slice(0, 16) : '';
  const foodItem = typeof obj.foodItem === 'string' ? obj.foodItem.trim().slice(0, 80) : '';
  const quantity = Math.round(Number(obj.quantity));
  const orderType: OrderType = obj.orderType === 'Urgent' ? 'Urgent' : 'Normal';
  const specialInstructions =
    typeof obj.specialInstructions === 'string' ? obj.specialInstructions.trim().slice(0, 120) : '';
  const clientRequestId =
    typeof obj.clientRequestId === 'string' && obj.clientRequestId.length <= 64
      ? obj.clientRequestId.trim()
      : undefined;

  if (customerName.length < 2 || !tableNumber || !foodItem) return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return null;

  return {
    customerName,
    tableNumber,
    foodItem,
    quantity,
    orderType,
    specialInstructions,
    clientRequestId,
  };
}

/**
 * Starts the laptop/display PeerJS host so mobile QR orders on static hosts
 * (like GitHub Pages) arrive directly in real time with zero backend server.
 */
export function startKitchenHost(
  kitchenId: string,
  callbacks: {
    onStatusChange: (status: PeerHostStatus) => void;
    onIncomingOrder: (payload: PeerOrderPayload) => Order | null;
  }
): () => void {
  let destroyed = false;
  let retryTimer: number | null = null;
  let peer: Peer | null = null;

  const scheduleReconnect = () => {
    if (destroyed || retryTimer !== null) return;
    retryTimer = window.setTimeout(() => {
      retryTimer = null;
      if (destroyed) return;
      if (peer && !peer.destroyed) {
        try {
          peer.reconnect();
          return;
        } catch {
          peer.destroy();
        }
      }
      initPeer();
    }, 3000);
  };

  const handleConnection = (conn: DataConnection) => {
    conn.on('data', (raw: unknown) => {
      if (!raw || typeof raw !== 'object') return;
      const msg = raw as PeerInboundMessage;

      if (msg.type === 'PING') {
        const pong: PeerOutboundMessage = { type: 'PONG' };
        conn.send(pong);
        return;
      }

      if (msg.type === 'PLACE_ORDER') {
        const sanitized = sanitizeIncomingOrder(msg.payload);
        if (!sanitized) {
          const errMsg: PeerOutboundMessage = {
            type: 'ORDER_ERROR',
            error: 'Invalid order details received.',
            requestId: msg.payload?.clientRequestId,
          };
          conn.send(errMsg);
          return;
        }

        const created = callbacks.onIncomingOrder(sanitized);
        if (created) {
          const ack: PeerOutboundMessage = {
            type: 'ORDER_ACK',
            order: created,
            requestId: sanitized.clientRequestId,
          };
          conn.send(ack);
        } else {
          const errMsg: PeerOutboundMessage = {
            type: 'ORDER_ERROR',
            error: 'Could not record order on display.',
            requestId: sanitized.clientRequestId,
          };
          conn.send(errMsg);
        }
      }
    });
  };

  const initPeer = () => {
    if (destroyed) return;
    callbacks.onStatusChange('connecting');
    try {
      peer = new Peer(kitchenId, PEER_CONFIG);
      peer.on('open', () => {
        if (!destroyed) callbacks.onStatusChange('ready');
      });
      peer.on('connection', handleConnection);
      peer.on('disconnected', () => {
        if (!destroyed) {
          callbacks.onStatusChange('connecting');
          scheduleReconnect();
        }
      });
      peer.on('error', (err) => {
        if (destroyed) return;
        // If ID is briefly still held after a refresh, retry shortly
        if (err.type === 'unavailable-id' || err.type === 'network' || err.type === 'server-error') {
          callbacks.onStatusChange('connecting');
          scheduleReconnect();
        } else {
          callbacks.onStatusChange('error');
        }
      });
    } catch {
      callbacks.onStatusChange('error');
      scheduleReconnect();
    }
  };

  initPeer();

  return () => {
    destroyed = true;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    try {
      peer?.destroy();
    } catch {
      // ignore teardown errors
    }
  };
}

/**
 * Sends a mobile QR order directly over WebRTC to the paired laptop display
 * when running on a static host like GitHub Pages.
 */
export function sendOrderToKitchen(
  kitchenId: string,
  payload: PeerOrderPayload,
  timeoutMs = 12000
): Promise<{ ok: true; order: Order } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    let settled = false;
    let peer: Peer | null = null;
    let timer: number | null = null;

    const finish = (result: { ok: true; order: Order } | { ok: false; error: string }) => {
      if (settled) return;
      settled = true;
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      window.setTimeout(() => {
        try {
          peer?.destroy();
        } catch {
          // ignore
        }
      }, 250);
      resolve(result);
    };

    timer = window.setTimeout(() => {
      finish({
        ok: false,
        error:
          'Could not reach the canteen display. Make sure the SDMIT CampusBite dashboard is open on the laptop screen and try again.',
      });
    }, timeoutMs);

    try {
      peer = new Peer(PEER_CONFIG);

      peer.on('open', () => {
        if (settled || !peer) return;
        const conn = peer.connect(kitchenId, { reliable: true });

        conn.on('open', () => {
          if (settled) return;
          const msg: PeerInboundMessage = { type: 'PLACE_ORDER', payload };
          conn.send(msg);
        });

        conn.on('data', (raw: unknown) => {
          if (settled || !raw || typeof raw !== 'object') return;
          const msg = raw as PeerOutboundMessage;
          if (msg.type === 'ORDER_ACK' && msg.order) {
            finish({ ok: true, order: msg.order });
          } else if (msg.type === 'ORDER_ERROR') {
            finish({ ok: false, error: msg.error || 'Display rejected the order.' });
          }
        });

        conn.on('error', () => {
          finish({
            ok: false,
            error:
              'Connection to canteen display dropped. Check your internet and try again.',
          });
        });
      });

      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') {
          finish({
            ok: false,
            error:
              'Canteen display is offline. Please ask the counter to keep the SDMIT CampusBite dashboard open.',
          });
        } else {
          finish({
            ok: false,
            error: 'Unable to connect to the canteen display right now. Please try again.',
          });
        }
      });
    } catch {
      finish({
        ok: false,
        error: 'Unable to start live connection to the canteen display.',
      });
    }
  });
}
