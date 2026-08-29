import { readSecretEnv } from "./runtime-config";

// Cliente da API do Instagram (Instagram Platform "API with Instagram Login").
// Doc oficial (developers.facebook.com/docs/instagram-platform):
// - OAuth direto na conta IG profissional (Business/Creator), SEM Página do Facebook.
// - Publicação em 2 passos: criar container (/{ig-id}/media com image_url público +
//   caption) → publicar (/{ig-id}/media_publish com creation_id).
// - A imagem PRECISA estar numa URL pública (a Meta faz cURL nela). Só JPEG no feed.
// - Token long-lived de 60 dias, refreshável (melhor que o self-serve do LinkedIn).

const AUTHORIZE_URL = "https://www.instagram.com/oauth/authorize";
const TOKEN_URL = "https://api.instagram.com/oauth/access_token";
const GRAPH = "https://graph.instagram.com";
const GRAPH_VERSION = "v23.0";
export const INSTAGRAM_SCOPES = ["instagram_business_basic", "instagram_business_content_publish"];
export const IG_LONG_TOKEN_TTL_SECONDS = 60 * 24 * 60 * 60; // 60 dias
// Só JPEG no feed do Instagram (doc: "JPEG is the only image format supported").
export const IG_ALLOWED_IMAGE_TYPES = ["image/jpeg"];
// Limite de imagem do feed do Instagram: 8 MB.
export const IG_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
// Depois de criar o container, a Meta ainda BAIXA e processa a imagem: o container
// nasce IN_PROGRESS e só aceita /media_publish quando vira FINISHED. Publicar antes
// disso devolve code 9007 / subcode 2207027 ("Media Not Ready For Publish").
// É uma corrida: imagem pequena costuma passar, imagem maior falha de forma
// intermitente. Por isso esperamos o container ficar pronto antes de publicar.
const IG_CONTAINER_READY_TIMEOUT_MS = 45_000;
const IG_CONTAINER_POLL_MIN_MS = 1_000;
const IG_CONTAINER_POLL_MAX_MS = 3_000;

export class InstagramApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly reason: "token_expired" | "forbidden" | "rate_limited" | "bad_request" | "server_error",
    message: string,
  ) {
    super(message);
    this.name = "InstagramApiError";
  }
}

function getClientId() {
  const v = readSecretEnv("INSTAGRAM_CLIENT_ID");
  if (!v) throw new InstagramApiError(503, "server_error", "instagram_client_id_missing");
  return v;
}
function getClientSecret() {
  const v = readSecretEnv("INSTAGRAM_CLIENT_SECRET");
  if (!v) throw new InstagramApiError(503, "server_error", "instagram_client_secret_missing");
  return v;
}

export function getInstagramRedirectUri() {
  const base = process.env.CORTEX_PUBLIC_URL ?? "https://cortex.nutef.com";
  return process.env.INSTAGRAM_REDIRECT_URI ?? `${base}/api/social/instagram/callback`;
}

export function isInstagramConfigured() {
  return Boolean(readSecretEnv("INSTAGRAM_CLIENT_ID") && readSecretEnv("INSTAGRAM_CLIENT_SECRET"));
}

export function buildInstagramAuthUrl(state: string) {
  const params = new URLSearchParams({
    client_id: getClientId(),
    redirect_uri: getInstagramRedirectUri(),
    response_type: "code",
    scope: INSTAGRAM_SCOPES.join(","),
    state,
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export type InstagramToken = {
  accessToken: string;
  userId: string;
  expiresInSeconds: number;
};

// Troca o code por token curto e já converte para long-lived (60 dias).
export async function exchangeInstagramCode(code: string): Promise<InstagramToken> {
  const body = new URLSearchParams({
    client_id: getClientId(),
    client_secret: getClientSecret(),
    grant_type: "authorization_code",
    redirect_uri: getInstagramRedirectUri(),
    code,
  });
  const shortRes = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!shortRes.ok) {
    throw mapError(shortRes.status, await shortRes.text().catch(() => ""));
  }
  const short = (await shortRes.json()) as { access_token?: string; user_id?: number | string };
  if (!short.access_token || short.user_id === undefined) {
    throw new InstagramApiError(502, "server_error", "ig_token_response_incomplete");
  }

  // Curto → long-lived (60 dias).
  const longUrl = `${GRAPH}/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(getClientSecret())}&access_token=${encodeURIComponent(short.access_token)}`;
  const longRes = await fetch(longUrl);
  if (!longRes.ok) {
    throw mapError(longRes.status, await longRes.text().catch(() => ""));
  }
  const long = (await longRes.json()) as { access_token?: string; expires_in?: number };
  return {
    accessToken: long.access_token ?? short.access_token,
    userId: String(short.user_id),
    expiresInSeconds: long.expires_in ?? IG_LONG_TOKEN_TTL_SECONDS,
  };
}

// Renova o token long-lived (precisa ter ≥24h e <60d de idade).
export async function refreshInstagramToken(accessToken: string): Promise<{ accessToken: string; expiresInSeconds: number }> {
  const url = `${GRAPH}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw mapError(res.status, await res.text().catch(() => ""));
  }
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw new InstagramApiError(502, "server_error", "ig_refresh_incomplete");
  return { accessToken: json.access_token, expiresInSeconds: json.expires_in ?? IG_LONG_TOKEN_TTL_SECONDS };
}

// O user_id do token é APP-SCOPED e não serve para publicar. O /me devolve o
// user_id REAL da conta profissional (usado em /{ig-id}/media) e o username.
export async function fetchInstagramProfile(accessToken: string): Promise<{ userId: string | null; username: string | null }> {
  const url = `${GRAPH}/${GRAPH_VERSION}/me?fields=user_id,username&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url);
  if (!res.ok) return { userId: null, username: null };
  const json = (await res.json()) as { user_id?: number | string; username?: string };
  return { userId: json.user_id !== undefined ? String(json.user_id) : null, username: json.username ?? null };
}

export type InstagramPostResult = { mediaId: string; url: string };

// Publica uma imagem única no feed: cria o container (image_url público + caption)
// e publica. `imageUrl` tem de ser acessível publicamente por HTTPS (a Meta faz cURL).
export async function createImagePost(accessToken: string, igUserId: string, imageUrl: string, caption: string): Promise<InstagramPostResult> {
  // 1) container
  const createUrl = `${GRAPH}/${GRAPH_VERSION}/${igUserId}/media`;
  const createRes = await fetch(createUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ image_url: imageUrl, caption, access_token: accessToken }).toString(),
  });
  if (!createRes.ok) {
    throw mapError(createRes.status, await createRes.text().catch(() => ""));
  }
  const container = (await createRes.json()) as { id?: string };
  if (!container.id) throw new InstagramApiError(502, "server_error", "ig_container_missing_id");

  // 2) esperar a Meta terminar de processar a imagem do container
  await waitForContainerReady(accessToken, container.id);

  // 3) publish
  const publishUrl = `${GRAPH}/${GRAPH_VERSION}/${igUserId}/media_publish`;
  const publishRes = await fetch(publishUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ creation_id: container.id, access_token: accessToken }).toString(),
  });
  if (!publishRes.ok) {
    throw mapError(publishRes.status, await publishRes.text().catch(() => ""));
  }
  const published = (await publishRes.json()) as { id?: string };
  const mediaId = published.id ?? "";

  // 4) permalink (best-effort) — para o "ver no Instagram" apontar direto ao post.
  let url = "https://www.instagram.com/";
  if (mediaId) {
    const permRes = await fetch(`${GRAPH}/${GRAPH_VERSION}/${mediaId}?fields=permalink&access_token=${encodeURIComponent(accessToken)}`).catch(() => null);
    if (permRes?.ok) {
      const perm = (await permRes.json()) as { permalink?: string };
      if (perm.permalink) url = perm.permalink;
    }
  }
  return { mediaId, url };
}

// Consulta o status do container até ele ficar publicável. Ver comentário das
// constantes IG_CONTAINER_* acima. status_code: EXPIRED | ERROR | FINISHED |
// IN_PROGRESS | PUBLISHED (doc: instagram-platform/content-publishing).
async function waitForContainerReady(accessToken: string, containerId: string) {
  const deadline = Date.now() + IG_CONTAINER_READY_TIMEOUT_MS;
  let waitMs = IG_CONTAINER_POLL_MIN_MS;
  let lastStatus = "UNKNOWN";

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    waitMs = Math.min(Math.round(waitMs * 1.5), IG_CONTAINER_POLL_MAX_MS);

    const url = `${GRAPH}/${GRAPH_VERSION}/${containerId}?fields=status_code&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url).catch(() => null);
    // Falha de rede numa consulta isolada não condena a publicação: tenta de novo
    // enquanto houver orçamento de tempo.
    if (!res) continue;
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      // 4xx aqui é definitivo (token, permissão, container inexistente).
      if (res.status < 500) throw mapError(res.status, body);
      continue;
    }

    const { status_code: statusCode } = (await res.json().catch(() => ({}))) as { status_code?: string };
    lastStatus = statusCode ?? lastStatus;

    // PUBLISHED aparece quando o container já virou post (retry de job, por exemplo);
    // seguir em frente deixa o /media_publish devolver o erro correto da Meta.
    if (statusCode === "FINISHED" || statusCode === "PUBLISHED") return;
    if (statusCode === "ERROR") {
      throw new InstagramApiError(400, "bad_request", "ig_container_error: a Meta nao conseguiu processar a imagem (verifique se a URL e publica e se e JPEG)");
    }
    if (statusCode === "EXPIRED") {
      throw new InstagramApiError(400, "bad_request", "ig_container_expired: o container passou de 24h sem ser publicado");
    }
  }

  throw new InstagramApiError(
    504,
    "server_error",
    `ig_container_timeout: a imagem nao ficou pronta em ${Math.round(IG_CONTAINER_READY_TIMEOUT_MS / 1000)}s (ultimo status: ${lastStatus})`,
  );
}

function mapError(status: number, text: string) {
  const detail = text.slice(0, 300);
  let code: number | undefined;
  try {
    code = (JSON.parse(text) as { error?: { code?: number } }).error?.code;
  } catch {
    // corpo não-JSON
  }
  if (status === 401 || code === 190) return new InstagramApiError(401, "token_expired", `ig_unauthorized:${detail}`);
  if (status === 403 || code === 10 || code === 200) return new InstagramApiError(403, "forbidden", `ig_forbidden:${detail}`);
  if (status === 429 || code === 4 || code === 17 || code === 32 || code === 613) return new InstagramApiError(429, "rate_limited", `ig_rate_limited:${detail}`);
  if (status >= 500) return new InstagramApiError(status, "server_error", `ig_server_error:${detail}`);
  return new InstagramApiError(status, "bad_request", `ig_bad_request:${detail}`);
}
