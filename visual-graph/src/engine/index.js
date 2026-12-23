// The project's C++ routing code (AdjList), running in the page as WebAssembly.
// engine.wasm is built from ../../../wasm/engine.cpp; see the root README.
import engineUrl from './engine.wasm';
import { airports, airportIndex, routes } from '../data/network';

/**
 * Starts the engine, gives it the network, and returns its search. Answers have
 * the shape of GET /api/v1/routes, errors included.
 */
export async function startEngine(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes);
  const engine = instance.exports;
  engine._initialize();
  airports.forEach(({ id, lat, lng }) => {
    const [a, b, c] = [...id].map((letter) => letter.charCodeAt(0));
    engine.add_airport(a | (b << 8) | (c << 16), lat, lng);
  });
  routes.forEach(([from, to]) => engine.add_route(from, to));

  return (source, destination, mode) => {
    const from = airportIndex(source);
    const to = airportIndex(destination);
    if (from < 0 || to < 0) {
      return { error: { code: 'UNKNOWN_AIRPORT', message: 'source or destination was not found' } };
    }
    const byDistance = mode === 'distance';
    const count = engine.find_route(from, to, byDistance ? 1 : 0);
    if (count === 0) {
      return { error: { code: 'NO_ROUTE', message: `No route between ${source} and ${destination}` } };
    }
    const stops = Array.from({ length: count }, (_, i) => airports[engine.route_stop(i)]);
    return {
      source,
      destination,
      mode,
      algorithm: byDistance ? 'dijkstra' : 'bfs',
      path: stops.map(({ id }) => id),
      hops: count - 1,
      ...(byDistance && { distanceKm: engine.route_km() }),
      coordinates: stops.map(({ id, lat, lng }) => ({ code: id, lat, lng })),
    };
  };
}

const TIMEOUT_MS = 8000;

// A connection can hang without failing, so stop waiting at some point.
async function download() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(engineUrl, { signal: controller.signal });
    if (!res.ok) throw new Error(`engine.wasm: HTTP ${res.status}`);
    return await res.arrayBuffer();
  } finally {
    clearTimeout(timer);
  }
}

let search;

/** Fetches the engine once. A failed load is forgotten, so the next call tries again. */
export function loadEngine() {
  if (!search) {
    search = download().then(startEngine);
    search.catch(() => { search = undefined; });
  }
  return search;
}
