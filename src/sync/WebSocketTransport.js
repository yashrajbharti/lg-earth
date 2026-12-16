/**
 * Pluggable WebSocket transport for multi-PC LAN Liquid Galaxy rigs.
 * Connects to `server/ws-relay.mjs` (or any JSON broadcast relay).
 */
export class WebSocketTransport {
  constructor(url, channelName = 'panoglobe-sync-v1') {
    this.url = url;
    this.channelName = channelName;
    this.type = 'websocket';
    this.ws = null;
    this.handlers = new Set();
    this.statusHandlers = new Set();
    this.status = 'disconnected';
    this.shouldReconnect = true;
    this.retryMs = 1000;
    this.reconnectTimer = null;
  }

  connect() {
    this.shouldReconnect = true;
    this._open();
  }

  _open() {
    if (!this.url) return;
    this._setStatus('connecting');
    try {
      const ws = new WebSocket(this.url);
      this.ws = ws;

      ws.onopen = () => {
        this.retryMs = 1000;
        this._setStatus('connected');
        ws.send(JSON.stringify({ type: 'JOIN_CHANNEL', channel: this.channelName }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.channel && msg.channel !== this.channelName) return;
          for (const h of this.handlers) h(msg);
        } catch {
          // Ignore invalid JSON frames
        }
      };

      ws.onerror = () => {
        this._setStatus('error');
      };

      ws.onclose = () => {
        this._setStatus('disconnected');
        if (this.shouldReconnect) {
          this.reconnectTimer = setTimeout(() => {
            this.retryMs = Math.min(this.retryMs * 1.6, 8000);
            this._open();
          }, this.retryMs);
        }
      };
    } catch {
      this._setStatus('error');
    }
  }

  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ ...message, channel: this.channelName }));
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
    this.shouldReconnect = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this._setStatus('disconnected');
  }

  _setStatus(next) {
    this.status = next;
    for (const h of this.statusHandlers) h(next);
  }
}
