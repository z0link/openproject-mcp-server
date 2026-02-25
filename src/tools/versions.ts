import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerVersionTools(server: McpServer): void {
  server.registerTool(
    "list-versions",
    {
      title: "List Versions",
      description:
        "List versions (milestones). Optionally filter by project.",
      inputSchema: {
        projectId: z
          .union([z.number(), z.string()])
          .optional()
          .describe("Project ID or identifier to filter versions"),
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
            'JSON filter array, e.g. [{"status":{"operator":"=","values":["open"]}}]',
          ),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ projectId, pageSize, offset, filters }, extra) => {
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

        const path = projectId
          ? `/projects/${String(projectId)}/versions`
          : "/versions";
        const data = await client.request(path, { params });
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
    "get-version",
    {
      title: "Get Version",
      description: "Get a single version (milestone) by ID.",
      inputSchema: {
        id: z.number().describe("Version ID"),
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
        const data = await client.request(`/versions/${id}`);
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
    "create-version",
    {
      title: "Create Version",
      description: "Create a new version (milestone) in a project.",
      inputSchema: {
        projectId: z
          .union([z.number(), z.string()])
          .describe("Project ID or identifier"),
        name: z.string().describe("Version name"),
        description: z
          .string()
          .optional()
          .describe("Version description (markdown)"),
        startDate: z
          .string()
          .optional()
          .describe("Start date (YYYY-MM-DD)"),
        endDate: z
          .string()
          .optional()
          .describe("End/due date (YYYY-MM-DD)"),
        status: z
          .enum(["open", "locked", "closed"])
          .optional()
          .describe("Version status (default: open)"),
        sharing: z
          .enum(["none", "descendants", "hierarchy", "tree", "system"])
          .optional()
          .describe("Sharing scope (default: none)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (
      { projectId, name, description, startDate, endDate, status, sharing },
      extra,
    ) => {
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
        const body: Record<string, unknown> = { name };
        if (description)
          body.description = { format: "markdown", raw: description };
        if (startDate) body.startDate = startDate;
        if (endDate) body.endDate = endDate;
        if (status) body.status = status;
        if (sharing) body.sharing = sharing;

        const _links: Record<string, unknown> = {
          definingProject: {
            href: `/api/v3/projects/${String(projectId)}`,
          },
        };
        body._links = _links;

        const data = await client.request("/versions", {
          method: "POST",
          body,
        });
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
    "update-version",
    {
      title: "Update Version",
      description:
        "Update an existing version. Fetches current lockVersion automatically.",
      inputSchema: {
        id: z.number().describe("Version ID"),
        name: z.string().optional().describe("New version name"),
        description: z
          .string()
          .optional()
          .describe("New description (markdown)"),
        startDate: z
          .string()
          .optional()
          .describe("Start date (YYYY-MM-DD)"),
        endDate: z
          .string()
          .optional()
          .describe("End/due date (YYYY-MM-DD)"),
        status: z
          .enum(["open", "locked", "closed"])
          .optional()
          .describe("Version status"),
        sharing: z
          .enum(["none", "descendants", "hierarchy", "tree", "system"])
          .optional()
          .describe("Sharing scope"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (
      { id, name, description, startDate, endDate, status, sharing },
      extra,
    ) => {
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

        // Fetch current version for lockVersion
        const current = await client.request<{ lockVersion: number }>(
          `/versions/${id}`,
        );

        const body: Record<string, unknown> = {
          lockVersion: current.lockVersion,
        };
        if (name) body.name = name;
        if (description)
          body.description = { format: "markdown", raw: description };
        if (startDate) body.startDate = startDate;
        if (endDate) body.endDate = endDate;
        if (status) body.status = status;
        if (sharing) body.sharing = sharing;

        const data = await client.request(`/versions/${id}`, {
          method: "PATCH",
          body,
        });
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
