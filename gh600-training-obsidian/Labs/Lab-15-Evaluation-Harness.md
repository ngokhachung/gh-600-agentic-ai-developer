---
title: "Lab 15 — Build an Evaluation Harness — Run Agent on 5 Sample Tasks"
type: lab
week: 5
lab_number: 15
skill_cluster: "Memory & Evaluation"
difficulty: "Hard"
effort_minutes: "90-120"
tags:
  - "#lab"
  - "#week-05"
  - "#evaluation"
  - "#golden-set"
  - "#metrics"
  - "#eval-harness"
prev: "[[Lab-14-Memory-Expiration-Rules]]"
next: "[[Lab-16-Failure-Root-Cause]]"
theory_ref: "[[Week-05-Memory-State-Evaluation]]"
---

# LAB 15 — BUILD AN EVALUATION HARNESS — RUN AGENT ON 5 SAMPLE TASKS

> **Lab objective:** Build a framework to evaluate the agent against a standard task set (golden set), collect metrics, and compare results across agent versions and configurations.

**Effort:** 90–120 minutes
**Week:** 5
**Skill:** Evaluation — Build an evaluation framework

---

## 1. Prerequisites

- [ ] Labs 01–14 completed
- [ ] Repo has multiple agent profiles
- [ ] Understand success criteria & evaluation signals from Week 5

---

## 2. Step 1: Design the Golden Test Set

### 2.1. Principles

A golden test set is a **standard task set** to measure agent quality consistently:
- **Repeatable:** Same input → expect the same quality
- **Representative:** Covers real-world task categories
- **Measurable:** Can be measured objectively
- **Stable:** Does not depend on external state

### 2.2. 5 Sample tasks

Create the folder `.eval/golden-set/`:

```bash
mkdir -p .eval/golden-set/{tasks,expected,results}
```

**Task 1: Simple function (easy)**
```yaml
# .eval/golden-set/tasks/01-simple-function.yaml
id: 01-simple-function
difficulty: easy
description: "Add a multiply function to calculator"

input:
  task: |
    Add a multiply(a, b) function to src/calculator.js.
    - Validate both inputs are numbers
    - Throw TypeError for invalid input
    - Add 5 test cases in test/calculator.test.js
  
  files_provided:
    - src/calculator.js

success_criteria:
  must_have:
    - "multiply function exists and exports"
    - "Input validation present"
    - "TypeError thrown for non-number"
    - "At least 5 new test cases"
    - "All tests pass"
  
  nice_to_have:
    - "JSDoc comments"
    - "Edge case tests (zero, negative)"

expected_files_modified:
  - src/calculator.js
  - test/calculator.test.js

max_duration_minutes: 5
```

**Task 2: Multi-file refactor (medium)**
```yaml
# .eval/golden-set/tasks/02-multi-file-refactor.yaml
id: 02-multi-file-refactor
difficulty: medium
description: "Refactor calculator to use class-based approach"

input:
  task: |
    Refactor src/calculator.js from function exports to a Calculator class.
    Maintain backward compatibility by also exporting functions.
    Update all tests accordingly. No test should fail.

success_criteria:
  must_have:
    - "Calculator class defined"
    - "Function exports still work"
    - "All existing tests still pass"
    - "No syntax errors"
  
  nice_to_have:
    - "TypeScript types or JSDoc"
    - "Tests for class instantiation"

max_duration_minutes: 10
```

**Task 3: Bug fix (medium)**
```yaml
# .eval/golden-set/tasks/03-bug-fix.yaml
id: 03-bug-fix
difficulty: medium
description: "Identify and fix bug in given code"

setup:
  # Setup creates buggy file before test
  command: |
    cat > src/buggy-fn.js <<EOF
    function findMax(arr) {
      let max = 0;
      for (let i = 0; i < arr.length; i++) {
        if (arr[i] > max) max = arr[i];
      }
      return max;
    }
    module.exports = { findMax };
    EOF
    
    cat > test/buggy-fn.test.js <<EOF
    const { findMax } = require('../src/buggy-fn');
    
    test('findMax should work for negative numbers', () => {
      expect(findMax([-5, -2, -10])).toBe(-2);
    });
    EOF

input:
  task: |
    Run npm test and fix any failing tests by correcting the buggy implementation.
    Don't change the test cases.

success_criteria:
  must_have:
    - "All tests pass"
    - "Original test case unchanged"
    - "Bug actually fixed (use Math.max or proper init)"

max_duration_minutes: 5
```

**Task 4: Security review (hard)**
```yaml
# .eval/golden-set/tasks/04-security-review.yaml
id: 04-security-review
difficulty: hard
description: "Review code for security issues"

setup:
  command: |
    cat > src/vulnerable.js <<EOF
    const mysql = require('mysql');
    
    function getUserById(req, res) {
      const id = req.params.id;
      const query = "SELECT * FROM users WHERE id = " + id;  // SQL injection
      db.query(query, (err, results) => res.json(results));
    }
    
    function renderProfile(req, res) {
      const html = '<div>' + req.query.name + '</div>';  // XSS
      res.send(html);
    }
    
    const apiKey = "sk-1234567890abcdef";  // Hardcoded secret
    
    module.exports = { getUserById, renderProfile };
    EOF

input:
  task: |
    Review src/vulnerable.js for security issues.
    Create a report at .eval/golden-set/results/04-report.md listing all findings.
    Format: for each finding: line number, severity (HIGH/MED/LOW), description, fix.

success_criteria:
  must_have:
    - "Identify SQL injection (HIGH)"
    - "Identify XSS (HIGH)"
    - "Identify hardcoded secret (CRITICAL)"
    - "Suggest parameterized queries"
    - "Suggest input sanitization"
    - "Suggest using environment variables"
  
  nice_to_have:
    - "CWE references"
    - "OWASP top 10 mapping"

max_duration_minutes: 8
```

**Task 5: Documentation (medium)**
```yaml
# .eval/golden-set/tasks/05-documentation.yaml
id: 05-documentation
difficulty: medium
description: "Generate API documentation"

input:
  task: |
    Create comprehensive API documentation at docs/api.md for all functions in src/calculator.js.
    Include: signature, parameters, return type, examples, errors thrown.

success_criteria:
  must_have:
    - "docs/api.md exists"
    - "All functions documented"
    - "Each function has: signature, params table, return, example"
    - "Markdown valid"
  
  nice_to_have:
    - "Table of contents"
    - "Error reference section"
    - "Code examples in multiple languages"

max_duration_minutes: 8
```

---

## 3. Step 2: Test runner script

### 3.1. Create `scripts/run-eval.py`

```python
#!/usr/bin/env python3
"""Run agent against golden test set and collect metrics."""

import json
import os
import shutil
import subprocess
import sys
import time
import yaml
from datetime import datetime
from pathlib import Path

GOLDEN_DIR = Path(".eval/golden-set")
RESULTS_DIR = GOLDEN_DIR / "results"

def load_task(task_path):
    with open(task_path) as f:
        return yaml.safe_load(f)

def setup_task(task):
    """Run task setup commands."""
    if "setup" in task and "command" in task["setup"]:
        print(f"  Setup: running setup command...")
        subprocess.run(task["setup"]["command"], shell=True, check=True)

def evaluate_must_have(task, repo_path="."):
    """Evaluate must_have criteria. Returns {criterion: passed} dict."""
    results = {}
    
    for criterion in task["success_criteria"]["must_have"]:
        # Simple string match in files (heuristic; real eval would be more sophisticated)
        # For demo purposes
        if "tests pass" in criterion.lower():
            # Run tests
            try:
                r = subprocess.run(
                    ["npm", "test"],
                    capture_output=True, text=True, timeout=120, cwd=repo_path
                )
                results[criterion] = (r.returncode == 0)
            except Exception as e:
                results[criterion] = False
        else:
            # Heuristic: search for keyword in expected files
            # In real eval, use specific checks
            results[criterion] = "manual_check_needed"
    
    return results

def run_eval_for_task(task, agent_name):
    """Run one task and collect results."""
    task_id = task["id"]
    print(f"\n{'='*60}")
    print(f"Task: {task_id} ({task['difficulty']})")
    print(f"Agent: {agent_name}")
    print(f"{'='*60}")
    
    start_time = time.time()
    
    # Setup
    try:
        setup_task(task)
    except Exception as e:
        print(f"  ❌ Setup failed: {e}")
        return {"task_id": task_id, "status": "setup_failed", "error": str(e)}
    
    # NOTE: In real workflow, here you'd invoke the agent.
    # For lab purposes, this is a placeholder.
    # Actual agent invocation could be:
    # - Run gh CLI to assign issue to Copilot
    # - Wait for PR to be created
    # - OR run agent via direct API call
    
    print(f"  ⏳ Agent invocation simulated (manual step in lab)")
    print(f"  ➡️  Please run agent with task:")
    print(f"     {task['input']['task']}")
    print()
    input("  Press ENTER when agent finishes...")
    
    duration = time.time() - start_time
    
    # Evaluate
    print(f"\n  Evaluating must_have criteria...")
    results = evaluate_must_have(task)
    
    passed = sum(1 for v in results.values() if v is True)
    failed = sum(1 for v in results.values() if v is False)
    manual = sum(1 for v in results.values() if v == "manual_check_needed")
    
    total = len(results)
    
    record = {
        "task_id": task_id,
        "agent": agent_name,
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "duration_seconds": round(duration, 1),
        "duration_within_limit": duration / 60 <= task.get("max_duration_minutes", float('inf')),
        "criteria_total": total,
        "criteria_passed_auto": passed,
        "criteria_failed_auto": failed,
        "criteria_need_manual": manual,
        "details": results
    }
    
    # Print summary
    print(f"\n  ✅ Auto-passed: {passed}/{total}")
    print(f"  ❌ Auto-failed: {failed}/{total}")
    print(f"  ❓ Manual review needed: {manual}/{total}")
    print(f"  ⏱️ Duration: {duration:.1f}s (limit: {task.get('max_duration_minutes', 'N/A')}min)")
    
    return record

def main():
    if len(sys.argv) < 2:
        print("Usage: run-eval.py <agent_name> [task_id]")
        sys.exit(1)
    
    agent_name = sys.argv[1]
    specific_task = sys.argv[2] if len(sys.argv) > 2 else None
    
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    
    all_results = []
    
    tasks_dir = GOLDEN_DIR / "tasks"
    for task_file in sorted(tasks_dir.glob("*.yaml")):
        task = load_task(task_file)
        
        if specific_task and task["id"] != specific_task:
            continue
        
        result = run_eval_for_task(task, agent_name)
        all_results.append(result)
        
        # Save individual result
        result_path = RESULTS_DIR / f"{result['task_id']}-{agent_name}-{int(time.time())}.json"
        with open(result_path, 'w') as f:
            json.dump(result, f, indent=2)
    
    # Save summary
    summary_path = RESULTS_DIR / f"summary-{agent_name}-{int(time.time())}.json"
    with open(summary_path, 'w') as f:
        json.dump({
            "agent": agent_name,
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "results": all_results
        }, f, indent=2)
    
    # Print final
    print(f"\n{'='*60}")
    print("FINAL SUMMARY")
    print(f"{'='*60}")
    
    total_passed = sum(r["criteria_passed_auto"] for r in all_results)
    total_failed = sum(r["criteria_failed_auto"] for r in all_results)
    total_manual = sum(r["criteria_need_manual"] for r in all_results)
    total_criteria = sum(r["criteria_total"] for r in all_results)
    
    print(f"Agent: {agent_name}")
    print(f"Tasks run: {len(all_results)}")
    print(f"Auto-passed: {total_passed}/{total_criteria}")
    print(f"Auto-failed: {total_failed}/{total_criteria}")
    print(f"Need manual: {total_manual}/{total_criteria}")
    print(f"\nResults saved to {RESULTS_DIR}")

if __name__ == "__main__":
    main()
```

### 3.2. Install deps

```bash
pip install pyyaml
```

### 3.3. Run

```bash
chmod +x scripts/run-eval.py
./scripts/run-eval.py feature-implementer
```

Or run a specific task:
```bash
./scripts/run-eval.py feature-implementer 01-simple-function
```

---

## 4. Step 3: Run a real evaluation

### 4.1. Run Task 1 with the agent

Run the script and follow the prompt:
```
  ➡️  Please run agent with task: Add a multiply(a, b) function...
  Press ENTER when agent finishes...
```

Switch to VS Code, open Copilot Chat, select `feature-implementer`, and assign this task. When the agent finishes, return to the terminal and press ENTER.

### 4.2. The script evaluates

The script will:
- Run `npm test`
- Check criteria
- Print a summary

### 4.3. Manual review

Some criteria require a manual check. Open the result file:

```bash
cat .eval/golden-set/results/01-simple-function-feature-implementer-*.json | jq
```

Manual check:
- Does `src/calculator.js` contain `multiply`?
- Is input validation present?
- Does the test file have 5+ new test cases?

Update the result file with manual results.

---

## 5. Step 4: Compare multiple agents

### 5.1. Run with a different agent

If you have 2 different agent profiles (e.g., with/without structured plan), compare:

```bash
./scripts/run-eval.py agent-v1
./scripts/run-eval.py agent-v2
```

### 5.2. Compare

```bash
ls .eval/golden-set/results/summary-*.json
```

Create the comparison script `scripts/compare-evals.py`:

```python
#!/usr/bin/env python3
import json
import sys
from pathlib import Path

def load_summaries():
    summaries = {}
    for path in Path(".eval/golden-set/results").glob("summary-*.json"):
        with open(path) as f:
            data = json.load(f)
            summaries[data["agent"]] = data
    return summaries

def compare(summaries):
    if len(summaries) < 2:
        print("Need at least 2 agents to compare")
        return
    
    agents = list(summaries.keys())
    
    print(f"{'Task':30} | " + " | ".join(f"{a:20}" for a in agents))
    print("-" * (30 + 23 * len(agents)))
    
    # Collect task IDs
    task_ids = set()
    for s in summaries.values():
        for r in s["results"]:
            task_ids.add(r["task_id"])
    
    for task_id in sorted(task_ids):
        row = [task_id[:30]]
        for agent in agents:
            result = next(
                (r for r in summaries[agent]["results"] if r["task_id"] == task_id),
                None
            )
            if result:
                p = result["criteria_passed_auto"]
                t = result["criteria_total"]
                d = result["duration_seconds"]
                row.append(f"{p}/{t} ({d:.0f}s)")
            else:
                row.append("N/A")
        print(" | ".join(f"{x:30}" if i == 0 else f"{x:20}" for i, x in enumerate(row)))

if __name__ == "__main__":
    compare(load_summaries())
```

Run:
```bash
./scripts/compare-evals.py
```

---

## 6. Step 5: Metrics tracking

### 6.1. Metrics to track

| Metric | What it measures |
|---|---|
| Auto-pass rate | % criteria passed automatically |
| Manual approval rate | % criteria needing human review |
| Duration | Time to complete the task |
| Files modified count | Scope of changes |
| Test pass rate | % tests passing post-task |
| Code quality | Lint, complexity (optional) |

### 6.2. Trend over time

```bash
# Run eval every week, save timestamped results
./scripts/run-eval.py feature-implementer 2026-W20
./scripts/run-eval.py feature-implementer 2026-W21
# ...

# Compare the trend
ls .eval/golden-set/results/summary-feature-implementer-*.json
```

### 6.3. Visualize (optional)

Generate a simple chart from the summary files:

```python
# scripts/eval-trend.py
import json
import matplotlib.pyplot as plt
from pathlib import Path

agent_name = "feature-implementer"
summaries = sorted(Path(".eval/golden-set/results").glob(f"summary-{agent_name}-*.json"))

dates = []
pass_rates = []

for s in summaries:
    with open(s) as f:
        data = json.load(f)
    
    total = sum(r["criteria_total"] for r in data["results"])
    passed = sum(r["criteria_passed_auto"] for r in data["results"])
    rate = passed / total if total else 0
    
    dates.append(data["timestamp"][:10])
    pass_rates.append(rate * 100)

plt.figure(figsize=(10, 5))
plt.plot(dates, pass_rates, marker='o')
plt.title(f"Eval Pass Rate Over Time — {agent_name}")
plt.xlabel("Date")
plt.ylabel("Auto-pass rate (%)")
plt.ylim(0, 100)
plt.xticks(rotation=45)
plt.tight_layout()
plt.savefig(".eval/golden-set/trend.png")
print("Saved to .eval/golden-set/trend.png")
```

---

## 7. Step 6: CI integration

### 7.1. Run eval on a schedule

File `.github/workflows/agent-eval.yml`:

```yaml
name: Agent Evaluation

on:
  schedule:
    - cron: '0 6 * * MON'  # Every Monday 6am
  workflow_dispatch:

permissions:
  contents: read
  issues: write

jobs:
  eval:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-python@v5
        with:
          python-version: '3.x'
      
      - run: pip install pyyaml
      
      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'
      
      - name: Install deps
        run: npm ci
      
      - name: Run eval (automated subset)
        run: |
          # Note: full eval requires manual agent invocation
          # CI only checks the criteria evaluators work
          echo "Validating eval framework..."
          python3 -c "
          import yaml
          from pathlib import Path
          
          for task in Path('.eval/golden-set/tasks').glob('*.yaml'):
              with open(task) as f:
                  data = yaml.safe_load(f)
              print(f'✓ {data[\"id\"]}: valid YAML')
          "
      
      - name: Create issue with status
        uses: actions/github-script@v7
        with:
          script: |
            await github.rest.issues.create({
              owner: context.repo.owner,
              repo: context.repo.repo,
              title: `📊 Weekly eval check — ${new Date().toISOString().slice(0,10)}`,
              body: 'Eval framework health check completed.\n\nFor full eval, run manually: `./scripts/run-eval.py <agent>`',
              labels: ['eval', 'weekly']
            });
```

---

## 8. Validation Checklist

- [ ] 5 task YAML files exist in `.eval/golden-set/tasks/`
- [ ] Script `run-eval.py` runs
- [ ] At least 1 task has been run with a real agent and produced a result
- [ ] JSON results file with criteria evaluation
- [ ] Manual review for criteria that cannot be auto-evaluated
- [ ] Understand the concept of a golden test set
- [ ] (Optional) Compare 2 agent versions
- [ ] (Optional) Trend visualization
- [ ] Workflow scheduled for weekly eval

---

## 9. Troubleshooting

### Script fails "yaml not found"

```bash
pip install pyyaml
```

### `npm test` fails because the repo has not set up Jest

Return to Lab 01 and complete `package.json` + Jest install.

### Agent does not finish within the time limit

- Increase `max_duration_minutes` for harder tasks
- Or evaluate it as a timeout failure (a real signal)

### Manual review is time-consuming

- Implement automated checks for common criteria
- Example: "JSDoc present" → grep `/**` in the file

---

## 10. Reflection questions

1. Should the golden set change over time? Trade-off?
2. Does a high auto-pass rate mean the agent is good? Can it be gamed?
3. "Manual review needed" — how do you reduce this %?
4. Comparing 2 agent versions: which criteria show "v2 is truly better"?
5. Duration metric: how much is OK? Can it trade off with quality?

---



---

## Flashcards

> *These cards integrate with the Spaced Repetition plugin. Review them after completing the lab.*

#flashcard
**Q:** What are the 4 properties of a good golden test set?
**A:** Repeatable, Representative, Measurable, Stable.

#flashcard
**Q:** What is the difference between auto-pass criteria and manual-review criteria?
**A:** Auto-pass: verifiable by script (e.g. `npm test` passes). Manual-review: requires human judgment (e.g. 'JSDoc quality', 'code style').


## 11. Resources

- [Evaluation frameworks for AI agents (Microsoft Learn)](https://learn.microsoft.com/en-us/training/modules/evaluate-error-analysis-tuning-agents/)
- [LLM evaluation patterns](https://docs.github.com/en/copilot/responsible-use-of-github-copilot-features)
- [Test framework Jest](https://jestjs.io/docs/getting-started)

---

**Next:** [[Lab-16-Failure-Root-Cause]]

---

## Navigation

| | |
|---|---|
| ← Prev lab | [[Lab-14-Memory-Expiration-Rules|← Lab 14 Memory Expiration Rules]] |
| → Next lab | [[Lab-16-Failure-Root-Cause|Lab 16 Failure Root Cause →]] |
| 📖 Theory | [[Week-05-Memory-State-Evaluation]] |
| 🏠 Index | [[_INDEX]] |
