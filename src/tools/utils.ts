/**
 * Shared utility functions and schemas for all MCP tools.
 *
 * Consolidates common patterns:
 * - Response formatting (success/error)
 * - Tool handler execution wrapper (auth + error handling)
 * - Parameter builders (pagination, HAL links, formattable fields)
 * - Shared Zod schemas and annotations
 */

import { z } from "zod";
import type { OpenProjectClient } from "../openproject-client.js";
import { stripHal } from "../transform.js";

/**
 * Response format for MCP tools.
 * Matches the structure expected by McpServer.registerTool
 */
export interface ToolResponse {
  [x: string]: unknown;
  isError?: boolean;
  content: Array<{ type: "text"; text: string }>;
}

/**
 * Tool annotations for type hints.
 * Indicates whether a tool is read-only, destructive, or open-world.
 */
export interface ToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  openWorldHint: boolean;
}

// --- Response Helpers ---

/**
 * Format a successful response by transforming data and wrapping in JSON.
 * Applies HAL stripping to reduce token usage.
 */
export function successResponse(data: unknown): ToolResponse {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(stripHal(data), null, 2),
      },
    ],
  };
}

/**
 * Format an error response.
 * @param message - Error message to display
 */
export function errorResponse(message: string): ToolResponse {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: `Error: ${message}`,
      },
    ],
  };
}

/**
 * Safe error-to-message conversion.
 * Handles Error objects, strings, and unknown types.
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error";
}

/**
 * Execute a tool handler with unified error handling and logging.
 *
 * Wraps handler function to:
 * 1. Catch any exceptions
 * 2. Log errors to server console
 * 3. Return consistent error response
 * 4. Transform successful responses
 *
 * @param toolName - Name of the tool (for logging)
 * @param handler - Async function that performs the actual work
 * @returns Formatted ToolResponse
 */
export async function executeToolHandler(
  toolName: string,
  handler: () => Promise<unknown>,
): Promise<ToolResponse> {
  try {
    const data = await handler();
    return successResponse(data);
  } catch (error) {
    const message = getErrorMessage(error);
    console.error(`[${toolName}] Error:`, message, error);
    return errorResponse(message);
  }
}

// --- Auth Helpers ---

/**
 * Extract API key from tool execution context.
 * Bearer token comes from HTTP Authorization header.
 *
 * @param extra - Tool execution context with authInfo
 * @returns API key or null if not provided
 */
export function extractApiKey(extra: unknown): string | null {
  const authInfo = (extra as { authInfo?: { token?: string } }).authInfo;
  return authInfo?.token ?? null;
}

/**
 * Require API key from tool execution context.
 * Throws if no API key is provided.
 *
 * @param extra - Tool execution context with authInfo
 * @returns API key
 * @throws Error if no API key provided
 */
export function requireApiKey(extra: unknown): string {
  const apiKey = extractApiKey(extra);
  if (!apiKey) {
    throw new Error(
      "No API key provided. Send Authorization: Bearer <key> header.",
    );
  }
  return apiKey;
}

// --- Parameter Builders ---

/**
 * Build query parameters for pagination, filtering, and sorting.
 * Converts optional numeric values to strings.
 *
 * @param opts - Options with pageSize, offset, sortBy, filters
 * @returns Record of string parameters ready for API call
 */
export function buildPaginationParams(opts: {
  pageSize?: number;
  offset?: number;
  sortBy?: string;
  filters?: string;
}): Record<string, string> {
  const params: Record<string, string> = {};
  if (opts.pageSize !== undefined) params.pageSize = String(opts.pageSize);
  if (opts.offset !== undefined) params.offset = String(opts.offset);
  if (opts.sortBy) params.sortBy = opts.sortBy;
  if (opts.filters) params.filters = opts.filters;
  return params;
}

/**
 * Wrap plain text in Formattable structure.
 * Uses markdown format by default.
 *
 * @param text - Plain text to wrap
 * @returns Formattable object with markdown format
 */
export function buildFormattable(text: string): {
  format: "markdown";
  raw: string;
} {
  return { format: "markdown", raw: text };
}

/**
 * Build HAL _links object for linked resources.
 * Only includes links for provided IDs.
 *
 * @param spec - Object with optional typeId, statusId, etc.
 * @returns HAL _links object or undefined if no links
 */
export function buildHalLinks(spec: {
  typeId?: number;
  statusId?: number;
  priorityId?: number;
  assigneeId?: number;
  parentId?: number;
  versionId?: number;
}): Record<string, { href: string }> | undefined {
  const _links: Record<string, { href: string }> = {};

  if (spec.typeId) {
    _links.type = { href: `/api/v3/types/${spec.typeId}` };
  }
  if (spec.statusId) {
    _links.status = { href: `/api/v3/statuses/${spec.statusId}` };
  }
  if (spec.priorityId) {
    _links.priority = { href: `/api/v3/priorities/${spec.priorityId}` };
  }
  if (spec.assigneeId) {
    _links.assignee = { href: `/api/v3/users/${spec.assigneeId}` };
  }
  if (spec.parentId) {
    _links.parent = { href: `/api/v3/work_packages/${spec.parentId}` };
  }
  if (spec.versionId) {
    _links.version = { href: `/api/v3/versions/${spec.versionId}` };
  }

  return Object.keys(_links).length > 0 ? _links : undefined;
}

/**
 * Fetch current lockVersion for a resource before PATCH update.
 * Required by OpenProject API for optimistic locking.
 *
 * @param client - OpenProject HTTP client
 * @param path - API path to the resource
 * @returns lockVersion number
 */
export async function fetchLockVersion(
  client: OpenProjectClient,
  path: string,
): Promise<number> {
  const current = await client.request<{
    lockVersion?: number;
  }>(path);
  return current.lockVersion ?? 0;
}

// --- Shared Zod Schemas ---

/**
 * Common pagination parameters used across multiple tools.
 * Allows filtering, sorting, and paginating large result sets.
 */
export const PAGINATION_SCHEMA = z.object({
  pageSize: z
    .number()
    .optional()
    .describe("Results per page (default: 20, max: 1000)"),
  offset: z.number().optional().describe("Page number (1-based, default: 1)"),
  sortBy: z
    .string()
    .optional()
    .describe('Sort, e.g. [["updated_at","desc"]]'),
  filters: z.string().optional().describe(
    "JSON filter array, e.g. " +
      '[{"status_id":{"operator":"o","values":[]}}]',
  ),
});

/**
 * Default tool annotations for read-only schema listing tools.
 * (list-statuses, list-types, list-priorities, etc.)
 */
export const DEFAULT_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: true,
};

/**
 * Annotations for destructive tools.
 * (create, update, delete operations)
 */
export const DESTRUCTIVE_ANNOTATIONS: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  openWorldHint: false,
};
