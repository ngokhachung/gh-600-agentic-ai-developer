---
title: "Lab 10 — Build a Simple MCP Server with TypeScript"
type: lab
week: 3
lab_number: 10
skill_cluster: "Tool Use & MCP"
difficulty: "Hard"
effort_minutes: "90-120"
tags:
  - "#lab"
  - "#week-03"
  - "#mcp"
  - "#typescript"
  - "#custom-mcp"
  - "#build"
prev: "[[Lab-09-MCP-Registry-Policy]]"
next: "[[Lab-11-GitHub-Actions-Agent-Trigger]]"
theory_ref: "[[Week-03-MCP-Deep-Dive]]"
---

# LAB 10 — BUILD A SIMPLE MCP SERVER WITH TYPESCRIPT

> **Lab objective:** Build your first custom MCP server with TypeScript, expose 3 tools (echo, calculator, get-time), test with the MCP Inspector, and connect it to VS Code Copilot.

**Effort:** 90–120 minutes
**Week:** 3
**Skill:** Tool Use & MCP — Build a custom MCP server

---

## 1. Prerequisites

- [ ] Node.js 18+ installed
- [ ] VS Code with MCP setup (Labs 07–09)
- [ ] Basic TypeScript familiarity (not required; the lab explains)

---

## 2. Step 1: Project setup

### 2.1. Create the project folder

```bash
cd ~
mkdir my-first-mcp-server
cd my-first-mcp-server
```

### 2.2. Initialize the npm project

```bash
npm init -y
```

### 2.3. Install dependencies

```bash
# Official MCP SDK
npm install @modelcontextprotocol/sdk

# TypeScript & tooling
npm install -D typescript @types/node tsx
```

### 2.4. Initialize TypeScript

```bash
npx tsc --init
```

Edit `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "esModuleInterop": true,
    "strict": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### 2.5. Update `package.json`

```json
{
  "name": "my-first-mcp-server",
  "version": "0.1.0",
  "type": "module",
  "bin": {
    "my-mcp": "./dist/index.js"
  },
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "tsx src/index.ts",
    "inspect": "npx @modelcontextprotocol/inspector node dist/index.js"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.0.0"
  }
}
```

---

## 3. Step 2: Create the MCP server source

### 3.1. Create `src/index.ts`

```typescript
#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// 1. Initialize the server
const server = new Server(
  {
    name: "my-first-mcp",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// 2. Define tools
const tools = [
  {
    name: "echo",
    description: "Echoes back the input message",
    inputSchema: {
      type: "object",
      properties: {
        message: {
          type: "string",
          description: "Message to echo",
        },
      },
      required: ["message"],
    },
  },
  {
    name: "calculator",
    description: "Performs basic arithmetic: add, subtract, multiply, divide",
    inputSchema: {
      type: "object",
      properties: {
        operation: {
          type: "string",
          enum: ["add", "subtract", "multiply", "divide"],
          description: "Arithmetic operation",
        },
        a: {
          type: "number",
          description: "First operand",
        },
        b: {
          type: "number",
          description: "Second operand",
        },
      },
      required: ["operation", "a", "b"],
    },
  },
  {
    name: "get_current_time",
    description: "Returns current time in ISO 8601 format with timezone",
    inputSchema: {
      type: "object",
      properties: {
        timezone: {
          type: "string",
          description: "Optional timezone (e.g., 'UTC', 'Asia/Ho_Chi_Minh'). Default: server timezone.",
        },
      },
    },
  },
];

// 3. Handler: list tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools,
}));

// 4. Handler: call tool
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "echo": {
      const message = (args as any).message;
      return {
        content: [
          {
            type: "text",
            text: `Echo: ${message}`,
          },
        ],
      };
    }

    case "calculator": {
      const { operation, a, b } = args as any;
      let result: number;
      
      switch (operation) {
        case "add":
          result = a + b;
          break;
        case "subtract":
          result = a - b;
          break;
        case "multiply":
          result = a * b;
          break;
        case "divide":
          if (b === 0) {
            return {
              content: [{ type: "text", text: "Error: Division by zero" }],
              isError: true,
            };
          }
          result = a / b;
          break;
        default:
          return {
            content: [{ type: "text", text: `Unknown operation: ${operation}` }],
            isError: true,
          };
      }
      
      return {
        content: [
          {
            type: "text",
            text: `Result: ${a} ${operation} ${b} = ${result}`,
          },
        ],
      };
    }

    case "get_current_time": {
      const tz = (args as any)?.timezone;
      const now = new Date();
      let timeStr: string;
      
      try {
        if (tz) {
          timeStr = now.toLocaleString("en-US", { timeZone: tz });
          timeStr = `${timeStr} (${tz})`;
        } else {
          timeStr = now.toISOString();
        }
      } catch (e) {
        return {
          content: [{ type: "text", text: `Invalid timezone: ${tz}` }],
          isError: true,
        };
      }
      
      return {
        content: [
          {
            type: "text",
            text: `Current time: ${timeStr}`,
          },
        ],
      };
    }

    default:
      return {
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
        isError: true,
      };
  }
});

// 5. Start the server with STDIO transport
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
```

### 3.2. Build

```bash
npm run build
```

Output: a `dist/` folder containing `index.js`.

### 3.3. Make executable (Linux/macOS)

```bash
chmod +x dist/index.js
```

---

## 4. Step 3: Test with the MCP Inspector

### 4.1. What is the MCP Inspector?

The official tool for testing an MCP server, with a Postman-like UI.

### 4.2. Run the inspector

```bash
npm run inspect
```

Or:
```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

Inspector opens at http://localhost:5173 (or another port if displayed).

### 4.3. Test tools in the UI

1. Click "Connect" in the inspector
2. Tab "Tools" → list of 3 tools
3. Click "echo" → input `{"message": "Hello MCP"}` → Call → result: "Echo: Hello MCP"
4. Click "calculator" → input `{"operation": "multiply", "a": 7, "b": 6}` → Call → result: 42
5. Click "get_current_time" → input `{"timezone": "Asia/Ho_Chi_Minh"}` → Call → HCMC current time

### 4.4. Test edge cases

- Calculator: divide 10/0 → error response (isError: true)
- get_current_time: invalid timezone → error

---

## 5. Step 4: Connect to VS Code Copilot

### 5.1. Update `.vscode/mcp.json` in the project repo

In the `gh600-lab-test` repo:

```json
{
  "servers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    },
    "my-first-mcp": {
      "type": "stdio",
      "command": "node",
      "args": [
        "/absolute/path/to/my-first-mcp-server/dist/index.js"
      ]
    }
  }
}
```

> ⚠️ Use an **absolute path**, not a relative path.

### 5.2. Reload VS Code

`Ctrl+Shift+P` → "Developer: Reload Window"

### 5.3. Verify

"MCP: List Servers" → `my-first-mcp` should be Running.

### 5.4. Test in Copilot Chat

```
Use my-first-mcp.calculator to compute 123 * 456.
```

Expected: The agent invokes the tool and returns `56088`.

```
Use my-first-mcp.get_current_time with timezone Asia/Ho_Chi_Minh.
```

Expected: Current Vietnam time.

---

## 6. Step 5: Add robust error handling

### 6.1. Update calculator to validate

```typescript
case "calculator": {
  const { operation, a, b } = args as any;
  
  // Validate types
  if (typeof a !== "number" || typeof b !== "number") {
    return {
      content: [{ type: "text", text: "Error: Both a and b must be numbers" }],
      isError: true,
    };
  }
  
  // Validate finite
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return {
      content: [{ type: "text", text: "Error: Numbers must be finite" }],
      isError: true,
    };
  }
  
  // ... existing logic
}
```

### 6.2. Rebuild & test

```bash
npm run build
```

Test with invalid input (string instead of number) → expect an error response.

---

## 7. Step 6: Logging for debugging

### 7.1. Add logging

```typescript
function logTool(name: string, args: any) {
  // Use console.error because stdout is reserved for the MCP protocol
  console.error(`[MCP] Tool called: ${name}`, JSON.stringify(args));
}

// In the handler:
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  logTool(name, args);
  
  // ... existing logic
});
```

> ⚠️ A STDIO MCP server **must NOT log to stdout** — stdout is the protocol channel. Use `console.error` (stderr).

### 7.2. Check logs

In VS Code: "MCP: Show Server Logs" → select `my-first-mcp` → view the log for each tool call.

---

## 8. Step 7: Add a new tool — read_file (filesystem)

### 8.1. Add the tool

```typescript
import { readFileSync } from "fs";
import { resolve } from "path";

// Add to the tools array:
{
  name: "read_local_file",
  description: "Reads content of a local file (read-only, no write)",
  inputSchema: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Absolute path to file",
      },
    },
    required: ["path"],
  },
},

// Add to the handler switch:
case "read_local_file": {
  const { path } = args as any;
  
  // Security: only allow reading from specific directories
  const allowedRoots = ["/tmp", "/home/" + process.env.USER + "/safe-zone"];
  const absolutePath = resolve(path);
  const allowed = allowedRoots.some(r => absolutePath.startsWith(r));
  
  if (!allowed) {
    return {
      content: [{ type: "text", text: `Access denied: ${absolutePath} not in allowed roots` }],
      isError: true,
    };
  }
  
  try {
    const content = readFileSync(absolutePath, "utf-8");
    return {
      content: [{ type: "text", text: content }],
    };
  } catch (e: any) {
    return {
      content: [{ type: "text", text: `Read error: ${e.message}` }],
      isError: true,
    };
  }
}
```

### 8.2. Build & test

```bash
mkdir -p ~/safe-zone
echo "Hello from safe zone" > ~/safe-zone/test.txt
npm run build
```

In Copilot Chat:
```
Use my-first-mcp.read_local_file with path /home/<user>/safe-zone/test.txt
```

Expected: Content returned.

Test with a path outside allowed:
```
read_local_file path /etc/passwd
```

Expected: Access denied (because /etc is not in allowedRoots).

---

## 9. Step 8: Package and publish (preview)

### 9.1. Publish to npm

```bash
# Login to npm
npm login

# Publish (use a scoped name to avoid conflicts)
# Update package.json: "name": "@yourusername/my-first-mcp"
npm publish --access public
```

### 9.2. Install via npx

After publishing, others use:

```json
{
  "servers": {
    "my-first-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["@yourusername/my-first-mcp"]
    }
  }
}
```

---

## 10. Validation Checklist

- [ ] Project set up with TypeScript + MCP SDK
- [ ] 3 tools (echo, calculator, get_current_time) implemented
- [ ] Build succeeds and `dist/index.js` exists
- [ ] MCP Inspector connects and tests all 3 tools
- [ ] Edge cases handled (divide by zero, invalid timezone)
- [ ] Connected to VS Code Copilot via `.vscode/mcp.json`
- [ ] Agent invokes tools successfully via Copilot Chat
- [ ] Logging via `console.error` (not stdout)
- [ ] Fourth tool (`read_local_file`) includes security check
- [ ] Understand how to publish via npm/npx (no need to do it for real)

---

## 11. Troubleshooting

### Build error: Cannot find module '@modelcontextprotocol/sdk'

```bash
rm -rf node_modules package-lock.json
npm install
```

### MCP Inspector does not connect

- Port conflict — change port: `npx @modelcontextprotocol/inspector --port 6000 node dist/index.js`
- Server crashed — check `console.error` output

### VS Code does not see the server

- The path in `.vscode/mcp.json` must be an **absolute path**
- File `dist/index.js` must have a shebang `#!/usr/bin/env node`
- Reload VS Code

### Tools do not appear in the tools list

- Verify the `ListToolsRequestSchema` handler returns the correct schema
- Verify tool names do not collide

### Server crashed silently

- Add try-catch in main
- Log errors with `console.error`
- Check "MCP: Show Server Logs"

---

## 12. Reflection questions

1. Why must a STDIO MCP server not log to stdout?
2. Security: read_local_file has `allowedRoots` — why is it critical?
3. Schema validation: input has the wrong type → should it be handled at the MCP server or the agent?
4. Local vs remote MCP — pros/cons for production?
5. When do you build your own MCP server vs use built-in ones (github, playwright)?

---

## 13. Bonus: Ideas for custom MCP servers

After this lab, you can build an MCP server for:

- **Internal CRM:** search customer, get contact
- **Internal docs (Confluence):** semantic search of private knowledge
- **Custom CI/CD system (not GitHub Actions):** trigger build, get status
- **Database query (read-only):** safe query interface
- **Cloud provider (AWS/Azure):** specific operations bypassing the full SDK
- **Slack/Teams:** post message with template

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** Why must a STDIO MCP server never log to stdout?
**A:** stdout is the MCP protocol channel. Any non-protocol output on stdout corrupts the JSON-RPC stream. Use `console.error` (stderr) instead.

#flashcard
**Q:** What transport does a local MCP server use vs a remote one?
**A:** Local: `stdio` (command + args). Remote: `http` (URL).


## 14. Resources

- [MCP SDK TypeScript](https://github.com/modelcontextprotocol/typescript-sdk)
- [MCP Protocol Spec](https://modelcontextprotocol.io/specification)
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector)
- [Example MCP servers](https://github.com/modelcontextprotocol/servers)
- [MCP Tutorial — Build your first server](https://modelcontextprotocol.io/quickstart/server)

---

**Next:** Week 4, Lab 11 — Create a GitHub Actions workflow that invokes the agent from a PR.

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-09-MCP-Registry-Policy|← Lab 09 MCP Registry Policy]] |
| → Next lab | [[Lab-11-GitHub-Actions-Agent-Trigger|Lab 11 GitHub Actions Agent Trigger →]] |
| 📖 Theory | [[Week-03-MCP-Deep-Dive]] |
| 🏠 Index | [[_INDEX]] |
