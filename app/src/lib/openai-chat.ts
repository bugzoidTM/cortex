// Chamada OpenAI-compatible aos provedores que o operador cadastra no /admin.
type ChatRequest = { model: string; messages: Array<{ role: string; content: string }>; maxTokens: number; temperature?: number };
type ChatTarget = { baseUrl: string; apiKey: string };

export type ChatHttpResponse = { status: number; text: string };

export async function postManagedChat(target: ChatTarget, request: ChatRequest, signal: AbortSignal): Promise<ChatHttpResponse> {
  const body: Record<string, unknown> = { model: request.model, messages: request.messages, max_tokens: request.maxTokens };
  if (request.temperature !== undefined) body.temperature = request.temperature;

  let response = await send(target, body, signal);
  // Modelos novos das APIs oficiais recusam parâmetros antigos: troca o que o erro apontar e
  // tenta de novo, para o operador poder escolher o modelo sem depender de mudança no código.
  for (let attempt = 0; attempt < 2 && response.status === 400; attempt += 1) {
    if ("max_tokens" in body && response.text.includes("max_completion_tokens")) {
      delete body.max_tokens;
      body.max_completion_tokens = request.maxTokens;
    } else if ("temperature" in body && response.text.includes("temperature")) {
      delete body.temperature;
    } else {
      break;
    }
    response = await send(target, body, signal);
  }
  return response;
}

async function send(target: ChatTarget, body: unknown, signal: AbortSignal): Promise<ChatHttpResponse> {
  const response = await fetch(`${target.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${target.apiKey}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    // Redirecionar levaria a chave a outro endereço.
    redirect: "error",
    signal,
  });
  return { status: response.status, text: await response.text() };
}
