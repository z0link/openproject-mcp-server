import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import {
  executeToolHandler,
  requireApiKey,
  DEFAULT_ANNOTATIONS,
  DESTRUCTIVE_ANNOTATIONS,
} from "./utils.js";

export function registerRelationTools(server: McpServer): void {
  server.registerTool(
    "list-relations",
    {
      title: "List Relations",
      description: "List relations for a work package.",
      inputSchema: z.object({
        workPackageId: z.number().describe("Work package ID"),
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ workPackageId }, extra) => {
      return executeToolHandler("list-relations", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request(
          `/work_packages/${workPackageId}/relations`,
        );
      });
    },
  );

  server.registerTool(
    "create-relation",
    {
      title: "Create Relation",
      description:
        "Create a relation between two work packages. Types: relates, duplicates, blocks, precedes, follows, includes, partof, requires.",
      inputSchema: z.object({
        fromId: z.number().describe("Source work package ID"),
        toId: z.number().describe("Target work package ID"),
        type: z
          .enum([
            "relates",
            "duplicates",
            "blocks",
            "precedes",
            "follows",
            "includes",
            "partof",
            "requires",
          ])
          .describe("Relation type"),
        description: z
          .string()
          .optional()
          .describe("Relation description"),
        lag: z
          .number()
          .optional()
          .describe("Lag in days (only for precedes/follows)"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async ({ fromId, toId, type, description, lag }, extra) => {
      return executeToolHandler("create-relation", async () => {
        const client = getClient(requireApiKey(extra));
        const body: Record<string, unknown> = {
          _links: {
            from: { href: `/api/v3/work_packages/${fromId}` },
            to: { href: `/api/v3/work_packages/${toId}` },
          },
          type,
        };
        if (description) body.description = description;
        if (lag !== undefined) body.lag = lag;

        return client.request(
          `/work_packages/${fromId}/relations`,
          { method: "POST", body },
        );
      });
    },
  );

  server.registerTool(
    "delete-relation",
    {
      title: "Delete Relation",
      description: "Delete a relation between work packages.",
      inputSchema: z.object({
        id: z.number().describe("Relation ID"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("delete-relation", async () => {
        const client = getClient(requireApiKey(extra));
        await client.request(`/relations/${id}`, { method: "DELETE" });
        return { success: true, message: `Relation ${id} deleted successfully.` };
      });
    },
  );
}
