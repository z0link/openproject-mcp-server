import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";
import {
  DEFAULT_ANNOTATIONS,
  DESTRUCTIVE_ANNOTATIONS,
  PAGINATION_SCHEMA,
  buildFormattable,
  buildHalLinks,
  buildPaginationParams,
  executeToolHandler,
  fetchLockVersion,
  requireApiKey,
} from "./utils.js";

export function registerWorkPackageTools(server: McpServer): void {
  server.registerTool(
    "list-work-packages",
    {
      title: "List Work Packages",
      description:
        "List work packages with optional raw filters, sorting, and pagination. Use search-work-packages for common searches instead.",
      inputSchema: z.object({
        projectId: z
          .union([z.number(), z.string()])
          .optional()
          .describe("Project ID or identifier to scope results"),
        ...PAGINATION_SCHEMA.shape,
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ projectId, pageSize, offset, sortBy, filters }, extra) => {
      return executeToolHandler("list-work-packages", async () => {
        const client = getClient(requireApiKey(extra));
        const params = buildPaginationParams({ pageSize, offset, sortBy, filters });
        const path = projectId
          ? `/projects/${String(projectId)}/work_packages`
          : "/work_packages";
        return client.request(path, { params });
      });
    },
  );

  server.registerTool(
    "search-work-packages",
    {
      title: "Search Work Packages",
      description:
        "Search work packages by common criteria. Builds OpenProject filters automatically. For advanced filtering use list-work-packages with raw filters.",
      inputSchema: z.object({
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
      }),
      annotations: DEFAULT_ANNOTATIONS,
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
      return executeToolHandler("search-work-packages", async () => {
        const client = getClient(requireApiKey(extra));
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

        const params = buildPaginationParams({ pageSize, offset });
        if (filters.length > 0) params.filters = JSON.stringify(filters);
        params.sortBy = '[["updated_at","desc"]]';

        const path = projectId
          ? `/projects/${String(projectId)}/work_packages`
          : "/work_packages";
        return client.request(path, { params });
      });
    },
  );

  server.registerTool(
    "get-work-package",
    {
      title: "Get Work Package",
      description: "Get a single work package by ID.",
      inputSchema: z.object({
        id: z.number().describe("Work package ID"),
      }),
      annotations: DEFAULT_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("get-work-package", async () => {
        const client = getClient(requireApiKey(extra));
        return client.request(`/work_packages/${id}`);
      });
    },
  );

  server.registerTool(
    "create-work-package",
    {
      title: "Create Work Package",
      description: "Create a new work package in a project.",
      inputSchema: z.object({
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
          .describe("Start date (YYYY-MM-DD)")
          .refine(
            (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
            "Must be YYYY-MM-DD format",
          ),
        dueDate: z
          .string()
          .optional()
          .describe("Due date (YYYY-MM-DD)")
          .refine(
            (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
            "Must be YYYY-MM-DD format",
          ),
        estimatedTime: z
          .string()
          .optional()
          .describe("Estimated time (ISO 8601 duration, e.g. PT2H for 2 hours)")
          .refine(
            (val) => !val || /^PT(\d+H)?(\d+M)?(\d+S)?$/.test(val),
            "Must be ISO 8601 duration like PT2H",
          ),
        parentId: z.number().optional().describe("Parent work package ID"),
        versionId: z.number().optional().describe("Version/milestone ID"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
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
      return executeToolHandler("create-work-package", async () => {
        const client = getClient(requireApiKey(extra));
        const body: Record<string, unknown> = { subject };

        if (description) body.description = buildFormattable(description);
        if (startDate) body.startDate = startDate;
        if (dueDate) body.dueDate = dueDate;
        if (estimatedTime) body.estimatedTime = estimatedTime;

        const links = buildHalLinks({
          typeId,
          statusId,
          priorityId,
          assigneeId,
          parentId,
          versionId,
        });
        if (links) body._links = links;

        return client.request(
          `/projects/${String(projectId)}/work_packages`,
          { method: "POST", body },
        );
      });
    },
  );

  server.registerTool(
    "update-work-package",
    {
      title: "Update Work Package",
      description:
        "Update an existing work package. Fetches current lockVersion automatically.",
      inputSchema: z.object({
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
          .describe("Start date (YYYY-MM-DD)")
          .refine(
            (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
            "Must be YYYY-MM-DD format",
          ),
        dueDate: z
          .string()
          .optional()
          .describe("Due date (YYYY-MM-DD)")
          .refine(
            (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
            "Must be YYYY-MM-DD format",
          ),
        estimatedTime: z
          .string()
          .optional()
          .describe("Estimated time (ISO 8601 duration)")
          .refine(
            (val) => !val || /^PT(\d+H)?(\d+M)?(\d+S)?$/.test(val),
            "Must be ISO 8601 duration like PT2H",
          ),
        percentageDone: z
          .number()
          .optional()
          .describe("Completion percentage (0-100)")
          .refine(
            (val) => val === undefined || (val >= 0 && val <= 100),
            "Must be 0-100",
          ),
        versionId: z.number().optional().describe("Version/milestone ID"),
        parentId: z.number().optional().describe("Parent work package ID"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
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
      return executeToolHandler("update-work-package", async () => {
        const client = getClient(requireApiKey(extra));
        const lockVersion = await fetchLockVersion(client, `/work_packages/${id}`);

        const body: Record<string, unknown> = { lockVersion };
        if (subject !== undefined) body.subject = subject;
        if (description !== undefined)
          body.description = buildFormattable(description);
        if (startDate !== undefined) body.startDate = startDate;
        if (dueDate !== undefined) body.dueDate = dueDate;
        if (estimatedTime !== undefined) body.estimatedTime = estimatedTime;
        if (percentageDone !== undefined) body.percentageDone = percentageDone;

        const links = buildHalLinks({
          typeId,
          statusId,
          priorityId,
          assigneeId,
          parentId,
          versionId,
        });
        if (links) body._links = links;

        return client.request(`/work_packages/${id}`, {
          method: "PATCH",
          body,
        });
      });
    },
  );

  server.registerTool(
    "delete-work-package",
    {
      title: "Delete Work Package",
      description: "Delete a work package. This is irreversible.",
      inputSchema: z.object({
        id: z.number().describe("Work package ID"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async ({ id }, extra) => {
      return executeToolHandler("delete-work-package", async () => {
        const client = getClient(requireApiKey(extra));
        await client.request(`/work_packages/${id}`, { method: "DELETE" });
        return { success: true, message: `Work package ${id} deleted` };
      });
    },
  );

  server.registerTool(
    "add-work-package-comment",
    {
      title: "Add Work Package Comment",
      description: "Add a comment to a work package's activity log.",
      inputSchema: z.object({
        id: z.number().describe("Work package ID"),
        comment: z.string().describe("Comment text (markdown)"),
      }),
      annotations: DESTRUCTIVE_ANNOTATIONS,
    },
    async ({ id, comment }, extra) => {
      return executeToolHandler("add-work-package-comment", async () => {
        const client = getClient(requireApiKey(extra));
        const body = {
          comment: buildFormattable(comment),
        };
        return client.request(`/work_packages/${id}/activities`, {
          method: "POST",
          body,
        });
      });
    },
  );
}
