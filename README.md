# SalesIntel AI

SalesIntel AI is a small web app for preparing evidence-backed company research briefs. It uses a LangGraph workflow to research a company, gather public company and professional-role information, and draft a concise sales brief with citations.

## Features

- FastAPI web interface and JSON API
- Four research stages: discover, understand, identify, and prepare
- Evidence IDs and citations in generated reports
- Demo mode with fictional sample data and no provider API calls
- Optional live research through Treg and an OpenAI-compatible model API (OpenRouter by default)
- Treg usage tracking, a configurable per-request budget, and a maximum of four Treg calls
- Public-data filtering for common contact fields

## Requirements

- Python 3.10 or newer recommended
- Treg API key and OpenRouter API key for live mode

## Setup

Create and activate a virtual environment, then install dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

By default, the app runs in demo mode. Start the server:

```bash
uvicorn main:app --reload
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). Interactive API documentation is available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## Configuration

Create a `.env` file in the project root for live mode. Keep it private; `.env` is ignored by Git.

```dotenv
DEMO_MODE=false
TREG_API_KEY=your_treg_api_key
OPENROUTER_API_KEY=your_openrouter_api_key

# Optional model settings
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=openrouter/free

# Maximum Treg spend per research run, in USD
TREG_MAX_USD=0.20
```

The app requires both `TREG_API_KEY` and `OPENROUTER_API_KEY` when `DEMO_MODE=false`. The model API uses the OpenAI-compatible client; `OPENROUTER_BASE_URL` can point to another compatible endpoint.

Treg integrations can be customized with these optional environment variables:

- `TREG_SEARCH_TOOL`, `TREG_SEARCH_METHOD`, `TREG_SEARCH_BODY`
- `TREG_SCRAPE_TOOL`, `TREG_SCRAPE_METHOD`, `TREG_SCRAPE_BODY`
- `TREG_COMPANY_TOOL`, `TREG_COMPANY_METHOD`, `TREG_COMPANY_BODY`
- `TREG_PEOPLE_TOOL`, `TREG_PEOPLE_METHOD`, `TREG_PEOPLE_BODY`

Methods may be `GET` or `POST`. Body values are JSON templates; supported placeholders depend on the tool, with common values such as `{q}`, `{query}`, `{url}`, `{domain}`, and `{company_domain}`.

## Costs and data

- Demo mode uses fictional fixtures and makes no Treg or model API calls.
- In live mode, Treg usage may incur charges up to the configured per-run Treg budget.
- The `treg_cost_usd` result and UI cost display track **Treg only**. They do not include model-provider charges.
- Research is intended to use public information. Common contact fields are filtered before evidence is sent to the model, and generated briefs are checked for URLs and email addresses.
- Review provider terms, model pricing, and Treg usage in their respective dashboards.

## API

### `GET /health`

Returns service status and whether demo mode is enabled:

```json
{"status": "ok", "demo": true}
```

### `POST /research`

Request body:

```json
{"company_name": "Example Labs"}
```

`company_name` must be between 2 and 100 characters. A successful response includes the report, evidence, completed stages, warnings, Treg usage, and a `success` or `partial` status.

## Tests

Run the unit and API tests with:

```bash
python -m unittest -v test_app.py
```

## Project layout

```text
graph.py              LangGraph research workflow and report generation
guardrails.py         Company-name, URL, and public-data validation
main.py               FastAPI app and HTTP endpoints
treg_tools.py         Treg API client, limits, and tool configuration
templates/index.html  Web interface markup
static/script.js      Frontend behavior
static/style.css      Responsive UI styles
test_app.py           Unit and API tests
```
