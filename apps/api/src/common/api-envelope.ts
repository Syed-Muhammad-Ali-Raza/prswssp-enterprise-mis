export interface ApiFieldError {
  path: string;
  message: string;
}

export interface ApiSuccessEnvelope<T> {
  data: T;
  meta: {
    requestId: string;
    timestamp: string;
  };
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ApiFieldError[];
    requestId: string;
  };
}

export function isApiSuccessEnvelope(value: unknown): value is ApiSuccessEnvelope<unknown> {
  if (typeof value !== "object" || value === null) return false;
  return "data" in value && "meta" in value;
}
