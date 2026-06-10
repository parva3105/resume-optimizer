import { describe, it, expect } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import { buildMessages, SYSTEM_PROMPT_V1 } from "@/lib/prompt";

const FIXTURES_DIR = path.join(__dirname, "..", "..", "test", "fixtures");

async function loadFixture(name: string) {
  return fs.readFile(path.join(FIXTURES_DIR, name), "utf8");
}

describe("buildMessages", () => {
  it("returns a system message followed by a user message", async () => {
    const jobDescription = await loadFixture("sample-job-description.txt");
    const latex = await loadFixture("sample-resume.tex");

    const messages = buildMessages({ jobDescription, latex });

    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe("system");
    expect(messages[1].role).toBe("user");
    expect(messages[0].content).toBe(SYSTEM_PROMPT_V1.trim());
  });

  it("includes the job description and latex source in the user message", async () => {
    const jobDescription = await loadFixture("sample-job-description.txt");
    const latex = await loadFixture("sample-resume.tex");

    const messages = buildMessages({ jobDescription, latex });

    expect(messages[1].content).toContain("JOB DESCRIPTION:");
    expect(messages[1].content).toContain(jobDescription.trim());
    expect(messages[1].content).toContain("LATEX RESUME SOURCE:");
    expect(messages[1].content).toContain(latex.trim());
    expect(messages[1].content).toContain("Return only the optimized LaTeX.");
  });

  it("includes optional user notes when provided", () => {
    const messages = buildMessages({
      jobDescription: "JD",
      latex: "\\documentclass{article}",
      userNotes: "Keep it to one page.",
    });

    expect(messages[1].content).toContain("OPTIONAL GUIDANCE FROM USER");
    expect(messages[1].content).toContain("Keep it to one page.");
  });

  it("omits the guidance section when no notes are provided", () => {
    const messages = buildMessages({ jobDescription: "JD", latex: "\\documentclass{article}" });

    expect(messages[1].content).not.toContain("OPTIONAL GUIDANCE FROM USER");
  });

  it("trims surrounding whitespace from inputs", () => {
    const messages = buildMessages({ jobDescription: "  hi  ", latex: "  \\doc  " });

    expect(messages[1].content).toContain("JOB DESCRIPTION: \nhi");
    expect(messages[1].content).toContain("LATEX RESUME SOURCE: \n\\doc");
  });
});
