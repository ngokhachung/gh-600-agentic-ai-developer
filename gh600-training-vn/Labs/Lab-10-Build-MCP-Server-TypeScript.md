# LAB 10 — BUILD MCP SERVER ĐƠN GIẢN VỚI TYPESCRIPT

> **Mục tiêu lab:** Tự xây dựng custom MCP server đầu tiên với TypeScript, expose 3 tools (echo, calculator, get-time), test với MCP Inspector, và connect vào VS Code Copilot.

**Thời lượng:** 90–120 phút
**Tuần:** 3
**Skill:** Tool Use & MCP — Build custom MCP server

---

## 1. Prerequisites

- [ ] Node.js 18+ đã cài
- [ ] VS Code với MCP setup (Labs 07–09)
- [ ] Quen TypeScript cơ bản (không bắt buộc, lab giải thích)

---

## 2. Bước 1: Setup project

### 2.1. Tạo folder project

```bash
cd ~
mkdir my-first-mcp-server
cd my-first-mcp-server
```

### 2.2. Init npm project

```bash
npm init -y
```

### 2.3. Cài dependencies

```bash
# MCP SDK chính thức
npm install @modelcontextprotocol/sdk

# TypeScript & tooling
npm install -D typescript @types/node tsx
```

### 2.4. Init TypeScript

```bash
npx tsc --init
```

Sửa `tsconfig.json`:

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

## 3. Bước 2: Tạo MCP server source

### 3.1. Tạo `src/index.ts`

```typescript
#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// 1. Khởi tạo server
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

// 2. Định nghĩa tools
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

// 5. Start server with STDIO transport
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

Output: folder `dist/` với file `index.js`.

### 3.3. Make executable (Linux/macOS)

```bash
chmod +x dist/index.js
```

---

## 4. Bước 3: Test với MCP Inspector

### 4.1. MCP Inspector là gì?

Tool chính thức để test MCP server, có UI giống Postman.

### 4.2. Chạy inspector

```bash
npm run inspect
```

Hoặc:
```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

Inspector mở trên http://localhost:5173 (hoặc port khác hiển thị).

### 4.3. Test tools trong UI

1. Click "Connect" trong inspector
2. Tab "Tools" → list of 3 tools
3. Click "echo" → input `{"message": "Hello MCP"}` → Call → result: "Echo: Hello MCP"
4. Click "calculator" → input `{"operation": "multiply", "a": 7, "b": 6}` → Call → result: 42
5. Click "get_current_time" → input `{"timezone": "Asia/Ho_Chi_Minh"}` → Call → current time HCMC

### 4.4. Test edge cases

- Calculator: divide 10/0 → error response (isError: true)
- get_current_time: timezone invalid → error

---

## 5. Bước 4: Connect vào VS Code Copilot

### 5.1. Update `.vscode/mcp.json` trong project repo

Trong `gh600-lab-test` repo:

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

> ⚠️ Dùng **absolute path**, không relative path.

### 5.2. Reload VS Code

`Ctrl+Shift+P` → "Developer: Reload Window"

### 5.3. Verify

"MCP: List Servers" → `my-first-mcp` should be Running.

### 5.4. Test trong Copilot Chat

```
Use my-first-mcp.calculator to compute 123 * 456.
```

Expected: Agent gọi tool, return `56088`.

```
Use my-first-mcp.get_current_time with timezone Asia/Ho_Chi_Minh.
```

Expected: Current Vietnam time.

---

## 6. Bước 5: Thêm error handling robust

### 6.1. Cập nhật calculator để validate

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

Test với input không valid (string thay number) → expect error response.

---

## 7. Bước 6: Logging cho debugging

### 7.1. Thêm log

```typescript
function logTool(name: string, args: any) {
  // Use console.error vì stdout dành cho MCP protocol
  console.error(`[MCP] Tool called: ${name}`, JSON.stringify(args));
}

// Trong handler:
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  logTool(name, args);
  
  // ... existing logic
});
```

> ⚠️ STDIO MCP server **must NOT log to stdout** — vì stdout là protocol channel. Dùng `console.error` (stderr).

### 7.2. Check log

Trong VS Code: "MCP: Show Server Logs" → chọn `my-first-mcp` → xem log mỗi tool call.

---

## 8. Bước 7: Add new tool — read_file (filesystem)

### 8.1. Thêm tool

```typescript
import { readFileSync } from "fs";
import { resolve } from "path";

// Add to tools array:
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

// Add to handler switch:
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

Trong Copilot Chat:
```
Use my-first-mcp.read_local_file with path /home/<user>/safe-zone/test.txt
```

Expected: Content returned.

Test với path không trong allowed:
```
read_local_file path /etc/passwd
```

Expected: Access denied (vì /etc không trong allowedRoots).

---

## 9. Bước 8: Package và publish (preview)

### 9.1. Publish to npm

```bash
# Login npm
npm login

# Publish (use scoped name to avoid conflicts)
# Update package.json: "name": "@yourusername/my-first-mcp"
npm publish --access public
```

### 9.2. Install qua npx

Sau publish, người khác dùng:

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

- [ ] Project setup với TypeScript + MCP SDK
- [ ] 3 tools (echo, calculator, get_current_time) implement
- [ ] Build thành công, `dist/index.js` tồn tại
- [ ] MCP Inspector connect và test được cả 3 tools
- [ ] Edge cases handled (divide by zero, invalid timezone)
- [ ] Connect vào VS Code Copilot qua `.vscode/mcp.json`
- [ ] Agent gọi tools thành công qua Copilot Chat
- [ ] Logging với `console.error` (không stdout)
- [ ] Tool thứ 4 (`read_local_file`) với security check
- [ ] Hiểu cách publish qua npm/npx (không cần làm thật)

---

## 11. Troubleshooting

### Build error: Cannot find module '@modelcontextprotocol/sdk'

```bash
rm -rf node_modules package-lock.json
npm install
```

### MCP Inspector không connect

- Port conflict — đổi port: `npx @modelcontextprotocol/inspector --port 6000 node dist/index.js`
- Server crashed — check `console.error` output

### VS Code không thấy server

- Path trong `.vscode/mcp.json` phải là **absolute path**
- File `dist/index.js` phải có shebang `#!/usr/bin/env node`
- Reload VS Code

### Tools không hiện trong tool list

- Check `ListToolsRequestSchema` handler return đúng schema
- Check tool names không trùng

### Server crashed silent

- Add try-catch trong main
- Log errors với `console.error`
- Check "MCP: Show Server Logs"

---

## 12. Câu hỏi suy ngẫm

1. Tại sao MCP server STDIO không được log to stdout?
2. Security: read_local_file có `allowedRoots` — tại sao quan trọng?
3. Schema validation: input bị type wrong → cần xử lý ở MCP server hay agent?
4. Local vs remote MCP — pros/cons cho production?
5. Khi nào tự build MCP server vs dùng built-in (github, playwright)?

---

## 13. Bonus: Ideas cho custom MCP server

Sau lab này, bạn có thể build MCP server cho:

- **Internal CRM:** search customer, get contact
- **Internal docs (Confluence):** semantic search private knowledge
- **Custom CI/CD system (không phải GitHub Actions):** trigger build, get status
- **Database query (read-only):** safe query interface
- **Cloud provider (AWS/Azure):** specific operations bypass full SDK
- **Slack/Teams:** post message với template

---

## 14. Tài nguyên

- [MCP SDK TypeScript](https://github.com/modelcontextprotocol/typescript-sdk)
- [MCP Protocol Spec](https://modelcontextprotocol.io/specification)
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector)
- [Example MCP servers](https://github.com/modelcontextprotocol/servers)
- [MCP Tutorial — Build your first server](https://modelcontextprotocol.io/quickstart/server)

---

**Next:** Tuần 4, Lab 11 — Tạo GitHub Actions workflow invoke agent từ PR.
