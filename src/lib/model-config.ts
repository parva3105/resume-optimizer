import { readFileSync } from "fs";
import path from "path";

export type ModelProvider = "openai" | "ollama";

export interface ModelConfig {
  provider: ModelProvider;
  openai: { defaultModel: string };
  ollama: { baseUrl: string; model: string };
}

const CONFIG_PATH = path.join(process.cwd(), "model.config.json");

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  provider: "openai",
  openai: { defaultModel: "gpt-4o-mini" },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3" },
};

let cached: ModelConfig | null = null;

export function validateModelConfig(raw: any): ModelConfig {
  if (raw?.provider !== "openai" && raw?.provider !== "ollama") {
    throw new Error(
      `model.config.json: "provider" must be "openai" or "ollama", got ${JSON.stringify(raw?.provider)}`
    );
  }
  if (typeof raw?.openai?.defaultModel !== "string" || !raw.openai.defaultModel) {
    throw new Error('model.config.json: "openai.defaultModel" must be a non-empty string');
  }
  if (typeof raw?.ollama?.baseUrl !== "string" || !raw.ollama.baseUrl) {
    throw new Error('model.config.json: "ollama.baseUrl" must be a non-empty string');
  }
  if (typeof raw?.ollama?.model !== "string" || !raw.ollama.model) {
    throw new Error('model.config.json: "ollama.model" must be a non-empty string');
  }
  return raw as ModelConfig;
}

/**
 * Loads and caches model.config.json from the project root.
 * Falls back to DEFAULT_CONFIG (provider: "openai") if the file is missing.
 */
export function getModelConfig(): ModelConfig {
  if (cached) return cached;

  let raw: string;
  try {
    raw = readFileSync(CONFIG_PATH, "utf8");
  } catch {
    cached = DEFAULT_MODEL_CONFIG;
    return cached;
  }

  cached = validateModelConfig(JSON.parse(raw));
  return cached;
}

/** Test-only: clears the cached config so it is re-read from disk. */
export function _resetModelConfigCache() {
  cached = null;
}
