import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCreate } = vi.hoisted(() => ({ mockCreate: vi.fn() }));

vi.mock("@/lib/openai", () => ({
  getAiClient: () => ({
    client: { chat: { completions: { create: mockCreate } } },
    model: "gpt-4o-mini",
    provider: "openai",
  }),
}));

import { POST } from "@/app/api/optimize/route";

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/optimize", () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it("returns 400 when the job description is missing", async () => {
    const res = await POST(makeRequest({ latex: "\\documentclass{article}" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when the latex source is missing", async () => {
    const res = await POST(makeRequest({ jobDescription: "Looking for a React dev" }));
    expect(res.status).toBe(400);
  });

  it("returns the optimized latex, stripping markdown code fences", async () => {
    mockCreate.mockResolvedValue({
      choices: [
        { message: { content: "```latex\n\\documentclass{article}\\end{document}\n```" } },
      ],
    });

    const res = await POST(
      makeRequest({ jobDescription: "Looking for a React dev", latex: "\\documentclass{article}" }),
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.optimizedLatex).toBe("\\documentclass{article}\\end{document}");
  });

  it("returns 502 when the model responds with empty content", async () => {
    mockCreate.mockResolvedValue({ choices: [{ message: { content: "" } }] });

    const res = await POST(
      makeRequest({ jobDescription: "Looking for a React dev", latex: "\\documentclass{article}" }),
    );

    expect(res.status).toBe(502);
  });

  it("returns 500 with the error message when the OpenAI call throws", async () => {
    mockCreate.mockRejectedValue(new Error("rate limit exceeded"));

    const res = await POST(
      makeRequest({ jobDescription: "Looking for a React dev", latex: "\\documentclass{article}" }),
    );

    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).toContain("rate limit exceeded");
  });
});
