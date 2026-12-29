/**
 * Core Data Structures Implementation for Canteen Order Management System
 * -------------------------------------------------------------------------
 * Implements four genuine, working data structures from scratch:
 * 1. DynamicArray<T>   - Resizable contiguous memory array (doubles capacity when full)
 * 2. NormalQueue<T>    - Dynamic Array-based FIFO Queue with explicit FRONT & REAR pointers
 * 3. CircularQueue<T>  - Dynamic Array-based Circular Queue with wrap-around & auto-resize
 * 4. PriorityQueue<T>  - Priority-ordered Queue (Urgent > Normal, FIFO within each tier)
 */

export interface DynamicArraySnapshot<T> {
  buffer: (T | null)[];
  length: number;
  capacity: number;
  resizeCount: number;
}

/**
 * 1. DYNAMIC ARRAY
 * Uses an explicit fixed-capacity backing buffer that dynamically doubles its
 * capacity whenever length === capacity, copying existing elements into the
 * newly allocated memory block.
 */
export class DynamicArray<T> {
  private buffer: (T | null)[];
  private length: number;
  private capacity: number;
  private resizeCount: number;

  constructor(initialCapacity = 30) {
    this.capacity = Math.max(2, initialCapacity);
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.length = 0;
    this.resizeCount = 0;
  }

  /**
   * Doubles the backing array capacity and copies existing elements sequentially.
   * Time Complexity: O(n) during resize, O(1) amortized for push.
   */
  private resize(newCapacity: number): { oldCapacity: number; newCapacity: number } {
    const oldCapacity = this.capacity;
    const nextBuffer = new Array<T | null>(newCapacity).fill(null);
    for (let i = 0; i < this.length; i++) {
      nextBuffer[i] = this.buffer[i];
    }
    this.buffer = nextBuffer;
    this.capacity = newCapacity;
    this.resizeCount++;
    return { oldCapacity, newCapacity };
  }

  /**
   * Appends a new element to the end of the Dynamic Array.
   * Triggers dynamic resizing (capacity * 2) if the array is currently full.
   */
  push(item: T): { index: number; resized: boolean; oldCapacity: number; newCapacity: number } {
    let resized = false;
    let oldCapacity = this.capacity;
    if (this.length === this.capacity) {
      const resizeInfo = this.resize(this.capacity * 2);
      resized = true;
      oldCapacity = resizeInfo.oldCapacity;
    }
    const insertIndex = this.length;
    this.buffer[insertIndex] = item;
    this.length++;
    return {
      index: insertIndex,
      resized,
      oldCapacity,
      newCapacity: this.capacity,
    };
  }

  get(index: number): T | null {
    if (index < 0 || index >= this.length) return null;
    return this.buffer[index];
  }

  set(index: number, item: T): boolean {
    if (index < 0 || index >= this.length) return false;
    this.buffer[index] = item;
    return true;
  }

  findIndex(predicate: (item: T) => boolean): number {
    for (let i = 0; i < this.length; i++) {
      const item = this.buffer[i];
      if (item !== null && predicate(item)) {
        return i;
      }
    }
    return -1;
  }

  updateWhere(predicate: (item: T) => boolean, updater: (item: T) => T): boolean {
    const idx = this.findIndex(predicate);
    if (idx === -1) return false;
    const current = this.buffer[idx];
    if (current === null) return false;
    this.buffer[idx] = updater(current);
    return true;
  }

  removeAt(index: number): T | null {
    if (index < 0 || index >= this.length) return null;
    const removed = this.buffer[index];
    for (let i = index; i < this.length - 1; i++) {
      this.buffer[i] = this.buffer[i + 1];
    }
    this.buffer[this.length - 1] = null;
    this.length--;
    return removed;
  }

  toArray(): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.length; i++) {
      const item = this.buffer[i];
      if (item !== null) result.push(item);
    }
    return result;
  }

  size(): number {
    return this.length;
  }

  getCapacity(): number {
    return this.capacity;
  }

  clear(): void {
    this.capacity = 30;
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.length = 0;
    this.resizeCount = 0;
  }

  getSnapshot(): DynamicArraySnapshot<T> {
    return {
      buffer: [...this.buffer],
      length: this.length,
      capacity: this.capacity,
      resizeCount: this.resizeCount,
    };
  }

  static fromSnapshot<T>(snapshot: DynamicArraySnapshot<T>): DynamicArray<T> {
    const arr = new DynamicArray<T>(snapshot.capacity || 30);
    arr.buffer = [...snapshot.buffer];
    arr.length = snapshot.length;
    arr.capacity = snapshot.capacity;
    arr.resizeCount = snapshot.resizeCount || 0;
    return arr;
  }
}

export interface NormalQueueSnapshot<T> {
  buffer: (T | null)[];
  front: number;
  rear: number;
  count: number;
  capacity: number;
  resizeCount: number;
}

/**
 * 2. NORMAL QUEUE (FIFO - First In, First Out)
 * Implemented using a Dynamic Array with explicit FRONT and REAR indices.
 * - Enqueue inserts at REAR + 1 (compacting or doubling capacity when REAR reaches the end).
 * - Dequeue removes from FRONT and advances FRONT + 1.
 */
export class NormalQueue<T> {
  private buffer: (T | null)[];
  private front: number;
  private rear: number;
  private count: number;
  private capacity: number;
  private resizeCount: number;

  constructor(initialCapacity = 30) {
    this.capacity = Math.max(4, initialCapacity);
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.count = 0;
    this.resizeCount = 0;
  }

  isEmpty(): boolean {
    return this.count === 0;
  }

  size(): number {
    return this.count;
  }

  /**
   * Reclaims leading empty slots or doubles capacity when REAR reaches array boundary.
   */
  private compactOrResize(): { resized: boolean; compacted: boolean; oldCapacity: number; newCapacity: number } {
    const oldCapacity = this.capacity;
    let resized = false;
    let compacted = false;

    // If all slots are occupied, double capacity
    const targetCapacity = this.count === this.capacity ? this.capacity * 2 : this.capacity;
    if (targetCapacity > this.capacity) {
      resized = true;
      this.resizeCount++;
    } else {
      compacted = true;
    }

    const nextBuffer = new Array<T | null>(targetCapacity).fill(null);
    for (let i = 0; i < this.count; i++) {
      nextBuffer[i] = this.buffer[this.front + i];
    }

    this.buffer = nextBuffer;
    this.capacity = targetCapacity;
    this.front = this.count > 0 ? 0 : -1;
    this.rear = this.count > 0 ? this.count - 1 : -1;

    return { resized, compacted, oldCapacity, newCapacity: this.capacity };
  }

  /**
   * ENQUEUE: Adds a normal order at the REAR of the FIFO queue.
   */
  enqueue(item: T): {
    index: number;
    resized: boolean;
    compacted: boolean;
    oldCapacity: number;
    newCapacity: number;
  } {
    let resized = false;
    let compacted = false;
    let oldCapacity = this.capacity;

    if (this.isEmpty()) {
      this.front = 0;
      this.rear = 0;
      this.buffer[0] = item;
      this.count = 1;
      return { index: 0, resized, compacted, oldCapacity, newCapacity: this.capacity };
    }

    if (this.rear + 1 >= this.capacity) {
      const info = this.compactOrResize();
      resized = info.resized;
      compacted = info.compacted;
      oldCapacity = info.oldCapacity;
    }

    this.rear++;
    this.buffer[this.rear] = item;
    this.count++;

    return {
      index: this.rear,
      resized,
      compacted,
      oldCapacity,
      newCapacity: this.capacity,
    };
  }

  /**
   * DEQUEUE: Removes and returns the oldest normal order from FRONT.
   */
  dequeue(): T | null {
    if (this.isEmpty()) return null;

    const item = this.buffer[this.front];
    this.buffer[this.front] = null;
    this.count--;

    if (this.count === 0) {
      this.front = -1;
      this.rear = -1;
    } else {
      this.front++;
    }

    return item;
  }

  /**
   * PEEK: Inspects the FRONT element without removing it.
   */
  peek(): T | null {
    if (this.isEmpty() || this.front === -1) return null;
    return this.buffer[this.front];
  }

  /**
   * Removes a specific matching order safely (prevents double-serving if acted on via table).
   */
  removeWhere(predicate: (item: T) => boolean): T | null {
    if (this.isEmpty()) return null;
    const active = this.display();
    const targetIdx = active.findIndex(predicate);
    if (targetIdx === -1) return null;

    const [removed] = active.splice(targetIdx, 1);
    const nextBuffer = new Array<T | null>(this.capacity).fill(null);
    active.forEach((el, idx) => {
      nextBuffer[idx] = el;
    });
    this.buffer = nextBuffer;
    this.count = active.length;
    this.front = this.count > 0 ? 0 : -1;
    this.rear = this.count > 0 ? this.count - 1 : -1;
    return removed;
  }

  /**
   * DISPLAY: Returns all pending normal orders from FRONT to REAR.
   */
  display(): T[] {
    if (this.isEmpty()) return [];
    const items: T[] = [];
    for (let i = this.front; i <= this.rear; i++) {
      const val = this.buffer[i];
      if (val !== null) items.push(val);
    }
    return items;
  }

  clear(): void {
    this.capacity = 30;
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.count = 0;
    this.resizeCount = 0;
  }

  getSnapshot(): NormalQueueSnapshot<T> {
    return {
      buffer: [...this.buffer],
      front: this.front,
      rear: this.rear,
      count: this.count,
      capacity: this.capacity,
      resizeCount: this.resizeCount,
    };
  }

  static fromSnapshot<T>(snapshot: NormalQueueSnapshot<T>): NormalQueue<T> {
    const q = new NormalQueue<T>(snapshot.capacity || 30);
    q.buffer = [...snapshot.buffer];
    q.front = snapshot.front;
    q.rear = snapshot.rear;
    q.count = snapshot.count;
    q.capacity = snapshot.capacity;
    q.resizeCount = snapshot.resizeCount || 0;
    return q;
  }
}

export interface CircularQueueSnapshot<T> {
  buffer: (T | null)[];
  front: number;
  rear: number;
  count: number;
  capacity: number;
  wrapAroundCount: number;
  resizeCount: number;
}

/**
 * 3. CIRCULAR QUEUE (Dynamic Array with Circular Wrap-Around & Resizing)
 * Uses modulo arithmetic `(index + 1) % capacity` so free slots at the beginning
 * of the array (freed by earlier dequeues) are reused before resizing.
 * When `(rear + 1) % capacity === front` (queue is full), the backing array
 * dynamically doubles its capacity and unwraps elements linearly from FRONT to REAR.
 */
export class CircularQueue<T> {
  private buffer: (T | null)[];
  private front: number;
  private rear: number;
  private count: number;
  private capacity: number;
  private wrapAroundCount: number;
  private resizeCount: number;

  constructor(initialCapacity = 30) {
    this.capacity = Math.max(4, initialCapacity);
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.count = 0;
    this.wrapAroundCount = 0;
    this.resizeCount = 0;
  }

  isEmpty(): boolean {
    return this.count === 0;
  }

  isFull(): boolean {
    return this.count === this.capacity;
  }

  size(): number {
    return this.count;
  }

  getCapacity(): number {
    return this.capacity;
  }

  /**
   * DYNAMIC RESIZING:
   * Allocates a new array of `capacity * 2`, unwraps items in logical circular
   * order `(front + i) % oldCapacity` into indices `0..count-1`, and resets
   * `front = 0` and `rear = count - 1`.
   */
  private resize(): { oldCapacity: number; newCapacity: number } {
    const oldCapacity = this.capacity;
    const newCapacity = oldCapacity * 2;
    const nextBuffer = new Array<T | null>(newCapacity).fill(null);

    for (let i = 0; i < this.count; i++) {
      const circularIndex = (this.front + i) % oldCapacity;
      nextBuffer[i] = this.buffer[circularIndex];
    }

    this.buffer = nextBuffer;
    this.capacity = newCapacity;
    this.front = this.count > 0 ? 0 : -1;
    this.rear = this.count > 0 ? this.count - 1 : -1;
    this.resizeCount++;

    return { oldCapacity, newCapacity };
  }

  /**
   * ENQUEUE:
   * - Resizes dynamically if full.
   * - Advances `rear = (rear + 1) % capacity` (wrapping to index 0 when reaching capacity - 1).
   */
  enqueue(item: T): {
    index: number;
    wrappedAround: boolean;
    resized: boolean;
    oldCapacity: number;
    newCapacity: number;
  } {
    let resized = false;
    let oldCapacity = this.capacity;
    let wrappedAround = false;

    if (this.isFull()) {
      const info = this.resize();
      resized = true;
      oldCapacity = info.oldCapacity;
    }

    if (this.isEmpty()) {
      this.front = 0;
      this.rear = 0;
    } else {
      const nextRear = (this.rear + 1) % this.capacity;
      if (nextRear < this.rear) {
        wrappedAround = true;
        this.wrapAroundCount++;
      }
      this.rear = nextRear;
    }

    this.buffer[this.rear] = item;
    this.count++;

    return {
      index: this.rear,
      wrappedAround,
      resized,
      oldCapacity,
      newCapacity: this.capacity,
    };
  }

  /**
   * DEQUEUE:
   * - Removes item at `front`.
   * - Advances `front = (front + 1) % capacity`, handling wrap-around cleanly.
   */
  dequeue(): { item: T | null; removedIndex: number; wrappedAround: boolean } {
    if (this.isEmpty()) {
      return { item: null, removedIndex: -1, wrappedAround: false };
    }

    const removedIndex = this.front;
    const item = this.buffer[this.front];
    this.buffer[this.front] = null;
    this.count--;

    let wrappedAround = false;
    if (this.count === 0) {
      this.front = -1;
      this.rear = -1;
    } else {
      const nextFront = (this.front + 1) % this.capacity;
      if (nextFront < this.front) {
        wrappedAround = true;
        this.wrapAroundCount++;
      }
      this.front = nextFront;
    }

    return { item, removedIndex, wrappedAround };
  }

  peekFront(): T | null {
    if (this.isEmpty() || this.front === -1) return null;
    return this.buffer[this.front];
  }

  peekRear(): T | null {
    if (this.isEmpty() || this.rear === -1) return null;
    return this.buffer[this.rear];
  }

  /**
   * Removes a matching item while preserving circular sequence when an order
   * is cancelled/served from outside the circular dequeue button.
   */
  removeWhere(predicate: (item: T) => boolean): T | null {
    if (this.isEmpty()) return null;
    const active = this.displayQueue();
    const targetIdx = active.findIndex(predicate);
    if (targetIdx === -1) return null;

    const [removed] = active.splice(targetIdx, 1);
    const nextBuffer = new Array<T | null>(this.capacity).fill(null);
    active.forEach((el, idx) => {
      nextBuffer[idx] = el;
    });
    this.buffer = nextBuffer;
    this.count = active.length;
    this.front = this.count > 0 ? 0 : -1;
    this.rear = this.count > 0 ? this.count - 1 : -1;
    return removed;
  }

  /**
   * DISPLAY QUEUE: Returns active items in logical order from FRONT to REAR.
   */
  displayQueue(): T[] {
    if (this.isEmpty()) return [];
    const items: T[] = [];
    for (let i = 0; i < this.count; i++) {
      const idx = (this.front + i) % this.capacity;
      const val = this.buffer[idx];
      if (val !== null) items.push(val);
    }
    return items;
  }

  clear(): void {
    this.capacity = 30;
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.count = 0;
    this.wrapAroundCount = 0;
    this.resizeCount = 0;
  }

  getSnapshot(): CircularQueueSnapshot<T> {
    return {
      buffer: [...this.buffer],
      front: this.front,
      rear: this.rear,
      count: this.count,
      capacity: this.capacity,
      wrapAroundCount: this.wrapAroundCount,
      resizeCount: this.resizeCount,
    };
  }

  static fromSnapshot<T>(snapshot: CircularQueueSnapshot<T>): CircularQueue<T> {
    const cq = new CircularQueue<T>(snapshot.capacity || 30);
    cq.buffer = [...snapshot.buffer];
    cq.front = snapshot.front;
    cq.rear = snapshot.rear;
    cq.count = snapshot.count;
    cq.capacity = snapshot.capacity;
    cq.wrapAroundCount = snapshot.wrapAroundCount || 0;
    cq.resizeCount = snapshot.resizeCount || 0;
    return cq;
  }
}

export interface Prioritizable {
  orderType: 'Urgent' | 'Normal';
  sequence: number;
}

export interface PriorityQueueSnapshot<T> {
  buffer: (T | null)[];
  length: number;
  capacity: number;
  resizeCount: number;
}

/**
 * 4. PRIORITY QUEUE
 * Rules enforced:
 * - Urgent orders (priority = 1) ALWAYS precede Normal orders (priority = 2).
 * - Within the same priority tier, orders follow strict FIFO using arrival sequence.
 * - When no Urgent orders remain, Normal orders are served in FIFO order.
 *
 * Uses a Dynamic Array kept sorted by `(priority, sequence)` via insertion shift,
 * giving O(1) peekHighestPriority() and clear visual inspection of priority tiers.
 */
export class PriorityQueue<T extends Prioritizable> {
  private buffer: (T | null)[];
  private length: number;
  private capacity: number;
  private resizeCount: number;

  constructor(initialCapacity = 30) {
    this.capacity = Math.max(4, initialCapacity);
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.length = 0;
    this.resizeCount = 0;
  }

  private getPriorityRank(item: T): number {
    return item.orderType === 'Urgent' ? 1 : 2;
  }

  /**
   * Returns negative if `a` should be served BEFORE `b`.
   */
  private compare(a: T, b: T): number {
    const rankDiff = this.getPriorityRank(a) - this.getPriorityRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.sequence - b.sequence;
  }

  private resize(): { oldCapacity: number; newCapacity: number } {
    const oldCapacity = this.capacity;
    const newCapacity = oldCapacity * 2;
    const nextBuffer = new Array<T | null>(newCapacity).fill(null);
    for (let i = 0; i < this.length; i++) {
      nextBuffer[i] = this.buffer[i];
    }
    this.buffer = nextBuffer;
    this.capacity = newCapacity;
    this.resizeCount++;
    return { oldCapacity, newCapacity };
  }

  isEmpty(): boolean {
    return this.length === 0;
  }

  size(): number {
    return this.length;
  }

  /**
   * INSERT PRIORITY ORDER:
   * Shifts lower-priority (or later same-priority) items right and places the
   * incoming order at its exact priority-FIFO position.
   */
  insertPriorityOrder(item: T): {
    insertedIndex: number;
    resized: boolean;
    oldCapacity: number;
    newCapacity: number;
  } {
    let resized = false;
    let oldCapacity = this.capacity;
    if (this.length === this.capacity) {
      const info = this.resize();
      resized = true;
      oldCapacity = info.oldCapacity;
    }

    let i = this.length - 1;
    while (i >= 0) {
      const current = this.buffer[i];
      if (current !== null && this.compare(item, current) < 0) {
        this.buffer[i + 1] = current;
        i--;
      } else {
        break;
      }
    }

    const insertedIndex = i + 1;
    this.buffer[insertedIndex] = item;
    this.length++;

    return {
      insertedIndex,
      resized,
      oldCapacity,
      newCapacity: this.capacity,
    };
  }

  /**
   * REMOVE HIGHEST PRIORITY ORDER:
   * Removes and returns index 0 (oldest Urgent order, or oldest Normal if no Urgent).
   */
  removeHighestPriorityOrder(): T | null {
    if (this.isEmpty()) return null;
    const highest = this.buffer[0];
    for (let i = 0; i < this.length - 1; i++) {
      this.buffer[i] = this.buffer[i + 1];
    }
    this.buffer[this.length - 1] = null;
    this.length--;
    return highest;
  }

  /**
   * PEEK HIGHEST PRIORITY: Inspects index 0 without removing it.
   */
  peekHighestPriority(): T | null {
    if (this.isEmpty()) return null;
    return this.buffer[0];
  }

  removeWhere(predicate: (item: T) => boolean): T | null {
    for (let i = 0; i < this.length; i++) {
      const current = this.buffer[i];
      if (current !== null && predicate(current)) {
        for (let j = i; j < this.length - 1; j++) {
          this.buffer[j] = this.buffer[j + 1];
        }
        this.buffer[this.length - 1] = null;
        this.length--;
        return current;
      }
    }
    return null;
  }

  /**
   * DISPLAY PRIORITY QUEUE: Returns all items in serving priority order.
   */
  displayPriorityQueue(): T[] {
    const items: T[] = [];
    for (let i = 0; i < this.length; i++) {
      const val = this.buffer[i];
      if (val !== null) items.push(val);
    }
    return items;
  }

  clear(): void {
    this.capacity = 30;
    this.buffer = new Array<T | null>(this.capacity).fill(null);
    this.length = 0;
    this.resizeCount = 0;
  }

  getSnapshot(): PriorityQueueSnapshot<T> {
    return {
      buffer: [...this.buffer],
      length: this.length,
      capacity: this.capacity,
      resizeCount: this.resizeCount,
    };
  }

  static fromSnapshot<T extends Prioritizable>(snapshot: PriorityQueueSnapshot<T>): PriorityQueue<T> {
    const pq = new PriorityQueue<T>(snapshot.capacity || 30);
    pq.buffer = [...snapshot.buffer];
    pq.length = snapshot.length;
    pq.capacity = snapshot.capacity;
    pq.resizeCount = snapshot.resizeCount || 0;
    return pq;
  }
}
