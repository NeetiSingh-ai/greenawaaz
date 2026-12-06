# GreenAwaaz

GreenAwaaz is a mobile-first, bilingual (English and Hindi / Devanagari) carbon footprint calculator, voice and bill-photo intake assistant, reduction advisor, What-If planner, and printable buyer report built for Indian MSME factories.

**Live prototype:** https://greenawaaz.ai.studio/

Built for *Build with Google Gemini* (YourStory x Google Cloud, Hack2skill).

## The Problem

Small and medium manufacturing units (MSMEs) in India are increasingly asked by export buyers, domestic OEMs, and lenders to report monthly carbon emissions and show credible reduction plans. Most existing carbon accounting platforms are expensive, English-only, spreadsheet-heavy, or opaque black boxes. Factory owners and floor supervisors need a fast, trustworthy tool on their phone where they can speak or type monthly electricity and fuel bills in Hindi, English, or Hinglish, or snap a photo of a bill, and get an honest, transparent emissions baseline plus practical next steps.

## How It Works

GreenAwaaz enforces a strict separation between AI extraction and deterministic calculation:

**Gemini extracts. A deterministic engine calculates.**

The owner sees a visible team of agents working step by step:

| Agent | Job | Uses AI? |
|---|---|---|
| Listener | Understands Hindi/Hinglish/English speech or text and extracts source, quantity, unit and month | Gemini |
| Bill Reader | Reads an electricity bill or fuel invoice photo | Gemini vision |
| Auditor | Checks units and odd values; asks the owner to confirm | Code |
| Calculator | Calculates emissions from fixed factors | Code (no AI) |
| Advisor | Suggests up to 3 realistic cuts for the owner's biggest sources | Gemini |
| Sourcing | Matches each cut to vendors in the marketplace | Code |
| Reporter | Builds the PDF report and Green Plan Certificate | Code |

### 1. Multimodal intake and extraction (server-side Gemini)

- On the Talk screen, users can record a short voice clip (up to 20 seconds), type in English/Hindi/Hinglish, or upload a JPG/PNG photo of an electricity or fuel bill (resized client-side to max 1600 px and never stored).
- The Express server (`server.ts`) calls Gemini using the server-side `GEMINI_API_KEY` (never exposed to the browser) to extract structured JSON only (source, quantity, unit, basis, or bill fields with confidence levels).
- Gemini never calculates CO2e, converts units, or invents savings numbers.
- **Mandatory confirmation:** every extracted entry is shown on the "I understood:" confirmation screen (with low-confidence bill fields highlighted and editable). Nothing is calculated until the user confirms.
- **Offline resilience and caching:** the last 20 successful text extractions are cached (LRU) for instant repeats. If any Gemini call fails (quota, network, or missing key), typed English/Hindi/Hinglish text automatically falls back to a local deterministic rule-based parser on the same confirmation screen ("Offline mode: confirm the numbers below"), with no error blocker.

### 2. Deterministic carbon engine (`src/engine/`)

- Pure TypeScript functions handle unit conversion (tonnes to kg, quintals to kg, kilolitres to litres, MWh to kWh, units to kWh), strict input validation, and emissions maths:
  - kg CO2e = Quantity x Factor
  - tonnes CO2e = kg CO2e / 1,000
- Every result includes a collapsible "How we calculated this" breakdown listing every factor, citation, and verification status.

### 3. Advisor, What-If planner and reports (`src/advisor/`, `src/planner/`)

- **Quickest wins advisor:** deterministically matches 15 vetted bilingual MSME measures against the factory's top emission sources (ranked by targeted emissions share, then lowest effort), with no fabricated savings or payback claims. Gemini also proposes up to 3 cuts; each suggestion is validated (a source the owner does not have, or a cut outside 1-30%, is dropped) and the savings are calculated by our code.
- **What-If planner and rupee savings:** models Rooftop Solar (kWh or kWp x 120 units/kWp/month), Fuel Switch, and user-assumed percent reductions. Users can adjust each action with a slider, optionally enter their own fuel/electricity price per unit (INR) to calculate monthly rupee savings deterministically, combine scenarios into My plan (with a 100% per-source overlap cap), and track a 30 / 60 / 90-day checklist.
- **Printable buyer report and detailed PDF report:** a clean summary with factory name, billing month, total tCO2e, top sources, planned reductions and optional rupee savings, explicit banners for every estimated figure, "Print / Save as PDF", and "Copy summary".
- **Green Plan Certificate:** a one-page PDF of the owner's self-declared reduction plan for the month, for sharing with buyers, banks or schemes. It is not an approval and is not issued by any government body.
- **Marketplace, tree pledges and Green Points:** sample vendors matched to each action, quote requests, tree pledges, and Green Points, which are programme points for progress, not carbon credits and not money.

## Emission Factors

All factors live in a single source-of-truth file: `src/engine/factors.ts`.

| Energy Source | Value | Unit | Input Unit | Source | Status |
|---|---|---|---|---|---|
| Grid electricity | 0.727 | kg CO2 per kWh | kWh | CEA CO2 Baseline Database v20.0, FY2023-24, all-India weighted average | verified |
| Diesel | 2.6444 | kg CO2 per litre | litres | IPCC factor as cited by India GHG Program | verified |
| Petrol | 2.27193 | kg CO2 per litre | litres | IPCC factor as cited by India GHG Program | verified |
| LPG | 2.985 | kg CO2 per kg | kg | IPCC 2006 default | needs_review |
| Coal | 1.9 | kg CO2 per kg | kg | IPCC 2006 default on typical Indian thermal coal, approximate | needs_review |
| Piped natural gas (PNG) | 2.0 | kg CO2 per SCM | SCM | IPCC 2006 default, approximate | needs_review |

Whenever a `needs_review` factor is used, the UI and Buyer Report explicitly flag it with "Estimate: factor under review" (Hindi: "अनुमान: कारक समीक्षाधीन है").

## Demo Scenarios

Three one-tap sample scenarios are available on the first screen, explicitly labeled as sample data and not a real factory, and run completely deterministically without Gemini:

| Scenario | Sample Monthly Inputs |
|---|---|
| Dyeing unit | Coal 18,000 kg + Grid electricity 9,000 kWh |
| Foundry | Grid electricity 42,000 kWh + Diesel 650 litres |
| Bakery | LPG 600 kg + Grid electricity 3,500 kWh |

## Try it in 2 minutes (for judges)

1. Open https://greenawaaz.ai.studio/
2. Tap **Foundry**. Expect **32,253 kg (32.25 t)**: electricity 30,534 kg and diesel 1,719 kg.
3. Type or say: `Is mahine 650 litre diesel aur 14500 unit bijli`. Expect about 1,718.9 kg diesel and 10,541.5 kg electricity.
4. Try a sample bill under "No bill handy?". These are sample bills. You can also download one and upload it with **Photo of bill**.
5. On the last step move the **What if?** sliders, then create the detailed report and the certificate.

## Known Limits

- **Estimates, not audited figures:** emissions totals, What-If reductions, and optional rupee savings rely on standard average emission factors and user-entered assumptions (such as the editable 120 units/kWp/month solar rule of thumb and user-entered fuel prices). Real emissions depend on coal grade/GCV, boiler efficiency, equipment upkeep, roof shading, and state grid mix. Confirm major investments or formal buyer/regulatory disclosures with a certified energy audit.
- **Unverified / under-review factors:** LPG (2.985), Coal (1.9), and Piped natural gas (2.0) use approximate IPCC 2006 defaults marked `needs_review`. Even the verified CEA v20.0 grid factor is an all-India weighted average (newer CEA editions exist and regional grids vary).
- **Voice needs a quiet room:** background factory machinery noise can reduce speech transcription accuracy. In noisy environments, use the bilingual text box, bill photo upload, or manual form. Voice works best in Chrome.
- **Scope and storage:** covers Scope 1 fuel combustion and Scope 2 purchased grid electricity only (excludes process emissions, refrigerants, and Scope 3 supply-chain emissions). Uploaded bill photos and voice recordings are never persisted on the server; session data is kept in the browser only.
- **Prototype content:** marketplace vendors are sample entries and quotes are not binding. Green Points are not carbon credits. The Green Plan Certificate is a self-declared plan, not an approval.

## How to Run Locally

### Prerequisites

- Node.js 20+ and npm
- A Google Gemini API key (optional: demo scenarios, manual entry, What-If planner, Buyer Report, and offline typed-text parsing work even without a key; a key enables voice transcription, bill photo reading, AI text extraction, and plain-language explanations)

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

```
GEMINI_API_KEY=your_gemini_api_key_here
```

Keep `.env` private. It is git-ignored and `GEMINI_API_KEY` is read strictly on the server.

3. Start the development server (Express API + Vite frontend on port 3000):

```bash
npm run dev
```

Open http://localhost:3000.

### Scripts

```bash
npm test        # Run all Vitest unit, i18n, and API tests
npm run lint    # Run TypeScript type checking (tsc --noEmit)
npm run build   # Build production frontend bundle into dist/
npm start       # Run production server (serves dist/ + /api/* on port 3000)
```

## Team

Neeti Singh
