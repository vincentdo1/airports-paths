import { useState, useCallback, useEffect, useRef } from 'react';
import { loadEngine } from '../engine';

const EMPTY = [];

export const useRoute = () => {
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [mode, setMode] = useState('hops');

  const [status, setStatus] = useState('idle');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [latency, setLatency] = useState(null);

  const latestRef = useRef(0);

  // Load with the page, so a search works even if the connection drops later.
  // If this fails, the first search tries again and reports it.
  useEffect(() => {
    loadEngine().catch(() => {});
  }, []);

  const requestRoute = useCallback(async () => {
    const from = source.trim().toUpperCase();
    const to = destination.trim().toUpperCase();

    // A newer search replaces one that is still waiting for the engine.
    latestRef.current += 1;
    const request = latestRef.current;

    let answer;
    if (!from || !to) {
      answer = { error: { code: 'MISSING_PARAMETER', message: 'Enter a source and destination airport.' } };
    } else {
      setStatus('loading');
      setError(null);
      try {
        const findRoute = await loadEngine();
        if (latestRef.current !== request) {
          return;
        }
        const started = performance.now();
        answer = findRoute(from, to, mode);
        setLatency(performance.now() - started);
      } catch (e) {
        if (latestRef.current !== request) {
          return;
        }
        answer = {
          error: {
            code: 'ENGINE_UNAVAILABLE',
            message: 'Could not load the routing engine. Check your connection and try again.',
          },
        };
      }
    }

    setStatus(answer.error ? 'error' : 'success');
    setResult(answer.error ? null : answer);
    setError(answer.error || null);
  }, [source, destination, mode]);

  return {
    source, setSource,
    destination, setDestination,
    mode, setMode,
    status, result, error, latency,
    path: result ? result.path : EMPTY,
    coordinates: result ? result.coordinates : EMPTY,
    requestRoute,
  };
};
