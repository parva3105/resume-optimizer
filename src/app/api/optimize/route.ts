// src/app/api/optimize/route.ts

import { NextResponse } from "next/server";
import { buildMessages, PROMPT_VERSION } from "@/lib/prompt";
import { getAiClient } from "@/lib/openai";

//OpenAI SDK needs node!
export const runtime = "nodejs";

function stripMarkdownFences(s: string) {
    const m = s.trim().match(/^```(?:latex)?\s*([\s\S]*?)\s*```$/i);
    return m ? m[1] : s;
  }

export async function POST(req: Request) {
    try{
        const { jobDescription, latex, model, notes} = await req.json();

        if(!jobDescription || !latex) {
            return new NextResponse("Missign Job Description or LaTeX", {status: 400});
        }

        const messages = buildMessages({
            jobDescription,
            latex,
            userNotes: notes,
        });

        const { client, model: configuredModel, provider } = getAiClient();
        // Ollama runs whatever local model is configured in model.config.json,
        // regardless of the (OpenAI-specific) model the UI requested.
        const modelToUse = provider === "ollama" ? configuredModel : (model || configuredModel);

        const completion = await client.chat.completions.create({
            model: modelToUse,
            messages,
            temperature: 0.7,
            max_tokens: 6000,
        });

        const text = completion.choices?.[0]?.message?.content ?? "";
        const optimizedLatex = stripMarkdownFences(text);

        if(!optimizedLatex) {
            return new NextResponse("Emplty Response from the Model", { status : 502 });
        }
        return NextResponse.json({ ok: true, optimizedLatex});
    } catch (err: any) {
        console.log("optimize error: ", err);
        return new NextResponse(err?.message || "Server Error", { status: 500});
    }
}
  

// export async function POST(req: Request) {
//     const { jobDescription, latex, model = "gpt-4o-mini", notes } = await req.json();

//     if(!jobDescription || !latex) {
//         return new NextResponse("Missign Job Description or LaTeX", {status: 400});
//     }

//     //Build messages to be sent to LLM
//     const messages = buildMessages({
//         jobDescription,
//         latex,
//         userNotes: notes,
//     });

//     //replace with actuall LLM call
//     //checking structure phase 1
//     return NextResponse.json({
//         ok: true,
//         model,
//         PROMPT_VERSION: process.env.PROMPT_VERSION?? "1",
//         preview: {
//             system: messages[0].content.slice(0,200) + "...",
//             user: messages[1].content.slice(0,200) + "...",
//         },
//         //placeholder to not break the UI
//         optimizedLatex: ""
//     })

// }