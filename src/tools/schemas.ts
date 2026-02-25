import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerSchemaTools(server: McpServer): void {
  server.registerTool(
    "list-statuses",
    {
      title: "List Statuses",
      description:
        "List all available work package statuses (e.g. New, In Progress, Closed).",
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
        const data = await client.request("/statuses");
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
    "list-types",
    {
      title: "List Types",
      description:
        "List all available work package types (e.g. Task, Bug, Feature, Milestone).",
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
        const data = await client.request("/types");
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
    "list-priorities",
    {
      title: "List Priorities",
      description:
        "List all available work package priorities (e.g. Low, Normal, High, Immediate).",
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
        const data = await client.request("/priorities");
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
