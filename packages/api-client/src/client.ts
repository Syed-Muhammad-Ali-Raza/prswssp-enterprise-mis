import type {
  ApiErrorBody,
  ApiFailure,
  ApiSuccess,
  HealthResponse,
  RequestMeta,
} from "@prswssp/shared-types";

export interface ApiClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  idempotencyKey?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorBody["details"];
  readonly requestId: string;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = "ApiError";
    this.status = status;
    this.code = body.code;
    this.details = body.details;
    this.requestId = body.requestId;
  }
}

function isFailure(value: unknown): value is ApiFailure {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as { error?: unknown }).error === "object"
  );
}

function readCsrfToken(): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(/(?:^|;\s*)prswssp_csrf=([^;]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async request<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<ApiSuccess<T, RequestMeta>> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...options.headers,
    };

    const csrfToken = readCsrfToken();
    if (csrfToken && method !== "GET") {
      headers["X-CSRF-Token"] = csrfToken;
    }
    if (options.idempotencyKey) {
      headers["Idempotency-Key"] = options.idempotencyKey;
    }
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      credentials: "include",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options.signal,
    });

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ApiError(response.status, {
        code: "INVALID_RESPONSE",
        message: "The server returned an invalid response.",
        requestId: response.headers.get("x-request-id") ?? "unknown",
      });
    }

    if (!response.ok || isFailure(payload)) {
      const failure = payload as ApiFailure;
      throw new ApiError(response.status, {
        code: failure.error?.code ?? "REQUEST_FAILED",
        message: failure.error?.message ?? "The request failed.",
        details: failure.error?.details,
        requestId:
          failure.error?.requestId ??
          response.headers.get("x-request-id") ??
          "unknown",
      });
    }

    return payload as ApiSuccess<T, RequestMeta>;
  }

  get<T>(path: string, options?: RequestOptions) {
    return this.request<T>("GET", path, undefined, options);
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>("POST", path, body, options);
  }

  put<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>("PUT", path, body, options);
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>("PATCH", path, body, options);
  }

  delete<T>(path: string, options?: RequestOptions) {
    return this.request<T>("DELETE", path, undefined, options);
  }

  async health(): Promise<HealthResponse> {
    const response = await this.get<HealthResponse>("/health/live");
    return response.data;
  }
}

export function createApiClient(baseUrl: string, fetchImpl?: typeof fetch): ApiClient {
  return new ApiClient({ baseUrl, fetchImpl });
}
