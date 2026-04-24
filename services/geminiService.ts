import { Type } from "@google/genai";
import { UnitType, ItemType, AISuggestion, AIResponse, AIHierarchyItem, AIClarification, ProductSuggestion, AiGenerationOptions, AiMeasurementTarget, AiMeasurementStep, CostPlanDrawingBasis, Project, ItemLibrary, TradePackage } from "../types";
import { GEMINI_MODEL_FLASH, modelForAnalysis, modelForHierarchy } from "../config/models";
import type { GeminiPart } from "./geminiTypes";
import { type Result, ok, err } from "./geminiTypes";

/** Message shown when Gemini API key is missing. */
export const GEMINI_KEY_MESSAGE =
  "Gemini is not configured. Import an AI config JSON in Settings, or set GEMINI_API_KEY for local desktop development.";

export type GeminiConfigStatus = {
  configured: boolean;
  source: "env" | "imported" | "none";
  provider: string | null;
  configPath: string | null;
};

async function getTauriInvoke() {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke;
}

async function getTauriDialogOpen() {
  const { open } = await import("@tauri-apps/plugin-dialog");
  return open;
}

async function getTauriReadTextFile() {
  const { readTextFile } = await import("@tauri-apps/plugin-fs");
  return readTextFile;
}

export async function getGeminiConfigStatus(): Promise<GeminiConfigStatus> {
  try {
    const invoke = await getTauriInvoke();
    return await invoke<GeminiConfigStatus>("get_gemini_config_status");
  } catch {
    return {
      configured: false,
      source: "none",
      provider: null,
      configPath: null,
    };
  }
}

export async function isGeminiApiKeySet(): Promise<boolean> {
  const status = await getGeminiConfigStatus();
  return status.configured;
}

export async function importGeminiConfigFromPath(path: string): Promise<GeminiConfigStatus> {
  const invoke = await getTauriInvoke();
  return await invoke<GeminiConfigStatus>("import_gemini_config", { path });
}

export async function importGeminiConfigFromJson(json: string): Promise<GeminiConfigStatus> {
  const invoke = await getTauriInvoke();
  return await invoke<GeminiConfigStatus>("import_gemini_config_json", { json });
}

export async function validateAndStoreGeminiConfig(config: {
  provider: string;
  apiKey: string;
  defaultModel?: string;
  analysisModel?: string;
  hierarchyModel?: string;
}): Promise<GeminiConfigStatus> {
  const invoke = await getTauriInvoke();
  return await invoke<GeminiConfigStatus>("validate_and_store_gemini_config_json", {
    json: JSON.stringify(config),
  });
}

export async function importGeminiConfigFromDialog(): Promise<GeminiConfigStatus | null> {
  const open = await getTauriDialogOpen();
  const selected = await open({
    multiple: false,
    filters: [{ name: 'JSON files', extensions: ['json'] }],
  });

  if (!selected || Array.isArray(selected)) return null;

  const readTextFile = await getTauriReadTextFile();
  const json = await readTextFile(selected);
  return await importGeminiConfigFromJson(json);
}

export async function removeGeminiConfig(): Promise<GeminiConfigStatus> {
  const invoke = await getTauriInvoke();
  return await invoke<GeminiConfigStatus>("remove_gemini_config");
}

async function ensureConfigured(): Promise<void> {
  const configured = await isGeminiApiKeySet();
  if (!configured) throw new Error(GEMINI_KEY_MESSAGE);
}

async function generateContentText(
  model: string,
  parts: GeminiPart[],
  config: { responseMimeType?: string; responseSchema?: unknown; tools?: unknown }
): Promise<string> {
  await ensureConfigured();
  const invoke = await getTauriInvoke();
  const contents = { parts };
  const generationConfig =
    config.responseMimeType || config.responseSchema || config.tools
      ? {
          responseMimeType: config.responseMimeType,
          responseSchema: config.responseSchema,
          tools: config.tools,
        }
      : undefined;
  const text = await invoke<string>("gemini_generate_content", {
    model,
    contents,
    generationConfig: generationConfig ?? null,
  });
  return text ?? "";
}

const runWithRetry = async <T>(operation: () => Promise<T>, retries = 3, baseDelay = 2000): Promise<T> => {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await operation();
    } catch (error: unknown) {
      lastError = error;
      const errObj = error as { status?: number; code?: number; response?: { status?: number }; message?: string };
      const errorCode = errObj?.status ?? errObj?.code ?? errObj?.response?.status;
      const errorMessage = errObj?.message ?? "";
      const isRetryable =
        errorCode === 503 ||
        errorCode === 429 ||
        errorMessage.includes("503") ||
        errorMessage.includes("high demand") ||
        errorMessage.includes("429");
      if (isRetryable && attempt < retries - 1) {
        const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 500;
        console.warn(`Gemini API Busy (Attempt ${attempt + 1}/${retries}). Retrying in ${Math.round(delay)}ms...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
};

const HIERARCHY_TIMEOUT_MS = 120000; // 2 minutes

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}

/** Parse JSON safely; on failure return err with clear message so callers can show toast / fallback. */
function safeParseJson<T>(text: string, fallback: T, apiLabel: string): Result<T> {
  const raw = text?.trim() || JSON.stringify(fallback);
  try {
    const parsed = JSON.parse(raw) as T;
    return ok(parsed);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return err(`Invalid JSON from API (${apiLabel}): ${msg}`);
  }
}

function tryExtractJsonArray<T>(text: string): T[] | null {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as T[];
  } catch {
    return null;
  }
}

export function sanitizeUnit(raw: string): string {
  if (!raw) return "";
  const clean = raw.toLowerCase().trim().replace(/\.$/, "");
  if (clean === "m" || clean === "lm" || clean.startsWith("lin")) return UnitType.M;
  if (clean === "m2" || clean === "m²" || clean === "sqm" || clean.startsWith("square")) return UnitType.M2;
  if (clean === "m3" || clean === "m³" || clean === "cum" || clean.startsWith("cubic")) return UnitType.M3;
  if (clean === "kg" || clean.startsWith("kilo")) return UnitType.KG;
  if (clean === "t" || clean.startsWith("ton")) return UnitType.T;
  if (clean === "nr" || clean === "no" || clean === "each" || clean.startsWith("num")) return UnitType.NR;
  if (clean === "sum" || clean === "item") return UnitType.SUM;
  if (clean === "hrs" || clean.startsWith("hour")) return UnitType.HRS;
  if (clean.includes("m3") || clean.includes("m³")) return UnitType.M3;
  if (clean.includes("m2") || clean.includes("m²")) return UnitType.M2;
  if (clean.endsWith(" m")) return UnitType.M;
  if (clean.length > 5) return UnitType.NR;
  return raw;
}

export async function analyzeBoQRequest(
  prompt: string,
  history: string[] = [],
  files: { mimeType: string; data: string }[] = [],
  aiOptions?: AiGenerationOptions,
  phase: 'items' | 'measurements' = 'items'
): Promise<Result<AIClarification>> {
  const parts: GeminiPart[] = [];
  files.forEach((file) => {
    parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
  });
  if (history.length > 0) {
    parts.push({ text: `CONVERSATION HISTORY:\n${history.join("\n")}\n` });
  }
  const fileContextInstruction =
    files.length > 0
      ? `[IMPORTANT]: The user has attached ${files.length} file(s). These files likely contain the SPECIFICATIONS and DIMENSIONS needed. You must analyze them. If the answer to your previous questions is in these files, do NOT ask the question again. Treat the file content as the user's answer.`
      : "";
  const measurementInstruction = aiOptions?.includeMeasurements && phase === 'measurements'
    ? files.length > 0
      ? `Measurement mode is enabled. Use the attached files as the primary measurement source and only ask follow-up questions if critical dimensions or assumptions are still missing.`
      : `Measurement mode is enabled. Ask for drawings, schedules, or explicit dimensional assumptions before allowing quantity generation. If the prompt lacks measurable lengths, areas, volumes, counts, heights, thicknesses, or spacing, return needsClarification: true with direct measurement questions.`
    : `Measurement mode is disabled. Do not block generation just because drawings or dimensions are missing.`;
  parts.push({
    text: `Act as a senior Quantity Surveyor. Analyze the following BoQ request/update: "${prompt}".
    ${fileContextInstruction}
    ${measurementInstruction}
    Task:
    Determine if there is enough information (in the prompt + history + attached files) to generate a Bill of Quantities.
    Decision Rules:
    1. If files are attached, assume they are the source of truth. READ THEM.
    2. Only return 'needsClarification: true' if the files are illegible, empty, or completely unrelated to the work scope.
    3. If the user provided a snapshot of a schedule/spec, 'needsClarification' must be FALSE.
    4. ${phase === 'measurements' ? 'If measurement mode is enabled and no drawings or measurable assumptions are available, ask for the missing measurement information.' : 'Focus on scope, specification, and bill structure. Do not hold up phase 1 for measurement questions.'}
    Return JSON.`,
  });

  const model = modelForAnalysis(files.length > 0);
  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        needsClarification: { type: Type.BOOLEAN },
        questions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "List of missing details as questions",
        },
      },
      required: ["needsClarification", "questions"],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(model, parts, config));
    const fallback: AIClarification = { needsClarification: false, questions: [] };
    const parseResult = safeParseJson(text, fallback, 'analysis');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    console.error("Analyze Request Failed", e);
    return err(e instanceof Error ? e.message : "Analysis request failed.");
  }
}

function formatMeasurementTargets(items: AiMeasurementTarget[]): string {
  return items
    .map((item, index) => `${index + 1}. Description: "${item.description}" | Unit: "${item.unit}" | Type: "${item.type || 'PRICED'}"`)
    .join('\n');
}

function buildSingleMeasurementQuestion(step: AiMeasurementStep, primaryItem: AiMeasurementTarget): string {
  const description = primaryItem.description;
  switch (step.nextField) {
    case 'drawing':
      return `Please upload the measurement drawing for "${description}".`;
    case 'length':
      return `What is the measured length for "${description}"?`;
    case 'width':
      return `What is the measured width for "${description}"?`;
    case 'height':
      return `What is the measured height for "${description}"?`;
    case 'thickness':
      return `What is the measured thickness for "${description}"?`;
    case 'depth':
      return `What is the measured depth for "${description}"?`;
    case 'count':
      return `How many units are required for "${description}"?`;
    case 'spacing':
      return `What is the measured spacing for "${description}"?`;
    default:
      return step.question || `Please provide the next missing measurement for "${description}".`;
  }
}

export async function captureBoQMeasurements(
  items: AiMeasurementTarget[],
  history: string[] = [],
  files: { mimeType: string; data: string }[] = []
): Promise<Result<AiMeasurementStep>> {
  if (items.length === 0) {
    return ok({
      needsClarification: false,
      items: [],
      summary: 'No measurable items were provided.',
    });
  }

  const parts: GeminiPart[] = [];
  files.forEach((file) => {
    parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
  });
  if (history.length > 0) {
    parts.push({ text: `MEASUREMENT HISTORY:\n${history.join('\n')}\n` });
  }
  parts.push({
    text: `Act as a senior UK Quantity Surveyor focused only on measurement take-off.

Target items:
${formatMeasurementTargets(items)}

Rules:
1. You are only responsible for dimensions and quantities. Do not rewrite item descriptions or specifications.
2. If you do not yet have enough information, ask exactly ONE next specific measurement question.
3. You must also set "nextField" to exactly one of: drawing, length, width, height, thickness, depth, count, spacing, other.
4. The question must request only that single concrete missing input. Never ask for length, width, and thickness together in one question.
4. If drawings or schedules are attached, use them as the primary measurement source.
5. When you have enough information, return needsClarification false and measurement rows for the items you can now measure.
6. Use the exact item descriptions provided above.
7. For m units use length. For m2 use length and height/width as appropriate. For m3 use length, width, and height. For nr use multiplier/count.
8. Dimension values must be in meters. Comments should explain the assumption or location briefly.
9. If one item is still missing a critical size, keep asking one question at a time until enough information exists.

Return JSON.`,
  });

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        needsClarification: { type: Type.BOOLEAN },
        nextField: {
          type: Type.STRING,
          nullable: true,
          enum: ["drawing", "length", "width", "height", "thickness", "depth", "count", "spacing", "other"],
        },
        question: { type: Type.STRING, nullable: true },
        summary: { type: Type.STRING, nullable: true },
        items: {
          type: Type.ARRAY,
          nullable: true,
          items: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              unit: { type: Type.STRING, nullable: true },
              type: { type: Type.STRING, nullable: true },
              quantity: { type: Type.NUMBER, nullable: true },
              dimensionRows: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    multiplier: { type: Type.NUMBER, nullable: true },
                    length: { type: Type.NUMBER, nullable: true },
                    width: { type: Type.NUMBER, nullable: true },
                    height: { type: Type.NUMBER, nullable: true },
                    comment: { type: Type.STRING, nullable: true },
                    isDeduction: { type: Type.BOOLEAN, nullable: true },
                  },
                  required: [],
                },
              },
            },
            required: ["description", "dimensionRows"],
          },
        },
      },
      required: ["needsClarification"],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(modelForAnalysis(files.length > 0), parts, config));
    const parseResult = safeParseJson<AiMeasurementStep>(text, { needsClarification: true, question: 'Please upload the relevant drawing or answer the next measurement question.' }, 'measurement capture');
    if (parseResult.ok === false) return err(parseResult.error);
    const data = parseResult.data;
    const primaryItem = items[0];
    return ok({
      needsClarification: data.needsClarification,
      nextField: data.nextField,
      question: data.needsClarification ? buildSingleMeasurementQuestion(data, primaryItem) : data.question,
      summary: data.summary,
      items: (data.items ?? []).map((item) => ({
        ...item,
        unit: sanitizeUnit(String(item.unit ?? '')),
      })),
    });
  } catch (e) {
    console.error('Measurement capture error', e);
    return err(e instanceof Error ? e.message : 'Measurement capture failed.');
  }
}

export async function getBoQSuggestions(userInput: string): Promise<Result<AIResponse>> {
  const parts: GeminiPart[] = [
    {
      text: `Acting as a professional Quantity Surveyor, provide 5 distinct, formal BoQ description suggestions based on this raw input: "${userInput}". 
      For each suggestion, also provide the standard unit of measurement.
      Include variations in complexity and detail.`,
    },
  ];
  // Schema enforces both root required ("suggestions") and item-level required ("description", "unit")
  // so malformed or partial API responses are rejected and we get type-safe suggestions.
  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        suggestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING },
              unit: { type: Type.STRING, enum: Object.values(UnitType) },
            },
            required: ["description", "unit"],
          },
        },
      },
      required: ["suggestions"],
    },
  };
  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<{ suggestions?: { description: string; unit: string }[] }>(text, {}, 'BoQ suggestions');
    if (parseResult.ok === false) return err(parseResult.error);
    const result = parseResult.data;
    const data: AIResponse = {
      suggestions: (result.suggestions ?? []).map((s) => ({
        description: s.description,
        unit: sanitizeUnit(s.unit) as UnitType,
      })),
    };
    return ok(data);
  } catch (e) {
    console.error("Failed to get suggestions", e);
    return err(e instanceof Error ? e.message : "Failed to get suggestions.");
  }
}

export async function expandItemIntervals(
  baseDescription: string,
  interval: number,
  max: number
): Promise<Result<string[]>> {
  const parts: GeminiPart[] = [
    {
      text: `Acting as a professional Quantity Surveyor, take this base work description: "${baseDescription}".
      Identify the numerical interval mentioned (e.g. 0.50m). 
      Generate a series of similar, formal descriptions incrementing that specific value by ${interval} until it reaches ${max}.
      Ensure professional QS formatting (e.g. 2 decimal places, standard abbreviations).`,
    },
  ];
  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        descriptions: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["descriptions"],
    },
  };
  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<{ descriptions?: string[] }>(text, {}, 'interval expand');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data.descriptions ?? []);
  } catch (e) {
    console.error("Interval Expand Error", e);
    return err(e instanceof Error ? e.message : "Interval expand failed.");
  }
}

export async function generateBoQHierarchy(
  prompt: string,
  standard: "SMM7" | "NRM2",
  existingContext: string[] = [],
  additionalDetails: string = "",
  history: string[] = [],
  files: { mimeType: string; data: string }[] = [],
  aiOptions?: AiGenerationOptions
): Promise<Result<AIHierarchyItem[]>> {
  const standardContext =
    standard === "NRM2" ? "NRM2 (New Rules of Measurement 2)" : "SMM7 (Standard Method of Measurement 7)";
  const includeRates = aiOptions?.includeRates ?? true;
  const includeMeasurements = aiOptions?.includeMeasurements ?? false;
  const rateInstruction = includeRates
    ? `For 'PRICED' items, estimate a realistic UK all-in market rate in GBP.`
    : `Do NOT estimate rates. Leave estimatedRate undefined or omit it entirely.`;
  const measurementInstruction = includeMeasurements
    ? files.length > 0
      ? `Measurement mode is enabled. Use the attached drawings, schedules, and mark-ups to derive measurable quantities and defaultDims where supported by the files or the user's answers.`
      : `Measurement mode is enabled. Use only the user's supplied dimensional assumptions in the prompt/history/additional details. If those assumptions are insufficient, defaultDims should be omitted.`
    : `Measurement mode is disabled. Do NOT infer or populate defaultDims.`;

  const parts: GeminiPart[] = [];
  files.forEach((file) => {
    parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
  });
  if (history.length > 0) {
    parts.push({ text: `CONVERSATION HISTORY:\n${history.join("\n")}\n` });
  }
  const fileInstruction = files.length > 0
    ? `[CRITICAL INSTRUCTION]
    You have ${files.length} file(s) attached.
    You MUST extract the specific items, quantities, dimensions, and specifications directly from these files.
    The files are the primary source of truth. Do not ignore them.
    If the file is an image of a schedule, table, or drawing, transcribe the relevant items into the Bill of Quantities.`
    : `No files are attached. Base the hierarchy only on the user's prompt, prior answers, and explicit assumptions already provided.`;
  parts.push({
    text: `Act as a senior Quantity Surveyor. Generate a full ${standardContext} compliant BoQ hierarchy for the following work scope: "${prompt}".
    ${fileInstruction}
    Additional user inputs: "${additionalDetails}".
    Current section context: [${existingContext.join(", ")}].
    Prefer refining or merging existing headings/comments/items when they are similar, rather than creating new duplicates.
    STRICT HIERARCHY RULES:
    1. Result MUST follow this exact order: GENERAL_HEADING (H3), MAJOR_HEADING (H2), SUB_SECTION (H1), COMMENT, PRICED.
    2. Do NOT duplicate headings already present in the "Existing Context".
    3. Ensure descriptions are formal and professional, adhering strictly to ${standardContext} syntax.
    4. Provide valid units strictly from this list: m, m2, m3, nr, kg, t, Sum.
    5. ${includeMeasurements ? `If a description implies specific measurable dimensions and they are supported by the files or user inputs, extract them into 'defaultDims' in meters.` : `Do not populate 'defaultDims'.`}
    6. ${rateInstruction}
    7. Return an array of objects.`,
  });
  parts.push({ text: measurementInstruction });

  const model = modelForHierarchy(files.length > 0);
  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ["GENERAL_HEADING", "MAJOR_HEADING", "SUB_SECTION", "COMMENT", "PRICED", "PROVISIONAL_SUM", "PC_SUM"],
          },
          description: { type: Type.STRING },
          unit: { type: Type.STRING, description: "Strictly only the measurement unit symbol (e.g. m3, m2, nr)." },
          estimatedRate: { type: Type.NUMBER, description: "Estimated market rate in GBP" },
          defaultDims: {
            type: Type.OBJECT,
            properties: { length: { type: Type.NUMBER }, width: { type: Type.NUMBER }, height: { type: Type.NUMBER } },
            nullable: true,
          },
        },
        required: ["type", "description"],
      },
    },
  };

  try {
    const text = await withTimeout(
      runWithRetry(() => generateContentText(model, parts, config)),
      HIERARCHY_TIMEOUT_MS,
      "Hierarchy generation timed out. The request may be too complex or the service is busy. Try again or simplify the scope."
    );
    const parseResult = safeParseJson<AIHierarchyItem[]>(text, [], 'hierarchy generation');
    let rawResult: AIHierarchyItem[] | null;
    let parseError: string | null = null;
    if (parseResult.ok === false) {
      rawResult = tryExtractJsonArray<AIHierarchyItem>(text);
      parseError = parseResult.error;
    } else {
      rawResult = parseResult.data;
    }
    if (!rawResult) return err(parseError || 'Hierarchy generation returned an unreadable response.');
    const data = rawResult.map((item) => ({
      ...item,
      unit:
        item.type === "PRICED" || item.type === "PROVISIONAL_SUM" || item.type === "PC_SUM"
          ? sanitizeUnit(item.unit ?? "")
          : "",
    }));
    return ok(data);
  } catch (e) {
    console.error("Hierarchy generation error", e);
    return err(e instanceof Error ? e.message : "Hierarchy generation failed.");
  }
}

export async function getRealTimeProductAnalysis(
  description: string,
  requirements: string = ""
): Promise<Result<string>> {
  let promptText = `Find current UK market prices and product availability for: "${description}".`;
  if (requirements) promptText += `\nStrictly prioritize these specific user requirements: "${requirements}".`;
  promptText += `\nProvide a concise summary of price ranges (low/avg/high) in GBP, key suppliers, and any relevant technical standards. Use markdown bullet points for readability.`;

  const parts: GeminiPart[] = [{ text: promptText }];
  const configWithSearch = { tools: [{ googleSearch: {} }] };
  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, configWithSearch));
    return ok(text || "No analysis available.");
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const isToolError =
      /tool|grounding|google.?search|400|403/i.test(msg) ||
      (e as { status?: number })?.status === 400 ||
      (e as { code?: number })?.code === 400;
    if (isToolError) {
      try {
        const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, {}));
        return ok((text || "No analysis available.") + "\n\n_(Google Search grounding was not available; response is model-only.)_");
      } catch (fallbackErr) {
        console.error("Market Analysis fallback error", fallbackErr);
        return err(fallbackErr instanceof Error ? fallbackErr.message : "Market analysis unavailable.");
      }
    }
    console.error("Market Analysis Error", e);
    return err(e instanceof Error ? e.message : "Market analysis unavailable.");
  }
}

export async function getBoQRateEstimate(
  description: string,
  unit: string,
  requirements: string = ""
): Promise<Result<{ rate: number; rationale: string }>> {
  const parts: GeminiPart[] = [{
    text: `Act as a senior UK Quantity Surveyor.

Estimate a realistic all-in market rate in GBP for this BoQ item:
- Description: "${description}"
- Unit: "${unit}"
${requirements ? `- Additional requirements: "${requirements}"` : ''}

Rules:
1. Return one realistic working rate for UK estimating purposes.
2. Assume a normal competitive subcontract market unless the description says otherwise.
3. Keep the rationale concise and commercial.
4. Rate must be in GBP per stated unit.

Return JSON with "rate" and "rationale".`,
  }];

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        rate: { type: Type.NUMBER },
        rationale: { type: Type.STRING },
      },
      required: ["rate", "rationale"],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<{ rate: number; rationale: string }>(text, { rate: 0, rationale: "" }, 'rate estimate');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    console.error("Rate estimate error", e);
    return err(e instanceof Error ? e.message : "Rate estimate failed.");
  }
}

export async function suggestProducts(
  description: string,
  requirements: string = ""
): Promise<Result<ProductSuggestion[]>> {
  let promptText = `Suggest 3 specific construction products available in the UK market that match this description: "${description}".`;
  if (requirements)
    promptText += `\nIMPORTANT: The suggestions MUST strictly adhere to these specific user requirements: "${requirements}".`;
  promptText += `\nFor each, provide the manufacturer, specific product name, and a brief description.`;

  const parts: GeminiPart[] = [{ text: promptText }];
  const configWithSearch = {
    tools: [{ googleSearch: {} }],
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          manufacturer: { type: Type.STRING },
          description: { type: Type.STRING },
          priceIndication: { type: Type.STRING, description: "Rough price indication if found" },
        },
        required: ["name", "description"],
      },
    },
  };
  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, configWithSearch));
    const parseResult = safeParseJson<ProductSuggestion[]>(text, [], 'product suggestions');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const isToolError =
      /tool|grounding|google.?search|400|403/i.test(msg) ||
      (e as { status?: number })?.status === 400 ||
      (e as { code?: number })?.code === 400;
    if (isToolError) {
      try {
        const text = await runWithRetry(() =>
          generateContentText(GEMINI_MODEL_FLASH, parts, {
            responseMimeType: "application/json" as const,
            responseSchema: configWithSearch.responseSchema,
          })
        );
        const parseResult = safeParseJson<ProductSuggestion[]>(text, [], 'product suggestions');
        if (parseResult.ok === false) return err(parseResult.error);
        return ok(parseResult.data);
      } catch (fallbackErr) {
        console.error("Product suggestion fallback error", fallbackErr);
        return err(fallbackErr instanceof Error ? fallbackErr.message : "Product suggestion failed.");
      }
    }
    console.error("Product suggestion error", e);
    return err(e instanceof Error ? e.message : "Product suggestion failed.");
  }
}

export async function generateSpecItemsFromProduct(
  currentDesc: string,
  product: ProductSuggestion
): Promise<Result<AIHierarchyItem[]>> {
  const promptText = `Act as a senior Quantity Surveyor.
  The user is updating a Bill Item: "${currentDesc}".
  They have selected this specific product:
  Name: ${product.name}
  Manufacturer: ${product.manufacturer}
  Details: ${product.description}
  Price Indication: ${product.priceIndication || "N/A"}
  Generate a sequence of BoQ items to replace the original item, ensuring full specification compliance (SMM7/NRM2).
  Structure:
  1. (Optional) Major Heading if the product implies a distinct category change.
  2. Specification Note (Type: COMMENT) detailing the product, manufacturer, and key performance specs.
  3. The Priced Item (Type: PRICED) with a precise description, unit, and estimated installation rate (Material + Labor).
  Return a JSON array of objects with keys: type, description, unit, estimatedRate.`;

  const parts: GeminiPart[] = [{ text: promptText }];
  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ["GENERAL_HEADING", "MAJOR_HEADING", "SUB_SECTION", "COMMENT", "PRICED", "PROVISIONAL_SUM", "PC_SUM"],
          },
          description: { type: Type.STRING },
          unit: { type: Type.STRING },
          estimatedRate: { type: Type.NUMBER },
        },
        required: ["type", "description"],
      },
    },
  };
  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<AIHierarchyItem[]>(text, [], 'spec items from product');
    if (parseResult.ok === false) return err(parseResult.error);
    const rawResult = parseResult.data;
    const data = rawResult.map((item) => ({ ...item, unit: sanitizeUnit(item.unit ?? "") }));
    return ok(data);
  } catch (e) {
    console.error("Generate Spec Items Error", e);
    return err(e instanceof Error ? e.message : "Failed to generate spec items.");
  }
}

export async function compileAiCostPlan(
  projectName: string,
  drawingBasis: CostPlanDrawingBasis,
  sourceRows: Array<{ billName: string; sectionName?: string; value: number }>
): Promise<Result<Array<{ title: string; notes?: string; baseValue: number; provenance?: string[] }>>> {
  const basisLabel = drawingBasis === 'DETAILED_DRAWINGS'
    ? 'detailed drawings'
    : drawingBasis === 'OUTLINE_DRAWINGS'
      ? 'outline drawings'
      : 'no drawings';

  const parts: GeminiPart[] = [{
    text: `Act as a senior UK Quantity Surveyor preparing a high-level elemental cost plan.

Project: "${projectName}"
Drawing basis: ${basisLabel}

Available priced work packages:
${sourceRows.map((row, index) => `${index + 1}. Bill: "${row.billName}"${row.sectionName ? ` | Section: "${row.sectionName}"` : ''} | Value GBP ${row.value.toFixed(2)}`).join('\n')}

Rules:
1. Re-group these priced work packages into a concise professional cost plan structure suitable for UK early-stage reporting.
2. Prefer elemental / commercial headings such as substructure, superstructure, finishes, MEP services, external works, preliminaries, and risk allowances where relevant.
3. Do not invent extra value. Reallocate only the value already supplied, and make sure the returned baseValue total matches the supplied total as closely as possible.
4. Use the drawing basis to influence how broad or cautious the headings are:
   - detailed drawings: more precise and trade-informed groupings
   - outline drawings: moderate consolidation into broader cost headings
   - no drawings: very high-level elemental groupings only
5. Keep the number of headings practical for a client-facing cost plan, usually between 6 and 15 unless the source scope is very small.
6. Notes should briefly explain what was grouped together and flag any broad assumptions.
7. Include a "provenance" array showing the exact bill / section packages that fed each line. Use labels exactly like "Bill Name / Section Name" or "Bill Name" if there is no section.
8. Return JSON only.

Return an array with: title, notes, baseValue, provenance.`,
  }];

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          notes: { type: Type.STRING, nullable: true },
          baseValue: { type: Type.NUMBER },
          provenance: {
            type: Type.ARRAY,
            nullable: true,
            items: { type: Type.STRING },
          },
        },
        required: ["title", "baseValue"],
      },
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<Array<{ title: string; notes?: string; baseValue: number; provenance?: string[] }>>(text, [], 'AI cost plan');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    console.error('AI cost plan error', e);
    return err(e instanceof Error ? e.message : 'AI cost plan failed.');
  }
}

export async function analyzeAiConceptCostPlanRequest(
  prompt: string,
  drawingBasis: CostPlanDrawingBasis,
  history: string[] = []
): Promise<Result<AIClarification>> {
  const basisLabel = drawingBasis === 'DETAILED_DRAWINGS'
    ? 'detailed drawings'
    : drawingBasis === 'OUTLINE_DRAWINGS'
      ? 'outline drawings'
      : 'no drawings';

  const parts: GeminiPart[] = [];
  if (history.length > 0) {
    parts.push({ text: `CONVERSATION HISTORY:\n${history.join('\n')}\n` });
  }
  parts.push({
    text: `Act as a senior UK Quantity Surveyor preparing an elemental cost plan from an early concept brief.

Project brief:
"${prompt}"

Drawing basis: ${basisLabel}

Task:
Decide whether you already have enough information to generate a useful elemental cost plan with a base price and lower / higher range.

Ask follow-up questions only for the most commercially important missing inputs, such as:
- building type and use
- gross internal floor area or indicative size
- number of storeys
- quality level / specification level
- location / market context
- abnormal works, basements, lifts, unusual externals, or site constraints

Rules:
1. Keep the questions practical and QS-oriented.
2. Limit questions to the most valuable missing details.
3. If the prompt already gives enough information for a meaningful early-stage build-up, return needsClarification false.
4. This is an interactive concept-cost-plan conversation, not a BoQ generation workflow.
5. Return JSON only.`,
  });

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        needsClarification: { type: Type.BOOLEAN },
        questions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ["needsClarification", "questions"],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const fallback: AIClarification = { needsClarification: false, questions: [] };
    const parseResult = safeParseJson<AIClarification>(text, fallback, 'AI concept cost plan analysis');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    console.error('AI concept cost plan analysis error', e);
    return err(e instanceof Error ? e.message : 'AI concept cost plan analysis failed.');
  }
}

export async function analyzeAiProjectSetupRequest(
  projectName: string,
  prompt: string,
  drawingBasis: CostPlanDrawingBasis,
  history: string[] = []
): Promise<Result<AIClarification>> {
  const basisLabel = drawingBasis === 'DETAILED_DRAWINGS'
    ? 'detailed drawings'
    : drawingBasis === 'OUTLINE_DRAWINGS'
      ? 'outline drawings'
      : 'no drawings';

  const parts: GeminiPart[] = [];
  if (history.length > 0) {
    parts.push({ text: `CONVERSATION HISTORY:\n${history.join('\n')}\n` });
  }
  parts.push({
    text: `Act as a senior UK Quantity Surveyor preparing an early project setup.

Project name:
"${projectName}"

Client brief:
"${prompt}"

Drawing basis: ${basisLabel}

Task:
Decide whether you have enough information to create:
1. a starter bill and section structure,
2. high-level priced allowance items for that structure,
3. an elemental concept cost plan with a base price and lower / higher range.

Ask follow-up questions only for the most important commercial and scope gaps, such as:
- building type / use
- approximate size or floor area
- number of storeys
- quality / specification level
- location / market context
- abnormal works, basements, lifts, unusual externals, site constraints
- whether external works, preliminaries, or utilities should be included

Rules:
1. Keep the questions practical and QS-oriented.
2. Ask only ONE most valuable next question at a time.
3. If the brief is already good enough for a meaningful starter estimate, return needsClarification false.
4. This is for AI-led project setup, so think about both the bill structure and the concept cost plan.
5. Bias toward the information needed for a BCIS-style elemental build-up.
6. Return at most one question in the questions array.
7. Return JSON only.`,
  });

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        needsClarification: { type: Type.BOOLEAN },
        questions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ["needsClarification", "questions"],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const fallback: AIClarification = { needsClarification: false, questions: [] };
    const parseResult = safeParseJson<AIClarification>(text, fallback, 'AI project setup analysis');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    console.error('AI project setup analysis error', e);
    return err(e instanceof Error ? e.message : 'AI project setup analysis failed.');
  }
}

export async function generateAiProjectSetup(
  projectName: string,
  prompt: string,
  drawingBasis: CostPlanDrawingBasis,
  history: string[] = []
): Promise<Result<{
  summary?: string;
  confidenceSummary?: string;
  assumptions?: string[];
  bills: Array<{
    name: string;
    sections: Array<{
      name: string;
      notes?: string;
      items: Array<{
        type: ItemType;
        description: string;
        unit?: UnitType | string;
        quantity?: number;
        estimatedRate?: number;
      }>;
    }>;
  }>;
  costPlanLines: Array<{
    title: string;
    notes?: string;
    baseValue: number;
    lowValue: number;
    highValue: number;
    confidenceLabel: 'LOW' | 'MEDIUM' | 'HIGH';
    confidenceNote?: string;
    provenance?: string[];
  }>;
}>> {
  const basisLabel = drawingBasis === 'DETAILED_DRAWINGS'
    ? 'detailed drawings'
    : drawingBasis === 'OUTLINE_DRAWINGS'
      ? 'outline drawings'
      : 'no drawings';

  const parts: GeminiPart[] = [];
  if (history.length > 0) {
    parts.push({ text: `CONVERSATION HISTORY:\n${history.join('\n')}\n` });
  }
  parts.push({
    text: `Act as a senior UK Quantity Surveyor preparing an AI-led starter estimate.

Project name: "${projectName}"
Initial brief: "${prompt}"
Drawing basis: ${basisLabel}

Use the conversation history as the agreed briefing context.

Return BOTH:
1. A practical starter elemental bill / section structure with priced allowance items.
2. A client-facing elemental concept cost plan with ranges.

Rules for bills and sections:
1. Keep the structure concise and commercially useful for an early-stage estimate.
2. Prefer a single bill called "Elemental estimate" unless there is a very strong reason to split it.
3. Use BCIS-style elemental section headings where possible, such as substructure, superstructure, finishes, fittings, services, external works, preliminaries, and contingencies / risk-sensitive allowances.
4. Each section should contain 1 to 4 starter priced allowances, not a detailed BoQ.
5. Use item types from: GENERAL_HEADING, MAJOR_HEADING, SUB_SECTION, COMMENT, PRICED, PROVISIONAL_SUM, PC_SUM.
6. For priced items, give a realistic UK allowance rate in GBP.
7. Where the scope is still concept-level, quantity can be 1 and unit can be "Sum" so the rate represents the package allowance.
8. Use units only from: m, m2, m3, nr, kg, t, Sum, Hrs.
9. Keep the starter bill structure aligned directly with the elemental cost plan totals.
10. Do not return trade-package bills like separate groundworks / concrete / masonry bills unless the user explicitly asked for trade packaging.

Rules for the cost plan:
1. Build a concise BCIS-style elemental cost plan suitable for early client conversations.
2. Return one central baseValue plus lowValue and highValue for each line.
3. Use confidenceLabel as HIGH, MEDIUM, or LOW.
4. confidenceSummary should explain the overall certainty and what is driving the range.
5. assumptions should be a short list of key pricing assumptions in plain English.
6. provenance can contain short notes about what scope was grouped together.
7. Return JSON only.`,
  });

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, nullable: true },
        confidenceSummary: { type: Type.STRING, nullable: true },
        assumptions: {
          type: Type.ARRAY,
          nullable: true,
          items: { type: Type.STRING },
        },
        bills: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              sections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    notes: { type: Type.STRING, nullable: true },
                    items: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          type: {
                            type: Type.STRING,
                            enum: ["GENERAL_HEADING", "MAJOR_HEADING", "SUB_SECTION", "COMMENT", "PRICED", "PROVISIONAL_SUM", "PC_SUM"],
                          },
                          description: { type: Type.STRING },
                          unit: { type: Type.STRING, nullable: true },
                          quantity: { type: Type.NUMBER, nullable: true },
                          estimatedRate: { type: Type.NUMBER, nullable: true },
                        },
                        required: ["type", "description"],
                      },
                    },
                  },
                  required: ["name", "items"],
                },
              },
            },
            required: ["name", "sections"],
          },
        },
        costPlanLines: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              notes: { type: Type.STRING, nullable: true },
              baseValue: { type: Type.NUMBER },
              lowValue: { type: Type.NUMBER },
              highValue: { type: Type.NUMBER },
              confidenceLabel: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
              confidenceNote: { type: Type.STRING, nullable: true },
              provenance: {
                type: Type.ARRAY,
                nullable: true,
                items: { type: Type.STRING },
              },
            },
            required: ['title', 'baseValue', 'lowValue', 'highValue', 'confidenceLabel'],
          },
        },
      },
      required: ['bills', 'costPlanLines'],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<{
      summary?: string;
      confidenceSummary?: string;
      assumptions?: string[];
      bills: Array<{
        name: string;
        sections: Array<{
          name: string;
          notes?: string;
          items: Array<{
            type: ItemType;
            description: string;
            unit?: UnitType | string;
            quantity?: number;
            estimatedRate?: number;
          }>;
        }>;
      }>;
      costPlanLines: Array<{
        title: string;
        notes?: string;
        baseValue: number;
        lowValue: number;
        highValue: number;
        confidenceLabel: 'LOW' | 'MEDIUM' | 'HIGH';
        confidenceNote?: string;
        provenance?: string[];
      }>;
    }>(text, { bills: [], costPlanLines: [] }, 'AI project setup');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok({
      ...parseResult.data,
      bills: (parseResult.data.bills || []).map((bill) => ({
        ...bill,
        sections: (bill.sections || []).map((section) => ({
          ...section,
          items: (section.items || []).map((item) => ({
            ...item,
            unit: item.unit ? sanitizeUnit(item.unit) : UnitType.SUM,
          })),
        })),
      })),
    });
  } catch (e) {
    console.error('AI project setup error', e);
    return err(e instanceof Error ? e.message : 'AI project setup failed.');
  }
}

export async function generateAiConceptCostPlan(
  projectName: string,
  prompt: string,
  drawingBasis: CostPlanDrawingBasis,
  history: string[] = []
): Promise<Result<{
  title?: string;
  notes?: string;
  confidenceSummary?: string;
  assumptions?: string[];
  lines: Array<{
    title: string;
    notes?: string;
    baseValue: number;
    lowValue: number;
    highValue: number;
    confidenceLabel: 'LOW' | 'MEDIUM' | 'HIGH';
    confidenceNote?: string;
    provenance?: string[];
  }>;
}>> {
  const basisLabel = drawingBasis === 'DETAILED_DRAWINGS'
    ? 'detailed drawings'
    : drawingBasis === 'OUTLINE_DRAWINGS'
      ? 'outline drawings'
      : 'no drawings';

  const parts: GeminiPart[] = [];
  if (history.length > 0) {
    parts.push({ text: `CONVERSATION HISTORY:\n${history.join('\n')}\n` });
  }
  parts.push({
    text: `Act as a senior UK Quantity Surveyor preparing an elemental concept cost plan.

Project name: "${projectName}"
Initial brief: "${prompt}"
Drawing basis: ${basisLabel}

Use the conversation history as the agreed briefing context.

Rules:
1. Build a concise UK-style elemental cost plan suitable for an early client conversation.
2. Typical headings can include substructure, frame / upper floors, roof, external envelope, internal finishes, fittings, MEP services, preliminaries, external works, and contingency / risk-sensitive areas where appropriate.
3. Return one central baseValue plus lowValue and highValue for each line.
4. lowValue should reflect an optimistic but still realistic lower bound.
5. highValue should reflect a cautious but still realistic upper bound.
6. The ranges must reflect your confidence in the available information.
7. Use confidenceLabel as HIGH, MEDIUM, or LOW for each line.
8. confidenceSummary should explain the overall certainty and what is driving the range.
9. assumptions should be a short list of key pricing assumptions in plain English.
10. provenance can contain short notes such as "AI concept build-up from client brief".
11. Return JSON only.`,
  });

  const config = {
    responseMimeType: "application/json" as const,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, nullable: true },
        notes: { type: Type.STRING, nullable: true },
        confidenceSummary: { type: Type.STRING, nullable: true },
        assumptions: {
          type: Type.ARRAY,
          nullable: true,
          items: { type: Type.STRING },
        },
        lines: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              notes: { type: Type.STRING, nullable: true },
              baseValue: { type: Type.NUMBER },
              lowValue: { type: Type.NUMBER },
              highValue: { type: Type.NUMBER },
              confidenceLabel: { type: Type.STRING, enum: ['LOW', 'MEDIUM', 'HIGH'] },
              confidenceNote: { type: Type.STRING, nullable: true },
              provenance: {
                type: Type.ARRAY,
                nullable: true,
                items: { type: Type.STRING },
              },
            },
            required: ['title', 'baseValue', 'lowValue', 'highValue', 'confidenceLabel'],
          },
        },
      },
      required: ['lines'],
    },
  };

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, config));
    const parseResult = safeParseJson<{
      title?: string;
      notes?: string;
      confidenceSummary?: string;
      assumptions?: string[];
      lines: Array<{
        title: string;
        notes?: string;
        baseValue: number;
        lowValue: number;
        highValue: number;
        confidenceLabel: 'LOW' | 'MEDIUM' | 'HIGH';
        confidenceNote?: string;
        provenance?: string[];
      }>;
    }>(text, { lines: [] }, 'AI concept cost plan');
    if (parseResult.ok === false) return err(parseResult.error);
    return ok(parseResult.data);
  } catch (e) {
    console.error('AI concept cost plan error', e);
    return err(e instanceof Error ? e.message : 'AI concept cost plan failed.');
  }
}

export async function refineDescriptionWithProduct(
  currentDesc: string,
  product: ProductSuggestion
): Promise<Result<string>> {
  const promptText = `Act as a senior Quantity Surveyor.

You are updating an existing BoQ line. Your goal is to preserve as much of the original text as possible and only change or add the minimum needed to incorporate the product specification.

Current description:
"${currentDesc}"

Selected product:
Name: ${product.name}
Manufacturer: ${product.manufacturer}
Details: ${product.description}

Requirements:
1. Keep any existing structure, clause wording, and measurement references unless they directly conflict with the selected product.
2. Insert or adjust wording to clearly specify the manufacturer and product, ideally as a short specification note within the description.
3. Do NOT remove useful content that is not directly about the product (e.g. measurement rules, references, ancillary requirements).
4. Output a single, professionally formatted SMM7/NRM2-compliant description.
5. Do not use markdown (no bullets, no **bold**). Just plain text.`;

  const parts: GeminiPart[] = [{ text: promptText }];
  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, {}));
    return ok(text || currentDesc);
  } catch (e) {
    console.error("Refine Description Error", e);
    return err(e instanceof Error ? e.message : "Refine description failed.");
  }
}

function buildWorkspaceQuestionContext(
  project: Project | null,
  libraries: ItemLibrary[],
  trades: TradePackage[],
  activeBillId?: string | null
): string {
  const projectSummary = project
    ? {
        name: project.name,
        client: project.client,
        location: project.location,
        reference: project.reference,
        measurementStandard: project.measurementStandard,
        ohpPercentage: project.ohpPercentage,
        activeBillId: activeBillId || null,
        bills: project.bills.map((bill) => ({
          id: bill.id,
          name: bill.name,
          sections: bill.sections.map((section) => ({
            id: section.id,
            name: section.name,
            pageCount: section.pages?.length || 0,
            itemCount: (section.pages?.length || 0) > 0
              ? (section.pages || []).reduce((acc, page) => acc + (page.items || []).length, 0)
              : (section.items || []).length,
            pricedValue: ((section.pages?.length || 0) > 0
              ? (section.pages || []).flatMap((page) => page.items || [])
              : (section.items || [])
            ).reduce((acc, item) => acc + (['PRICED', 'PROVISIONAL_SUM', 'PC_SUM'].includes(item.type) ? (item.total || 0) : 0), 0),
          })),
        })),
        costPlan: project.costPlan
          ? {
              title: project.costPlan.title,
              source: project.costPlan.source,
              drawingBasis: project.costPlan.drawingBasis,
              contingencyPercentage: project.costPlan.contingencyPercentage,
              lineCount: project.costPlan.lines.length,
            }
          : null,
      }
    : null;

  const workspaceSummary = {
    libraryCount: libraries.length,
    libraries: libraries.slice(0, 8).map((library) => ({
      name: library.name,
      folderCount: library.folders.length,
    })),
    tradeCount: trades.length,
    trades: trades.slice(0, 12).map((trade) => ({
      name: trade.name,
      contractorCount: trade.contractors.length,
      winnerId: trade.winnerId || null,
    })),
  };

  return JSON.stringify({ project: projectSummary, workspace: workspaceSummary }, null, 2);
}

export async function askWorkspaceQuestion(
  question: string,
  project: Project | null,
  libraries: ItemLibrary[],
  trades: TradePackage[],
  activeBillId?: string | null
): Promise<Result<string>> {
  const context = buildWorkspaceQuestionContext(project, libraries, trades, activeBillId);
  const parts: GeminiPart[] = [{
    text: `Act as a senior UK Quantity Surveyor's project assistant.

You must answer using only the workspace data below. If the answer is not supported by the data, say that clearly and state what is missing.
Keep the answer concise, practical, and commercially useful.
Use GBP terminology and UK construction wording where relevant.

WORKSPACE DATA:
${context}

QUESTION:
${question}

Return plain text only.`,
  }];

  try {
    const text = await runWithRetry(() => generateContentText(GEMINI_MODEL_FLASH, parts, {}));
    return ok(text || 'No answer available.');
  } catch (e) {
    console.error('Workspace question error', e);
    return err(e instanceof Error ? e.message : 'Workspace question failed.');
  }
}

export type { Result } from "./geminiTypes";
