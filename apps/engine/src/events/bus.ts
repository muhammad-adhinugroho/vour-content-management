export interface StreamEvent {
  type: string;
  editId?: string;
  jobId?: string;
  payload: unknown;
  at: number;
}

type Listener = (ev: StreamEvent) => void;

class EventBus {
  private listeners = new Set<Listener>();

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  emit(type: string, payload: unknown, meta: { editId?: string; jobId?: string } = {}): void {
    const ev: StreamEvent = { type, payload, ...meta, at: Date.now() };
    for (const fn of this.listeners) {
      try {
        fn(ev);
      } catch {
        // Ignore broken listener
      }
    }
  }
}

export const eventBus = new EventBus();
