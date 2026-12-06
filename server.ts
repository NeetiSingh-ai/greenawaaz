import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { getRecommendedMeasures } from './src/advisor/advisor.ts';
import { calculateEmissions } from './src/engine/calculator.ts';
import { EMISSION_FACTORS, SUPPORTED_SOURCES } from './src/engine/factors.ts';
import { SAMPLE_FACTORIES } from './src/engine/samples.ts';
import { validateCalculationPayload } from './src/engine/validation.ts';
import {
  buildBilingualError,
  localizeValidationError,
} from './src/i18n/translations.ts';
import {
  buildActionChecklist,
  evaluateCombinedPlan,
  evaluateScenario,
} from './src/planner/calculator.ts';
import {
  validateCombinedPlanPayload,
  validateEvaluateScenarioPayload,
} from './src/planner/validation.ts';
import {
  createGeminiAdvisorCutsCaller,
  handleAdvisorCutsRequest,
  type GeminiAdvisorCutsCaller,
} from './src/server/advisorCuts.ts';
import {
  createGeminiExplainer,
  handleExplainRequest,
  type GeminiExplainCaller,
} from './src/server/explainer.ts';
import {
  createGeminiBillPhotoExtractor,
  handleBillPhotoRequest,
  type GeminiBillPhotoExtractor,
} from './src/server/billPhoto.ts';
import {
  createGeminiExtractor,
  handleIntakeRequest,
  type GeminiRawExtractor,
} from './src/server/intake.ts';
import {
  createIpRateLimiter,
  type RateLimitOptions,
} from './src/server/rateLimit.ts';
import type { EmissionEntryInput } from './src/engine/types.ts';
import {
  createExtractionCache,
  MAX_EXTRACTION_CACHE_SIZE,
} from './src/utils/extractionCache.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface CreateApiAppOptions {
  intakeExtractor?: GeminiRawExtractor;
  billPhotoExtractor?: GeminiBillPhotoExtractor;
  intakeRateLimit?: RateLimitOptions;
  explainCaller?: GeminiExplainCaller;
  advisorCutsCaller?: GeminiAdvisorCutsCaller;
  explainRateLimit?: RateLimitOptions;
}

export function createApiApp(options: CreateApiAppOptions = {}): express.Express {
  const app = express();
  const extractor = options.intakeExtractor ?? createGeminiExtractor();
  const billPhotoExtractor =
    options.billPhotoExtractor ?? createGeminiBillPhotoExtractor();
  const explainer = options.explainCaller ?? createGeminiExplainer();
  const advisorCutsCaller =
    options.advisorCutsCaller ?? createGeminiAdvisorCutsCaller();
  const intakeLimiter = createIpRateLimiter(
    options.intakeRateLimit ?? { windowMs: 60_000, maxRequests: 15 },
  );
  const explainLimiter = createIpRateLimiter(
    options.explainRateLimit ?? { windowMs: 60_000, maxRequests: 30 },
  );
  const textExtractionCache = createExtractionCache(MAX_EXTRACTION_CACHE_SIZE);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const smallJsonParser = express.json({ limit: '64kb' });
  const intakeJsonParser = express.json({ limit: '3mb' });
  const billPhotoJsonParser = express.json({ limit: '8mb' });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/factors', (_req: Request, res: Response) => {
    res.json({
      sources: SUPPORTED_SOURCES,
      factors: EMISSION_FACTORS,
    });
  });

  app.get('/api/samples', (_req: Request, res: Response) => {
    res.json({
      samples: SAMPLE_FACTORIES,
    });
  });

  app.post('/api/calculate', smallJsonParser, (req: Request, res: Response) => {
    const validation = validateCalculationPayload(req.body);
    if (!validation.ok) {
      const firstErr = validation.fieldErrors[0];
      res.status(400).json({
        error: validation.error,
        errorKey: firstErr?.code ?? 'INVALID_PAYLOAD',
        errorLocalized: firstErr
          ? {
              en: localizeValidationError(firstErr, 'en'),
              hi: localizeValidationError(firstErr, 'hi'),
            }
          : buildBilingualError('INVALID_PAYLOAD').errorLocalized,
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    const result = calculateEmissions(validation.entries);
    res.json(result);
  });

  app.post(
    '/api/intake',
    intakeLimiter.middleware,
    intakeJsonParser,
    async (req: Request, res: Response) => {
      const bodyObj =
        req.body && typeof req.body === 'object'
          ? (req.body as {
              mode?: unknown;
              text?: unknown;
              previousEntries?: unknown;
            })
          : null;
      const isCacheableText =
        bodyObj?.mode === 'text' &&
        typeof bodyObj.text === 'string' &&
        bodyObj.text.trim().length > 0;
      const prevEntries = Array.isArray(bodyObj?.previousEntries)
        ? (bodyObj.previousEntries as EmissionEntryInput[])
        : undefined;

      if (isCacheableText && bodyObj) {
        const cached = textExtractionCache.get(
          bodyObj.text as string,
          prevEntries,
        );
        if (cached) {
          res.json(cached);
          return;
        }
      }

      const outcome = await handleIntakeRequest(req.body, extractor);
      if (!outcome.ok) {
        res.status(outcome.status).json({
          code: outcome.code,
          error: outcome.error,
          errorKey: outcome.errorKey,
          ...(outcome.errorParams ? { errorParams: outcome.errorParams } : {}),
          errorLocalized: outcome.errorLocalized,
          ...(outcome.details ? { details: outcome.details } : {}),
          ...(outcome.debug ? { debug: outcome.debug } : {}),
        });
        return;
      }

      if (isCacheableText && bodyObj && outcome.data.entries.length > 0) {
        textExtractionCache.set(
          bodyObj.text as string,
          outcome.data,
          prevEntries,
        );
      }

      res.json(outcome.data);
    },
  );

  app.post(
    '/api/intake-bill',
    intakeLimiter.middleware,
    billPhotoJsonParser,
    async (req: Request, res: Response) => {
      const outcome = await handleBillPhotoRequest(
        req.body,
        billPhotoExtractor,
      );
      if (!outcome.ok) {
        res.status(outcome.status).json({
          code: outcome.code,
          error: outcome.error,
          errorKey: outcome.errorKey,
          ...(outcome.errorParams ? { errorParams: outcome.errorParams } : {}),
          errorLocalized: outcome.errorLocalized,
          ...(outcome.debug ? { debug: outcome.debug } : {}),
        });
        return;
      }
      res.json(outcome.data);
    },
  );

  // Stage 4: Deterministic advisor
  app.post('/api/advisor', smallJsonParser, (req: Request, res: Response) => {
    const validation = validateCalculationPayload(req.body);
    if (!validation.ok) {
      const firstErr = validation.fieldErrors[0];
      res.status(400).json({
        error: validation.error,
        errorKey: firstErr?.code ?? 'INVALID_PAYLOAD',
        errorLocalized: firstErr
          ? {
              en: localizeValidationError(firstErr, 'en'),
              hi: localizeValidationError(firstErr, 'hi'),
            }
          : buildBilingualError('INVALID_PAYLOAD').errorLocalized,
        fieldErrors: validation.fieldErrors,
      });
      return;
    }

    const baseline = calculateEmissions(validation.entries);
    const recommendations = getRecommendedMeasures(baseline);
    res.json({ baseline, recommendations });
  });

  // Stage 4: Deterministic single What-If scenario evaluation
  app.post(
    '/api/planner/evaluate',
    smallJsonParser,
    (req: Request, res: Response) => {
      const check = validateEvaluateScenarioPayload(req.body);
      if (!check.ok) {
        res.status(400).json({
          error: check.error,
          errorKey: check.errorKey,
          ...(check.errorParams ? { errorParams: check.errorParams } : {}),
          errorLocalized: check.errorLocalized,
        });
        return;
      }
      const baseline = calculateEmissions(check.data.entries);
      const scenario = evaluateScenario(baseline, check.data.scenario);
      res.json({ scenario });
    },
  );

  // Stage 4: Deterministic combined "My plan" + 30/60/90 checklist
  app.post(
    '/api/planner/plan',
    smallJsonParser,
    (req: Request, res: Response) => {
      const check = validateCombinedPlanPayload(req.body);
      if (!check.ok) {
        res.status(400).json({
          error: check.error,
          errorKey: check.errorKey,
          ...(check.errorParams ? { errorParams: check.errorParams } : {}),
          errorLocalized: check.errorLocalized,
        });
        return;
      }
      const baseline = calculateEmissions(check.data.entries);
      const plan = evaluateCombinedPlan(baseline, check.data.scenarios);
      const checklist = buildActionChecklist(
        plan.scenarios,
        check.data.extraMeasureIds,
      );
      res.json({ plan, checklist });
    },
  );

  // Mission Advisor agent: Gemini suggests up to 3 cuts as JSON; server code validates (1-30%, user sources only) & computes kg/INR
  app.post(
    '/api/advisor-cuts',
    explainLimiter.middleware,
    smallJsonParser,
    async (req: Request, res: Response) => {
      const outcome = await handleAdvisorCutsRequest(
        req.body,
        advisorCutsCaller,
      );
      if (!outcome.ok) {
        res.status(outcome.status).json({
          error: outcome.error,
          errorKey: outcome.errorKey,
          errorLocalized: outcome.errorLocalized,
        });
        return;
      }
      res.json(outcome.data);
    },
  );

  // Stage 4: Plain-language Gemini explainer (structured facts only, library fallback on failure)
  app.post(
    '/api/explain',
    explainLimiter.middleware,
    smallJsonParser,
    async (req: Request, res: Response) => {
      const outcome = await handleExplainRequest(req.body, explainer);
      if (!outcome.ok) {
        res.status(outcome.status).json({
          error: outcome.error,
          errorKey: outcome.errorKey,
          errorLocalized: outcome.errorLocalized,
        });
        return;
      }
      res.json({
        explanation: outcome.explanation,
        usedFallback: outcome.usedFallback,
      });
    },
  );

  // Cleanly handle malformed JSON and oversized payloads without leaking stack traces
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const errObj = err as { status?: number; type?: string };
    if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
      res.status(413).json({
        code: 'INVALID_INPUT',
        ...buildBilingualError('INTAKE_PAYLOAD_TOO_LARGE'),
      });
      return;
    }
    if (err instanceof SyntaxError && errObj?.status === 400) {
      res.status(400).json({
        code: 'INVALID_INPUT',
        ...buildBilingualError('INVALID_JSON_BODY'),
        fieldErrors: [
          {
            field: 'body',
            code: 'INVALID_PAYLOAD',
            message: 'Invalid JSON request body.',
          },
        ],
      });
      return;
    }
    next(err);
  });

  // Catch-all for unknown /api routes so they return JSON 404 instead of SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json(buildBilingualError('API_NOT_FOUND'));
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`GreenAwaaz server running on http://0.0.0.0:${port}`);
  });
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start GreenAwaaz server:', err);
    process.exit(1);
  });
}
