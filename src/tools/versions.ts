import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import {
  executeToolHandler,
  requireApiKey,
  buildPaginationParams,
  buildFormattable,
  fetchLockVersion,
  DEFAULT_ANNOTATIONS,
  PAGINATION_SCHEMA,
  DESTRUCTIVE_ANNOTATIONS,
} from "./utils.js";

export function registerVersionTools(server: McpServer): void {
  server.registerTool(
    "list-versions",
    {
      title: "List Versions",
      description:
        "List versions (milestones). Optionally filter by project.",
      inputSchema: z.object({
        projectId: z
          .union([z.number(), z.string()])
          .optional()
          .describe("Project ID or identifier to filter versions"),
        ...PAGINATION_SCHEMA.shape,
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ projectId, pageSize, offset, filters }, extra) => {
      return executeToolHandler("list-versions", async () => {
        const client = getClient(requireApiKey(extra));
        const params = buildPaginationParams({ pageSize, offset, filters });
        const path = projectId
          ? `/projects/${String(projectId)}/versions`
          : "/versions";
        return client.request(path, { params });
      });
    },
  );

  server.registerTool(
    "get-version",
    {
      title: "Get Version",
      description: "Get a single version (milestone) by ID.",
      inputSchema: z.object({
        id: z.number().describe("Version ID"),
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("get-version", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request(`/versions/${id}`);
      });
    },
  );

  server.registerTool(
    "create-version",
    {
      title: "Create Version",
      description: "Create a new version (milestone) in a project.",
      inputSchema: z.object({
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
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async (
      { projectId, name, description, startDate, endDate, status, sharing },
      extra,
    ) => {
      return executeToolHandler("create-version", async () => {
        const client = getClient(requireApiKey(extra));
        const body: Record<string, unknown> = { name };
        if (description) body.description = buildFormattable(description);
        if (startDate) body.startDate = startDate;
        if (endDate) body.endDate = endDate;
        if (status) body.status = status;
        if (sharing) body.sharing = sharing;

        body._links = {
          definingProject: {
            href: `/api/v3/projects/${String(projectId)}`,
          },
        };

        return client.request("/versions", {
          method: "POST",
          body,
        });
      });
    },
  );

  server.registerTool(
    "update-version",
    {
      title: "Update Version",
      description:
        "Update an existing version. Fetches current lockVersion automatically.",
      inputSchema: z.object({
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
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async (
      { id, name, description, startDate, endDate, status, sharing },
      extra,
    ) => {
      return executeToolHandler("update-version", async () => {
        const client = getClient(requireApiKey(extra));
        const lockVersion = await fetchLockVersion(client, `/versions/${id}`);

        const body: Record<string, unknown> = { lockVersion };
        if (name) body.name = name;
        if (description) body.description = buildFormattable(description);
        if (startDate) body.startDate = startDate;
        if (endDate) body.endDate = endDate;
        if (status) body.status = status;
        if (sharing) body.sharing = sharing;

        return client.request(`/versions/${id}`, {
          method: "PATCH",
          body,
        });
      });
    },
  );
}
