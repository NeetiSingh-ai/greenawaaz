import { EMISSION_FACTORS } from '../engine/factors.ts';
import type {
  ConvertedEntry,
  DataBasis,
  EmissionEntryInput,
  EmissionSourceId,
  IntakeExtractionResponse,
} from '../engine/types.ts';
import { convertToCanonicalUnit } from '../engine/units.ts';
import { MAX_ENTRIES, MAX_QUANTITY } from '../engine/validation.ts';

type TokenKind = 'number' | 'unit' | 'fuel' | 'filler';

interface ParsedToken {
  kind: TokenKind;
  raw: string;
  numberValue?: number;
  unitKey?: string;
  fuelSource?: EmissionSourceId;
}

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

const UNIT_KEYWORDS: Record<string, string> = {
  // Electricity
  kwh: 'kwh',
  'kw-h': 'kwh',
  unit: 'unit',
  units: 'units',
  yunit: 'units',
  yunits: 'units',
  यूनिट: 'units',
  यूनिट्स: 'units',
  यूनिटे: 'units',
  युनिट: 'units',
  mwh: 'mwh',
  'mw-h': 'mwh',
  // Liquid volume
  l: 'l',
  ltr: 'litres',
  ltrs: 'litres',
  litr: 'litres',
  litre: 'litre',
  litres: 'litres',
  liter: 'liter',
  liters: 'liters',
  leter: 'litres',
  लीटर: 'litres',
  लीटर्स: 'litres',
  लिटर: 'litres',
  ली: 'litres',
  kl: 'kl',
  kilolitre: 'kilolitre',
  kilolitres: 'kilolitres',
  kiloliter: 'kiloliter',
  kiloliters: 'kiloliters',
  किलोलीटर: 'kilolitres',
  ml: 'ml',
  millilitre: 'millilitre',
  millilitres: 'millilitres',
  // Mass
  kg: 'kg',
  kgs: 'kgs',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kilogram',
  kilograms: 'kilograms',
  किलो: 'kg',
  किग्रा: 'kg',
  किलोग्राम: 'kg',
  tonne: 'tonne',
  tonnes: 'tonnes',
  tonn: 'tonnes',
  ton: 'ton',
  tons: 'tons',
  tan: 'tonnes',
  mt: 'mt',
  t: 't',
  टन: 'tonnes',
  टन्स: 'tonnes',
  quintal: 'quintal',
  quintals: 'quintals',
  क्विंटल: 'quintals',
  g: 'g',
  gram: 'gram',
  grams: 'grams',
  ग्राम: 'grams',
  // Gas
  scm: 'scm',
  nm3: 'nm3',
  m3: 'm3',
};

const FUEL_KEYWORDS: Record<string, EmissionSourceId> = {
  // Grid electricity
  electricity: 'grid_electricity',
  electric: 'grid_electricity',
  power: 'grid_electricity',
  grid: 'grid_electricity',
  discom: 'grid_electricity',
  bijli: 'grid_electricity',
  bijlee: 'grid_electricity',
  bijali: 'grid_electricity',
  bijalee: 'grid_electricity',
  bijili: 'grid_electricity',
  बिजली: 'grid_electricity',
  इलेक्ट्रिसिटी: 'grid_electricity',
  विद्युत: 'grid_electricity',
  करंट: 'grid_electricity',
  // Diesel
  diesel: 'diesel',
  deisel: 'diesel',
  deesel: 'diesel',
  deesal: 'diesel',
  diesal: 'diesel',
  dizal: 'diesel',
  डीज़ल: 'diesel',
  डीजल: 'diesel',
  डिजल: 'diesel',
  डिज़ल: 'diesel',
  dg: 'diesel',
  genset: 'diesel',
  generator: 'diesel',
  जनरेटर: 'diesel',
  // Petrol
  petrol: 'petrol',
  gasoline: 'petrol',
  पेट्रोल: 'petrol',
  पैट्रोल: 'petrol',
  // LPG
  lpg: 'lpg',
  एलपीजी: 'lpg',
  // Coal
  coal: 'coal',
  koyla: 'coal',
  koyala: 'coal',
  koila: 'coal',
  कोयला: 'coal',
  कोयले: 'coal',
  कोल: 'coal',
  // Piped natural gas
  png: 'piped_natural_gas',
  पीएनजी: 'piped_natural_gas',
  cgd: 'piped_natural_gas',
};

const UNIT_IMPLIED_SOURCE: Record<string, EmissionSourceId> = {
  kwh: 'grid_electricity',
  'kw-h': 'grid_electricity',
  unit: 'grid_electricity',
  units: 'grid_electricity',
  mwh: 'grid_electricity',
  'mw-h': 'grid_electricity',
  scm: 'piped_natural_gas',
  nm3: 'piped_natural_gas',
  m3: 'piped_natural_gas',
};

const MEASURED_KEYWORDS = [
  'bill',
  'bills',
  'meter',
  'receipt',
  'invoice',
  'weighbridge',
  'बिल',
  'मीटर',
  'रसीद',
  'पर्ची',
];

const HINGLISH_HINTS = [
  'mahine',
  'mahina',
  'bijli',
  'bijlee',
  'koyla',
  'koila',
  'aur',
  'humne',
  'hamne',
  'lagbhag',
  'kharcha',
  'istemal',
];

const DEVANAGARI_RE = /[\u0900-\u097F]/;

function convertDevanagariDigits(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const idx = DEVANAGARI_DIGITS.indexOf(ch);
    out += idx >= 0 ? String(idx) : ch;
  }
  return out;
}

function normalizeMultiWordPhrases(text: string): string {
  return text
    .replace(/\bpiped\s+natural\s+gas\b/gi, ' png ')
    .replace(/\bnatural\s+gas\b/gi, ' png ')
    .replace(/\bpiped\s+gas\b/gi, ' png ')
    .replace(/पाइप्ड\s+गैस/g, ' png ')
    .replace(/प्राकृतिक\s+गैस/g, ' png ')
    .replace(/\bmetric\s+tonnes?\b/gi, ' tonnes ')
    .replace(/\bcubic\s+met(?:er|re)s?\b/gi, ' scm ')
    .replace(/\bgrid\s+(?:electricity|power)\b/gi, ' electricity ')
    .replace(/ग्रिड\s+बिजली/g, ' बिजली ')
    .replace(/\bdg\s+set\b/gi, ' diesel ')
    .replace(/\blpg\s+gas\b/gi, ' lpg ')
    .replace(/\bcooking\s+gas\b/gi, ' lpg ');
}

const HINDI_NUMBER_WORDS: Record<string, number> = {
  // Hindi Devanagari numbers
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  छः: 6,
  छे: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  तेरह: 13,
  चौदह: 14,
  पंद्रह: 15,
  पन्द्रह: 15,
  सोलह: 16,
  सत्रह: 17,
  अठारह: 18,
  उन्नीस: 19,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  पैंतीस: 35,
  चालीस: 40,
  पैंतालीस: 45,
  पचास: 50,
  साठ: 60,
  सत्तर: 70,
  पचहत्तर: 75,
  अस्सी: 80,
  नब्बे: 90,
  डेढ़: 1.5,
  ढाई: 2.5,
  // Unambiguous Hinglish & English spoken numbers
  ek: 1,
  teen: 3,
  char: 4,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  terah: 13,
  chaudah: 14,
  pandrah: 15,
  solah: 16,
  satrah: 17,
  atharah: 18,
  bees: 20,
  pachis: 25,
  pachhees: 25,
  tees: 30,
  chalis: 40,
  pachas: 50,
  pachaas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  eighteen: 18,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
};

const NUMBER_MULTIPLIERS: Record<string, number> = {
  सौ: 100,
  sau: 100,
  hundred: 100,
  हज़ार: 1000,
  हजार: 1000,
  hazaar: 1000,
  hazar: 1000,
  thousand: 1000,
  लाख: 100_000,
  lakh: 100_000,
  lac: 100_000,
};

const HALF_PLUS_WORDS = new Set(['साढ़े', 'साढे', 'sadhe', 'saadhe']);

const MONTH_YEAR_HEADER_RE =
  /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)\s+20\d{2}\s*[:,-]?/gi;

/**
 * Converts spoken Hindi/Hinglish/English number words (e.g. "छह सौ पचास" -> "650",
 * "साढ़े छह सौ" -> "650", "आठ हज़ार" -> "8000", "तीन" -> "3", "9 thousand" -> "9000")
 * into standard numeric tokens while preserving all other words.
 */
function normalizeSpokenNumberWords(text: string): string {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let i = 0;

  while (i < words.length) {
    const raw = words[i];
    const clean = raw.replace(/^[,;:()]+|[,;:()]+$/g, '');
    const lower = clean.toLowerCase();

    const isNumericWord =
      /^\d+(?:\.\d+)?$/.test(lower) ||
      Object.prototype.hasOwnProperty.call(HINDI_NUMBER_WORDS, lower) ||
      Object.prototype.hasOwnProperty.call(NUMBER_MULTIPLIERS, lower) ||
      HALF_PLUS_WORDS.has(lower);

    if (!isNumericWord) {
      out.push(raw);
      i += 1;
      continue;
    }

    // Consume a contiguous number phrase (e.g. "साढ़े छह सौ", "चौदह हज़ार पांच सौ", "8 hazar")
    let total = 0;
    let current = 0;
    let consumed = 0;
    let hasHalfPlus = false;
    let sawWordNumberOrMultiplier = false;

    while (i + consumed < words.length) {
      const nextClean = words[i + consumed].replace(/^[,;:()]+|[,;:()]+$/g, '');
      const nextLower = nextClean.toLowerCase();

      if (HALF_PLUS_WORDS.has(nextLower)) {
        hasHalfPlus = true;
        sawWordNumberOrMultiplier = true;
        consumed += 1;
        continue;
      }

      if (/^\d+(?:\.\d+)?$/.test(nextLower)) {
        const val = Number(nextLower);
        if (!Number.isFinite(val)) break;
        // Two plain digit tokens in a row without a multiplier shouldn't be summed (e.g. "2026 18")
        if (consumed > 0 && !sawWordNumberOrMultiplier) break;
        current += hasHalfPlus ? val + 0.5 : val;
        hasHalfPlus = false;
        consumed += 1;
        continue;
      }

      if (Object.prototype.hasOwnProperty.call(HINDI_NUMBER_WORDS, nextLower)) {
        const val = HINDI_NUMBER_WORDS[nextLower];
        current += hasHalfPlus ? val + 0.5 : val;
        hasHalfPlus = false;
        sawWordNumberOrMultiplier = true;
        consumed += 1;
        continue;
      }

      if (Object.prototype.hasOwnProperty.call(NUMBER_MULTIPLIERS, nextLower)) {
        const mult = NUMBER_MULTIPLIERS[nextLower];
        const base = current === 0 ? 1 : current;
        if (mult >= 1000) {
          total += base * mult;
          current = 0;
        } else {
          current = base * mult;
        }
        sawWordNumberOrMultiplier = true;
        consumed += 1;
        continue;
      }

      break;
    }

    if (consumed > 0 && sawWordNumberOrMultiplier) {
      const combined = total + current;
      if (combined > 0) {
        out.push(String(combined));
        i += consumed;
        continue;
      }
    }

    out.push(raw);
    i += 1;
  }

  return out.join(' ');
}

function preprocessInput(rawText: string): string {
  let text = convertDevanagariDigits(rawText.trim());
  // Strip billing month + year headers (e.g., "November 2026:") so years are never parsed as quantities
  text = text.replace(MONTH_YEAR_HEADER_RE, ' ');
  // Remove commas embedded inside numbers (handles both 14,500 and 1,25,000)
  while (/(\d),(\d)/.test(text)) {
    text = text.replace(/(\d),(\d)/g, '$1$2');
  }
  text = normalizeMultiWordPhrases(text);
  // Protect nm3 and m3 before separating digits from letters
  text = text.replace(/\bnm3\b/gi, ' __NM3__ ').replace(/\bm3\b/gi, ' __M3__ ');
  // Separate numbers glued to unit or fuel letters (e.g., 650L, 14500kWh, 500लीटर)
  text = text
    .replace(/(\d)([A-Za-z\u0900-\u097F])/g, '$1 $2')
    .replace(/([A-Za-z\u0900-\u097F])(\d)/g, '$1 $2');
  text = text.replace(/__NM3__/g, 'nm3').replace(/__M3__/g, 'm3');
  text = normalizeSpokenNumberWords(text);
  return text;
}

function splitIntoClauses(normalized: string): string[] {
  // Split on punctuation and common English/Hindi/Hinglish conjunctions
  const withMarkers = normalized
    .replace(/[,;\n+&|।]+/g, ' __SEP__ ')
    .replace(/\s+(?:and|aur|plus|or)\s+/gi, ' __SEP__ ')
    .replace(/\s+(?:और|तथा|एवं|व)\s+/g, ' __SEP__ ');

  return withMarkers
    .split('__SEP__')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tokenizeClause(clause: string): ParsedToken[] {
  // Strip surrounding punctuation while preserving decimal points and Devanagari chars
  const rawParts = clause
    .replace(/[():'"!?₹/\\[\]{}]/g, ' ')
    .split(/\s+/)
    .map((part) => part.replace(/^\.+|\.+$/g, '').trim())
    .filter((part) => part.length > 0);

  const tokens: ParsedToken[] = [];
  for (const part of rawParts) {
    const lower = part.toLowerCase();
    if (/^\d+(?:\.\d+)?$/.test(lower)) {
      const value = Number(lower);
      if (Number.isFinite(value)) {
        tokens.push({ kind: 'number', raw: part, numberValue: value });
        continue;
      }
    }
    if (Object.prototype.hasOwnProperty.call(FUEL_KEYWORDS, lower)) {
      tokens.push({
        kind: 'fuel',
        raw: part,
        fuelSource: FUEL_KEYWORDS[lower],
      });
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(UNIT_KEYWORDS, lower)) {
      tokens.push({
        kind: 'unit',
        raw: part,
        unitKey: UNIT_KEYWORDS[lower],
      });
      continue;
    }
    tokens.push({ kind: 'filler', raw: part });
  }
  return tokens;
}

interface RawMatch {
  source: EmissionSourceId;
  quantity: number;
  unitKey?: string;
}

function extractMatchesFromClause(tokens: ParsedToken[]): RawMatch[] {
  const matches: RawMatch[] = [];
  const used = new Array<boolean>(tokens.length).fill(false);

  const nextUnusedIndex = (start: number, maxHops: number): number => {
    let hops = 0;
    for (let i = start; i < tokens.length; i += 1) {
      if (used[i]) continue;
      if (tokens[i].kind !== 'filler') return i;
      hops += 1;
      if (hops > maxHops) return -1;
    }
    return -1;
  };

  for (let i = 0; i < tokens.length; i += 1) {
    if (used[i]) continue;
    const tok = tokens[i];

    // Order 1: <number> [unit] [filler...] <fuel>  OR  <number> <implied-unit>
    if (tok.kind === 'number' && tok.numberValue !== undefined) {
      let unitIdx = -1;
      let fuelIdx = -1;

      const afterNum = nextUnusedIndex(i + 1, 1);
      if (afterNum >= 0 && tokens[afterNum].kind === 'unit') {
        unitIdx = afterNum;
        const afterUnit = nextUnusedIndex(unitIdx + 1, 3);
        if (afterUnit >= 0 && tokens[afterUnit].kind === 'fuel') {
          fuelIdx = afterUnit;
        }
      } else if (afterNum >= 0 && tokens[afterNum].kind === 'fuel') {
        fuelIdx = afterNum;
      } else {
        // Check a bit further for fuel when no unit was given
        const further = nextUnusedIndex(i + 1, 3);
        if (further >= 0 && tokens[further].kind === 'fuel') {
          fuelIdx = further;
        }
      }

      const matchedFuelSource =
        fuelIdx >= 0 ? tokens[fuelIdx].fuelSource : undefined;
      if (fuelIdx >= 0 && matchedFuelSource) {
        used[i] = true;
        if (unitIdx >= 0) used[unitIdx] = true;
        used[fuelIdx] = true;
        matches.push({
          source: matchedFuelSource,
          quantity: tok.numberValue,
          unitKey: unitIdx >= 0 ? tokens[unitIdx].unitKey : undefined,
        });
        continue;
      }

      // If no fuel word appeared after the number, check if an unused fuel word preceded it
      let prevFuelIdx = -1;
      for (let p = i - 1; p >= 0 && i - p <= 4; p -= 1) {
        if (used[p]) break;
        if (tokens[p].kind === 'fuel') {
          prevFuelIdx = p;
          break;
        }
        if (tokens[p].kind === 'number') break;
      }

      const prevFuelSource =
        prevFuelIdx >= 0 ? tokens[prevFuelIdx].fuelSource : undefined;
      if (prevFuelIdx >= 0 && prevFuelSource) {
        used[prevFuelIdx] = true;
        used[i] = true;
        if (unitIdx >= 0) used[unitIdx] = true;
        matches.push({
          source: prevFuelSource,
          quantity: tok.numberValue,
          unitKey: unitIdx >= 0 ? tokens[unitIdx].unitKey : undefined,
        });
        continue;
      }

      // Finally, if the unit itself unambiguously implies a source (e.g. kWh, units, MWh, SCM)
      const matchedUnitKey = unitIdx >= 0 ? tokens[unitIdx].unitKey : undefined;
      if (unitIdx >= 0 && matchedUnitKey) {
        const implied = UNIT_IMPLIED_SOURCE[matchedUnitKey];
        if (implied) {
          used[i] = true;
          used[unitIdx] = true;
          matches.push({
            source: implied,
            quantity: tok.numberValue,
            unitKey: matchedUnitKey,
          });
        }
      }
      continue;
    }

    // Order 2: <fuel> [filler...] <number> [unit]
    if (tok.kind === 'fuel' && tok.fuelSource) {
      const numIdx = nextUnusedIndex(i + 1, 3);
      if (
        numIdx >= 0 &&
        tokens[numIdx].kind === 'number' &&
        tokens[numIdx].numberValue !== undefined
      ) {
        let unitIdx = -1;
        const afterNum = nextUnusedIndex(numIdx + 1, 1);
        if (afterNum >= 0 && tokens[afterNum].kind === 'unit') {
          unitIdx = afterNum;
        }

        // Guard: if the token right after <number> [unit] is a DIFFERENT fuel,
        // wait unless no other fuel precedes it — here <fuel> immediately precedes <number>, so bind them.
        used[i] = true;
        used[numIdx] = true;
        if (unitIdx >= 0) used[unitIdx] = true;
        matches.push({
          source: tok.fuelSource,
          quantity: tokens[numIdx].numberValue,
          unitKey: unitIdx >= 0 ? tokens[unitIdx].unitKey : undefined,
        });
      }
    }
  }

  return matches;
}

function detectLanguageOffline(
  rawText: string,
  languageHint?: 'en' | 'hi',
): 'en' | 'hi' {
  if (DEVANAGARI_RE.test(rawText)) {
    return 'hi';
  }
  const lower = rawText.toLowerCase();
  for (const cue of HINGLISH_HINTS) {
    const re = new RegExp(`(?:^|\\s)${cue}(?:\\s|$)`);
    if (re.test(lower)) {
      return 'hi';
    }
  }
  return languageHint === 'hi' ? 'hi' : 'en';
}

function detectBasisOffline(rawText: string): DataBasis {
  const lower = rawText.toLowerCase();
  for (const word of MEASURED_KEYWORDS) {
    if (lower.includes(word)) {
      return 'measured';
    }
  }
  return 'estimated';
}

/**
 * Deterministic, Safari-safe local rule-based parser for typed text in English,
 * Hindi (Devanagari), and Hinglish. Used automatically whenever Gemini is
 * unavailable so the user still gets the exact same confirmation screen.
 */
export function parseTypedTextOffline(
  rawText: string,
  languageHint: 'en' | 'hi' = 'en',
  previousEntries: EmissionEntryInput[] = [],
): IntakeExtractionResponse {
  const trimmed = rawText.trim();
  const detectedLanguage = detectLanguageOffline(trimmed, languageHint);
  const basis = detectBasisOffline(trimmed);

  const normalized = preprocessInput(trimmed);
  const clauses = splitIntoClauses(normalized);

  const parsedEntries: ConvertedEntry[] = [];
  for (const clause of clauses) {
    const tokens = tokenizeClause(clause);
    const matches = extractMatchesFromClause(tokens);
    for (const match of matches) {
      if (match.quantity < 0 || match.quantity > MAX_QUANTITY) continue;

      const canonicalUnit = EMISSION_FACTORS[match.source].inputUnit;
      const attemptUnit = match.unitKey ?? canonicalUnit;
      const converted = convertToCanonicalUnit(
        match.source,
        match.quantity,
        attemptUnit,
      );

      if (converted.ok && converted.quantity <= MAX_QUANTITY) {
        parsedEntries.push({
          source: match.source,
          quantity: converted.quantity,
          unit: converted.unit,
          basis,
          ...(converted.convertedFrom
            ? { convertedFrom: converted.convertedFrom }
            : {}),
        });
      } else if (match.unitKey) {
        // If unit did not match the fuel's conversion table, still keep canonical unit
        const fallback = convertToCanonicalUnit(
          match.source,
          match.quantity,
          canonicalUnit,
        );
        if (fallback.ok && fallback.quantity <= MAX_QUANTITY) {
          parsedEntries.push({
            source: match.source,
            quantity: fallback.quantity,
            unit: fallback.unit,
            basis,
          });
        }
      }
    }
  }

  // Merge with any previously confirmed/understood entries without exact duplicates
  const merged: ConvertedEntry[] = [];
  const seen = new Set<string>();
  for (const prev of previousEntries) {
    const key = `${prev.source}|${prev.quantity}|${prev.unit}`;
    if (!seen.has(key) && merged.length < MAX_ENTRIES) {
      seen.add(key);
      merged.push({ ...prev });
    }
  }
  for (const entry of parsedEntries) {
    const key = `${entry.source}|${entry.quantity}|${entry.unit}`;
    if (!seen.has(key) && merged.length < MAX_ENTRIES) {
      seen.add(key);
      merged.push(entry);
    }
  }

  return {
    entries: merged,
    missing: [],
    followUpQuestion: '',
    detectedLanguage,
    transcript: trimmed,
  };
}
