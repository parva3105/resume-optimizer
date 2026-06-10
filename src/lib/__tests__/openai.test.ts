import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { mockGetModelConfig } = vi.hoisted(() => ({ mockGetModelConfig: vi.fn() }));

vi.mock("@/lib/model-config", () => ({
  getModelConfig: mockGetModelConfig,
}));

import { getAiClient } from "@/lib/openai";

const OPENAI_CONFIG = {
  provider: "openai" as const,
  openai: { defaultModel: "gpt-4o-mini" },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3" },
};

const OLLAMA_CONFIG = {
  provider: "ollama" as const,
  openai: { defaultModel: "gpt-4o-mini" },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3" },
};

describe("getAiClient", () => {
  const originalKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    mockGetModelConfig.mockReset();
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  });

  it("uses the OpenAI API with OPENAI_API_KEY when provider is 'openai'", () => {
    process.env.OPENAI_API_KEY = "sk-test";
    mockGetModelConfig.mockReturnValue(OPENAI_CONFIG);

    const { client, model, provider } = getAiClient();

    expect(provider).toBe("openai");
    expect(model).toBe("gpt-4o-mini");
    expect(client.baseURL).toBe("https://api.openai.com/v1");
    expect(client.apiKey).toBe("sk-test");
  });

  it("throws a clear error when provider is 'openai' and OPENAI_API_KEY is missing", () => {
    delete process.env.OPENAI_API_KEY;
    mockGetModelConfig.mockReturnValue(OPENAI_CONFIG);

    expect(() => getAiClient()).toThrow(/Missing OpenAI API Key/);
  });

  it("points at the local Ollama endpoint when provider is 'ollama', without requiring OPENAI_API_KEY", () => {
    delete process.env.OPENAI_API_KEY;
    mockGetModelConfig.mockReturnValue(OLLAMA_CONFIG);

    const { client, model, provider } = getAiClient();

    expect(provider).toBe("ollama");
    expect(model).toBe("llama3");
    expect(client.baseURL).toBe("http://localhost:11434/v1");
  });
});
