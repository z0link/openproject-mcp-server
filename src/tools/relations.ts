import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerRelationTools(server: McpServer): void {
  server.registerTool(
    "list-relations",
    {
      title: "List Relations",
      description: "List relations for a work package.",
      inputSchema: {
        workPackageId: z.number().describe("Work package ID"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ workPackageId }, extra) => {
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
        const data = await client.request(
          `/work_packages/${workPackageId}/relations`,
        );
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
    "create-relation",
    {
      title: "Create Relation",
      description:
        "Create a relation between two work packages. Types: relates, duplicates, blocks, precedes, follows, includes, partof, requires.",
      inputSchema: {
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
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ fromId, toId, type, description, lag }, extra) => {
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
        const body: Record<string, unknown> = {
          _links: {
            from: { href: `/api/v3/work_packages/${fromId}` },
            to: { href: `/api/v3/work_packages/${toId}` },
          },
          type,
        };
        if (description) body.description = description;
        if (lag !== undefined) body.lag = lag;

        const data = await client.request(
          `/work_packages/${fromId}/relations`,
          { method: "POST", body },
        );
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
    "delete-relation",
    {
      title: "Delete Relation",
      description: "Delete a relation between work packages.",
      inputSchema: {
        id: z.number().describe("Relation ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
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
        await client.request(`/relations/${id}`, { method: "DELETE" });
        return {
          content: [
            {
              type: "text" as const,
              text: `Relation ${id} deleted successfully.`,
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
