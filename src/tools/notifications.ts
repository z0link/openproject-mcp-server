import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerNotificationTools(server: McpServer): void {
  server.registerTool(
    "list-notifications",
    {
      title: "List Notifications",
      description:
        "List notifications for the current user. Returns unread notifications by default.",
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
            'JSON filter array, e.g. [{"readIAN":{"operator":"=","values":["f"]}}]',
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

        const data = await client.request("/notifications", { params });
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(stripHal(data), null, 2),
            },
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
    "get-notification",
    {
      title: "Get Notification",
      description: "Get a single notification by ID.",
      inputSchema: {
        id: z.number().describe("Notification ID"),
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
        const data = await client.request(`/notifications/${id}`);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(stripHal(data), null, 2),
            },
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
    "mark-notification-read",
    {
      title: "Mark Notification Read",
      description: "Mark a single notification as read.",
      inputSchema: {
        id: z.number().describe("Notification ID"),
      },
      annotations: {
        readOnlyHint: false,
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
        await client.request(`/notifications/${id}/read_ian`, {
          method: "POST",
        });
        return {
          content: [
            {
              type: "text" as const,
              text: `Notification ${id} marked as read.`,
            },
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
    "mark-all-notifications-read",
    {
      title: "Mark All Notifications Read",
      description: "Mark all notifications as read for the current user.",
      inputSchema: {},
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (_params, extra) => {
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
        await client.request("/notifications/read_ian", { method: "POST" });
        return {
          content: [
            {
              type: "text" as const,
              text: "All notifications marked as read.",
            },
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
