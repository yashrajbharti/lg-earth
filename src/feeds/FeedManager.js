import { fetchEarthquakes } from './earthquakes.js';
import { fetchSatellites, propagateSatellites } from './satellites.js';
import { fetchFlights, advanceFlights } from './flights.js';
import { fetchSubmarineCables, getFallbackCables } from './cables.js';

/**
 * Coordinates all 4 public geospatial feeds, status tracking,
 * periodic refreshes, and smooth real-time propagation for satellites & aircraft.
 */
export class FeedManager {
  constructor() {
    this.status = {
      earthquakes: 'loading',
      satellites: 'loading',
      flights: 'loading',
      cables: 'loading',
    };

    this.earthquakes = [];
    this.satelliteCatalog = null;
    this.satellites = [];
    this.rawFlights = [];
    this.flights = [];
    this.cables = getFallbackCables();

    this.listeners = new Set();
    this._timers = [];
  }

  onUpdate(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  _notify(reason = 'data') {
    for (const cb of this.listeners) cb(this, reason);
  }

  getTotalEntities() {
    return (
      this.earthquakes.length +
      this.satellites.length +
      this.flights.length +
      this.cables.length
    );
  }

  async start() {
    // Load all 4 feeds concurrently
    await Promise.all([
      this.refreshEarthquakes(),
      this.refreshSatellites(),
      this.refreshFlights(),
      this.refreshCables(),
    ]);

    // Periodic refreshes
    this._timers.push(setInterval(() => this.refreshEarthquakes(), 180_000));
    this._timers.push(setInterval(() => this.refreshFlights(), 60_000));
    this._timers.push(setInterval(() => this.refreshSatellites(), 900_000));

    // Smooth real-time orbital & aircraft kinematic propagation (~10 Hz -> silky & lightweight)
    this._timers.push(
      setInterval(() => {
        const now = new Date();
        if (this.satelliteCatalog) {
          this.satellites = propagateSatellites(this.satelliteCatalog, now);
        }
        if (this.rawFlights.length) {
          this.flights = advanceFlights(this.rawFlights, now.getTime());
        }
        this._notify('tick');
      }, 140)
    );
  }

  async refreshEarthquakes() {
    const res = await fetchEarthquakes();
    this.status.earthquakes = res.status;
    this.earthquakes = res.items;
    this._notify('earthquakes');
  }

  async refreshSatellites() {
    const res = await fetchSatellites();
    this.status.satellites = res.status;
    this.satelliteCatalog = res;
    this.satellites = propagateSatellites(res, new Date());
    this._notify('satellites');
  }

  async refreshFlights() {
    const res = await fetchFlights();
    this.status.flights = res.status;
    this.rawFlights = res.items;
    this.flights = advanceFlights(this.rawFlights, Date.now());
    this._notify('flights');
  }

  async refreshCables() {
    const res = await fetchSubmarineCables();
    this.status.cables = res.status;
    this.cables = res.items;
    this._notify('cables');
  }

  stop() {
    for (const t of this._timers) clearInterval(t);
    this._timers = [];
  }
}
