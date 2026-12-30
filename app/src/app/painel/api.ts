import { friendlyApiError } from "../components/console-copy";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

// Chamada às rotas do painel com a mensagem de erro já pronta para mostrar.
export async function call<T = Record<string, unknown>>(url: string, method = "GET", body?: unknown, fallback = "Não foi possível concluir"): Promise<Result<T>> {
  const isForm = body instanceof FormData;
  const response = await fetch(url, { method, cache: "no-store", ...(body !== undefined && { body: isForm ? body : JSON.stringify(body) }), ...(!isForm && body !== undefined && { headers: { "content-type": "application/json" } }) }).catch(() => null);
  if (!response) return { ok: false, message: "Sem conexão. Nada foi salvo; tente de novo." };
  const data = await response.json().catch(() => null);
  return response.ok ? { ok: true, data } : { ok: false, message: friendlyApiError(data, response.status, fallback) };
}
