import { cookies } from "next/headers";
import { getCurrentSession } from "@/lib/auth";
import { CLIENT_CONNECT_COOKIE, consumeConnectLink } from "@/lib/clients";
import { verifyState } from "@/lib/crypto";
import { exchangeCodeForToken } from "@/lib/linkedin";
import { scheduleApprovedPosts } from "@/lib/editorial";
import { saveLinkedInConnection } from "@/lib/social";

export const dynamic = "force-dynamic";

const STATE_MAX_AGE_MS = 10 * 60 * 1000;

function redirectToConsole(status: "linkedin_conectado" | "linkedin_erro" | "linkedin_negado") {
  const base = process.env.CORTEX_PUBLIC_URL ?? "https://cortex.nutef.com";
  return Response.redirect(`${base}/painel?social=${status}`, 302);
}

function redirectToClient(result: "ok" | "erro" | "negado") {
  const base = process.env.CORTEX_PUBLIC_URL ?? "https://cortex.nutef.com";
  return Response.redirect(`${base}/conectar/concluido?r=${result}`, 302);
}

type ClientState = { linkId: string; nonce: string };

// Autorização vinda do link enviado ao cliente: não há sessão, quem prova a origem é o
// cookie gravado na ida.
async function finishClientConnection(state: ClientState, code: string | null) {
  const cookieStore = await cookies();
  const nonce = cookieStore.get(CLIENT_CONNECT_COOKIE)?.value;
  if (!nonce || nonce !== state.nonce) return redirectToClient("erro");
  if (!code) return redirectToClient("negado");
  try {
    const token = await exchangeCodeForToken(code);
    const link = await consumeConnectLink(state.linkId);
    if (!link) return redirectToClient("erro");
    await saveLinkedInConnection(link.tenantId, link.createdByUserId, token);
    await scheduleApprovedPosts();
    return redirectToClient("ok");
  } catch (error) {
    console.error(JSON.stringify({ event: "linkedin_client_callback_error", error: error instanceof Error ? error.message : "unknown" }));
    return redirectToClient("erro");
  }
}

// Callback do OAuth: valida o state assinado, confirma a sessão e o tenant, troca o
// code por token e persiste a conexão cifrada. Sempre redireciona de volta ao console.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const clientState = stateParam ? verifyState<Partial<ClientState>>(stateParam, STATE_MAX_AGE_MS) : null;
  if (clientState?.linkId && clientState.nonce) {
    return finishClientConnection({ linkId: clientState.linkId, nonce: clientState.nonce }, oauthError ? null : code);
  }

  if (oauthError) {
    return redirectToConsole("linkedin_negado");
  }
  if (!code || !stateParam) {
    return redirectToConsole("linkedin_erro");
  }

  const state = verifyState<{ tenantId: string; userId: string }>(stateParam, STATE_MAX_AGE_MS);
  if (!state) {
    return redirectToConsole("linkedin_erro");
  }

  // Defesa em profundidade: a sessão do navegador precisa ser do mesmo tenant do state.
  const session = await getCurrentSession();
  if (!session || session.tenantId !== state.tenantId) {
    return redirectToConsole("linkedin_erro");
  }

  try {
    const token = await exchangeCodeForToken(code);
    await saveLinkedInConnection(state.tenantId, state.userId, token);
    return redirectToConsole("linkedin_conectado");
  } catch (error) {
    console.error(JSON.stringify({ event: "linkedin_callback_error", error: error instanceof Error ? error.message : "unknown" }));
    return redirectToConsole("linkedin_erro");
  }
}
