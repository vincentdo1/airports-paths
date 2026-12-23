// Writes src/data/network.json, the page's copy of the airport graph, from the
// same two files the C++ server loads. npm runs this before start, test and build.
import { readFileSync, writeFileSync } from 'node:fs';

const words = (name) =>
  readFileSync(new URL(`../../data/${name}`, import.meta.url), 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/));

// The rules AdjList applies while loading: the first row with an ID wins, and a
// route needs both of its airports.
const airports = new Map();
for (const [code, lat, lng] of words('nodes500.txt')) {
  if (!airports.has(code)) airports.set(code, { lat: Number(lat), lng: Number(lng), to: [] });
}
const seen = new Set();
for (const [id, from, to] of words('edges500.txt')) {
  if (seen.has(id) || !airports.has(from) || !airports.has(to)) continue;
  seen.add(id);
  // File order decides ties between equally short routes, so keep it.
  airports.get(from).to.push(to);
}

const rows = [...airports].map(([code, { lat, lng, to }]) => JSON.stringify([code, lat, lng, to.join('')]));
writeFileSync(new URL('../src/data/network.json', import.meta.url), `[\n${rows.join(',\n')}\n]\n`);
console.log(`network.json: ${airports.size} airports, ${seen.size} routes`);
