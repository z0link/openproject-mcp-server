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

export function registerProjectTools(server: McpServer): void {
  server.registerTool(
    "list-projects",
    {
      title: "List Projects",
      description:
        "List all accessible OpenProject projects. Supports pagination and filtering.",
      inputSchema: PAGINATION_SCHEMA,
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ pageSize, offset, sortBy, filters }, extra) => {
      return executeToolHandler("list-projects", async () => {
        const client = getClient(requireApiKey(extra));
        const params = buildPaginationParams({ pageSize, offset, sortBy, filters });
        return client.request("/projects", { params });
      });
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
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("get-project", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request(`/projects/${String(id)}`);
      });
    },
  );
}
