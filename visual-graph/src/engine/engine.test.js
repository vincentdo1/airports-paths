import { readFileSync } from 'fs';
import path from 'path';
import { airports, routes } from '../data/network';
import { loadEngine, startEngine } from './index';

const wasm = readFileSync(path.join(__dirname, 'engine.wasm'));

// What the same C++ answers when it is compiled for the server instead. CTest
// checks this file too: see tests/route_answers.cpp.
const answers = readFileSync(path.join(__dirname, '../../../tests/route_answers.txt'), 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((line) => {
    const [ends, hops, distance, km] = line.split('|');
    const [from, to] = ends.split(' ');
    return { from, to, hops, distance, km: Number(km) };
  });

let findRoute;
beforeAll(async () => {
  findRoute = await startEngine(wasm);
});

test('has the network the server loads', () => {
  expect(airports).toHaveLength(500);
  expect(routes).toHaveLength(16379);
  expect(routes.flat().every((i) => i >= 0)).toBe(true);
});

test('gives the answers the native C++ engine gives', () => {
  expect(answers.length).toBeGreaterThan(500);
  answers.forEach(({ from, to, hops, distance, km }) => {
    const fewest = findRoute(from, to, 'hops');
    const shortest = findRoute(from, to, 'distance');
    if (!hops) {
      expect(fewest.error.code).toBe('NO_ROUTE');
      expect(shortest.error.code).toBe('NO_ROUTE');
      return;
    }
    expect(fewest.path.join(' ')).toBe(hops);
    expect(shortest.path.join(' ')).toBe(distance);
    expect(Math.abs(shortest.distanceKm - km)).toBeLessThan(0.001);
  });
});

test('answers in the shape of the HTTP API', () => {
  expect(findRoute('PEK', 'JFK', 'distance')).toEqual({
    source: 'PEK',
    destination: 'JFK',
    mode: 'distance',
    algorithm: 'dijkstra',
    path: ['PEK', 'JFK'],
    hops: 1,
    distanceKm: expect.closeTo(10972.2, 1),
    coordinates: [
      { code: 'PEK', lat: expect.closeTo(40.0801, 3), lng: expect.closeTo(116.585, 3) },
      { code: 'JFK', lat: expect.closeTo(40.6398, 3), lng: expect.closeTo(-73.7789, 3) },
    ],
  });
  expect(findRoute('PEK', 'JFK', 'hops')).not.toHaveProperty('distanceKm');
  expect(findRoute('PEK', 'ZZZ', 'hops').error.code).toBe('UNKNOWN_AIRPORT');
});

test('gives up on a download that hangs', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn((url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  try {
    const waiting = expect(loadEngine()).rejects.toThrow('aborted');
    jest.advanceTimersByTime(8000);
    await waiting;
  } finally {
    jest.useRealTimers();
    delete global.fetch;
  }
});

test('fetches the engine once, and again after a failed load', async () => {
  const ok = { ok: true, arrayBuffer: async () => wasm };
  global.fetch = jest.fn()
    .mockRejectedValueOnce(new TypeError('network down'))
    .mockResolvedValueOnce({ ok: false, status: 404 })
    .mockResolvedValue(ok);
  try {
    await expect(loadEngine()).rejects.toThrow('network down');
    await expect(loadEngine()).rejects.toThrow('HTTP 404');
    const search = await loadEngine();
    expect(await loadEngine()).toBe(search);
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(search('PEK', 'JFK', 'hops').path).toEqual(['PEK', 'JFK']);
  } finally {
    delete global.fetch;
  }
});
