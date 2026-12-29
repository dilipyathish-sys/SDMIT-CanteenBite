export type OrderType = 'Normal' | 'Urgent';

export type OrderStatus = 'Pending' | 'Completed';

export interface Order {
  id: string;
  sequence: number;
  customerName: string;
  tableNumber: string;
  foodItem: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  itemImage: string;
  orderType: OrderType;
  specialInstructions: string;
  status: OrderStatus;
  createdAt: string;
  servedAt: string | null;
}

export interface CanteenMenuItem {
  name: string;
  category: 'Meals' | 'Snacks' | 'Beverages';
  prepMinutes: number;
  price: number;
  image: string;
  scanCode: string;
}

export type OperationType =
  | 'ENQUEUE'
  | 'DEQUEUE'
  | 'WRAP_AROUND'
  | 'RESIZE'
  | 'PRIORITY_INSERT'
  | 'PRIORITY_SERVE'
  | 'PEEK'
  | 'RESET';

export interface QueueOperationEvent {
  id: string;
  timestamp: string;
  structure: 'Dynamic Array' | 'Normal Queue' | 'Circular Queue' | 'Priority Queue' | 'Serve Engine';
  operation: OperationType;
  summary: string;
  orderId?: string;
}

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  variant: 'success' | 'error' | 'info' | 'urgent';
}
