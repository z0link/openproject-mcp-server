import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerUserTools(server: McpServer): void {
  server.registerTool(
    "get-current-user",
    {
      title: "Get Current User",
      description:
        "Get the currently authenticated OpenProject user. Useful to verify the API key is valid.",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (extra) => {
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
        const data = await client.request("/users/me");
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
    "list-users",
    {
      title: "List Users",
      description:
        "List OpenProject users. Requires admin or manage_user permission.",
      inputSchema: {
        pageSize: z
          .number()
          .optional()
          .describe("Results per page (default: 20, max: 1000)"),
        offset: z
          .number()
          .optional()
          .describe("Page number (1-based, default: 1)"),
        filters: z
          .string()
          .optional()
          .describe(
            'JSON filter array, e.g. [{"status":{"operator":"=","values":["active"]}}]',
          ),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ pageSize, offset, filters }, extra) => {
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
        if (filters) params.filters = filters;

        const data = await client.request("/users", { params });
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
