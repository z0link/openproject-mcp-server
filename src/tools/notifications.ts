import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import {
  executeToolHandler,
  requireApiKey,
  buildPaginationParams,
  DEFAULT_ANNOTATIONS,
  PAGINATION_SCHEMA,
  DESTRUCTIVE_ANNOTATIONS,
} from "./utils.js";

export function registerNotificationTools(server: McpServer): void {
  server.registerTool(
    "list-notifications",
    {
      title: "List Notifications",
      description:
        "List notifications for the current user. Returns unread notifications by default.",
      inputSchema: PAGINATION_SCHEMA.extend({
        filters: z
          .string()
          .optional()
          .describe(
            'JSON filter array, e.g. [{"readIAN":{"operator":"=","values":["f"]}}]',
          ),
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ pageSize, offset, filters }, extra) => {
      return executeToolHandler("list-notifications", async () => {
        const client = getClient(requireApiKey(extra));
        const params = buildPaginationParams({ pageSize, offset, filters });
        return client.request("/notifications", { params });
      });
    },
  );

  server.registerTool(
    "get-notification",
    {
      title: "Get Notification",
      description: "Get a single notification by ID.",
      inputSchema: z.object({
        id: z.number().describe("Notification ID"),
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("get-notification", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request(`/notifications/${id}`);
      });
    },
  );

  server.registerTool(
    "mark-notification-read",
    {
      title: "Mark Notification Read",
      description: "Mark a single notification as read.",
      inputSchema: z.object({
        id: z.number().describe("Notification ID"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("mark-notification-read", async () => {
        const client = getClient(requireApiKey(extra));
        await client.request(`/notifications/${id}/read_ian`, {
          method: "POST",
        });
        return { success: true, message: `Notification ${id} marked as read.` };
      });
    },
  );

  server.registerTool(
    "mark-all-notifications-read",
    {
      title: "Mark All Notifications Read",
      description: "Mark all notifications as read for the current user.",
      inputSchema: z.object({}),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async (_params, extra) => {
      return executeToolHandler("mark-all-notifications-read", async () => {
        const client = getClient(requireApiKey(extra));
        await client.request("/notifications/read_ian", { method: "POST" });
        return { success: true, message: "All notifications marked as read." };
      });
    },
  );
}
