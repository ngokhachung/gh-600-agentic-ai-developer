---
tags: [gh600, system, domain-map]
---

# 🗺️ GH-600 Domain Map

> Bản đồ tổng 6 domain, dùng để định hướng và tracking. Mỗi gạch đầu dòng = 1 chủ đề cần master.
> **Tick ☑️ khi đã học và làm flashcard cho topic đó.**

---

## 🔥 Domain 1: MCP Servers & Tool Integration

> **Weight: heaviest** — Dành ≥ 30% thời gian học.

- [ ] MCP protocol — kiến trúc, design principles
- [ ] MCP server lifecycle: setup, deploy, version
- [ ] Tool permissions & scoping
- [ ] Branch-based scoping in CI workflow
- [ ] Authentication & authorization với MCP
- [ ] Secrets management cho MCP server
- [ ] MCP server testing & validation
- [ ] Rate limiting & throttling
- [ ] Logging & observability của MCP calls
- [ ] Common MCP server patterns (file system, GitHub API, custom)
- [ ] Troubleshooting MCP integration issues
- [ ] MCP registry & discovery

**Self-rating (0-100):** __

→ Note tham khảo: `gh600-training-obsidian/01-MCP/`

---

## ⚙️ Domain 2: Agent Workflows & Execution Environments

- [ ] Agent execution environment setup
- [ ] Sandbox & isolation strategies
- [ ] Resource limits (CPU, memory, time)
- [ ] Environment variables & secrets in agent context
- [ ] CI/CD integration với agent workflows
- [ ] GitHub Actions for agents
- [ ] Container-based agent execution
- [ ] Long-running agent: memory strategies
- [ ] Context drift management
- [ ] State persistence & continuity
- [ ] Checkpointing & recovery
- [ ] Workflow versioning

**Self-rating (0-100):** __

---

## 🤝 Domain 3: Multi-agent Orchestration

- [ ] Orchestration patterns (sequential, parallel, hierarchical)
- [ ] Agent-to-agent communication
- [ ] Shared context vs isolated context
- [ ] Conflict resolution between agents
- [ ] Lead agent / supervisor pattern
- [ ] Specialized agents (planner, coder, reviewer, tester)
- [ ] Event-driven orchestration
- [ ] Pub/sub patterns for agents
- [ ] Failure handling in multi-agent flows
- [ ] Cost optimization (which agent does what)
- [ ] Observability across agents

**Self-rating (0-100):** __

---

## 🤖 Domain 4: AI-assisted Software Development (Copilot)

- [ ] Copilot Chat — best practices
- [ ] Copilot custom instructions (.github/copilot-instructions.md)
- [ ] Workspace context for Copilot
- [ ] Copilot Extensions
- [ ] Copilot Edits & multi-file refactoring
- [ ] Prompt engineering for code generation
- [ ] When to use AI vs write yourself
- [ ] Code review with AI
- [ ] Testing AI-generated code
- [ ] Security implications of AI code
- [ ] Copilot policies in enterprise

**Self-rating (0-100):** __

---

## 👤 Domain 5: Human-in-the-loop & Supervision

- [ ] When agents need human approval
- [ ] Permission boundaries — design
- [ ] Approval workflows in GitHub
- [ ] Code review gates for AI PRs
- [ ] Audit trails for agent actions
- [ ] Reversibility & rollback strategies
- [ ] Risk assessment per agent action
- [ ] Escalation patterns
- [ ] Notifications & alerting
- [ ] Trust calibration (when to trust agent more/less)

**Self-rating (0-100):** __

---

## 🛡️ Domain 6: AI Governance & Safe Delivery

- [ ] AI policy design at org level
- [ ] Compliance considerations (SOC2, GDPR, HIPAA)
- [ ] Data residency & agent execution
- [ ] PII handling in agent context
- [ ] Model selection criteria
- [ ] Evaluation metrics for agents
- [ ] A/B testing agent variants
- [ ] Cost monitoring & budgets
- [ ] Incident response for agent failures
- [ ] Documentation requirements
- [ ] Training & onboarding for teams using agents

**Self-rating (0-100):** __

---

## 🎯 Strategic Notes

### Topic giao thoa nhiều domain → quan trọng kép

- **Permission boundaries** xuất hiện ở domain 1, 5, 6 → đào sâu
- **Observability** xuất hiện ở domain 1, 2, 3 → đào sâu
- **Failure handling** xuất hiện ở domain 2, 3, 5 → đào sâu

### Heuristic phân bổ thời gian

- Domain 1 (MCP): 30%
- Domain 2 + 3 (Workflows + Multi-agent): 30%
- Domain 4 (Copilot): 15%
- Domain 5 (Human-in-loop): 15%
- Domain 6 (Governance): 10%

---

## 🔗 Liên kết

- [[00-System/Progress-Tracker|Dashboard]]
- [[README|Hệ thống học]]
- Repo gốc: `gh600-training-obsidian/`
- Official study guide: aka.ms/GH600-StudyGuide
