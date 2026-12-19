# HACKDAY 2.0 — ResiliGraph demo and viva
## 90-second demonstration
1. Open Overview on the River flood. Show how three direct outages lead to eight indirect disruptions. Press Replay and select the hospital to explain its dependencies.
2. Choose Try the challenge. Ask a judge, “You have four effort units. Would you restore two smaller facilities or one larger one?” Let them select and reveal their plan.
3. Point out the equal effort. Greedy reaches 56.7% by repairing the microgrid and ring road. Exact search reaches 91.8% by choosing the main supply. It checks five affordable sets, including doing nothing. This difference is specific to the constructed example.
4. Apply the best set and show its effects on the map. Return to Recovery, undo and change the budget to two. The solver must adapt. Offer the JSON report and explain the validation tests.

## Key technical distinction
The system finds a maximum final weighted capacity under a fixed effort cap for a small, fictional graph. It cannot determine real emergency priorities or the fastest repair schedule. The exact solver has exponential complexity. For larger instances, retain the heuristic and evaluate bounded search or optimization methods.

## Questions and answers
**What is novel?** The system models alternative providers AND required service groups, propagates secondary disruptions, gives transparent facility explanations, and compares counterfactual repairs with a budget. It is not just an outage tracker.

**Is this AI?** It is explainable algorithmic decision support: discrete-state graph simulation, counterfactual sensitivity and exact subset optimization. No machine-learning model or LLM is claimed or required.

**Why not just BFS?** BFS assumes reachability means loss. This system accounts for alternate sources and partial backup. It repeatedly updates states until they stop changing.

**What is the time complexity?** One simulation scans E provider links and V vertices per round. There are at most 2V strict state reductions, so the worst-case synchronous simulation is O(V(V+E)). Candidate ranking runs one counterfactual per directly damaged node; greedy planning repeats ranking per selected repair. Criticality scans one simulation per facility.

**Does a circular dependency cause an infinite loop?** No. State only decreases in simulation and has three discrete levels, so convergence is finite. Healthy mutually dependent services start at 100%; real isolated-cycle validation requires additional domain constraints.

**How is criticality derived?** Per-facility synthetic weights define relative service importance. Separately, isolated-node failure sensitivity ranks capacity loss. Neither quantity estimates real casualties or population.

**Is greedy globally optimal?** No. It chooses the best immediate gain per effort unit among affordable candidates, re-evaluating after each repair. Complementary repairs can make another strategy better. The new planner also evaluates all affordable sets and displays the actual effort each plan uses.

**What data is needed for real use?** Authorized facility inventories, service dependencies, backup capability, repair effort and time estimates, and incident information. Field calibration and emergency-management validation are prerequisites.

**How would you scale?** Keep the deterministic engine separate, add a versioned persistent graph, authenticated teams, incremental or regional propagation, queued scenario evaluation and calibrated temporal models.

**How is it monetized?** Proposed pilots with municipalities/utilities, enterprise workspace subscriptions and modeling/integration services. No sales or market-size claims.

## Submission description
ResiliGraph is a browser-based synthetic-city disaster simulator for DIS04. It models infrastructure dependencies and alternative providers, traces cascading service disruptions, explains facility status, ranks critical nodes by simulated single-node outage sensitivity, and compares recovery strategies within a shared effort budget. Users can edit direct outages, inspect dependency paths, run counterfactual restoration plans and export reproducible analysis. It uses fictional data and is not live emergency guidance.

## Submission checklist
- Create GitHub repository, add the extracted source project (not the ZIP itself).
- Grant judges access if repository private, as the event requires.
- Run npm test and npm run build locally.
- Test the public demo in an independent browser and check the Risk lab connection.
- Download/export the 7-slide presentation as PowerPoint.
- Fill real registered team/project details in the official form; no team information was assumed.

## V5 Risk lab
Start on the River flood preset. Open Risk lab with 60% exposure probability, budget 3 and seed 42. Run 1,000 trials. Show the mean of 53.9% and the 35.7% chance of service below half. Protecting the treatment plant adds an estimated 17.8 percentage points in this sample. Change the probability to 100% to reproduce the deterministic 31.4% capacity. Load the original settings from history, repeat the run and download the PDF. The percentages are illustrative and depend on assumptions.
