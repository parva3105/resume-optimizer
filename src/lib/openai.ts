import OpenAI from "openai";
import { getModelConfig, type ModelProvider } from "./model-config";

export interface AiClient {
  client: OpenAI;
  /** The model to use, resolved from model.config.json. */
  model: string;
  provider: ModelProvider;
}

/**
 * Builds an OpenAI-SDK-compatible client based on model.config.json.
 *
 * - provider "openai": uses OPENAI_API_KEY from the environment against the
 *   default OpenAI API.
 * - provider "ollama": points the same SDK at a local Ollama instance via
 *   its OpenAI-compatible /v1 endpoint. Ollama ignores the API key, but the
 *   SDK requires a non-empty value.
 */
export function getAiClient(): AiClient {
  const config = getModelConfig();

  if (config.provider === "ollama") {
    return {
      client: new OpenAI({
        apiKey: "ollama",
        baseURL: config.ollama.baseUrl,
      }),
      model: config.ollama.model,
      provider: "ollama",
    };
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error("Missing OpenAI API Key!");
  }

  return {
    client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
    model: config.openai.defaultModel,
    provider: "openai",
  };
}
