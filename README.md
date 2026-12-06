# GreenAwaaz

**GreenAwaaz** is a mobile-first, bilingual (**English** and **Hindi / Devanagari**) carbon footprint calculator, voice and bill-photo intake assistant, reduction advisor, What-If planner, and printable buyer report built for Indian MSME factories.

---

## The Problem

Small and medium manufacturing units (MSMEs) in India are increasingly asked by export buyers, domestic OEMs, and lenders to report monthly carbon emissions and show credible reduction plans. Most existing carbon accounting platforms are expensive, English-only, spreadsheet-heavy, or opaque black boxes. Factory owners and floor supervisors need a fast, trustworthy tool on their phone where they can speak or type monthly electricity and fuel bills in Hindi, English, or Hinglish—or snap a photo of a bill—and get an honest, transparent emissions baseline plus practical next steps.

---

## How It Works

GreenAwaaz enforces a strict separation between **AI extraction** and **deterministic calculation**:

> **Gemini extracts. A deterministic engine calculates.**

1. **Multimodal Intake & Extraction (Server-side Gemini):**
   - On the **Talk** screen, users can record a short voice clip (up to 20 seconds), type in English/Hindi/Hinglish, or upload a JPG/PNG photo of an electricity or fuel bill (resized client-side to max 1600 px and never stored).
   - The Express server (`server.ts`) calls Gemini using the server-side `GEMINI_API_KEY` (never exposed to the browser) to extract structured JSON only (`source`, `quantity`, `unit`, `basis`, or bill fields with confidence levels).
   - Gemini **never** calculates CO₂e, converts units, or invents savings numbers.
   - **Mandatory confirmation:** Every extracted entry is shown on the **"I understood:"** confirmation screen (with low-confidence bill fields highlighted and editable). Nothing is calculated until the user confirms.
   - **Offline resilience & caching:** The last 20 successful text extractions are cached (LRU) for instant repeats. If any Gemini call fails (quota, network, or missing key), typed English/Hindi/Hinglish text automatically falls back to a local deterministic rule-based parser on the same confirmation screen (`"Offline mode: confirm the numbers below"`), with no error blocker.

2. **Deterministic Carbon Engine (`src/engine/`):**
   - Pure TypeScript functions handle unit conversion (`tonnes → kg`, `quintals → kg`, `kilolitres → litres`, `MWh → kWh`, `units → kWh`), strict input validation, and emissions maths:
     - `kg CO₂e = Quantity × Factor`
     - `tonnes CO₂e = kg CO₂e ÷ 1,000`
   - Every result includes a collapsible **"How we calculated this"** breakdown listing every factor, citation, and verification status.

3. **Advisor, What-If Planner & Buyer Report (`src/advisor/`, `src/planner/`):**
   - **Quickest wins advisor:** Deterministically matches 15 vetted bilingual MSME measures against the factory's top emission sources (ranked by targeted emissions share, then lowest effort), with no fabricated savings or payback claims.
   - **What-If Planner & rupee savings:** Models Rooftop Solar (`kWh` or `kWp × 120 units/kWp/month`), Fuel Switch, and user-assumed Percent Reductions. Users can optionally enter their own fuel/electricity price per unit (`₹`) to calculate monthly rupee savings deterministically, combine scenarios into **My plan** (with a 100% per-source overlap cap), and track a **30 / 60 / 90-day checklist**.
   - **Printable Buyer Report:** Generates a clean summary with factory name, billing month, total `tCO₂e`, top 3 sources, planned reductions and optional rupee savings, explicit banners for every estimated figure, **"Print / Save as PDF"**, and **"Copy summary"**.

---

## Emission Factors

All factors live in a single source-of-truth file: [`src/engine/factors.ts`](src/engine/factors.ts).

| Energy Source | Value | Unit | Input Unit | Source | Status |
| --- | ---: | --- | --- | --- | --- |
| Grid electricity | `0.727` | `kg CO2 per kWh` | `kWh` | CEA CO2 Baseline Database v20.0, FY2023-24, all-India weighted average | `verified` |
| Diesel | `2.6444` | `kg CO2 per litre` | `litres` | IPCC factor as cited by India GHG Program | `verified` |
| Petrol | `2.27193` | `kg CO2 per litre` | `litres` | IPCC factor as cited by India GHG Program | `verified` |
| LPG | `2.985` | `kg CO2 per kg` | `kg` | IPCC 2006 default | `needs_review` |
| Coal | `1.9` | `kg CO2 per kg` | `kg` | IPCC 2006 default on typical Indian thermal coal, approximate | `needs_review` |
| Piped natural gas (PNG) | `2.0` | `kg CO2 per SCM` | `SCM` | IPCC 2006 default, approximate | `needs_review` |

Whenever a `needs_review` factor is used, the UI and Buyer Report explicitly flag it with **"Estimate: factor under review"** (Hindi: **"अनुमान: कारक समीक्षाधीन है"**).

---

## Demo Scenarios

Three one-tap sample scenarios are available on the Home screen—explicitly labeled **"Sample data, not a real factory"**—and run completely deterministically without Gemini:

| Scenario | Sample Monthly Inputs |
| --- | --- |
| **Dyeing unit** | Coal `18,000 kg` + Grid electricity `9,000 kWh` |
| **Foundry** | Grid electricity `42,000 kWh` + Diesel `650 litres` |
| **Bakery** | LPG `600 kg` + Grid electricity `3,500 kWh` |

---

## Known Limits

- **Estimates, not audited figures:** Emissions totals, What-If reductions, and optional rupee savings rely on standard average emission factors and user-entered assumptions (such as the editable `120 units/kWp/month` solar rule of thumb and user-entered fuel prices). Real emissions depend on coal grade/GCV, boiler efficiency, equipment upkeep, roof shading, and state grid mix. Confirm major investments or formal buyer/regulatory disclosures with a certified energy audit.
- **Unverified / under-review factors:** LPG (`2.985`), Coal (`1.9`), and Piped natural gas (`2.0`) use approximate IPCC 2006 defaults marked `needs_review`. Even the verified CEA v20.0 grid factor is an all-India weighted average (newer CEA editions exist and regional grids vary).
- **Voice needs a quiet room:** Background factory machinery noise can reduce speech transcription accuracy. In noisy environments, use the bilingual text box, bill photo upload, or manual form.
- **Scope & storage:** Covers Scope 1 fuel combustion and Scope 2 purchased grid electricity only (excludes process emissions, refrigerants, and Scope 3 supply-chain emissions). Uploaded bill photos and voice recordings are never persisted on the server; session data is kept in browser memory only.

---

## How to Run Locally

### Prerequisites
- Node.js 20+ and `npm`
- A Google Gemini API key (optional—demo scenarios, manual entry, What-If planner, Buyer Report, and offline typed-text parsing work even without a key; a key enables voice transcription, bill photo reading, AI text extraction, and plain-language explanations)

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create your `.env` file from `.env.example` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
   > Keep `.env` private—it is git-ignored and `GEMINI_API_KEY` is read strictly on the server.

3. Start the development server (Express API + Vite frontend on port `3000`):
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

### Scripts

```bash
npm test        # Run all Vitest unit, i18n, and API tests
npm run lint    # Run TypeScript type checking (tsc --noEmit)
npm run build   # Build production frontend bundle into dist/
npm start       # Run production server (serves dist/ + /api/* on port 3000)
```
