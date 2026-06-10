import { describe, it, expect } from "vitest";
import { execFileSync } from "child_process";
import { promises as fs } from "fs";
import path from "path";
import { sanitizeInput, normalizeLatex, compileLatexToPdf } from "@/lib/latex";

const FIXTURES_DIR = path.join(__dirname, "..", "..", "test", "fixtures");

function isPdflatexAvailable() {
  try {
    execFileSync("pdflatex", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const pdflatexAvailable = isPdflatexAvailable();

describe("sanitizeInput", () => {
  it("throws on \\write18 shell-escape commands", () => {
    expect(() => sanitizeInput("\\write18{rm -rf /}")).toThrow(/Forbidden LaTeX command/);
  });

  it("returns the source unchanged when it contains no forbidden commands", () => {
    const src = "\\documentclass{article}\\begin{document}Hi\\end{document}";
    expect(sanitizeInput(src)).toBe(src);
  });
});

describe("normalizeLatex", () => {
  it("wraps bare content without \\documentclass in a minimal document", () => {
    const out = normalizeLatex("Hello world");

    expect(out).toContain("\\documentclass[10pt]{article}");
    expect(out).toContain("\\begin{document}");
    expect(out).toContain("Hello world");
    expect(out).toContain("\\end{document}");
  });

  it("injects missing common packages right after \\documentclass", () => {
    const src = "\\documentclass{article}\n\\begin{document}\nHi\n\\end{document}";
    const out = normalizeLatex(src);

    expect(out).toContain("\\usepackage[utf8]{inputenc}");
    expect(out).toContain("\\usepackage[T1]{fontenc}");
    expect(out).toContain("\\usepackage{lmodern}");
    expect(out).toContain("\\usepackage{microtype}");
    expect(out).toContain("\\usepackage{hyperref}");
    expect(out).toContain("\\usepackage{url}");
  });

  it("does not duplicate packages that are already present", () => {
    const src = [
      "\\documentclass{article}",
      "\\usepackage[utf8]{inputenc}",
      "\\begin{document}",
      "Hi",
      "\\end{document}",
    ].join("\n");

    const out = normalizeLatex(src);
    const matches = out.match(/\\usepackage\[utf8\]\{inputenc\}/g) || [];
    expect(matches).toHaveLength(1);
  });

  it("leaves a fully-formed resume preamble untouched aside from missing packages", () => {
    // The sample resume already declares all the "needs" packages, so
    // normalizeLatex should not append any duplicates.
    return fs.readFile(path.join(FIXTURES_DIR, "sample-resume.tex"), "utf8").then((src) => {
      const out = normalizeLatex(src);
      for (const pkg of ["inputenc", "fontenc", "lmodern", "microtype", "hyperref", "url"]) {
        const re = new RegExp(`\\\\usepackage(\\[[^\\]]*\\])?\\{${pkg}\\}`, "g");
        expect((out.match(re) || []).length).toBe((src.match(re) || []).length);
      }
    });
  });
});

describe("compileLatexToPdf", () => {
  it("rejects LaTeX containing \\write18 before attempting to compile", async () => {
    await expect(compileLatexToPdf("\\write18{ls}")).rejects.toThrow(/Forbidden LaTeX command/);
  });

  it.skipIf(!pdflatexAvailable)(
    "compiles the sample resume fixture into a PDF buffer",
    async () => {
      const src = await fs.readFile(path.join(FIXTURES_DIR, "sample-resume.tex"), "utf8");
      const pdf = await compileLatexToPdf(src);
      expect(pdf.subarray(0, 4).toString("ascii")).toBe("%PDF");
    },
  );
});
