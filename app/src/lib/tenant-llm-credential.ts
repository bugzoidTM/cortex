import { z } from "zod";
import { prisma } from "./prisma";
import { isAllowedPublicUrl } from "./public-http";
import { decryptApiKey, encryptApiKey, previewApiKey } from "./api-key-vault";

export const TRIAL_DAYS = 14;

export const tenantLlmCredentialInputSchema = z.object({
  provider: z.string().min(2).max(80).default("openai-compatible"),
  baseUrl: z.string().trim().url().refine(isAllowedPublicUrl, "base_url_not_allowed"),
  model: z.string().min(2).max(120),
  apiKey: z.string().min(8).max(4096),
});

type TenantCredentialRow = {
  id: string;
  provider: string;
  baseUrl: string;
  model: string;
  encryptedApiKey: string;
  apiKeyPreview: string;
  trialStartedAt: Date;
  trialEndsAt: Date;
  enabled: boolean;
  updatedAt: Date;
};

export type ActiveTenantLlmCredential = {
  id: string;
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  apiKeyPreview: string;
  trialStartedAt: Date;
  trialEndsAt: Date;
  trialActive: boolean;
  byokTrial: true;
};

export type PublicTenantLlmCredential = {
  configured: boolean;
  provider: string | null;
  baseUrl: string | null;
  model: string | null;
  apiKeyPreview: string | null;
  trialStartedAt: Date | null;
  trialEndsAt: Date | null;
  trialActive: boolean;
  enabled: boolean;
  updatedAt: Date | null;
};

export async function getTenantLlmCredentialStatus(tenantId: string): Promise<PublicTenantLlmCredential> {
  const credential = (await prisma.tenantLlmCredential.findUnique({ where: { tenantId } })) as TenantCredentialRow | null;
  if (!credential) {
    return {
      configured: false,
      provider: null,
      baseUrl: null,
      model: null,
      apiKeyPreview: null,
      trialStartedAt: null,
      trialEndsAt: null,
      trialActive: false,
      enabled: false,
      updatedAt: null,
    };
  }

  return publicStatus(credential);
}

export async function getActiveTenantLlmCredential(tenantId?: string | null): Promise<ActiveTenantLlmCredential | null> {
  if (!tenantId) return null;

  const credential = (await prisma.tenantLlmCredential.findUnique({ where: { tenantId } })) as TenantCredentialRow | null;
  if (!credential || !credential.enabled || credential.trialEndsAt <= new Date()) {
    return null;
  }

  return {
    id: credential.id,
    provider: credential.provider,
    baseUrl: credential.baseUrl,
    model: credential.model,
    apiKey: decryptApiKey(credential.encryptedApiKey),
    apiKeyPreview: credential.apiKeyPreview,
    trialStartedAt: credential.trialStartedAt,
    trialEndsAt: credential.trialEndsAt,
    trialActive: true,
    byokTrial: true,
  };
}

export async function upsertTenantLlmCredential(tenantId: string, input: unknown): Promise<PublicTenantLlmCredential> {
  const parsed = tenantLlmCredentialInputSchema.parse(input);
  const now = new Date();
  const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);

  const credential = (await prisma.tenantLlmCredential.upsert({
    where: { tenantId },
    update: {
      provider: parsed.provider,
      baseUrl: parsed.baseUrl,
      model: parsed.model,
      encryptedApiKey: encryptApiKey(parsed.apiKey),
      apiKeyPreview: previewApiKey(parsed.apiKey),
      trialStartedAt: now,
      trialEndsAt,
      enabled: true,
    },
    create: {
      tenantId,
      provider: parsed.provider,
      baseUrl: parsed.baseUrl,
      model: parsed.model,
      encryptedApiKey: encryptApiKey(parsed.apiKey),
      apiKeyPreview: previewApiKey(parsed.apiKey),
      trialStartedAt: now,
      trialEndsAt,
      enabled: true,
    },
  })) as TenantCredentialRow;

  return publicStatus(credential);
}

export async function deleteTenantLlmCredential(tenantId: string) {
  await prisma.tenantLlmCredential.deleteMany({ where: { tenantId } });
  return getTenantLlmCredentialStatus(tenantId);
}

function publicStatus(credential: TenantCredentialRow): PublicTenantLlmCredential {
  const trialActive = credential.enabled && credential.trialEndsAt > new Date();
  return {
    configured: true,
    provider: credential.provider,
    baseUrl: maskBaseUrl(credential.baseUrl),
    model: credential.model,
    apiKeyPreview: credential.apiKeyPreview,
    trialStartedAt: credential.trialStartedAt,
    trialEndsAt: credential.trialEndsAt,
    trialActive,
    enabled: credential.enabled,
    updatedAt: credential.updatedAt,
  };
}

function maskBaseUrl(baseUrl: string) {
  try {
    const url = new URL(baseUrl);
    return `${url.protocol}//${url.host}`;
  } catch {
    return "invalid-url";
  }
}
