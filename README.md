# ResiliGraph
**HACKDAY 2.0 — DIS04: Smart Disaster Infrastructure Dependency Analyzer**

ResiliGraph lets emergency planners and campus safety teams rehearse infrastructure failures in a fictional 3D city. It traces how outages spread across 15 facilities in six sectors, explains why backups succeed or fail and compares repairs within a fixed budget. In the four-unit challenge, repairing the substation alone restores 91.8% of weighted service. The greedy plan restores 56.7% for the same effort. This 35.1 percentage point gain applies to the simulated challenge. The tool is intended for training and requires field validation before operational use.

ResiliGraph is a working, browser-based disaster infrastructure simulation that demonstrates how direct failures can cascade through power, water, communication, transport, healthcare and emergency-service dependencies. It compares recovery strategies under a common synthetic effort budget.

**Simulation only:** all 15 facilities, weights, locations, recovery costs and disaster scenarios are fictional. This is not an operational emergency guidance, forecasting, or real-city vulnerability product. No population, actual service volume, real infrastructure coordinates, or live outage data are used.

## Interactive recovery challenge
On Overview, select **Try the challenge**. Repair one or more facilities using four effort units. Reveal the comparison, apply a plan and undo it. The planner compares the cheapest-first and greedy heuristics with every affordable subset of direct repairs. Ties favor less effort. The JSON report includes all three strategies.

The challenge uses a fictional example deliberately chosen to expose a greedy failure. Both strategies spend four units. Greedy chooses the microgrid and ring road, reaching 55/97 weighted service (56.7%). The best set restores the main supply, reaching 89/97 (91.8%). The difference is 34/97 or 35.1 percentage points. Results depend on this example and its assumptions.

Exact search recursively considers each affordable subset once. Cost is exponential in directly damaged sites, limited to 15 (32,768 subsets including the empty set). Each trial uses monotone relaxation with precomputed indices. The winning plan is recomputed through the original synchronous simulator. Tests independently enumerate subsets using the original simulator for 168 scenario and budget pairs. Six presets are included.

## V6 interface and V5 backend and offline demo

Use Python 3.12 and Node.js 24. From this folder on macOS run

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
npm test
npm start
```

Open http://127.0.0.1:4173 for the app or /docs for the FastAPI reference. Run from this folder with the virtual environment active. No npm dependencies or API keys are required. For a disconnected presentation, open ResiliGraph-v6.html directly in a modern browser. The offline build includes the model, analysis and PDF generator. Server history requires a running backend.

## How it works

The hosted version uses a JavaScript Worker, HTTP streaming and D1. The local FastAPI service uses SQLite, WebSockets and a NetworkX graph for the additional /api/graph endpoint. FastAPI calls the shared JavaScript model through a bounded Node subprocess. The hosted service and offline HTML use the same source directly. npm run build generates both outputs. Bind DB to a D1 database when porting the worker. The table is initialized on first use.

Run simulation on Overview computes an immediate browser preview and requests a server result. Interactive map exploration, saved scenario presets and the recovery challenge work locally. The Risk lab calls the backend for trials, persistence and PDF export. The UI labels local fallback results. Reports from the Reports tab cover the deterministic scenario.

## API

GET /api/health reports the active storage and transport. Other shared endpoints require an X-Workspace header of 64 random lowercase hex characters. Use a new key for each anonymous workspace. POST JSON example

```json
{"outages":["grid","plant","bridge"],"budget":3,"chance":60,"seed":42}
```

- POST /api/simulate returns the deterministic cascade and per-round capacities.
- POST /api/analysis computes and saves a run. The Worker streams newline-delimited JSON with progress and result fields. FastAPI returns a JSON result envelope and also supports /api/live via WebSocket. Send a JSON object with key and config fields to receive progress and result messages.
- POST /api/report returns a PDF without creating another history entry.
- GET /api/history lists the last 20 runs. DELETE /api/history clears this workspace.
- GET /api/graph on FastAPI lists downstream reachability and multi-node cycles. Reachability alone does not imply failure.

## Model and limits

One thousand seeded trials independently damage each exposed facility with probability chance/100. All other failures follow the graph. Affected includes offline and half service. For each affordable exposed site the same shocks are replayed with that site protected from direct damage. The largest positive average improvement wins. Protection is assumed to cost the same as repair. This comparison covers single protections only. The separate exact repair search assumes all exposed sites failed.

The workspace key is stored in this browser. Anyone with that key can read or clear its history. Clearing browser data loses access, so clear server history first if needed. History stores model inputs, summary scores and timestamps. Avoid personal information. There is no user login, cross-device sync, production abuse protection or operational calibration. Use this with the synthetic demo only.

## 3D city

Overview starts in a miniature city with selectable buildings. The camera control cycles through three orthographic projections. Use the zoom buttons for detail, and Replay to see the impact on facility labels at each round. Choose 2D map for dependency paths or Graph to inspect the network. The renderer in web/city.js projects procedural geometry into SVG. It has no external asset, GPU or network requirement. The city is schematic and reflows on phones.
# ResiliGraph
