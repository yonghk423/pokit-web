import { z } from "zod";
import { briefSchema, systemPrompt } from "./brief";

const format = z.toJSONSchema(briefSchema, {
  target: "draft-7",
  // Keep string length checks in local validation for model compatibility.
  override({ jsonSchema }) {
    delete jsonSchema.minLength;
    delete jsonSchema.maxLength;
  },
});
delete format.$schema;

const output = z.object({
  status: z.literal("completed"),
  output: z.array(
    z.object({
      type: z.string(),
      content: z
        .array(z.object({ type: z.string(), text: z.string().optional() }))
        .optional(),
    }),
  ),
});

export async function generateBrief(request: string, key: string) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      store: false,
      instructions: systemPrompt(),
      input: request,
      max_output_tokens: 2500,
      text: {
        format: {
          type: "json_schema",
          name: "web_brief",
          strict: true,
          schema: format,
        },
      },
    }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(42000),
  });
  if (!response.ok) {
    console.warn(
      "[workspace] Responses API",
      response.status,
      response.headers.get("x-request-id"),
    );
    throw new Error("Generation failed");
  }
  const result = output.parse(await response.json());
  const text = result.output
    .find((item) => item.type === "message")
    ?.content?.find((part) => part.type === "output_text")?.text;
  if (!text) throw new Error("Missing brief");
  return briefSchema.parse(JSON.parse(text));
}
