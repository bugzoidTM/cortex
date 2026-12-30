import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "./prisma";
import { OAB_FORMAT, sectorOf } from "./professions";

// Dois modos, com as mesmas ferramentas. Autogerenciado: a pessoa se cadastra e aprova os
// próprios posts. Atendido: a equipe opera a conta com o papel "operator" e o cliente aprova por link.
export const OPERATOR_ROLE = "operator";
export const PILOT_PLAN = "piloto";
export const CLIENT_CONNECT_COOKIE = "cortex_conexao";
const PILOT_MONTHLY_QUOTA = 1_000_000;

const HEX = /^#[0-9a-fA-F]{6}$/;

const profileFields = z.object({
  profession: z.string().trim().min(3).max(80),
  professionalName: z.string().trim().min(3).max(80),
  // Registro no conselho, quando houver. Vai na assinatura de todo post.
  registration: z.string().trim().max(60).default(""),
  areas: z.string().trim().min(3).max(300),
  networks: z.array(z.enum(["linkedin", "instagram"])).min(1).max(2),
  weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).transform((days) => [...new Set(days)].sort()),
  postTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  primaryColor: z.string().regex(HEX),
  accentColor: z.string().regex(HEX),
});

// O perfil de regras nunca vem do formulário: sai da profissão (lib/professions.ts). Advogado precisa da OAB válida.
const hasValidRegistration = (data: { profession: string; registration: string }) => sectorOf(data.profession) !== "advocacia" || OAB_FORMAT.test(data.registration);
const REGISTRATION_ISSUE = { message: "oab_invalida", path: ["registration"] };

export const clientProfileSchema = profileFields.refine(hasValidRegistration, REGISTRATION_ISSUE);

const voiceFields = {
  audience: z.string().trim().min(3).max(600),
  tone: z.string().trim().min(3).max(400).default("claro, próximo e didático"),
};

export const createClientSchema = profileFields.extend({ name: z.string().trim().min(2).max(120), ...voiceFields }).refine(hasValidRegistration, REGISTRATION_ISSUE);

// Primeiro perfil de quem se cadastrou sozinho: público e tom vêm juntos, porque o cadastro
// só deixa valores de preenchimento e a pauta escreveria para "cliente em teste".
const firstProfileSchema = profileFields.extend(voiceFields).refine(hasValidRegistration, REGISTRATION_ISSUE);
const BRAND_PROMISE = "explicar com clareza os assuntos da profissão";
const restrictionsFor = (profession: string) => sectorOf(profession) === "advocacia" ? ["sem promessa de resultado", "sem convite à contratação", "sem caso concreto de cliente"] : ["sem promessa exagerada", "sem dado inventado"];

export async function saveClientProfile(tenantId: string, input: unknown) {
  if (await prisma.clientProfile.findUnique({ where: { tenantId }, select: { tenantId: true } })) {
    await prisma.clientProfile.update({ where: { tenantId }, data: clientProfileSchema.parse(input) });
    return;
  }
  const { audience, tone, ...profile } = firstProfileSchema.parse(input);
  const brand = { audience, tone, promise: BRAND_PROMISE, restrictions: restrictionsFor(profile.profession) };
  await prisma.$transaction([
    prisma.clientProfile.upsert({ where: { tenantId }, update: profile, create: { tenantId, ...profile } }),
    prisma.brandProfile.upsert({ where: { tenantId }, update: { audience, tone }, create: { tenantId, ...brand } }),
  ]);
}

export async function createManagedClient(userId: string, input: unknown) {
  const { name, audience, tone, ...profile } = createClientSchema.parse(input);
  const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return prisma.tenant.create({
    data: {
      name,
      slug: `${base || "cliente"}-${randomBytes(3).toString("hex")}`,
      plan: PILOT_PLAN,
      monthlyQuota: PILOT_MONTHLY_QUOTA,
      memberships: { create: { userId, role: OPERATOR_ROLE } },
      clientProfile: { create: profile },
      brandProfile: {
        create: {
          tone,
          audience,
          promise: BRAND_PROMISE,
          restrictions: restrictionsFor(profile.profession),
        },
      },
    },
  });
}

export async function listAccounts(userId: string) {
  const memberships = await prisma.tenantMembership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { tenant: { select: { id: true, name: true, editorialPosts: { where: { status: { in: ["BLOCKED", "CHANGES", "FAILED"] } }, select: { id: true } } } } },
  });
  return memberships.map(({ role, tenant }) => ({ id: tenant.id, name: tenant.name, managed: role === OPERATOR_ROLE, attention: tenant.editorialPosts.length }));
}

export type ClientLinkKind = "approval" | "connect";
const LINK_DAYS: Record<ClientLinkKind, number> = { approval: 30, connect: 7 };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// Um link novo derruba o anterior do mesmo tipo (e da mesma pauta). O endereço só é
// conhecido aqui, na criação: no banco fica apenas o hash.
export async function createClientLink(tenantId: string, userId: string, kind: ClientLinkKind, planId?: string) {
  const token = randomBytes(24).toString("base64url");
  await prisma.$transaction([
    prisma.clientLink.updateMany({ where: { tenantId, kind, planId: planId ?? null, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.clientLink.create({
      data: { tenantId, kind, planId, createdByUserId: userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + LINK_DAYS[kind] * 86_400_000) },
    }),
  ]);
  const base = process.env.CORTEX_PUBLIC_URL ?? "https://cortex.nutef.com";
  return `${base}/${kind === "approval" ? "aprovar" : "conectar"}/${token}`;
}

// Conexão autorizada: o link é de uso único. Devolve null se outro uso chegou antes.
export async function consumeConnectLink(linkId: string) {
  const used = await prisma.clientLink.updateMany({ where: { id: linkId, kind: "connect", revokedAt: null, expiresAt: { gt: new Date() } }, data: { revokedAt: new Date() } });
  return used.count === 1 ? prisma.clientLink.findUniqueOrThrow({ where: { id: linkId } }) : null;
}

export async function findClientLink(token: string, kind: ClientLinkKind) {
  if (!/^[\w-]{32}$/.test(token)) return null;
  const link = await prisma.clientLink.findUnique({ where: { tokenHash: hashToken(token) }, include: { tenant: { include: { clientProfile: true } } } });
  if (!link || link.kind !== kind || link.revokedAt || link.expiresAt < new Date()) return null;
  return link;
}
