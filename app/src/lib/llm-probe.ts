import { notifyAlert } from "./alerts";
import { getActiveLlmProviderConfig } from "./llm-provider-config";
import { postManagedChat } from "./openai-chat";

// Teste real da IA gerenciada. Sem clientes gerando, um modelo aposentado pelo provedor
// passa despercebido até o primeiro pagante ficar sem conteúdo.
const PROBE_TIMEOUT_MS = 90_000;

export type LlmProbeResult = { ok: boolean; model: string | null; detail: string };

let lastResult: LlmProbeResult | null = null;

export function getLastLlmProbe() {
  return lastResult;
}

type ProbeTarget = { baseUrl: string; model: string; apiKey: string | undefined };

export async function probeLlm(target: ProbeTarget | null, timeoutMs = PROBE_TIMEOUT_MS): Promise<LlmProbeResult> {
  if (!target?.baseUrl || !target.apiKey) return { ok: false, model: target?.model ?? null, detail: "nao_configurada" };
  const { model, baseUrl, apiKey } = target;
  try {
    // Folga nos tokens: modelos que "pensam" gastam parte deles antes de responder.
    const response = await postManagedChat({ baseUrl, apiKey }, { model, maxTokens: 500, messages: [{ role: "user", content: "Responda apenas: ok" }] }, AbortSignal.timeout(timeoutMs));
    if (response.status < 200 || response.status > 299) return { ok: false, model, detail: `http_${response.status}` };
    const payload = JSON.parse(response.text) as { choices?: Array<{ message?: { content?: string } }> };
    const answered = Boolean(payload.choices?.[0]?.message?.content?.trim());
    return { ok: answered, model, detail: answered ? "respondeu" : "resposta_vazia" };
  } catch (error) {
    return { ok: false, model, detail: error instanceof Error && error.name === "TimeoutError" ? "sem_resposta" : "erro_de_rede" };
  }
}

// Alerta só na mudança de estado (caiu / voltou), para não encher a caixa de entrada.
export async function runLlmProbeCycle() {
  const result = await probeLlm(await getActiveLlmProviderConfig());
  const wasOk = lastResult?.ok ?? true;
  lastResult = result;
  if (wasOk && !result.ok) {
    await notifyAlert("IA gerenciada fora do ar — cliente pagante não recebe conteúdo", { modelo: result.model, motivo: result.detail });
  } else if (!wasOk && result.ok) {
    await notifyAlert("IA gerenciada voltou a responder", { modelo: result.model });
  }
  return result;
}
