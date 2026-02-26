# OpenProject MCP Server

MCP Server fuer die [OpenProject REST API v3](https://www.openproject.org/docs/api/). Laeuft als HTTP-Service und stellt OpenProject-Daten ueber das [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) bereit.

## Voraussetzungen

- [Node.js](https://nodejs.org/) >= 18
- [pnpm](https://pnpm.io/)
- Ein OpenProject API Key ([Account > Access Tokens > API](https://www.openproject.org/docs/getting-started/my-account/#access-tokens))

## Setup

```bash
# Repository klonen
git clone <repo-url>
cd openproject-mcp-server

# Dependencies installieren
pnpm install

# .env konfigurieren (nur die Instance URL, NICHT den API Key)
cp .env.example .env
# OPENPROJECT_URL in .env anpassen
```

## Server starten

```bash
# Development (mit tsx)
pnpm dev

# Oder: Production Build
pnpm build
pnpm start
```

Der Server laeuft auf `http://localhost:3000/mcp` (Port konfigurierbar via `PORT` in `.env`).

## Claude Desktop Konfiguration

Der API Key wird **nicht** auf dem Server hinterlegt, sondern von Claude Desktop per HTTP Header mitgeschickt. Dafuer wird [mcp-remote](https://github.com/geelen/mcp-remote) als Bridge zwischen Claude Desktop und dem HTTP-Server genutzt.

### Voraussetzung: Node.js auf dem Client-Rechner

Claude Desktop braucht `npx` (Teil von Node.js) um `mcp-remote` auszufuehren. Falls Node.js noch nicht auf dem Rechner installiert ist, auf dem Claude Desktop laeuft:

**Windows:**

1. [nodejs.org](https://nodejs.org/) oeffnen und die **LTS-Version** herunterladen
2. Den Installer ausfuehren (alle Defaults beibehalten)
3. Terminal (PowerShell oder CMD) **neu oeffnen** und pruefen:
   ```powershell
   node --version   # sollte v18+ oder v20+ zeigen
   npx --version    # sollte eine Versionsnummer zeigen
   ```

**macOS:**

```bash
# Via Homebrew
brew install node

# Oder: Installer von nodejs.org herunterladen
```

**Linux:**

```bash
# Via Package Manager (Ubuntu/Debian)
sudo apt install nodejs npm

# Oder: via nvm (empfohlen)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.0/install.sh | bash
nvm install --lts
```

### mcp-remote installieren

Nach der Node.js Installation `mcp-remote` global installieren:

```bash
npm install -g mcp-remote
```

### 1. Server starten

```bash
pnpm dev
```

### 2. Claude Desktop konfigurieren

Oeffne die Claude Desktop Config-Datei:

- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **Linux**: `~/.config/Claude/claude_desktop_config.json`

Fuege den MCP Server hinzu:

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

Ersetze `DEIN_OPENPROJECT_API_KEY` durch deinen persoenlichen OpenProject API Key.

> **Windows**: Als `command` muss der vollstaendige Pfad zum `npx` Binary angegeben werden – **nicht** `npx.cmd` oder `npx.ps1`, sondern explizit die Datei ohne Extension:
> ```
> "command": "C:\\Program Files\\nodejs\\npx"
> ```

> **Wie funktioniert das?** [mcp-remote](https://github.com/geelen/mcp-remote) ist eine Bridge: Claude Desktop startet es als stdio-Subprocess, und mcp-remote verbindet sich dann per HTTP mit dem MCP Server. So bleibt der API Key im Header und wird nie an das LLM weitergegeben.

### 3. Claude Desktop neu starten

Nach dem Speichern der Config Claude Desktop neu starten. Die OpenProject Tools sollten dann verfuegbar sein.

## Testen

### Schnelltest mit curl

```bash
curl -X POST http://localhost:5000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer DEIN_OPENPROJECT_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}},"id":1}'
```

Bei Erfolg kommt eine JSON-Response mit `serverInfo` zurueck. Der `Accept` Header mit beiden MIME-Types ist Pflicht fuer Streamable HTTP.

### Tools überprüfen

```bash
export OPENPROJECT_API_KEY=DEIN_OPENPROJECT_API_KEY

SESSION_ID=$(curl -s -D - -X POST http://localhost:5000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer $OPENPROJECT_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}},"id":1}' \
  | grep -i "mcp-session-id" | awk '{print $2}' | tr -d '\r')

echo "Session: $SESSION_ID"

curl -X POST http://localhost:5000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer $OPENPROJECT_API_KEY" \
  -H "mcp-session-id: $SESSION_ID" \
  -d '{"jsonrpc":"2.0","method":"tools/list","params":{},"id":2}'
```

Bei Erfolg kommt eine Liste der verfuegbaren Tools zurueck.

### MCP Inspector

Der [MCP Inspector](https://github.com/modelcontextprotocol/inspector) bietet eine interaktive Web-UI zum Testen:

```bash
npx @modelcontextprotocol/inspector
```

Dann im Inspector die Server URL `http://localhost:5000/mcp` eingeben und den API Key als `Authorization: Bearer <key>` Header setzen.

## Verfuegbare Tools

| Tool | Beschreibung |
|------|-------------|
| `list-projects` | Alle Projekte auflisten (mit Pagination und Filtern) |
| `get-project` | Einzelnes Projekt nach ID oder Identifier |
| `list-work-packages` | Work Packages auflisten (mit raw Filtern, Sortierung, Pagination) |
| `search-work-packages` | Work Packages suchen (nach Titel, Assignee, Status, Version, Typ) |
| `get-work-package` | Einzelnes Work Package nach ID |
| `create-work-package` | Work Package erstellen |
| `update-work-package` | Work Package aktualisieren (holt lockVersion automatisch) |
| `delete-work-package` | Work Package loeschen |
| `add-work-package-comment` | Kommentar zu Work Package hinzufuegen |
| `get-current-user` | Aktuell authentifizierten User anzeigen |
| `list-users` | Alle User auflisten (braucht Admin-Rechte) |
| `list-versions` | Versions/Milestones auflisten (optional pro Projekt) |
| `get-version` | Einzelne Version nach ID |
| `create-version` | Version erstellen |
| `update-version` | Version aktualisieren |
| `list-relations` | Relationen eines Work Packages auflisten |
| `create-relation` | Relation zwischen Work Packages erstellen |
| `delete-relation` | Relation loeschen |
| `list-statuses` | Alle Work-Package-Statuses |
| `list-types` | Alle Work-Package-Typen |
| `list-priorities` | Alle Prioritaeten |

## Development

```bash
pnpm dev          # Server starten (HTTP, Port 3000)
pnpm build        # TypeScript kompilieren
pnpm typecheck    # Type-Check ohne Output
pnpm lint         # ESLint
pnpm lint:fix     # ESLint mit Auto-Fix
```

### VSCode

Die `.vscode/launch.json` ist vorkonfiguriert. Einfach **F5** druecken um den Server im Debug-Modus zu starten.

## Architektur

- **Transport**: [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports#streamable-http) (nicht stdio)
- **Auth**: API Key per `Authorization: Bearer <key>` HTTP Header (nicht als Server-Env-Var)
- **Framework**: Express + MCP SDK `StreamableHTTPServerTransport`
- **OpenProject API**: Basic Auth mit `apikey:<key>` (base64)

## Links

- [MCP Specification](https://modelcontextprotocol.io/specification)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [OpenProject API v3 Docs](https://www.openproject.org/docs/api/)
- [mcp-remote](https://github.com/geelen/mcp-remote) – Bridge fuer Claude Desktop
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector) – Interaktives Test-Tool
