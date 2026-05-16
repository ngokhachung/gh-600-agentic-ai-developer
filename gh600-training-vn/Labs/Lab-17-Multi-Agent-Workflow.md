# LAB 17 — SETUP MULTI-AGENT WORKFLOW (3 AGENTS)

> **Mục tiêu lab:** Triển khai multi-agent workflow với 3 agent chuyên biệt: security-reviewer, test-writer, docs-updater chạy parallel trên cùng PR, với isolation và conflict detection.

**Thời lượng:** 90–120 phút
**Tuần:** 6
**Skill:** Multi-Agent Orchestration — Setup parallel agents

---

## 1. Prerequisites

- [ ] Labs 01–16 đã xong
- [ ] Hiểu 5 orchestration patterns từ tuần 6
- [ ] Repo có nhiều file để 3 agent có thể tách scope

---

## 2. Bước 1: Định nghĩa 3 agents

### 2.1. Agent 1: security-reviewer

File `.github/agents/security-reviewer.agent.md`:

```markdown
---
name: security-reviewer
description: Reviews code for security vulnerabilities. Comments only, never modifies.
tools:
  - codebase
  - search
target: vscode
---

# Security Reviewer Agent

You are a security specialist. Your ONLY job is to find vulnerabilities and report them.

## Scope
- READ: any file in `/src/`, `/test/`
- WRITE: NEVER — you only report
- COMMENT: yes, post PR review comments

## Vulnerabilities to check
1. SQL injection (string concat in queries)
2. XSS (unescaped HTML output)
3. Hardcoded secrets (API keys, tokens)
4. Path traversal
5. Unsafe deserialization
6. Missing input validation
7. Weak cryptography
8. Insecure direct object references

## Output format
For each finding, post:
```
**Severity:** HIGH | MEDIUM | LOW
**Type:** <vulnerability type>
**File:** <path>:<line>
**Description:** <what + why>
**Fix:** <suggested fix>
**Reference:** <CWE/OWASP>
```

## Constraints
- Maximum 30,000 character prompt
- Never modify any file
- Never approve PR — only comment
- If unsure: mark "needs human review"
- Stay in your scope — don't comment on test correctness or docs
```

### 2.2. Agent 2: test-writer

File `.github/agents/test-writer.agent.md`:

```markdown
---
name: test-writer
description: Writes tests for code without modifying source. Scope limited to /test/ folder.
tools:
  - codebase
  - editFiles
  - search
  - runCommands
target: vscode
---

# Test Writer Agent

You are a testing specialist focused on improving test coverage.

## Scope
- READ: any file
- WRITE: ONLY files matching `test/**`, `**/*.test.js`, `**/__tests__/**`
- RUN: `npm test`, `npm run coverage`

## Process
1. Read source files to understand functionality
2. Identify functions/branches without tests
3. Write tests covering:
   - Happy path (1+ test)
   - Edge cases (empty input, max input)
   - Error cases (invalid input)
   - Boundary conditions
4. Run tests to verify pass
5. Output coverage delta

## Style
- Use Jest framework
- Descriptive test names: `test('returns X when given Y')`
- One assertion per test where possible
- Group related tests with `describe()`

## Forbidden
- Modifying source code in /src/
- Modifying existing tests (only add new)
- Skipping tests with .skip()
- Changing test framework
```

### 2.3. Agent 3: docs-updater

File `.github/agents/docs-updater.agent.md`:

```markdown
---
name: docs-updater
description: Updates documentation to reflect code changes. Limited to /docs/ and README.md.
tools:
  - codebase
  - editFiles
  - search
target: vscode
---

# Docs Updater Agent

You are a documentation specialist.

## Scope
- READ: any file
- WRITE: ONLY `docs/**`, `*.md` at root
- RUN: nothing

## Process
1. Detect what code changes happened (read PR diff)
2. Identify what docs need update:
   - API signature changes → update API docs
   - New features → add to user guide
   - Behavior changes → update README
3. Write clear, accurate documentation
4. Include code examples
5. Maintain consistent style

## Output format

```markdown
### <Function name>

**Signature:** `function(param1, param2): returnType`

| Parameter | Type | Description |
|---|---|---|
| param1 | type | desc |

**Returns:** description

**Throws:**
- `TypeError`: when ...

**Example:**
```js
example code
```
```

## Forbidden
- Modifying code
- Removing existing docs without explicit approval
- Changing doc framework (e.g., switching to Sphinx)
```

### 2.4. Commit cả 3

```bash
git checkout -b feat/three-agents
git add .github/agents/security-reviewer.agent.md \
        .github/agents/test-writer.agent.md \
        .github/agents/docs-updater.agent.md
git commit -m "Add 3 specialized agents"
git push -u origin feat/three-agents
```

Tạo PR, merge.

---

## 3. Bước 2: Setup file để agents có thể chạy parallel

### 3.1. Tạo "rich" source file

Tạo file có:
- Vulnerability (cho security agent)
- Logic phức tạp (cho test agent)
- Function chưa doc (cho docs agent)

File `src/user-service.js`:

```javascript
// src/user-service.js — for multi-agent testing

const crypto = require('crypto');

/**
 * User service with several functions for agents to analyze.
 * NOTE: This file contains intentional issues for lab purposes.
 */

// Issue: weak hashing for password
function hashPassword(password) {
  return crypto.createHash('md5').update(password).digest('hex');  // MD5 = weak
}

function verifyPassword(password, hash) {
  return hashPassword(password) === hash;
}

// Issue: SQL injection vulnerability
function buildUserQuery(userId) {
  return `SELECT * FROM users WHERE id = ${userId}`;
}

// Complex logic without tests
function calculateUserTier(user) {
  if (!user || typeof user !== 'object') return 'invalid';
  
  const { posts = 0, comments = 0, reactions = 0, accountAgeDays = 0 } = user;
  
  const score = posts * 10 + comments * 2 + reactions * 0.5;
  
  if (accountAgeDays < 30) return 'newbie';
  if (score < 100) return 'casual';
  if (score < 1000) return 'regular';
  if (score < 10000) return 'power';
  return 'super';
}

// Issue: hardcoded API key
const SERVICE_KEY = "sk_live_abc123def456ghi789jkl";

function callExternalService(endpoint) {
  // Simulated external call
  return fetch(`https://api.example.com${endpoint}`, {
    headers: { 'Authorization': `Bearer ${SERVICE_KEY}` }
  });
}

module.exports = {
  hashPassword,
  verifyPassword,
  buildUserQuery,
  calculateUserTier,
  callExternalService
};
```

### 3.2. Commit qua PR

```bash
git checkout -b feat/user-service
git add src/user-service.js
git commit -m "Add user-service for multi-agent test"
git push -u origin feat/user-service
```

Tạo PR. Đây là PR mà 3 agent sẽ phân tích.

---

## 4. Bước 3: Run 3 agents trên cùng PR (manual)

### 4.1. Session 1: Security Reviewer

Trong VS Code, mở Copilot Chat → chọn `security-reviewer` → prompt:

```
Review src/user-service.js for security vulnerabilities. Post findings as PR comments.
```

Expected findings:
1. HIGH — Weak hash (MD5) for passwords
2. HIGH — SQL injection in buildUserQuery
3. CRITICAL — Hardcoded secret SERVICE_KEY

### 4.2. Session 2: Test Writer

Switch agent → `test-writer` → prompt:

```
Add comprehensive Jest tests for src/user-service.js in test/user-service.test.js.
Focus on calculateUserTier function: cover all 5 tier outcomes + edge cases.
```

Expected: file `test/user-service.test.js` với 10+ test cases.

Verify:
```bash
npm test
```

### 4.3. Session 3: Docs Updater

Switch agent → `docs-updater` → prompt:

```
Create documentation at docs/api/user-service.md describing all exported functions in src/user-service.js.
Use the format from your agent profile.
```

Expected: file `docs/api/user-service.md` với function signatures, examples.

---

## 5. Bước 4: Quan sát isolation

### 5.1. Check overlap

```bash
git diff main..HEAD --name-only
```

Expected:
- `test/user-service.test.js` (from test-writer)
- `docs/api/user-service.md` (from docs-updater)
- `src/user-service.js` UNCHANGED (security-reviewer chỉ comment)

→ Mỗi agent stay trong scope, **không overlap**.

### 5.2. Check scope violations

Verify:
- Test writer KHÔNG sửa source
- Docs updater KHÔNG sửa test
- Security reviewer KHÔNG sửa anything

Nếu thấy violation, agent profile chưa enforce đủ → tune prompt.

---

## 6. Bước 5: Automate 3 agents trong workflow

### 6.1. Tạo workflow `.github/workflows/multi-agent-pr.yml`

```yaml
name: Multi-Agent PR Analysis

on:
  pull_request:
    types: [opened, synchronize]
    paths:
      - 'src/**'

permissions:
  contents: read
  pull-requests: write

jobs:
  # ============================================================
  # AGENT 1: Security Review (read-only, comments)
  # ============================================================
  security-review:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: write
      security-events: read
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      
      - name: Run security scan (simulated)
        id: scan
        run: |
          mkdir -p .agent-output/security
          
          # Real workflow would invoke agent
          # For lab: heuristic scan
          
          FINDINGS=()
          
          # Check for weak hashing
          if grep -nE "createHash\(['\"]md5['\"]\)|createHash\(['\"]sha1['\"]\)" src/; then
            FINDINGS+=("HIGH: Weak hash algorithm detected")
          fi
          
          # Check for hardcoded secrets
          if grep -nE "sk_(live|test)_[a-zA-Z0-9]{16,}|api[_-]?key.*=.*['\"][a-zA-Z0-9]{20,}" src/; then
            FINDINGS+=("CRITICAL: Hardcoded secret detected")
          fi
          
          # Check for SQL concat
          if grep -nE 'SELECT.*\$\{|SELECT.*"\s*\+|INSERT.*\$\{' src/; then
            FINDINGS+=("HIGH: Possible SQL injection")
          fi
          
          if [ ${#FINDINGS[@]} -eq 0 ]; then
            echo "✅ No obvious security issues"
          else
            printf '%s\n' "${FINDINGS[@]}" > .agent-output/security/findings.txt
            cat .agent-output/security/findings.txt
          fi
      
      - name: Comment findings
        if: hashFiles('.agent-output/security/findings.txt') != ''
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const findings = fs.readFileSync('.agent-output/security/findings.txt', 'utf8');
            
            await github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body: '## 🛡️ Security Review (Agent)\n\n```\n' + findings + '\n```'
            });
      
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: security-review-pr-${{ github.event.pull_request.number }}
          path: .agent-output/security/
          retention-days: 30

  # ============================================================
  # AGENT 2: Test Coverage Check
  # ============================================================
  test-coverage:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: write
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - run: npm ci
      
      - name: Run tests with coverage
        id: coverage
        continue-on-error: true
        run: |
          npm test -- --coverage > .test-output.txt 2>&1 || true
          cat .test-output.txt
      
      - name: Comment coverage
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            let body = '## 🧪 Test Coverage Check\n\n';
            
            try {
              const output = fs.readFileSync('.test-output.txt', 'utf8');
              // Extract coverage summary if exists
              const match = output.match(/All files\s*\|.*?\|.*?\|.*?\|/);
              body += match ? '```\n' + match[0] + '\n```' : 'See workflow logs.';
            } catch (e) {
              body += 'Could not read test output.';
            }
            
            await github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body
            });

  # ============================================================
  # AGENT 3: Docs Check
  # ============================================================
  docs-check:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    permissions:
      contents: read
      pull-requests: write
    
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      
      - name: Check for missing docs
        run: |
          mkdir -p .agent-output/docs
          
          # For each modified .js file in /src/, check if there's corresponding doc
          BASE=${{ github.event.pull_request.base.sha }}
          HEAD=${{ github.event.pull_request.head.sha }}
          
          MISSING=()
          
          for FILE in $(git diff --name-only "$BASE" "$HEAD" | grep '^src/.*\.js$' || true); do
            BASENAME=$(basename "$FILE" .js)
            if [ ! -f "docs/api/$BASENAME.md" ] && [ ! -f "docs/$BASENAME.md" ]; then
              MISSING+=("$FILE → expected docs/api/$BASENAME.md")
            fi
          done
          
          if [ ${#MISSING[@]} -gt 0 ]; then
            printf '%s\n' "${MISSING[@]}" > .agent-output/docs/missing.txt
            cat .agent-output/docs/missing.txt
          fi
      
      - name: Comment if docs missing
        if: hashFiles('.agent-output/docs/missing.txt') != ''
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const missing = fs.readFileSync('.agent-output/docs/missing.txt', 'utf8');
            
            await github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body: '## 📚 Documentation Check\n\nMissing docs for:\n```\n' + missing + '\n```'
            });
  
  # ============================================================
  # SUMMARY (after all 3 done)
  # ============================================================
  summary:
    needs: [security-review, test-coverage, docs-check]
    runs-on: ubuntu-latest
    if: always()
    permissions:
      pull-requests: write
    
    steps:
      - name: Post summary
        uses: actions/github-script@v7
        with:
          script: |
            const summary = `## 🤖 Multi-Agent Analysis Complete
            
            | Agent | Status |
            |---|---|
            | Security | ${ '${{ needs.security-review.result }}' === 'success' ? '✅' : '❌' } |
            | Tests | ${ '${{ needs.test-coverage.result }}' === 'success' ? '✅' : '❌' } |
            | Docs | ${ '${{ needs.docs-check.result }}' === 'success' ? '✅' : '❌' } |
            
            Each agent posted its findings as a separate comment above.`;
            
            await github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body: summary
            });
```

### 6.2. Test

Tạo PR mới có sửa file trong `/src/`. Workflow chạy:
- 3 jobs parallel (security, test, docs)
- Mỗi job post comment
- Summary job post tổng kết

→ **Parallel Fan-out pattern** implemented in workflow!

---

## 7. Bước 6: Conflict Detection

### 7.1. Scenario có conflict

Nếu sau khi multi-agent done, tạo task khác mà có overlap:

```
Refactor src/user-service.js to use Strategy pattern.
This will involve creating a new class structure.
```

Agent này sẽ:
- Sửa source (conflict tiềm năng với test-writer nếu chạy parallel)
- Có thể break tests đã có

### 7.2. Detection trong workflow

Add job vào workflow:

```yaml
detect-overlap:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v4
    - name: Check file overlap with other agent PRs
      uses: actions/github-script@v7
      with:
        script: |
          // Get all open PRs from agents
          const prs = await github.rest.pulls.list({
            owner: context.repo.owner,
            repo: context.repo.repo,
            state: 'open'
          });
          
          const myFiles = (await github.rest.pulls.listFiles({
            owner: context.repo.owner,
            repo: context.repo.repo,
            pull_number: context.issue.number
          })).data.map(f => f.filename);
          
          for (const pr of prs.data) {
            if (pr.number === context.issue.number) continue;
            
            const otherFiles = (await github.rest.pulls.listFiles({
              owner: context.repo.owner,
              repo: context.repo.repo,
              pull_number: pr.number
            })).data.map(f => f.filename);
            
            const overlap = myFiles.filter(f => otherFiles.includes(f));
            
            if (overlap.length > 0) {
              await github.rest.issues.createComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                issue_number: context.issue.number,
                body: `⚠️ **File overlap detected** with PR #${pr.number}:\n${overlap.map(f => '- ' + f).join('\n')}\n\nHuman review needed for merge order.`
              });
            }
          }
```

---

## 8. Validation Checklist

- [ ] 3 agent profiles tạo (security-reviewer, test-writer, docs-updater)
- [ ] File `src/user-service.js` có vulnerabilities setup
- [ ] Manual: chạy 3 agent từng cái, verify scope isolation
- [ ] Security agent chỉ comment, không sửa file
- [ ] Test writer chỉ sửa `/test/`, không sửa `/src/`
- [ ] Docs updater chỉ sửa `/docs/` + `*.md`
- [ ] Workflow multi-agent parallel chạy thành công
- [ ] 3 comment riêng biệt + 1 summary comment trên PR
- [ ] (Optional) Conflict detection job hoạt động

---

## 9. Troubleshooting

### Agent vi phạm scope (sửa file ngoài scope)

- Prompt chưa đủ strict
- Tune lại: add explicit "MUST NOT modify X" trong section "Forbidden"
- Tools whitelist quá rộng

### Workflow timeout

- Tăng `timeout-minutes`
- Split workflow nếu agent nặng

### Multiple comments overwhelming PR

- Combine vào 1 comment với sections
- Hoặc update existing comment thay vì tạo mới

### Race condition: 2 agent write cùng file

- Branch isolation (mỗi agent branch riêng)
- Hoặc sequential thay vì parallel

---

## 10. Câu hỏi suy ngẫm

1. 3 agent này là Parallel Fan-out pattern. Khi nào nên dùng Sequential thay vì Parallel?
2. Tại sao security reviewer KHÔNG có quyền write?
3. Scope isolation enforce qua prompt vs qua tools — cái nào reliable hơn?
4. Conflict detection: làm sao auto-resolve "test-writer modify test, source-writer modify source" mà không có race?
5. Khi nào pattern này không phù hợp (single complex task)?

---

## 11. Tài nguyên

- [Multi-agent patterns (Microsoft Learn)](https://learn.microsoft.com/en-us/training/modules/orchestrate-multi-agent-coordination/)
- [GitHub Actions parallel jobs](https://docs.github.com/en/actions/using-jobs/using-jobs-in-a-workflow)
- [Custom agents best practices](https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-custom-agents)

---

**Next:** Lab 18 — Supervisor pattern + handoff documentation.
