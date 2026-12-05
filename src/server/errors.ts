// Errores de dominio. Las rutas y acciones los traducen a respuestas HTTP o a
// mensajes de formulario; los servicios nunca devuelven códigos HTTP.

export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "No encontrado") {
    super(message, "NOT_FOUND");
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "Sin permiso") {
    super(message, "FORBIDDEN");
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = "Sesión necesaria") {
    super(message, "UNAUTHORIZED");
  }
}

/** Una regla de negocio impide la operación (p. ej. publicar sin consentimiento). */
export class RuleError extends DomainError {
  constructor(message: string, code = "RULE") {
    super(message, code);
  }
}

export class ValidationError extends DomainError {
  constructor(
    message: string,
    public readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message, "VALIDATION");
  }
}
