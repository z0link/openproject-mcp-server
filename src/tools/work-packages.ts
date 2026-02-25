import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import { stripHal } from "../transform.js";

export function registerWorkPackageTools(server: McpServer): void {
  server.registerTool(
    "list-work-packages",
    {
      title: "List Work Packages",
      description:
        "List work packages with optional raw filters, sorting, and pagination. Use search-work-packages for common searches instead.",
      inputSchema: {
        projectId: z
          .union([z.number(), z.string()])
          .optional()
          .describe("Project ID or identifier to scope results"),
        pageSize: z
          .number()
          .optional()
          .describe("Results per page (default: 20, max: 1000)"),
        offset: z
          .number()
          .optional()
          .describe("Page number (1-based, default: 1)"),
        sortBy: z
          .string()
          .optional()
          .describe('Sort, e.g. [["updated_at","desc"]]'),
        filters: z
          .string()
          .optional()
          .describe(
            'JSON filter array, e.g. [{"status_id":{"operator":"o","values":[]}}]',
          ),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ projectId, pageSize, offset, sortBy, filters }, extra) => {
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
        if (sortBy) params.sortBy = sortBy;
        if (filters) params.filters = filters;

        const path = projectId
          ? `/projects/${String(projectId)}/work_packages`
          : "/work_packages";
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
    "search-work-packages",
    {
      title: "Search Work Packages",
      description:
        "Search work packages by common criteria. Builds OpenProject filters automatically. For advanced filtering use list-work-packages with raw filters.",
      inputSchema: {
        query: z
          .string()
          .optional()
          .describe("Search in subject and description"),
        projectId: z
          .union([z.number(), z.string()])
          .optional()
          .describe("Limit to a specific project (ID or identifier)"),
        assigneeId: z
          .union([z.number(), z.string()])
          .optional()
          .describe('Assigned user ID, or "me" for the current user'),
        statusId: z.number().optional().describe("Filter by status ID"),
        typeId: z.number().optional().describe("Filter by type ID"),
        versionId: z.number().optional().describe("Filter by version/milestone ID"),
        includeClosed: z
          .boolean()
          .optional()
          .describe("Include closed work packages (default: false)"),
        pageSize: z
          .number()
          .optional()
          .describe("Results per page (default: 20, max: 1000)"),
        offset: z
          .number()
          .optional()
          .describe("Page number (1-based, default: 1)"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (
      {
        query,
        projectId,
        assigneeId,
        statusId,
        typeId,
        versionId,
        includeClosed,
        pageSize,
        offset,
      },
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
        const filters: Array<Record<string, unknown>> = [];

        if (query) {
          filters.push({
            subjectOrDescription: { operator: "~", values: [query] },
          });
        }
        if (assigneeId) {
          filters.push({
            assigned_to_id: {
              operator: "=",
              values: [String(assigneeId)],
            },
          });
        }
        if (statusId) {
          filters.push({
            status_id: { operator: "=", values: [String(statusId)] },
          });
        } else if (!includeClosed) {
          filters.push({ status_id: { operator: "o", values: [] } });
        }
        if (typeId) {
          filters.push({
            type_id: { operator: "=", values: [String(typeId)] },
          });
        }
        if (versionId) {
          filters.push({
            version_id: { operator: "=", values: [String(versionId)] },
          });
        }

        const params: Record<string, string> = {};
        if (filters.length > 0) params.filters = JSON.stringify(filters);
        if (pageSize) params.pageSize = String(pageSize);
        if (offset) params.offset = String(offset);
        params.sortBy = '[["updated_at","desc"]]';

        const path = projectId
          ? `/projects/${String(projectId)}/work_packages`
          : "/work_packages";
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
    "get-work-package",
    {
      title: "Get Work Package",
      description: "Get a single work package by ID.",
      inputSchema: {
        id: z.number().describe("Work package ID"),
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
        const data = await client.request(`/work_packages/${id}`);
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
    "create-work-package",
    {
      title: "Create Work Package",
      description: "Create a new work package in a project.",
      inputSchema: {
        projectId: z
          .union([z.number(), z.string()])
          .describe("Project ID or identifier"),
        subject: z.string().describe("Work package title/subject"),
        description: z
          .string()
          .optional()
          .describe("Description (markdown)"),
        typeId: z.number().optional().describe("Type ID (e.g. Task, Bug, Feature)"),
        statusId: z.number().optional().describe("Status ID"),
        priorityId: z.number().optional().describe("Priority ID"),
        assigneeId: z.number().optional().describe("Assignee user ID"),
        startDate: z
          .string()
          .optional()
          .describe("Start date (YYYY-MM-DD)"),
        dueDate: z
          .string()
          .optional()
          .describe("Due date (YYYY-MM-DD)"),
        estimatedTime: z
          .string()
          .optional()
          .describe("Estimated time (ISO 8601 duration, e.g. PT2H for 2 hours)"),
        parentId: z.number().optional().describe("Parent work package ID"),
        versionId: z.number().optional().describe("Version/milestone ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (
      {
        projectId,
        subject,
        description,
        typeId,
        statusId,
        priorityId,
        assigneeId,
        startDate,
        dueDate,
        estimatedTime,
        parentId,
        versionId,
      },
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
        const body: Record<string, unknown> = { subject };
        if (description)
          body.description = { format: "markdown", raw: description };
        if (startDate) body.startDate = startDate;
        if (dueDate) body.dueDate = dueDate;
        if (estimatedTime) body.estimatedTime = estimatedTime;

        const _links: Record<string, { href: string }> = {};
        if (typeId) _links.type = { href: `/api/v3/types/${typeId}` };
        if (statusId) _links.status = { href: `/api/v3/statuses/${statusId}` };
        if (priorityId)
          _links.priority = { href: `/api/v3/priorities/${priorityId}` };
        if (assigneeId)
          _links.assignee = { href: `/api/v3/users/${assigneeId}` };
        if (parentId)
          _links.parent = { href: `/api/v3/work_packages/${parentId}` };
        if (versionId)
          _links.version = { href: `/api/v3/versions/${versionId}` };
        if (Object.keys(_links).length > 0) body._links = _links;

        const data = await client.request(
          `/projects/${String(projectId)}/work_packages`,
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
    "update-work-package",
    {
      title: "Update Work Package",
      description:
        "Update an existing work package. Fetches current lockVersion automatically.",
      inputSchema: {
        id: z.number().describe("Work package ID"),
        subject: z.string().optional().describe("New title/subject"),
        description: z
          .string()
          .optional()
          .describe("New description (markdown)"),
        typeId: z.number().optional().describe("New type ID"),
        statusId: z.number().optional().describe("New status ID"),
        priorityId: z.number().optional().describe("New priority ID"),
        assigneeId: z.number().optional().describe("New assignee user ID"),
        startDate: z
          .string()
          .optional()
          .describe("Start date (YYYY-MM-DD)"),
        dueDate: z
          .string()
          .optional()
          .describe("Due date (YYYY-MM-DD)"),
        estimatedTime: z
          .string()
          .optional()
          .describe("Estimated time (ISO 8601 duration)"),
        percentageDone: z
          .number()
          .optional()
          .describe("Completion percentage (0-100)"),
        versionId: z.number().optional().describe("Version/milestone ID"),
        parentId: z.number().optional().describe("Parent work package ID"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (
      {
        id,
        subject,
        description,
        typeId,
        statusId,
        priorityId,
        assigneeId,
        startDate,
        dueDate,
        estimatedTime,
        percentageDone,
        versionId,
        parentId,
      },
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

        // Fetch current work package for lockVersion
        const current = await client.request<{ lockVersion: number }>(
          `/work_packages/${id}`,
        );

        const body: Record<string, unknown> = {
          lockVersion: current.lockVersion,
        };
        if (subject) body.subject = subject;
        if (description)
          body.description = { format: "markdown", raw: description };
        if (startDate) body.startDate = startDate;
        if (dueDate) body.dueDate = dueDate;
        if (estimatedTime) body.estimatedTime = estimatedTime;
        if (percentageDone !== undefined)
          body.percentageDone = percentageDone;

        const _links: Record<string, { href: string }> = {};
        if (typeId) _links.type = { href: `/api/v3/types/${typeId}` };
        if (statusId) _links.status = { href: `/api/v3/statuses/${statusId}` };
        if (priorityId)
          _links.priority = { href: `/api/v3/priorities/${priorityId}` };
        if (assigneeId)
          _links.assignee = { href: `/api/v3/users/${assigneeId}` };
        if (versionId)
          _links.version = { href: `/api/v3/versions/${versionId}` };
        if (parentId)
          _links.parent = { href: `/api/v3/work_packages/${parentId}` };
        if (Object.keys(_links).length > 0) body._links = _links;

        const data = await client.request(`/work_packages/${id}`, {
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

  server.registerTool(
    "delete-work-package",
    {
      title: "Delete Work Package",
      description:
        "Delete a work package. This is irreversible.",
      inputSchema: {
        id: z.number().describe("Work package ID"),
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
        await client.request(`/work_packages/${id}`, { method: "DELETE" });
        return {
          content: [
            {
              type: "text" as const,
              text: `Work package ${id} deleted successfully.`,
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
    "add-work-package-comment",
    {
      title: "Add Comment to Work Package",
      description: "Add a comment to a work package's activity log.",
      inputSchema: {
        id: z.number().describe("Work package ID"),
        comment: z.string().describe("Comment text (markdown)"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async ({ id, comment }, extra) => {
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
        const body = {
          comment: { format: "markdown", raw: comment },
        };
        const data = await client.request(
          `/work_packages/${id}/activities`,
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
}
