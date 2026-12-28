export class SheetsError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 500, code = "SHEETS_ERROR") {
    super(message);
    this.name = "SheetsError";
    this.status = status;
    this.code = code;
  }
}

export class ValidationError extends SheetsError {
  constructor(message: string) {
    super(message, 400, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

export class NotFoundError extends SheetsError {
  constructor(message: string) {
    super(message, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class ConflictError extends SheetsError {
  readonly current: Record<string, string>;

  constructor(message: string, current: Record<string, string>) {
    super(message, 409, "VERSION_CONFLICT");
    this.name = "ConflictError";
    this.current = current;
  }
}

export class HeaderIntegrityError extends SheetsError {
  constructor(message: string) {
    super(message, 500, "HEADER_INTEGRITY");
    this.name = "HeaderIntegrityError";
  }
}
