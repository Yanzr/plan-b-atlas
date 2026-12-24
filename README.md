# Plan B Atlas
**A contingency exercise for community-event organizers.**

When a room closes or a volunteer cancels, a spreadsheet can list what went wrong but may not show which services stop, which dependencies need alternatives, or what a limited backup budget can recover. Plan B Atlas lets a small team model its plan, intentionally break parts of it, and inspect a deterministic recommendation before the actual event. It is an exercise tool, not an emergency-response or safety decision system.

## Try it

Open the hosted project at its GitHub Pages URL after deployment, or serve the project folder with Python:

```sh
python -m http.server 8000
```

Visit `http://localhost:8000/`. No installation, account, API key, external fonts or internet connection is necessary once the files are on your machine. JavaScript modules require an HTTP server (opening index.html directly from the file system is not supported). The hosted version only serves static files; the app itself does not transmit your inputs.

### First run (fictional example)

1. Select **Room unavailable + Wi-Fi down** in the fictional Saturday repair café. The library room and Wi-Fi are unavailable; the alternative hall and printed guide pack are also not yet arranged.
2. Inspect essential tasks before and after recommendations. With four effort points, switching to the hall (3) and printing guides (1) restores all six modeled tasks. At two points, no essential tasks can be restored; the minimum for all three essential tasks is three.
3. Set a budget of three and note that essential tasks recover, but optional services needing guides or Wi-Fi may stay blocked.
4. Check **What's still fragile?** to see how another outage would propagate; losing the step-free route still blocks all six tasks in this synthetic exercise.
5. Download the Markdown action brief and verify each proposed action with the relevant organizers. Export JSON to retain the current scenario and the model.
6. Edit/import a model for your own exercise. The app checks IDs, references, invalid values and cyclic task dependencies. Model inputs are not automatically saved.

## Implementation and what is new

A community-service plan is represented by a directed acyclic dependency graph, not a flat checklist. A task requires **all** of its dependency groups, with at least **one** available node within each group (AND of ORs). Nodes are resources or tasks. Selecting a backup action conditionally assumes a set of resources are made available. The model evaluates task readiness in topological order.

The planner enumerates every subset of relevant backup actions (up to 14; at most 16,384 subsets). It evaluates each candidate exactly and ranks feasible candidates lexicographically:

1. Higher number of ready essential tasks.
2. Higher sum of ready task weights.
3. Lower total effort.
4. Fewer actions.
5. Stable alphabetical ID ordering.

Effort is an integer, not a currency or a probability. The optimizer separately finds the minimum total effort that restores every essential task, if any such subset exists, and generates an improvement curve over effort levels. Actions restoring nothing that is currently unavailable are safely removed from enumeration because this model is monotonic and every action has a positive cost. The stress test independently removes each still-available primary resource to explain remaining fragility. It does not predict incident likelihood.

The app combines dependency-aware cascading loss, exact resource-backup search, transparent scoring, additional-outage inspection, and a portable action checklist in one local-first workflow. It does not claim these computational methods are novel research.

## Model shape

Import/export plain JSON. All text is plain text; no HTML is interpreted. The included scenario is synthetic, not collected from actual events.

```json
{
  "title": "Example event",
  "description": "Fictional community event",
  "resources": [{"id":"room","name":"Room"},{"id":"hall","name":"Alternate hall"}],
  "tasks": [
    {"id":"open","name":"Open venue","essential":true,"weight":3,"groups":[["room","hall"]]},
    {"id":"desk","name":"Welcome visitors","essential":false,"weight":2,"groups":[["open"]]}
  ],
  "actions": [{"id":"relocate","name":"Arrange hall","cost":2,"restores":["hall"]}],
  "scenarios": [{"name":"Room lost","disabled":["room","hall"],"budget":2}]
}
```

Resource and task IDs may be used in groups; only resource IDs may appear in backup actions or disabled lists. Optional tasks can count toward total weight. Group arrays are AND, their entries are OR. An empty group list means no prerequisites. Resource/task/action IDs must be globally unique. Actions have no hidden feasibility constraints, costs are additive, and resources are binary. Maximums: 24 resources, 24 tasks, 14 actions, 12 scenarios, 12 dependency groups per task, 100 KB import, integer action cost 1–99 and budget 0–999. The minimum-full-recovery calculation can exceed the allowed budget.

### Limitations

Models are human-entered assumptions. Real availability, permissions, safety, scheduling, capacity, dependencies between backup actions, resource contention, and uncertain effectiveness are not modeled. Essential counts are prioritized equally, and task weights are supplied by the organizer; these are not moral judgements. The tool does not verify accessibility, recommend emergency procedures, or contact anyone. Teams should review plans independently and confirm each action. There are no live users or impact measurements claimed.

## Test

Engine tests (Node.js with built-in test runner):

```sh
node --test tests/engine.test.mjs
```

The browser smoke test requires Python, Playwright and a working Chromium executable:

```sh
python -m pip install playwright
python -m playwright install chromium
# set CHROMIUM to an installed Chromium executable, or use a Playwright binary
CHROMIUM=/path/to/chromium python tests/browser.py --output evidence
```

The browser test opens the actual static HTTP entry point, runs the sample, toggles resources, changes budgets/scenarios, checks JSON validation/reset, verifies downloads, exercises keyboard input and checks mobile overflow and page errors. The local cloud environment did not have a runnable Chromium binary, and its separate interactive browser could not reach the container loopback, so the browser test could not yet be executed there. Engine tests passed 11/11. Public hosting and independent-browser verification must be recorded separately after deployment.

## Deployment

The root folder is ready for static GitHub Pages hosting. Upload only the project files (including this README and tests); enable GitHub Pages from the default branch/root. Open the resulting HTTPS URL and rerun the first-run flow. No build step, secrets or backend required.

## Development and attribution

Created from scratch for Syntax Hacks 2026 during its stated competition period. No existing project code or private user materials were used.

- Original product concept, HTML/CSS interface, JavaScript dependency and backup-planning engine, fictional example model, test code and documentation were generated and refined by OpenAI's ChatGPT assistant using AI-assisted development; the entrant commissioned the project and authorized work on it. The entrant should add only independently verified human contributions if they subsequently make them.
- App uses the browser's built-in Web APIs, system fonts and original simple SVG logo. No copied third-party code, illustrations, datasets, icon sets, audio, external libraries or hosted AI API.
- Node.js, Python, Playwright and Chromium are development/verification tools only; they are not shipped as dependencies. No external package is included in the app.
- No claim of real-world field validation, user adoption, or measured impact is made.

The project is designed as a prototype for a practice exercise. Judge it by the working functionality, disclosed development process, and reproducible example, not invented user testimonials.
