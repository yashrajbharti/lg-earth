/**
 * Zero-backend same-origin multi-tab transport using BroadcastChannel,
 * with a localStorage `storage` event fallback for restricted contexts.
 */
export class BroadcastTransport {
  constructor(channelName = 'panoglobe-sync-v1') {
    this.channelName = channelName;
    this.type = 'broadcast';
    this.channel = null;
    this.handlers = new Set();
    this.statusHandlers = new Set();
    this.status = 'disconnected';
    this._onStorage = null;
  }

  connect() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(this.channelName);
      this.channel.onmessage = (event) => {
        if (event?.data) this._emit(event.data);
      };
      this._setStatus('connected');
      return;
    }

    // Fallback for environments without BroadcastChannel
    this._onStorage = (event) => {
      if (event.key !== `__${this.channelName}` || !event.newValue) return;
      try {
        const payload = JSON.parse(event.newValue);
        this._emit(payload);
      } catch {
        // Ignore malformed messages
      }
    };
    window.addEventListener('storage', this._onStorage);
    this._setStatus('connected');
  }

  send(message) {
    if (this.channel) {
      this.channel.postMessage(message);
      return;
    }
    try {
      localStorage.setItem(
        `__${this.channelName}`,
        JSON.stringify({ ...message, _nonce: Math.random() })
      );
    } catch {
      // Storage quota or private mode
    }
  }

  onMessage(handler) {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  onStatus(handler) {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  close() {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this._onStorage) {
      window.removeEventListener('storage', this._onStorage);
      this._onStorage = null;
    }
    this._setStatus('disconnected');
  }

  _emit(data) {
    for (const h of this.handlers) h(data);
  }

  _setStatus(next) {
    this.status = next;
    for (const h of this.statusHandlers) h(next);
  }
}
