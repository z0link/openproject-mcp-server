# CLAUDE.md – OpenProject MCP Server

## Projekt

TypeScript MCP Server der als Proxy fuer die OpenProject REST API v3 fungiert.
Der API Key kommt vom User per HTTP `Authorization: Bearer` Header, wird nie am Server hinterlegt.
Der Server laeuft als HTTP-Service (Streamable HTTP Transport), nicht als stdio-Subprocess.

## Arbeitsweise: Annotation Cycle

1. **Research** – Codebase lesen, Erkenntnisse in `research.md` dokumentieren
2. **Plan** – Implementierungsplan in `plan.md` schreiben, mit Code-Snippets und Dateipfaden
3. **Annotate** – User reviewt die Markdown-Dateien und fuegt inline Kommentare ein (`// kommentar`). Claude liest die Kommentare, arbeitet sie ein, und passt Plan/Research an. Zyklus wiederholt sich bis Plan stimmt.
4. **Implement** – Erst wenn der Plan freigegeben ist, wird implementiert.

Kreative Arbeit passiert in den Annotation-Zyklen. Sobald der Plan stimmt, soll die Umsetzung geradlinig durchlaufen.

### Dokumentation & TODOs

- **`research.md`** und **`plan.md`** werden im Git gehalten und reflektieren aktuelle Vorhaben, Pläne und offene Fragen.
- **Langfristige Erkenntnisse** (Architektur-Entscheidungen, Konventionen, stabile Patterns) werden aus research/plan in die **`CLAUDE.md`** übertragen.
- **TODOs** werden in `plan.md` geführt – dort stehen sowohl die Implementierungsschritte als auch offene Punkte.

### Umsetzungsregeln

Bei jeder Planung und Implementierung einer Phase gilt:

1. **`research.md` ist die Architektur-Referenz** – vor der Umsetzung lesen und Entscheidungen beachten
2. **`plan.md` definiert die Schritte** – die dort beschriebene Reihenfolge und Struktur einhalten
3. **Nach der Umsetzung Code prüfen** auf: Sinnhaftigkeit, Coding Style, Linting (`pnpm lint`), Build (`pnpm build`), Funktionalität, DRY-Prinzipien

## Architektur-Entscheidungen

- **Streamable HTTP Transport**: Der Server laeuft als HTTP-Service (Express) und nutzt den MCP SDK `StreamableHTTPServerTransport`. Claude Desktop verbindet sich ueber `mcp-remote` Bridge. Kein stdio.
- **Per-Request Auth**: API Key kommt als `Authorization: Bearer <key>` HTTP Header. Wird vom MCP SDK als `extra.authInfo.token` an Tool-Handler durchgereicht. Kein API Key in Env-Vars oder .env.
- **Client Factory**: `getClient(apiKey)` erzeugt/cached `OpenProjectClient` Instanzen pro API Key. Ermoeglicht Multi-User-Betrieb.
- **HAL+JSON Vereinfachung**: `stripHal()` in `src/transform.ts` entfernt `_links`, `_type`, flattened `_embedded`, vereinfacht Formattable fields (`{ format, raw, html }` → nur `raw`). Spart LLM-Tokens.
- **search vs list**: `search-work-packages` mit benannten Parametern fuer gaengige Suchen, `list-work-packages` mit raw `filters` fuer volle Flexibilitaet.

## Tech Stack

- **Runtime**: Node.js (ES2022)
- **Language**: TypeScript 5.x, strict mode
- **MCP SDK**: `@modelcontextprotocol/sdk` (^1.25.0)
- **Schema Validation**: `zod` v3
- **HTTP**: `express` v5
- **Transport**: Streamable HTTP (MCP SDK `StreamableHTTPServerTransport`)
- **Build**: `tsc` (kein Bundler)
- **Linting**: ESLint v9 Flat Config mit `typescript-eslint` strictTypeChecked
- **Package Manager**: pnpm
- **Dev**: `tsx` fuer direktes Ausfuehren ohne Build

## Projektstruktur

```
src/
  index.ts                  # Entry point: Express HTTP Server + MCP Transport
  openproject-client.ts     # HTTP Client fuer OpenProject API v3
  transform.ts              # HAL+JSON Response-Vereinfachung (stripHal)
  types.ts                  # TypeScript-Typen
  tools/
    projects.ts             # list-projects, get-project
    work-packages.ts        # list/search/get/create/update/delete + add-comment
    users.ts                # get-current-user, list-users
    schemas.ts              # list-statuses, list-types, list-priorities
    versions.ts             # list/get/create/update-version
    relations.ts            # list/create/delete-relation
    notifications.ts        # list/get/mark-read/mark-all-read
```

## Konventionen

### Code Style
- ESM (`"type": "module"` in package.json)
- Imports mit `.js` Extension (Pflicht fuer Node16 module resolution)
- `console.error()` fuer Logging, **niemals** `console.log()` (stdout ist fuer Clients reserviert)
- Error Handling: try/catch in jedem Tool-Handler, `isError: true` bei Fehlern zurueckgeben

### Tool-Registrierung
- Jedes Tool-Modul exportiert eine `register*Tools(server: McpServer)` Funktion (kein `client` Parameter)
- Tool-Handler nutzen `extra.authInfo?.token` fuer den API Key und `getClient(apiKey)` fuer den Client
- Tool-Namen: kebab-case (z.B. `list-projects`, `create-work-package`)
- Input Schemas: Zod, mit `.describe()` fuer jeden Parameter
- Annotations setzen: `readOnlyHint`, `destructiveHint`, `openWorldHint`

### OpenProject API Patterns
- Auth: Basic Auth mit `apikey:<key>` base64-encoded
- Base Path: `/api/v3/`
- HAL+JSON Responses mit `_type`, `_links`, `_embedded`
- `lockVersion` Pflicht bei PATCH-Requests
- Pagination: `offset` (1-basiert) + `pageSize` (max 1000)
- Filter: JSON-Array als String im `filters` Query-Parameter
- Description-Felder: `{ format: "markdown", raw: "..." }`
- Linked Properties (type, status, etc.) via `_links` im Request-Body

### Konfiguration
- `OPENPROJECT_URL` – Base URL der OpenProject-Instanz (Environment Variable, in `.env`)
- `PORT` – HTTP Port (default: 3000, Environment Variable)
- `OPENPROJECT_API_KEY` – wird **nicht** als Env-Var gesetzt, sondern per HTTP `Authorization: Bearer` Header vom Client gesendet

## Commands

```bash
pnpm build         # TypeScript kompilieren
pnpm dev           # HTTP Server starten mit tsx (Development)
pnpm start         # Kompilierten Server starten
pnpm watch         # TypeScript Watch Mode
pnpm typecheck     # Type-Check ohne Output
pnpm lint          # ESLint ausfuehren
pnpm lint:fix      # ESLint mit Auto-Fix
```

## MCP Client Konfiguration

### Claude Desktop

Server muss separat laufen (`pnpm dev` oder VSCode F5). Claude Desktop verbindet sich ueber `mcp-remote`:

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
        "Authorization: Bearer DEIN_OPENPROJECT_API_KEY"
      ]
    }
  }
}
```

Windows: `"command": "C:\\Program Files\\nodejs\\npx"` (voller Pfad, nicht .cmd/.ps1).

### Claude Code

`.mcp.json` im Projekt-Root mit `${OPENPROJECT_API_KEY}` Env-Var-Referenz. Key in `.claude/settings.local.json` unter `env` setzen.
