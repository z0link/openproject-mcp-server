# Research: OpenProject MCP Server

## 1. Projektstand

Express HTTP Server mit Streamable HTTP Transport auf `localhost:5000/mcp`. Getestet und funktionsfaehig.

**25 Tools implementiert** in 7 Modulen:

| Modul | Tools | Datei |
|-------|-------|-------|
| Projects (2) | list-projects, get-project | `src/tools/projects.ts` |
| Work Packages (7) | list-work-packages, search-work-packages, get-work-package, create-work-package, update-work-package, delete-work-package, add-work-package-comment | `src/tools/work-packages.ts` |
| Users (2) | get-current-user, list-users | `src/tools/users.ts` |
| Schemas (3) | list-statuses, list-types, list-priorities | `src/tools/schemas.ts` |
| Versions (4) | list-versions, get-version, create-version, update-version | `src/tools/versions.ts` |
| Relations (3) | list-relations, create-relation, delete-relation | `src/tools/relations.ts` |
| Notifications (4) | list-notifications, get-notification, mark-notification-read, mark-all-notifications-read | `src/tools/notifications.ts` |

**HAL+JSON Vereinfachung**: `stripHal()` in `src/transform.ts` entfernt `_links`, `_type`, flattened `_embedded`, vereinfacht Formattable fields auf raw-String. Spart LLM-Tokens.

Auth per Bearer Token im HTTP Header, API Key wird nie am Server hinterlegt.
Claude Desktop Anbindung via `mcp-remote` Bridge mit `--allow-http`.
Claude Code Integration via `.mcp.json` mit `${OPENPROJECT_API_KEY}` Env-Var.

**Moeglich, aber nicht Ziel**: Time Entries, Project CRUD (create/update/delete) – kann bei Bedarf spaeter ergaenzt werden.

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

### 3.2 Server Setup (Streamable HTTP)

```typescript
#!/usr/bin/env node
import { randomUUID } from "node:crypto";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";

const server = new McpServer({ name: "openproject", version: "0.1.0" });
// Tools registrieren...

const app = express();
// Auth Middleware + Session Management + POST/GET/DELETE /mcp
app.listen(PORT);
```

**Kritisch**: `console.error()` fuer Logging, nicht `console.log()`.

### 3.3 Transport

**Streamable HTTP** (unser Ansatz):
- Server laeuft als HTTP-Service (Express)
- Claude Desktop verbindet sich per `mcp-remote` Bridge
- API Key kommt als `Authorization: Bearer <key>` Header
- MCP SDK liefert Key als `extra.authInfo.token` an Tool-Handler
- Session Management per `mcp-session-id` Header

**stdio** (Standard fuer CLI-basierte MCP Server):
- Client startet Server als Subprocess
- Server liest JSON-RPC von stdin, schreibt auf stdout
- Nicht unser Ansatz – wir wollen den Server als dauerhaften HTTP-Service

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

**Unser Ansatz** – HTTP Server + mcp-remote Bridge:

```json
{
  "mcpServers": {
    "openproject": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "http://localhost:5000/mcp",
        "--allow-http",
        "--header",
        "Authorization: Bearer DEIN_API_KEY"
      ]
    }
  }
}
```

- Server-seitig nur `OPENPROJECT_URL` + `PORT` als Env-Vars
- API Key kommt per HTTP Header vom Client, nie als Server-Env-Var
- Windows: `"command": "C:\\Program Files\\nodejs\\npx"` (voller Pfad, nicht .cmd/.ps1)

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

### API-Key per HTTP Header (nicht Env-Var)

Der MCP Server speichert **keinen** API Key. Der Key kommt per `Authorization: Bearer` HTTP Header vom Client (via mcp-remote). Der Server extrahiert ihn in der Auth Middleware und reicht ihn als `extra.authInfo.token` an die Tool-Handler weiter. Pro API Key wird ein `OpenProjectClient` gecached (`getClient(apiKey)` in `src/index.ts`).

Vorteil: API Key ist nie am Server konfiguriert, nie im LLM Context sichtbar, und mehrere User koennten denselben Server nutzen.

### HAL+JSON Vereinfachung (Variante B)

`stripHal()` in `src/transform.ts` verarbeitet alle API-Responses:
- `_links` komplett entfernen (spart viele Tokens, keine Navigation noetig)
- `_type` entfernen
- `_embedded` flatten (z.B. `project: { id, name }` statt `_embedded.project`)
- Formattable fields (`{ format, raw, html }`) auf nur `raw`-String reduzieren

### search vs list (Variante C – beides)

- `list-work-packages` mit raw `filters` Parameter fuer volle Flexibilitaet (beliebige OpenProject Filter-Syntax)
- `search-work-packages` mit benannten Parametern (query, assigneeId, statusId, versionId, typeId, projectId, includeClosed) fuer gaengige Suchen – baut intern die `filters` JSON-Array

### MCP Resources

Aktuell nur Tools. Resources (z.B. Statuses, Types, Priorities als Context) koennen spaeter ergaenzt werden, sind aber nicht Ziel.

### Tool-Granularitaet

Pro API-Ressource ein Tool-Modul mit CRUD-Operationen. Siehe Tool-Tabelle in Section 1 fuer die vollstaendige Uebersicht.
