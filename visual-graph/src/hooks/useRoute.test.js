import { renderHook, act } from '@testing-library/react';
import { loadEngine } from '../engine';
import { useRoute } from './useRoute';

jest.mock('../engine', () => ({ loadEngine: jest.fn() }));

const ROUTE = {
  source: 'PEK',
  destination: 'JFK',
  mode: 'hops',
  algorithm: 'bfs',
  path: ['PEK', 'JFK'],
  hops: 1,
  coordinates: [{ code: 'PEK', lat: 40, lng: 116 }, { code: 'JFK', lat: 40, lng: -73 }],
};

const findRoute = jest.fn();

beforeEach(() => {
  findRoute.mockReset().mockReturnValue(ROUTE);
  loadEngine.mockReset().mockResolvedValue(findRoute);
});

async function hookWith(source, destination) {
  const { result } = renderHook(() => useRoute());
  await act(async () => {
    result.current.setSource(source);
    result.current.setDestination(destination);
  });
  return result;
}

test('loads the engine with the page', async () => {
  await hookWith('', '');
  expect(loadEngine).toHaveBeenCalledTimes(1);
});

test('requires a source and destination', async () => {
  const result = await hookWith('PEK', ' ');
  await act(async () => { await result.current.requestRoute(); });
  expect(result.current.status).toBe('error');
  expect(result.current.error.code).toBe('MISSING_PARAMETER');
  expect(findRoute).not.toHaveBeenCalled();
});

test('exposes the route, its coordinates and the time it took', async () => {
  const result = await hookWith(' pek', 'JFK');
  await act(async () => { await result.current.requestRoute(); });
  expect(findRoute).toHaveBeenCalledWith('PEK', 'JFK', 'hops');
  expect(result.current.status).toBe('success');
  expect(result.current.result.path).toEqual(['PEK', 'JFK']);
  expect(result.current.coordinates).toHaveLength(2);
  expect(result.current.latency).toBeGreaterThanOrEqual(0);
});

test('surfaces the errors the engine returns', async () => {
  findRoute.mockReturnValue({ error: { code: 'UNKNOWN_AIRPORT', message: 'not found' } });
  const result = await hookWith('PEK', 'ZZZ');
  await act(async () => { await result.current.requestRoute(); });
  expect(result.current.status).toBe('error');
  expect(result.current.error.code).toBe('UNKNOWN_AIRPORT');
  expect(result.current.coordinates).toEqual([]);
});

test('says so when the engine cannot load, and recovers on the next search', async () => {
  loadEngine.mockRejectedValue(new TypeError('network down'));
  const result = await hookWith('PEK', 'JFK');
  await act(async () => { await result.current.requestRoute(); });
  expect(result.current.status).toBe('error');
  expect(result.current.error.code).toBe('ENGINE_UNAVAILABLE');

  loadEngine.mockResolvedValue(findRoute);
  await act(async () => { await result.current.requestRoute(); });
  expect(result.current.status).toBe('success');
  expect(result.current.error).toBeNull();
});

test('ignores a search that a newer one has replaced', async () => {
  const result = await hookWith('PEK', 'JFK');
  let engineReady;
  loadEngine.mockReturnValue(new Promise((resolve) => { engineReady = resolve; }));

  let waiting;
  await act(async () => { waiting = result.current.requestRoute(); });
  expect(result.current.status).toBe('loading');

  await act(async () => { result.current.setDestination(''); });
  await act(async () => { await result.current.requestRoute(); });
  expect(result.current.error.code).toBe('MISSING_PARAMETER');

  await act(async () => {
    engineReady(findRoute);
    await waiting;
  });
  expect(findRoute).not.toHaveBeenCalled();
  expect(result.current.status).toBe('error');
  expect(result.current.error.code).toBe('MISSING_PARAMETER');
});
