# visual-graph

React/WebGL frontend for the airport network — a globe of the 500 airports, their
routes, and route search by the project's C++ engine, running as WebAssembly.

```
npm install
npm start     # dev server on :3000
npm test
npm run build
```

`start`, `test` and `build` first write `src/data/network.json` from `../data`, so run
them inside a full checkout. `src/engine/` holds the compiled engine; the root README says how to
rebuild it. The deploy workflow builds this folder into `docs/` for GitHub Pages.

The two globe textures are smaller copies of the examples in
[three-globe](https://github.com/vasturiano/three-globe) (MIT).

Bootstrapped with [Create React App](https://github.com/facebook/create-react-app).
