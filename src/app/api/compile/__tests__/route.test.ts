import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCompile } = vi.hoisted(() => ({ mockCompile: vi.fn() }));

vi.mock("@/lib/latex", () => ({
  compileLatexToPdf: mockCompile,
}));

import { POST } from "@/app/api/compile/route";

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/compile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/compile", () => {
  beforeEach(() => {
    mockCompile.mockReset();
  });

  it("returns 400 when latex is missing", async () => {
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 when latex is not a string", async () => {
    const res = await POST(makeRequest({ latex: 123 }));
    expect(res.status).toBe(400);
  });

  it("returns a PDF with the correct headers on success", async () => {
    mockCompile.mockResolvedValue(Buffer.from("%PDF-1.4 fake pdf bytes"));

    const res = await POST(makeRequest({ latex: "\\documentclass{article}\\begin{document}Hi\\end{document}" }));

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toContain('filename="resume.pdf"');

    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("returns 500 with the error message when compilation fails", async () => {
    mockCompile.mockRejectedValue(new Error("LaTeX compile failed (pdflatex)"));

    const res = await POST(makeRequest({ latex: "\\documentclass{article}\\begin{document}Hi\\end{document}" }));

    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).toContain("LaTeX compile failed");
  });
});
