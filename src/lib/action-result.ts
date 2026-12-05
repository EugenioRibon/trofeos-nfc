import { z } from "zod";
import { DomainError, ValidationError } from "@/server/errors";
import { t } from "@/lib/i18n";

export type ActionState =
  | { ok: true; message?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> }
  | null;

/** Convierte un error de Zod en errores por campo (clave = ruta del campo). */
export function fieldErrorsFromZod(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

/** Ejecuta la acción y traduce excepciones de dominio a un estado de formulario. */
export async function runAction(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof z.ZodError) {
      return { ok: false, message: t.errors.validation, fieldErrors: fieldErrorsFromZod(err) };
    }
    if (err instanceof ValidationError) {
      return { ok: false, message: err.message, fieldErrors: err.fieldErrors };
    }
    if (err instanceof DomainError) {
      return { ok: false, message: err.message };
    }
    // redirect() y notFound() de Next se propagan lanzando: no se capturan aquí
    if (isNextControlFlow(err)) throw err;
    console.error(err);
    return { ok: false, message: t.common.unexpectedError };
  }
}

function isNextControlFlow(err: unknown): boolean {
  const digest = (err as { digest?: string } | null)?.digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") || digest === "NEXT_NOT_FOUND")
  );
}

/** Lee un campo de texto de FormData; cadena vacía si falta. */
export function formString(data: FormData, key: string): string {
  const v = data.get(key);
  return typeof v === "string" ? v : "";
}
