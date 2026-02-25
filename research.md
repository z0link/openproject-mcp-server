# Research: OpenProject MCP Server

## 1. Projektstand

Frisches Git-Repo mit nur einer README. Kein Code, kein package.json, kein Build-Setup.

---

## 2. OpenProject REST API

### 2.1 Authentifizierung

OpenProject API Key Authentication nutzt HTTP Basic Auth:
- **Username**: Der Literal-String `apikey` (nicht der Login-Name)
- **Password**: Der API-Key-Token des Users
- Header: `Authorization: Basic <base64("apikey:<api_key>")>`

```bash
curl -u apikey:$API_KEY https://openproject.example.com/api/v3/users/me
```

Der API-Key wird pro User in der OpenProject-UI generiert (My Account > Access Tokens > API). Es existiert immer nur ein Key pro User.

### 2.2 Base URL

```
https://<instance>/api/v3/
```

- API-Version: **v3**
- OpenAPI-Spec verfuegbar unter `/api/v3/spec.json` bzw. `/api/v3/spec.yml`

### 2.3 HAL+JSON Format

OpenProject nutzt **HAL+JSON** (Hypertext Application Language) mit HATEOAS. Jede Response hat die Struktur:

```json
{
  "_type": "WorkPackage",
  "id": 42,
  "subject": "Feature X",
  "description": { "format": "markdown", "raw": "...", "html": "<p>...</p>" },
  "lockVersion": 5,
  "_links": {
    "self": { "href": "/api/v3/work_packages/42" },
    "project": { "href": "/api/v3/projects/1", "title": "My Project" },
    "update": { "href": "/api/v3/work_packages/42", "method": "PATCH" }
  },
  "_embedded": {
    "project": { "_type": "Project", "id": 1, "name": "My Project" }
  }
}
```

Wichtige Konzepte:
- **`_type`**: Identifiziert die Resource-Klasse
- **`_links`**: Referenzen auf verwandte Resources, Action-Links nur wenn User Berechtigung hat
- **`_embedded`**: Eingebettete vollstaendige Representations
- **Formattable fields** (z.B. `description`): Objekt mit `format`, `raw`, `html`
- **`lockVersion`**: Optimistic Concurrency Control bei Updates (Pflichtfeld bei PATCH)

### 2.4 Collections & Pagination

```json
{
  "_type": "Collection",
  "total": 150,
  "count": 20,
  "pageSize": 20,
  "offset": 1,
  "_embedded": { "elements": [...] },
  "_links": {
    "nextByOffset": { "href": "...?offset=2&pageSize=20" }
  }
}
```

Parameter:
- `offset` (1-basiert, default: 1)
- `pageSize` (default: 20, max: **1000**)

### 2.5 Filtering & Sorting

Filter als URL-encoded JSON im `filters` Query-Parameter:

```
?filters=[{"status_id":{"operator":"o","values":[]}},{"assigned_to_id":{"operator":"=","values":["me"]}}]
```

Mehrere Filter werden mit AND verknuepft. Wichtige Operatoren:
- `=` / `!` - Equals / Not equals
- `~` / `!~` - Contains / Not contains
- `o` / `c` - Open / Closed (fuer Status)
- `*` / `!*` - Exists / Not exists
- `**` - Substring-Suche ueber alle String-Felder

Sorting: `?sortBy=[["updated_at","desc"],["id","asc"]]`

### 2.6 Core API Endpoints

#### Work Packages (Kern-Resource)

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/work_packages` | Liste (mit Filtern) |
| POST | `/projects/{id}/work_packages` | Erstellen |
| GET | `/work_packages/{id}` | Einzeln lesen |
| PATCH | `/work_packages/{id}` | Update (braucht `lockVersion`) |
| DELETE | `/work_packages/{id}` | Loeschen |
| GET | `/work_packages/{id}/activities` | Aenderungshistorie |
| POST | `/work_packages/{id}/activities` | Kommentar hinzufuegen |
| GET | `/work_packages/{id}/attachments` | Attachments auflisten |
| GET | `/work_packages/{id}/relations` | Relationen |

Create/Update Body:
- **Skalare Properties** (root): `subject`, `description`, `startDate`, `dueDate`, `estimatedTime`, `percentageDone`
- **Linked Properties** (`_links`): `type`, `project`, `status`, `priority`, `assignee`, `responsible`, `version`, `category`, `parent`

#### Projects

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/projects` | Liste |
| POST | `/projects` | Erstellen |
| GET | `/projects/{id}` | Einzeln (ID oder Identifier) |
| PATCH | `/projects/{id}` | Update |
| DELETE | `/projects/{id}` | Loeschen |

#### Users

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/users/me` | Aktueller User |
| GET | `/users` | Liste (braucht Admin/manage_user) |
| GET | `/users/{id}` | Einzeln |

#### Weitere Read-Only Resources

| Resource | Endpoint | Properties |
|----------|----------|------------|
| Statuses | `/statuses` | `id`, `name`, `isClosed`, `isDefault`, `position` |
| Types | `/types` | `id`, `name`, `isMilestone`, `isDefault` |
| Priorities | `/priorities` | `id`, `name`, `isDefault`, `isActive`, `position` |

#### Time Entries

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/time_entries` | Liste |
| POST | `/time_entries` | Erstellen |
| GET | `/time_entries/{id}` | Einzeln |
| PATCH | `/time_entries/{id}` | Update |
| DELETE | `/time_entries/{id}` | Loeschen |

Properties: `comment`, `spentOn` (Datum), `hours`, `ongoing`
Linked: `project`, `workPackage`, `user`, `activity`

#### Versions/Milestones

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/versions` | Liste |
| POST | `/versions` | Erstellen |
| GET | `/versions/{id}` | Einzeln |
| PATCH | `/versions/{id}` | Update |
| DELETE | `/versions/{id}` | Loeschen |

Properties: `name`, `startDate`, `endDate`, `status` (open/locked/closed), `sharing`

#### Relations

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/relations` | Alle Relationen |
| POST | `/work_packages/{id}/relations` | Relation erstellen |
| PATCH | `/relations/{id}` | Update |
| DELETE | `/relations/{id}` | Loeschen |

Typen: `relates`, `duplicates`, `blocks`, `precedes`, `follows`, `includes`, `partof`, `requires`

#### Notifications

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/notifications` | Liste |
| GET | `/notifications/{id}` | Einzeln |
| POST | `/notifications/read_ian` | Alle als gelesen markieren |
| POST | `/notifications/{id}/read_ian` | Eine als gelesen markieren |

#### Activities/Journals

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/activities/{id}` | Einzelne Activity |
| PATCH | `/activities/{id}` | Kommentar bearbeiten |

#### Weitere Resources

- **Memberships**: CRUD unter `/memberships`
- **Groups**: CRUD unter `/groups`
- **Principals**: GET `/principals` (Users + Groups vereint)
- **Roles**: GET `/roles`
- **Queries**: CRUD unter `/queries` (gespeicherte Filter)
- **Attachments**: CRUD, Upload via `multipart/form-data`
- **Categories**: Read-only, pro Projekt
- **Custom Fields**: Dynamisch als `customField{N}` auf Resources

### 2.7 Error Responses

```json
{
  "_type": "Error",
  "errorIdentifier": "urn:openproject-org:api:v3:errors:NotFound",
  "message": "The requested resource could not be found."
}
```

Error Identifiers: `NotFound`, `Unauthorized`, `MissingPermission`, `PropertyConstraintViolation`, `InvalidRequestBody`

### 2.8 Constraints

- Kein dokumentiertes Rate Limit
- Max `pageSize`: 1000
- `lockVersion` Pflicht bei Updates
- CORS standardmaessig deaktiviert
- `notify=false` Query-Parameter moeglich um E-Mail-Benachrichtigungen zu unterdruecken

---

## 3. MCP TypeScript SDK

### 3.1 Package

```bash
npm install @modelcontextprotocol/sdk zod@3
npm install -D @types/node typescript tsx
```

- `zod@3` als Peer-Dependency (nicht zod v4, Kompatibilitaetsprobleme)
- Aktuelle stabile Version: ~1.25.x

**Deep Imports** (keine Barrel Exports):
```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
```

Die `.js` Extensions sind Pflicht (ESM mit `"module": "Node16"`).

### 3.2 Server Setup

```typescript
#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const server = new McpServer({
  name: "openproject",
  version: "1.0.0",
});

// Tools registrieren...

const transport = new StdioServerTransport();
await server.connect(transport);
```

**Kritisch**: Niemals `console.log()` verwenden - schreibt auf stdout und korrumpiert den JSON-RPC Stream. Nur `console.error()` fuer Logging.

### 3.3 Transport

**stdio** ist Standard fuer CLI-basierte MCP Server:
- Client startet Server als Subprocess
- Server liest JSON-RPC von stdin, schreibt auf stdout
- stderr fuer Logging
- Alle relevanten Clients (Claude Desktop, Claude Code, Cursor) nutzen stdio

### 3.4 Tool-Registrierung

```typescript
server.registerTool(
  "list-projects",
  {
    title: "List Projects",
    description: "List all accessible projects",
    inputSchema: {
      pageSize: z.number().optional().describe("Number of results per page"),
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: true,
    },
  },
  async ({ pageSize }, ctx) => {
    try {
      const data = await apiRequest("/projects");
      return {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: `Error: ${error.message}` }],
      };
    }
  },
);
```

Input Schema: Zod-Schemas als Object-Shorthand oder `z.object(...)`. Werden intern zu JSON Schema konvertiert.

**Annotations**:
- `readOnlyHint`: Tool aendert keinen State
- `destructiveHint`: Tool kann destruktive Operationen ausfuehren
- `openWorldHint`: Tool interagiert mit externen Systemen

### 3.5 Error Handling

Zwei Ebenen:
1. **Protocol Errors**: JSON-RPC Errors (SDK handled automatisch)
2. **Tool Execution Errors**: `isError: true` im Return-Objekt - signalisiert dem LLM dass der Tool-Call fehlgeschlagen ist

### 3.6 Konfiguration

Standard-Pattern: **Environment Variables**, uebergeben vom MCP Client:

```json
{
  "mcpServers": {
    "openproject": {
      "command": "node",
      "args": ["build/index.js"],
      "env": {
        "OPENPROJECT_URL": "https://instance.openproject.com",
        "OPENPROJECT_API_KEY": "user-api-key"
      }
    }
  }
}
```

Alle existierenden OpenProject MCP Server nutzen `OPENPROJECT_URL` und `OPENPROJECT_API_KEY`.

### 3.7 Build Setup

**tsconfig.json**:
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
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

**package.json** Essentials:
- `"type": "module"` (Pflicht fuer ESM)
- Build: plain `tsc` (Standard im MCP-Oekosystem)
- Dev: `tsx` fuer direkte TypeScript-Ausfuehrung

---

## 4. Existierende OpenProject MCP Server

| Repo | Sprache | Tools | Besonderheiten |
|------|---------|-------|----------------|
| AndyEverything/openproject-mcp-server | Python | 27 | Umfangreichste Implementierung |
| firsthalfhero/openproject-mcp-server | Python | ~10 | FastMCP, Docker, SSE |
| jessebautista/mcp-openproject | TypeScript | 10 | Express + Netlify, SDK-basiert |
| widjis/mcp-openproject | TypeScript | Umfangreich | Projects, WP, Time, Users |

**Erkenntnisse**:
- Alle nutzen `OPENPROJECT_URL` + `OPENPROJECT_API_KEY` als Env-Vars
- Tool-Namenskonvention: `list-projects`, `create-work-package`, etc.
- Alle handhaben Pagination fuer List-Operationen
- `lockVersion`-Tracking fuer Work-Package-Updates ist essentiell

---

## 5. Design-Entscheidungen

### API-Key als Proxy-Pattern

Der MCP Server speichert **keinen** API Key. Der Key wird vom User konfiguriert und per Env-Var an den Server-Prozess uebergeben. Jede Instanz des Servers laeuft im Kontext genau eines Users. Das ist das Standard-Pattern im MCP-Oekosystem und passt perfekt zu unserer Anforderung.

### Tool-Granularitaet

Basierend auf den existierenden Implementierungen und der API-Struktur ergibt sich eine natuerliche Gruppierung:

1. **Projects**: list, get, create, update, delete
2. **Work Packages**: list, get, create, update, delete, add-comment
3. **Users**: me, list, get
4. **Time Entries**: list, create, update, delete
5. **Statuses/Types/Priorities**: list (read-only Lookups)
6. **Versions**: list, get, create, update
7. **Relations**: list, create, delete
8. **Notifications**: list, mark-read
9. **Activities**: list (fuer WP), get
