export type DomainErrorCode =
  | 'order_not_found'
  | 'product_not_found'
  | 'order_status'
  | 'invalid_quantity'
  | 'invalid_input'
  | 'insufficient_stock';

export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}
