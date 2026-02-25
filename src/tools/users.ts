import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import {
  DEFAULT_ANNOTATIONS,
  PAGINATION_SCHEMA,
  buildPaginationParams,
  executeToolHandler,
  requireApiKey,
} from "./utils.js";

export function registerUserTools(server: McpServer): void {
  server.registerTool(
    "get-current-user",
    {
      title: "Get Current User",
      description:
        "Get the currently authenticated OpenProject user. Useful to verify the API key is valid.",
      annotations: DEFAULT_ANNOTATIONS,
    },
    async (extra: unknown) => {
      return executeToolHandler("get-current-user", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request("/users/me");
      });
    },
  );

  server.registerTool(
    "list-users",
    {
      title: "List Users",
      description:
        "List OpenProject users. Requires admin or manage_user permission.",
      inputSchema: z.object({
        ...PAGINATION_SCHEMA.shape,
        filters: z
          .string()
          .optional()
          .describe(
            'JSON filter array, e.g. [{"status":{"operator":"=","values":["active"]}}]',
          ),
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ pageSize, offset, filters }, extra) => {
      return executeToolHandler("list-users", async () => {
        const client = getClient(requireApiKey(extra));
        const params = buildPaginationParams({ pageSize, offset, filters });
        return client.request("/users", { params });
      });
    },
  );
}
