import { ZodError } from "zod";
import { accessErrorResponse } from "./access";
import { AuthRequiredError, SuperuserRequiredError } from "./auth";
import { EditorialError } from "./editorial";
import { RateLimitExceededError } from "./rate-limit";

// Traduz os erros previstos das rotas do piloto; o resto sobe e vira 500 no log.
export function apiError(error: unknown): Response {
  if (error instanceof AuthRequiredError) return Response.json({ ok: false, error: "auth_required" }, { status: 401 });
  if (error instanceof SuperuserRequiredError) return Response.json({ ok: false, error: "superuser_required" }, { status: 403 });
  if (error instanceof RateLimitExceededError) return Response.json({ ok: false, error: "rate_limited", retryAfterSeconds: error.retryAfterSeconds }, { status: 429 });
  if (error instanceof ZodError) return Response.json({ ok: false, error: "invalid_input", fields: [...new Set(error.issues.map((issue) => issue.path.join(".")))] }, { status: 400 });
  if (error instanceof EditorialError) return Response.json({ ok: false, error: error.reason }, { status: error.reason === "post_nao_encontrado" ? 404 : 409 });
  const blocked = accessErrorResponse(error);
  if (blocked) return blocked;
  throw error;
}
