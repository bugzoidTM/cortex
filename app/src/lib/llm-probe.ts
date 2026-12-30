import { notifyAlert } from "./alerts";
import { getActiveLlmProviderConfig } from "./llm-provider-config";
import { readSecretEnv } from "./runtime-config";

// Teste real da IA gerenciada. Sem clientes gerando, um modelo aposentado pelo provedor
// passa despercebido até o primeiro pagante ficar sem conteúdo.
const PROBE_TIMEOUT_MS = 90_000;

export type LlmProbeResult = { ok: boolean; model: string | null; detail: string };

let lastResult: LlmProbeResult | null = null;

export function getLastLlmProbe() {
  return lastResult;
}

async function probe(): Promise<LlmProbeResult> {
  const config = await getActiveLlmProviderConfig();
  const apiKey = readSecretEnv("OPENAI_COMPATIBLE_API_KEY");
  if (!config?.baseUrl || !apiKey) return { ok: false, model: config?.model ?? null, detail: "nao_configurada" };
  try {
    const response = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ model: config.model, max_tokens: 20, messages: [{ role: "user", content: "Responda apenas: ok" }] }),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, model: config.model, detail: `http_${response.status}` };
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const answered = Boolean(payload.choices?.[0]?.message?.content?.trim());
    return { ok: answered, model: config.model, detail: answered ? "respondeu" : "resposta_vazia" };
  } catch (error) {
    return { ok: false, model: config.model, detail: error instanceof Error && error.name === "TimeoutError" ? "sem_resposta" : "erro_de_rede" };
  }
}

// Alerta só na mudança de estado (caiu / voltou), para não encher a caixa de entrada.
export async function runLlmProbeCycle() {
  const result = await probe();
  const wasOk = lastResult?.ok ?? true;
  lastResult = result;
  if (wasOk && !result.ok) {
    await notifyAlert("IA gerenciada fora do ar — cliente pagante não recebe conteúdo", { modelo: result.model, motivo: result.detail });
  } else if (!wasOk && result.ok) {
    await notifyAlert("IA gerenciada voltou a responder", { modelo: result.model });
  }
  return result;
}
