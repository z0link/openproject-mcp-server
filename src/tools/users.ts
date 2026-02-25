import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getClient } from "../index.js";

export function registerUserTools(server: McpServer): void {
  server.registerTool(
    "get-current-user",
    {
      title: "Get Current User",
      description:
        "Get the currently authenticated OpenProject user. Useful to verify the API key is valid.",
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: true,
      },
    },
    async (extra) => {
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
        const data = await client.request("/users/me");
        return {
          content: [
            { type: "text" as const, text: JSON.stringify(data, null, 2) },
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
