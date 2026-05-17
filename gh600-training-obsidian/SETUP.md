# GH-600 Vault — Setup Guide (Read first)

> Follow these steps once after opening the vault. Takes about 5 minutes.

---

## Step 1 — Open the vault

1. Download and install **Obsidian** (free): https://obsidian.md
2. Launch Obsidian → **Open folder as vault**
3. Navigate to and select the `gh600-training-obsidian/` folder
4. The vault opens with `_INDEX.md` as the home page

---

## Step 2 — Enable Community Plugins (one-time)

`Settings (gear icon) → Community Plugins → Turn on community plugins`

Then click **Browse** and install these 4 plugins:

| Plugin | What it does | How to install |
|---|---|---|
| **Dataview** | Powers the auto-generated tables on `_INDEX.md` | Search "dataview" → Install → Enable |
| **Spaced Repetition** | Turns `#flashcard` blocks into review cards | Search "spaced repetition" → Install → Enable |
| **Excalidraw** | Lets you draw diagrams inline | Search "excalidraw" → Install → Enable |
| **Kanban** | Study progress board | Search "kanban" → Install → Enable |

After installing all 4, close and reopen `_INDEX.md` — the Dataview tables will render.

---

## Step 3 — Verify the vault looks correct

- `_INDEX.md` should show **Dataview tables** (not raw code blocks)
- File explorer (left sidebar) should show `Labs/`, `Theory/`, `_INDEX.md`
- Graph view (`Ctrl/Cmd + G`) should show 30 nodes connected to each other

If the Dataview tables show as raw code, the Dataview plugin is not enabled — go back to Step 2.

---

## Step 4 — How to study with this vault

### Daily workflow

1. Open `_INDEX.md` — pick today's file from the Quick Navigation table
2. Read Theory → do the Lab for that week
3. At the end of each file, **flashcards** appear under `## Flashcards`
4. Click the **Spaced Repetition** ribbon icon → "Review flashcards" to start review

### Tags to filter by

Open the Tag Pane (right sidebar) to browse by tag. Useful filter combos:

| Goal | Tag filter |
|---|---|
| All labs, Week 3 | `#lab #week-03` |
| High-weight exam topics | `#exam-prep` or `#week-08` |
| Defense in Depth content | `#defense-in-depth` |
| Multi-agent content | `#multi-agent #supervisor` |
| All capstone/hard labs | `#lab` then sort by difficulty |

### Graph view tips

Press `Ctrl/Cmd + G` → you will see:
- **Blue nodes** = Theory files
- **Orange nodes** = Lab files
- **Red node** = Exam prep (Week 08)
- Nodes connected by wikilinks — the more connections, the more central the concept

Zoom in on a cluster to see which labs relate to which theory.

### Canvas (visual study map)

`New Canvas` → drag files from the file explorer onto the canvas → draw arrows between them.

Suggested canvas: **"7 Layers Defense in Depth"**
- Drag Lab 05, 09, 11, 13, 20, 21, Week 07 onto the canvas
- Label each with its layer number
- Draw arrows from "agent action" up through all 7 layers

---

## Folder structure

```
gh600-training-obsidian/
├── _INDEX.md              ← Start here every session
├── SETUP.md               ← This file
├── Theory/
│   ├── Week-01-...md
│   ├── Week-02-...md
│   └── ... (8 files)
└── Labs/
    ├── Lab-01-...md
    ├── Lab-02-...md
    └── ... (21 files)
```

---

## Keyboard shortcuts (Obsidian defaults)

| Action | Shortcut |
|---|---|
| Open file switcher | `Ctrl/Cmd + O` |
| Global search | `Ctrl/Cmd + Shift + F` |
| Toggle edit / preview | `Ctrl/Cmd + E` |
| Open Graph view | `Ctrl/Cmd + G` |
| Open command palette | `Ctrl/Cmd + P` |
| Follow wikilink | `Ctrl/Cmd + click` |
| Back / Forward | `Ctrl/Cmd + Alt + ←/→` |

---

*Good luck on GH-600 — remember: `GH600Flanders` for 80% off beta exam, valid until 31 May 2026.*
