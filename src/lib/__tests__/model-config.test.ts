import { describe, it, expect } from "vitest";
import { getModelConfig, validateModelConfig, DEFAULT_MODEL_CONFIG } from "@/lib/model-config";

describe("getModelConfig", () => {
  it("loads the committed model.config.json", () => {
    const config = getModelConfig();

    expect(["openai", "ollama"]).toContain(config.provider);
    expect(config.openai.defaultModel).toBeTruthy();
    expect(config.ollama.baseUrl).toBeTruthy();
    expect(config.ollama.model).toBeTruthy();
  });

  it("returns the same cached object on repeated calls", () => {
    expect(getModelConfig()).toBe(getModelConfig());
  });
});

describe("validateModelConfig", () => {
  it("accepts the default config shape", () => {
    expect(validateModelConfig(DEFAULT_MODEL_CONFIG)).toEqual(DEFAULT_MODEL_CONFIG);
  });

  it("rejects an unknown provider", () => {
    expect(() =>
      validateModelConfig({ ...DEFAULT_MODEL_CONFIG, provider: "bogus" }),
    ).toThrow(/provider/);
  });

  it("rejects a missing openai.defaultModel", () => {
    expect(() =>
      validateModelConfig({ ...DEFAULT_MODEL_CONFIG, openai: { defaultModel: "" } }),
    ).toThrow(/defaultModel/);
  });

  it("rejects a missing ollama.baseUrl", () => {
    expect(() =>
      validateModelConfig({ ...DEFAULT_MODEL_CONFIG, ollama: { ...DEFAULT_MODEL_CONFIG.ollama, baseUrl: "" } }),
    ).toThrow(/baseUrl/);
  });

  it("rejects a missing ollama.model", () => {
    expect(() =>
      validateModelConfig({ ...DEFAULT_MODEL_CONFIG, ollama: { ...DEFAULT_MODEL_CONFIG.ollama, model: "" } }),
    ).toThrow(/model/);
  });
});
