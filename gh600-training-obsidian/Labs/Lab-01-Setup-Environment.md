---
title: "Lab 01 — Environment Setup & First Copilot Agent Mode Trial"
type: lab
week: 1
lab_number: 1
skill_cluster: "Foundations"
difficulty: "Easy"
effort_minutes: "60-90"
tags:
  - "#lab"
  - "#week-01"
  - "#setup"
  - "#agent-mode"
  - "#foundations"
prev: null
next: "[[Lab-02-Observe-Plan-Act-Evaluate]]"
theory_ref: "[[Week-01-Agentic-AI-Foundations]]"
---

# LAB 01 — ENVIRONMENT SETUP & FIRST GITHUB COPILOT AGENT MODE TRIAL

> **Lab objective:** Install the complete environment required for the course, enable Copilot Agent Mode in VS Code, and execute a first task to observe the Plan → Act → Evaluate cycle.

**Effort:** 60–90 minutes
**Week:** Week 1 — Agentic AI Foundations
**Skill cluster:** General foundations

---

## 1. Prerequisites (pre-flight check)

- [ ] Windows / macOS / Linux machine with 8GB+ RAM
- [ ] Stable internet connection
- [ ] Personal GitHub account (create one at github.com if needed)
- [ ] Permission to install software

---

## 2. Step 1: Install Visual Studio Code

### 2.1. Download

- Navigate to: https://code.visualstudio.com/
- Download the build for your operating system
- Install with default options

### 2.2. Verify

Open the integrated Terminal in VS Code (`Ctrl+\``), then run:
```bash
code --version
```
The output must display a version number, for example: `1.95.x`.

---

## 3. Step 2: Install Git

### 3.1. Windows

- Download from https://git-scm.com/download/win
- During setup, select "Use Visual Studio Code as Git's default editor"

### 3.2. macOS

```bash
brew install git
# or install Xcode Command Line Tools
xcode-select --install
```

### 3.3. Linux

```bash
sudo apt update && sudo apt install git -y
```

### 3.4. Verify & configure

```bash
git --version
git config --global user.name "Your Name"
git config --global user.email "your-email@example.com"
```

---

## 4. Step 3: Install Node.js & npm

Required for upcoming labs (MCP server build).

```bash
# Recommended: Node 20 LTS
# Windows: download from https://nodejs.org
# macOS:
brew install node@20
# Linux:
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Verify:
```bash
node --version   # v20.x.x
npm --version    # 10.x.x
```

---

## 5. Step 4: Subscribe to GitHub Copilot

### 5.1. Plan selection

| Plan | Price | Features | Suitable for |
|---|---|---|---|
| **Copilot Free** | $0 | Limited (2000 completions/month, 50 chat/month) | Basic trial |
| **Copilot Pro** | $10/month | Unlimited, GPT-4o, Sonnet | Recommended for this course |
| **Copilot Pro+** | $39/month | Pro + advanced models | Power users |

### 5.2. Subscribe to Copilot Pro (recommended)

1. Navigate to https://github.com/settings/copilot
2. Click **Set up Copilot**
3. Choose billing cycle (monthly or yearly)
4. The Pro plan includes a **30-day free trial**
5. Complete payment

### 5.3. Verify

After subscribing, https://github.com/settings/copilot must display: ✅ Copilot is active.

---

## 6. Step 5: Install the Copilot Extension in VS Code

### 6.1. Install the extension

1. Open VS Code
2. Open the Extensions panel (`Ctrl+Shift+X` / `Cmd+Shift+X`)
3. Search for "GitHub Copilot" → install the official extension (publisher: GitHub)
4. Installation automatically bundles **GitHub Copilot Chat**

### 6.2. Sign in

1. Click the Copilot icon in the bottom-right status bar
2. Click "Sign in to GitHub"
3. Browser opens → Authorize VS Code
4. Return to VS Code and wait for authentication to complete

### 6.3. Verify

- Open a `.js` or `.py` file
- Type `function add(a, b) {` and press Enter
- A code suggestion from Copilot must appear (gray text)

If no suggestion appears, restart VS Code and sign in again.

---

## 7. Step 6: Enable Agent Mode in Copilot Chat

> 📌 **This is the most critical step of the lab.**

### 7.1. Open Copilot Chat

- `Ctrl+Alt+I` (Windows/Linux) or `Cmd+Ctrl+I` (macOS)
- Or click the Copilot Chat icon in the sidebar

### 7.2. Switch to Agent Mode

In the dropdown above/below the chat (depending on version), select the mode:
- `Ask` — standard chat (assistant mode)
- `Edit` — multi-file code editing
- **`Agent`** ⭐ — this mode

If Agent mode is not visible:
1. Open Command Palette (`Ctrl+Shift+P`)
2. Type "Chat: Agent Mode" → run the command if available
3. Update VS Code to the latest version

### 7.3. Verify Agent Mode is active

The chat input will show a placeholder such as "Ask Copilot to make changes..." and expose a "Configure Tools" dropdown.

---

## 8. Step 7: Create a Test Repository

### 8.1. Create the repo on GitHub

1. Navigate to https://github.com/new
2. Repository name: `gh600-lab-test`
3. Description: "Test repo for GH-600 certification labs"
4. Visibility: **Private** (safer)
5. Initialize with README ☑
6. .gitignore: **Node**
7. License: MIT
8. Click **Create repository**

### 8.2. Clone locally

```bash
cd ~  # or your preferred folder
git clone https://github.com/<USERNAME>/gh600-lab-test.git
cd gh600-lab-test
code .
```

---

## 9. Step 8: Run the First Task with Agent Mode

### 9.1. Create a simple source file

Create the file `src/calculator.js`:

```javascript
// src/calculator.js
function add(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

module.exports = { add, subtract };
```

Commit:
```bash
mkdir src
# Create the calculator.js file with the content above
git add .
git commit -m "Initial calculator"
git push
```

### 9.2. Assign the task to the Agent

In Copilot Chat (Agent mode), enter:

```
Add multiply and divide functions to src/calculator.js. 
Then create a test file src/calculator.test.js using Jest with at least 8 test cases 
covering all 4 functions, including edge cases (zero, negative numbers, division by zero).
```

### 9.3. Observe the Agent's behavior

> 📌 **This is the most important observation phase.**

You will see the agent:

1. **PLAN (Phase 1)** — propose changes:
   - Modify `src/calculator.js`: add 2 functions
   - Create `src/calculator.test.js`
   - Install Jest (suggest `npm install`)

2. **ACT (Phase 2)** — apply changes:
   - A file diff is rendered for review
   - Click "Keep" or "Undo" per change

3. **EVALUATE (Phase 3)** — agent proposes running tests:
   - May prompt to execute `npm test`

### 9.4. Apply changes & run tests

```bash
npm init -y
npm install --save-dev jest
```

Open `package.json` and ensure it contains:
```json
"scripts": {
  "test": "jest"
}
```

Run:
```bash
npm test
```

Expected result: 8+ test cases pass ✅

---

## 10. Step 9: Observe Plan → Act → Evaluate

### 10.1. Record your observations

Create the file `observations/lab-01-observations.md`:

```markdown
# Observations — Lab 01

## Plan phase
- What did the agent propose before taking action?
- Was the plan structured (numbered steps)?
- Did it list the affected files?

## Act phase
- How did the agent execute each step?
- Did it render a diff for every change?
- Did the user have authority to approve/reject each change?

## Evaluate phase
- Did the agent propose running tests?
- Did it check the test results?
- Did it suggest a fix if a test failed?

## Comparison with Assistant mode
- In Ask mode, the agent only suggests code; it does not act
- In Agent mode, the agent actually modifies files and invokes tools
```

### 10.2. Commit observations

```bash
git add observations/
git commit -m "Lab 01: observations on plan-act-evaluate"
git push
```

---

## 11. Validation Checklist

Lab 01 is complete when:

- [ ] VS Code + Git + Node.js are installed
- [ ] GitHub Copilot Extension is active in VS Code
- [ ] Agent Mode appears in the Copilot Chat dropdown
- [ ] Repository `gh600-lab-test` is created on GitHub and cloned locally
- [ ] A task has been assigned to the Agent and Plan → Act → Evaluate observed
- [ ] Tests pass with 8+ test cases
- [ ] The observations file is committed and pushed

---

## 12. Troubleshooting

### Problem: Agent Mode is not visible in the dropdown

**Cause:** Outdated VS Code or Copilot extension.

**Fix:**
1. `Help → Check for Updates` → update VS Code
2. Extensions panel → uninstall + reinstall the GitHub Copilot extension
3. Restart VS Code

### Problem: Copilot reports "out of context window"

**Cause:** Too many files open.

**Fix:** Close unneeded files and retry the task.

### Problem: Copilot does not suggest code

**Cause:** Not signed in or subscription expired.

**Fix:**
1. Click the Copilot icon in the status bar → check status
2. Visit https://github.com/settings/copilot → verify the subscription is active

### Problem: `npm test` fails because Jest is not found

**Cause:** Jest was not installed or is not listed in devDependencies.

**Fix:**
```bash
npm install --save-dev jest
```

---

## 13. Reflection questions

1. In Agent mode, does the agent clearly separate Plan/Act/Evaluate, or merge them?
2. Does the user have an opportunity to review the plan before action?
3. If a test fails, does the agent automatically attempt a fix, or wait for the user?
4. Compare the Agent mode experience with Ask mode — what is the largest difference?

→ Record your answers in the observations file as study material for review.

---

## 14. Additional resources

- [Visual Studio Code](https://code.visualstudio.com/docs)
- [GitHub Copilot Quickstart](https://docs.github.com/en/copilot/quickstart)
- [Copilot in VS Code — Agent Mode](https://code.visualstudio.com/docs/copilot/chat/chat-agent-mode)

---

**Next:** [[Lab-02-Observe-Plan-Act-Evaluate]]


---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What VS Code command switches Copilot Chat to Agent Mode?
**A:** `Ctrl+Shift+P` → Chat: Agent Mode, or use the mode dropdown in Copilot Chat.

#flashcard
**Q:** What is the difference between Ask mode and Agent mode in Copilot?
**A:** Ask mode only suggests code; Agent mode can read, write, run tools, and execute multi-step plans.


---

## Navigation

| | |
|---|---|
| ← Prev lab | *(first lab)* |
| → Next lab | [[Lab-02-Observe-Plan-Act-Evaluate|Lab 02 Observe Plan Act Evaluate →]] |
| 📖 Theory | [[Week-01-Agentic-AI-Foundations]] |
| 🏠 Index | [[_INDEX]] |
