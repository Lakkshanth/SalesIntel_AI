# SalesIntel-AI

SalesIntel-AI is a multi-agent sales research application. Enter a company name and it orchestrates specialized research stages to produce a concise sales brief with evidence references, company context, professional roles, and clearly labeled sales hypotheses.

The project combines a FastAPI web app, a LangGraph workflow, Treg research tools, and an OpenAI-compatible language model endpoint (OpenRouter by default). It can run in offline demo mode or in live mode with provider credentials.

## What happens when you research a company?

The browser sends the company name to `POST /research`. FastAPI validates the request and runs a LangGraph state machine. A deterministic supervisor routes the shared research state through four specialist nodes in a fixed order; it does not ask an LLM to choose or loop through tasks.

```mermaid
flowchart TD
    U[User enters a company] --> V[FastAPI validates request]
    V --> S[LangGraph supervisor]
    S --> W[Web research]
    W --> C[Company intelligence]
    C --> P[People research]
    P --> R[Report writer]
    R --> S
    S --> O[Return report, evidence, warnings, and usage]
    O --> UI[Display brief and sources in browser]
```

![SalesIntel-AI architecture and multi-agent research workflow](assets/salesintel-architecture-workflow.png)

In live mode, the research stages use Treg. The model helps identify an official homepage from search evidence and writes the final report. The company and people stages need a verified domain; if web research cannot resolve one, those stages are marked complete with a warning and enrichment is skipped. Each stage adds its evidence and warnings to shared state for the writer and final response.

In demo mode, the same workflow runs with fictional fixtures. It makes no Treg or model API calls, and its report is explicitly labeled demo data.

## The specialist stages

| Stage | Responsibility | Live-mode behavior |
| --- | --- | --- |
| **Web research** | Find public company information and identify a likely official site. | Searches with Treg, asks the model to select a homepage, verifies that its HTTPS host occurs in search evidence, then scrapes it. |
| **Company intelligence** | Gather business, industry, and product context. | Uses the verified domain with a configured Treg company tool, or a Treg web search if no dedicated company tool is configured. |
| **People research** | Find relevant professional people or roles for the company. | Searches Treg using the verified company domain. |
| **Report writer** | Turn the collected evidence into a structured sales brief. | Asks the configured model for a cited report, then rejects reports with missing/unknown citation IDs or URLs and email addresses. |

The graph also has a **supervisor** node. It runs the specialist stages once, in the order above, and ends after the writer completes. The stages are sequential—not parallel—and the UI receives the result after the workflow finishes.

## What the brief contains

The report prompt requests these sections:

- Company overview
- Products and news
- Key people
- Sales hypotheses
- Limitations

Factual claims should cite evidence IDs such as `[1]`. Sales ideas are hypotheses, not established facts. The app returns evidence separately so a reader can inspect the supporting data and source for each ID. The report citation check confirms that citations are present and refer to available evidence; it does not independently prove every statement in the report.

The web interface displays the report, warnings, evidence, completed stages, and Treg call details. **Download brief** saves the report and evidence as a Markdown file.

## Architecture

```text
Browser (HTML, CSS, JavaScript)
    │
    ├── GET /            → FastAPI serves the web page
    ├── GET /health      → reports service and demo/live mode
    └── POST /research   → validates input and invokes LangGraph
                               │
                               ├── Guardrails: company input, HTTPS domain, evidence filtering
                               ├── LangGraph: supervisor and specialist stages
                               ├── Treg: web search, page extraction, company and people tools
                               └── Model API: homepage selection and report writing in live mode
```

| File | Purpose |
| --- | --- |
| `main.py` | FastAPI application, page and API routes, and request validation |
| `graph.py` | LangGraph state, supervisor, research stages, evidence handling, and report generation |
| `treg_tools.py` | Treg HTTP client, tool configuration, request limits, and cost tracking |
| `guardrails.py` | Company-name validation, safe URL checks, and public-data filtering |
| `templates/index.html` | Accessible web page structure |
| `static/script.js` | Health check, research submission, result rendering, and Markdown download |
| `static/style.css` | Responsive visual design |
| `test_app.py` | Unit tests and FastAPI endpoint tests |

## Demo and live modes

| Mode | Behavior | Credentials |
| --- | --- | --- |
| **Demo** (default) | Runs the workflow with fictional sample evidence; no external research or model calls. | None |
| **Live** | Uses Treg for research and the configured model endpoint for homepage selection and report writing. | `TREG_API_KEY` and `OPENROUTER_API_KEY` |

Live mode requires both keys even when a custom OpenAI-compatible base URL is configured.

## Setup

Python 3.10 or newer is recommended.

Create a virtual environment and install dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Start the app in demo mode:

```bash
uvicorn main:app --reload
```

Then open:

- Web app: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- Interactive API docs: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

## Configure live mode

Create a `.env` file in the project root:

```dotenv
DEMO_MODE=false
TREG_API_KEY=your_treg_api_key
OPENROUTER_API_KEY=your_openrouter_api_key

# Optional model configuration
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=openrouter/free

# Maximum Treg spend allowed for one research run, in USD
TREG_MAX_USD=0.20
```

Keep `.env` private. It is listed in `.gitignore`; never upload it or commit it to a public repository.

### Optional Treg tool configuration

Treg tool names, request methods, and JSON request bodies can be overridden with:

- `TREG_SEARCH_TOOL`, `TREG_SEARCH_METHOD`, `TREG_SEARCH_BODY`
- `TREG_SCRAPE_TOOL`, `TREG_SCRAPE_METHOD`, `TREG_SCRAPE_BODY`
- `TREG_COMPANY_TOOL`, `TREG_COMPANY_METHOD`, `TREG_COMPANY_BODY`
- `TREG_PEOPLE_TOOL`, `TREG_PEOPLE_METHOD`, `TREG_PEOPLE_BODY`

Methods must be `GET` or `POST`. Body values are JSON templates. The default integrations are `treg.web.search`, `treg.web.extract`, and `treg.people.search`. If `TREG_COMPANY_TOOL` is not set, company research falls back to a Treg web search. Check your Treg account and tool documentation for available tools and compatible request bodies.

## API

### `GET /health`

Example:

```json
{"status": "ok", "demo": true}
```

### `POST /research`

Request:

```json
{"company_name": "Example Labs"}
```

The company name must be 2–100 characters and contain only letters, numbers, spaces, and a limited set of punctuation.

A successful response includes:

| Field | Meaning |
| --- | --- |
| `company` | Normalized company name |
| `website` | Verified homepage when resolved; otherwise an empty string |
| `evidence` | Source/data records with IDs used by the report |
| `completed` | Research stages completed |
| `warnings` | Skipped or incomplete research notes |
| `report` | Generated brief, or a message if no validated report is available |
| `demo` | Whether the request used demo fixtures |
| `treg_cost_usd` | Recorded Treg cost only |
| `calls` | Treg call statuses, identifiers, and recorded costs |
| `status` | `success` when there are no warnings; otherwise `partial`. This describes workflow warnings, not a guarantee of research completeness. |

Common error responses include `422` for invalid company names, `503` when live-mode credentials are missing, and `502` for surfaced research runtime failures.

## Why Treg?

The workflow needs several kinds of external research: web search, page extraction, company context, and people search. Treg provides a common API entry point for these tools, so the app can route the different research tasks through one client and one Treg credential instead of implementing a separate client for every data provider. The available tools and their request formats depend on the Treg account configuration.

![Why SalesIntel-AI uses Treg for its research tools](assets/why-use-treg.png)

## Costs and data handling

- Demo mode makes no external API calls.
- Live Treg calls have a default per-run budget of `$0.20` and are limited to four calls. `TREG_MAX_USD` changes the budget.
- The displayed `treg_cost_usd` **does not include model-provider charges**. Check provider dashboards for model usage and pricing.
- Before sending evidence to the model, the app removes fields whose names indicate email, phone, mobile, address, contact, password, or token data; it also redacts email addresses found in text and limits the size of some evidence.
- The app checks official-site candidates for HTTPS and requires their host to appear in the search evidence before scraping.
- Public-data filtering is a best-effort safeguard, not a guarantee that every provider result is free of sensitive information. Review provider terms and avoid researching or submitting private data.

## Tests

Run the unit and API tests:

```bash
python -m unittest -v test_app.py
```

The tests cover company-name and URL guardrails, demo workflow output, and the health and research endpoints.
