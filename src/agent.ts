import Anthropic from "@anthropic-ai/sdk";
import { buildSystemPrompt, buildUserPrompt } from "./prompts.js";
import { makeTools } from "./tools.js";

export type RunMuseBoardOptions = {
  model: string;
  baseDir: string;
  projectName: string;
  audience: string;
  tone: string;
  cta: string;
  brief: string;
  verbose: boolean;
  maxIterations: number;
};

export async function runMuseBoard(options: RunMuseBoardOptions) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

  const runner = client.beta.messages.toolRunner({
    model: options.model,
    max_tokens: 2500,
    max_iterations: options.maxIterations,
    system: buildSystemPrompt(),
    messages: [
      {
        role: "user",
        content: buildUserPrompt({
          projectName: options.projectName,
          audience: options.audience,
          tone: options.tone,
          cta: options.cta,
          brief: options.brief,
        }),
      },
    ],
    tools: makeTools(options.baseDir),
  });

  if (!options.verbose) {
    return await runner;
  }

  let finalMessage: Awaited<typeof runner> | null = null;
  for await (const message of runner) {
    finalMessage = message;
    const textBlock = message.content.find((block) => block.type === "text");
    if (textBlock) {
      console.log(`\n[Claude]\n${textBlock.text}`);
    }
  }

  if (!finalMessage) {
    throw new Error("Tool runner returned no messages");
  }

  return finalMessage;
}
