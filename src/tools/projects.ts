import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerProjectTools(server: McpServer): void {
  server.registerTool(
    "list-projects",
    {
      title: "List Projects",
      description:
        "List all accessible OpenProject projects. Supports pagination and filtering.",
      inputSchema: {
        pageSize: z
          .number()
          .optional()
          .describe("Results per page (default: 20, max: 1000)"),
        offset: z
          .number()
          .optional()
          .describe("Page number (1-based, default: 1)"),
        sortBy: z
          .string()
          .optional()
          .describe('Sort, e.g. [["name","asc"]]'),
        filters: z
          .string()
          .optional()
          .describe(
            'JSON filter array, e.g. [{"active":{"operator":"=","values":["t"]}}]',
          ),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ pageSize, offset, sortBy, filters }, extra) => {
      try {
        const apiKey = extra.authInfo?.token;
        if (!apiKey) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: "Error: No API key provided. Send Authorization: Bearer <key> header.",
              },
            ],
          };
        }

        const client = getClient(apiKey);
        const params: Record<string, string> = {};
        if (pageSize) params.pageSize = String(pageSize);
        if (offset) params.offset = String(offset);
        if (sortBy) params.sortBy = sortBy;
        if (filters) params.filters = filters;

        const data = await client.request("/projects", { params });
        return {
          content: [
            { type: "text" as const, text: JSON.stringify(stripHal(data), null, 2) },
          ],
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `Error: ${(error as Error).message}`,
            },
          ],
        };
      }
    },
  );

  server.registerTool(
    "get-project",
    {
      title: "Get Project",
      description: "Get a single project by ID or identifier string.",
      inputSchema: {
        id: z
          .union([z.number(), z.string()])
          .describe("Project ID (number) or identifier (string)"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ id }, extra) => {
      try {
        const apiKey = extra.authInfo?.token;
        if (!apiKey) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: "Error: No API key provided. Send Authorization: Bearer <key> header.",
              },
            ],
          };
        }

        const client = getClient(apiKey);
        const data = await client.request(`/projects/${String(id)}`);
        return {
          content: [
            { type: "text" as const, text: JSON.stringify(stripHal(data), null, 2) },
          ],
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `Error: ${(error as Error).message}`,
            },
          ],
        };
      }
    },
  );
}
