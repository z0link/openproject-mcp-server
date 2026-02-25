# Plan: OpenProject MCP Server – Initiales Projektsetup

## Uebersicht

TypeScript MCP Server der als Proxy fuer die OpenProject REST API v3 fungiert. Authentifizierung via API Key, der per Environment Variable vom MCP Client uebergeben wird. Transport: stdio.

---

## Phase 1: Projekt-Scaffolding

### 1.1 Package-Initialisierung

**Datei: `package.json`**

```json
{
  "name": "openproject-mcp-server",
  "version": "0.1.0",
  "description": "MCP Server for OpenProject – proxies the OpenProject REST API v3",
  "type": "module",
  "main": "build/index.js",
  "bin": {
    "openproject-mcp-server": "./build/index.js"
  },
  "scripts": {
    "build": "tsc",
    "start": "node build/index.js",
    "dev": "tsx src/index.ts",
    "watch": "tsc --watch",
    "lint": "eslint src/",
    "typecheck": "tsc --noEmit"
  },
  "files": ["build"],
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.25.0",
    "zod": "^3.23.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "tsx": "^4.7.0",
    "typescript": "^5.7.0"
  }
}
```

### 1.2 TypeScript-Konfiguration

**Datei: `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "./build",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "build"]
}
```

### 1.3 Git-Konfiguration

**Datei: `.gitignore`**

```
node_modules/
build/
.env
*.tsbuildinfo
```

### 1.4 Environment Template

**Datei: `.env.example`**

```bash
OPENPROJECT_URL=https://your-instance.openproject.com
OPENPROJECT_API_KEY=your-api-key-here
```

---

## Phase 2: Projektstruktur

```
src/
  index.ts                  # Entry point: Server erstellen, Tools registrieren, Transport starten
  openproject-client.ts     # HTTP Client fuer OpenProject API v3
  types.ts                  # TypeScript-Typen fuer API Responses
  tools/
    projects.ts             # Project-Tools: list, get, create, update, delete
    work-packages.ts        # Work-Package-Tools: list, get, create, update, delete, add-comment
    users.ts                # User-Tools: me, list
    time-entries.ts         # Time-Entry-Tools: list, create, update, delete
    schemas.ts              # Lookup-Tools: statuses, types, priorities
    versions.ts             # Version-Tools: list, get, create, update
    notifications.ts        # Notification-Tools: list, mark-read
```

---

## Phase 3: OpenProject API Client

**Datei: `src/openproject-client.ts`**

Zentraler HTTP Client der alle API-Aufrufe kapselt. Verantwortlich fuer:
- Base URL + Auth Header Management
- HAL+JSON Response Parsing
- Pagination Handling
- Error Mapping

```typescript
// src/openproject-client.ts

export interface OpenProjectClientConfig {
  baseUrl: string;   // z.B. "https://instance.openproject.com"
  apiKey: string;
}

export interface CollectionResponse<T> {
  _type: "Collection";
  total: number;
  count: number;
  pageSize: number;
  offset: number;
  _embedded: { elements: T[] };
}

export interface OpenProjectError {
  _type: "Error";
  errorIdentifier: string;
  message: string;
}

export class OpenProjectClient {
  private baseUrl: string;
  private authHeader: string;

  constructor(config: OpenProjectClientConfig) {
    // Trailing Slash entfernen
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    // Basic Auth: "apikey:<key>" base64-encoded
    this.authHeader = `Basic ${Buffer.from(`apikey:${config.apiKey}`).toString("base64")}`;
  }

  async request<T>(
    path: string,
    options: {
      method?: string;
      body?: unknown;
      params?: Record<string, string>;
    } = {},
  ): Promise<T> {
    const url = new URL(`/api/v3${path}`, this.baseUrl);
    if (options.params) {
      for (const [key, value] of Object.entries(options.params)) {
        url.searchParams.set(key, value);
      }
    }

    const response = await fetch(url.toString(), {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: this.authHeader,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      const message = (error as OpenProjectError)?.message ?? response.statusText;
      throw new Error(`OpenProject API ${response.status}: ${message}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }
}
```

---

## Phase 4: Entry Point

**Datei: `src/index.ts`**

HTTP Server mit Streamable HTTP Transport. API Key kommt per `Authorization: Bearer` Header.

```typescript
#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { OpenProjectClient } from "./openproject-client.js";
// ... Tool-Imports

const OPENPROJECT_URL = process.env.OPENPROJECT_URL;
if (!OPENPROJECT_URL) {
  console.error("Required: OPENPROJECT_URL environment variable");
  process.exit(1);
}
const PORT = parseInt(process.env.PORT ?? "3000", 10);

// Client Factory – cached per API Key
const clients = new Map<string, OpenProjectClient>();
export function getClient(apiKey: string): OpenProjectClient {
  let client = clients.get(apiKey);
  if (!client) {
    client = new OpenProjectClient({ baseUrl: OPENPROJECT_URL, apiKey });
    clients.set(apiKey, client);
  }
  return client;
}

// MCP Server Factory – neuer Server pro Session
function createMcpServer(): McpServer {
  const server = new McpServer({ name: "openproject", version: "0.1.0" });
  registerProjectTools(server);
  // ... weitere Tools
  return server;
}

// Express App mit Auth Middleware + StreamableHTTP Transport
// Siehe src/index.ts fuer vollstaendige Implementierung
```

---

## Phase 5: Tool-Implementierung

Jedes Tool-Modul exportiert eine `register*Tools(server: McpServer)` Funktion. API Key kommt aus `extra.authInfo.token`. Muster:

### 5.1 Beispiel: Project-Tools

**Datei: `src/tools/projects.ts`**

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getClient } from "../index.js";

export function registerProjectTools(server: McpServer): void {

  server.registerTool(
    "list-projects",
    {
      title: "List Projects",
      description: "List all accessible OpenProject projects. Supports pagination and filtering.",
      inputSchema: {
        pageSize: z.number().optional().describe("Results per page (default: 20, max: 1000)"),
        offset: z.number().optional().describe("Page number (1-based, default: 1)"),
        sortBy: z.string().optional().describe('Sort, e.g. [["name","asc"]]'),
        filters: z.string().optional().describe('JSON filter array, e.g. [{"active":{"operator":"=","values":["t"]}}]'),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ pageSize, offset, sortBy, filters }, extra) => {
      try {
        const apiKey = extra.authInfo?.token;
        if (!apiKey) {
          return { isError: true, content: [{ type: "text", text: "Error: No API key. Send Authorization: Bearer <key> header." }] };
        }
        const client = getClient(apiKey);
        const params: Record<string, string> = {};
        if (pageSize) params.pageSize = String(pageSize);
        if (offset) params.offset = String(offset);
        if (sortBy) params.sortBy = sortBy;
        if (filters) params.filters = filters;

        const data = await client.request("/projects", { params });
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: ${(error as Error).message}` }],
        };
      }
    },
  );

  server.registerTool(
    "get-project",
    {
      title: "Get Project",
      description: "Get a single project by ID or identifier string.",
      inputSchema: {
        id: z.union([z.number(), z.string()]).describe("Project ID (number) or identifier (string)"),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ id }, extra) => {
      try {
        const apiKey = extra.authInfo?.token;
        if (!apiKey) {
          return { isError: true, content: [{ type: "text", text: "Error: No API key." }] };
        }
        const client = getClient(apiKey);
        const data = await client.request(`/projects/${id}`);
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: ${(error as Error).message}` }],
        };
      }
    },
  );

  server.registerTool(
    "create-project",
    {
      title: "Create Project",
      description: "Create a new project in OpenProject.",
      inputSchema: {
        name: z.string().describe("Project name"),
        identifier: z.string().optional().describe("URL-safe identifier (auto-generated if omitted)"),
        description: z.string().optional().describe("Project description (markdown)"),
        public: z.boolean().optional().describe("Whether the project is public"),
        parentId: z.number().optional().describe("Parent project ID for sub-projects"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, identifier, description, public: isPublic, parentId }, extra) => {
      try {
        const apiKey = extra.authInfo?.token;
        if (!apiKey) {
          return { isError: true, content: [{ type: "text", text: "Error: No API key." }] };
        }
        const client = getClient(apiKey);
        const body: Record<string, unknown> = { name };
        if (identifier) body.identifier = identifier;
        if (description) body.description = { format: "markdown", raw: description };
        if (isPublic !== undefined) body.public = isPublic;

        const _links: Record<string, unknown> = {};
        if (parentId) _links.parent = { href: `/api/v3/projects/${parentId}` };
        if (Object.keys(_links).length > 0) body._links = _links;

        const data = await client.request("/projects", { method: "POST", body });
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: ${(error as Error).message}` }],
        };
      }
    },
  );

  server.registerTool(
    "update-project",
    {
      title: "Update Project",
      description: "Update an existing project. Fetches current lockVersion automatically.",
      inputSchema: {
        id: z.union([z.number(), z.string()]).describe("Project ID or identifier"),
        name: z.string().optional().describe("New project name"),
        description: z.string().optional().describe("New description (markdown)"),
        public: z.boolean().optional().describe("Whether the project is public"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ id, name, description, public: isPublic }, extra) => {
      try {
        const apiKey = extra.authInfo?.token;
        if (!apiKey) {
          return { isError: true, content: [{ type: "text", text: "Error: No API key." }] };
        }
        const client = getClient(apiKey);
        const body: Record<string, unknown> = {};
        if (name) body.name = name;
        if (description) body.description = { format: "markdown", raw: description };
        if (isPublic !== undefined) body.public = isPublic;

        const data = await client.request(`/projects/${id}`, { method: "PATCH", body });
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: ${(error as Error).message}` }],
        };
      }
    },
  );

  server.registerTool(
    "delete-project",
    {
      title: "Delete Project",
      description: "Delete a project. This is irreversible and deletes all contained work packages.",
      inputSchema: {
        id: z.union([z.number(), z.string()]).describe("Project ID or identifier"),
      },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ id }) => {
      try {
        await client.request(`/projects/${id}`, { method: "DELETE" });
        return { content: [{ type: "text", text: `Project ${id} deleted successfully.` }] };
      } catch (error) {
        return {
          isError: true,
          content: [{ type: "text", text: `Error: ${(error as Error).message}` }],
        };
      }
    },
  );
}
```

### 5.2 Work-Package-Tools (Geplant)

**Datei: `src/tools/work-packages.ts`**

Tools:
- `list-work-packages` – Mit Filtern, Sortierung, Pagination. Optionaler `projectId` Parameter.
- `get-work-package` – Einzelnes WP nach ID
- `create-work-package` – Erstellen in Projekt. Input: `projectId`, `subject`, `description?`, `typeId?`, `statusId?`, `priorityId?`, `assigneeId?`, `startDate?`, `dueDate?`, `estimatedTime?`, `parentId?`
- `update-work-package` – Update. Holt automatisch `lockVersion`. Input: `id` + optionale Felder
- `delete-work-package` – Loeschen
- `add-work-package-comment` – Kommentar zu WP. Input: `id`, `comment`

Besonderheiten:
- Create/Update nutzen `_links` fuer Type, Status, Priority, Assignee, Parent
- Update muss `lockVersion` mitsenden (wird per GET vorher geholt)
- `description` wird als `{ format: "markdown", raw: "..." }` gesendet

### 5.3 User-Tools (Geplant)

**Datei: `src/tools/users.ts`**

Tools:
- `get-current-user` – `/users/me`, kein Input
- `list-users` – Mit Pagination und optionalem Name-Filter

### 5.4 Schema-Lookup-Tools (Geplant)

**Datei: `src/tools/schemas.ts`**

Tools:
- `list-statuses` – Alle Statuses
- `list-types` – Alle Typen
- `list-priorities` – Alle Prioritaeten

Alle read-only, keine Input-Parameter noetig (optional Pagination).

### 5.5 Time-Entry-Tools (Geplant)

**Datei: `src/tools/time-entries.ts`**

Tools:
- `list-time-entries` – Mit Filtern (projectId, workPackageId, userId, spentOn)
- `create-time-entry` – Input: `workPackageId`, `hours`, `spentOn`, `comment?`, `activityId?`
- `update-time-entry` – Input: `id` + optionale Felder
- `delete-time-entry` – Input: `id`

### 5.6 Version-Tools (Geplant)

**Datei: `src/tools/versions.ts`**

Tools:
- `list-versions` – Mit optionalem Projekt-Filter
- `get-version` – Einzeln nach ID
- `create-version` – Input: `projectId`, `name`, `startDate?`, `endDate?`, `status?`, `sharing?`
- `update-version` – Input: `id` + optionale Felder

### 5.7 Notification-Tools (Geplant)

**Datei: `src/tools/notifications.ts`**

Tools:
- `list-notifications` – Mit Filtern (readIAN, reason, project)
- `mark-notification-read` – Input: `id`
- `mark-all-notifications-read` – Kein Input

---

## Phase 6: Reihenfolge der Implementierung

1. **Scaffolding**: package.json, tsconfig.json, .gitignore, .env.example
2. **Core**: `openproject-client.ts`, `types.ts`, `index.ts`
3. **Erste Tools** (MVP): `projects.ts`, `work-packages.ts`, `users.ts`, `schemas.ts`
4. **Build & Smoke-Test**: `npm run build`, manueller Test mit Claude Desktop
5. **Weitere Tools**: `time-entries.ts`, `versions.ts`, `notifications.ts`
6. **Polish**: Error Messages, README mit Setup-Anleitung

---

## Offene Fragen / Entscheidungen

- Sollen die HAL+JSON Responses vor der Rueckgabe an den LLM vereinfacht werden (z.B. `_links` und `_embedded` flattening)? Oder raw zurueckgeben?
- Brauchen wir Resource-Definitionen (MCP Resources) zusaetzlich zu Tools, oder reichen Tools?
- Soll es einen `search-work-packages` Tool geben der die Filter-Syntax abstrahiert, oder reicht `list-work-packages` mit raw Filtern?
