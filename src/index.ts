#!/usr/bin/env node

import { randomUUID } from "node:crypto";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { OpenProjectClient } from "./openproject-client.js";
import { registerProjectTools } from "./tools/projects.js";
import { registerUserTools } from "./tools/users.js";
import { registerSchemaTools } from "./tools/schemas.js";
import { registerWorkPackageTools } from "./tools/work-packages.js";
import { registerVersionTools } from "./tools/versions.js";
import { registerRelationTools } from "./tools/relations.js";
import { registerNotificationTools } from "./tools/notifications.js";

// --- Config ---
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Required: ${name} environment variable`);
    process.exit(1);
  }
  return value;
}

const OPENPROJECT_URL = requireEnv("OPENPROJECT_URL");
const PORT = parseInt(process.env.PORT ?? "3000", 10);

// --- Client Factory (cached per API key) ---
const clients = new Map<string, OpenProjectClient>();

export function getClient(apiKey: string): OpenProjectClient {
  let client = clients.get(apiKey);
  if (!client) {
    client = new OpenProjectClient({ baseUrl: OPENPROJECT_URL, apiKey });
    clients.set(apiKey, client);
  }
  return client;
}

// --- MCP Server Factory ---
function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "openproject",
    version: "0.1.0",
  });

  registerProjectTools(server);
  registerUserTools(server);
  registerSchemaTools(server);
  registerWorkPackageTools(server);
  registerVersionTools(server);
  registerRelationTools(server);
  registerNotificationTools(server);

  return server;
}

// --- Express App ---
const app = express();
app.use(express.json());

// Auth Middleware: extract Bearer token → req.auth
app.use("/mcp", (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const authInfo: AuthInfo = {
      token: authHeader.slice(7),
      clientId: "mcp-client",
      scopes: [],
    };
    (req as express.Request & { auth?: AuthInfo }).auth = authInfo;
  }
  next();
});

// Session management
const transports = new Map<string, StreamableHTTPServerTransport>();

// POST /mcp – JSON-RPC messages (initialize, tool calls, etc.)
app.post("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  let transport: StreamableHTTPServerTransport;

  const existing = sessionId ? transports.get(sessionId) : undefined;

  if (sessionId && existing) {
    transport = existing;
  } else if (!sessionId) {
    // New session – create transport + server
    transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (sid) => {
        transports.set(sid, transport);
        console.error(`Session initialized: ${sid}`);
      },
    });

    transport.onclose = () => {
      const sid = transport.sessionId;
      if (sid) {
        transports.delete(sid);
        console.error(`Session closed: ${sid}`);
      }
    };

    const server = createMcpServer();
    await server.connect(transport);
  } else {
    res.status(400).json({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Invalid or expired session ID" },
      id: null,
    });
    return;
  }

  await transport.handleRequest(
    req as unknown as import("node:http").IncomingMessage & { auth?: AuthInfo },
    res as unknown as import("node:http").ServerResponse,
    req.body,
  );
});

// GET /mcp – SSE stream for server-to-client notifications
app.get("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  const getTransport = sessionId ? transports.get(sessionId) : undefined;
  if (!getTransport) {
    res.status(400).json({ error: "Invalid or missing session ID" });
    return;
  }

  await getTransport.handleRequest(
    req as unknown as import("node:http").IncomingMessage & { auth?: AuthInfo },
    res as unknown as import("node:http").ServerResponse,
  );
});

// DELETE /mcp – close session
app.delete("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  const deleteTransport = sessionId ? transports.get(sessionId) : undefined;
  if (!deleteTransport) {
    res.status(400).json({ error: "Invalid or missing session ID" });
    return;
  }

  const transport = deleteTransport;
  await transport.handleRequest(
    req as unknown as import("node:http").IncomingMessage & { auth?: AuthInfo },
    res as unknown as import("node:http").ServerResponse,
  );
});

app.listen(PORT, () => {
  console.error(
    `OpenProject MCP Server running on http://localhost:${PORT}/mcp`,
  );
});
