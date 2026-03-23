import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

/**
 * Returns a single shared Gemini client for the SDK path (browser build).
 * Key is read once; client is created once and reused. Returns null if API key is not set.
 */
export function getClient(): GoogleGenAI | null {
  const apiKey =
    typeof process !== "undefined" && process.env?.GEMINI_API_KEY
      ? String(process.env.GEMINI_API_KEY).trim()
      : "";
  if (!apiKey) return null;
  if (cachedClient) return cachedClient;
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}
