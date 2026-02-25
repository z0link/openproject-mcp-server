import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getClient } from "../index.js";
import {
  DEFAULT_ANNOTATIONS,
  executeToolHandler,
  requireApiKey,
} from "./utils.js";

export function registerSchemaTools(server: McpServer): void {
  server.registerTool(
    "list-statuses",
    {
      title: "List Statuses",
      description:
        "List all available work package statuses (e.g. New, In Progress, Closed).",
      annotations: DEFAULT_ANNOTATIONS,
    },
    async (extra: unknown) => {
      return executeToolHandler("list-statuses", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request("/statuses");
      });
    },
  );

  server.registerTool(
    "list-types",
    {
      title: "List Types",
      description:
        "List all available work package types (e.g. Task, Bug, Feature, Milestone).",
      annotations: DEFAULT_ANNOTATIONS,
    },
    async (extra: unknown) => {
      return executeToolHandler("list-types", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request("/types");
      });
    },
  );

  server.registerTool(
    "list-priorities",
    {
      title: "List Priorities",
      description:
        "List all available work package priorities (e.g. Low, Normal, High, Immediate).",
      annotations: DEFAULT_ANNOTATIONS,
    },
    async (extra: unknown) => {
      return executeToolHandler("list-priorities", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request("/priorities");
      });
    },
  );
}
