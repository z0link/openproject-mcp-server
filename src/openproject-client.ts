import type { OpenProjectError } from "./types.js";

export interface OpenProjectClientConfig {
  baseUrl: string;
  apiKey: string;
}

export class OpenProjectClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;

  constructor(config: OpenProjectClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.authHeader = `Basic ${Buffer.from(`apikey:${config.apiKey}`).toString("base64")}`;
  }

  async request<T>(
    path: string,
    options: {
      method?: string;
      body?: unknown;
      params?: Record<string, string>;
    } = {},
  ): Promise<T> {
    const url = new URL(`/api/v3${path}`, this.baseUrl);

    if (options.params) {
      for (const [key, value] of Object.entries(options.params)) {
        url.searchParams.set(key, value);
      }
    }

    const response = await fetch(url.toString(), {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.authHeader,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      const error: OpenProjectError | null = await response
        .json()
        .then((data: unknown) => data as OpenProjectError)
        .catch(() => null);
      const message = error?.message ?? response.statusText;
      throw new Error(`OpenProject API ${response.status}: ${message}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }
}
