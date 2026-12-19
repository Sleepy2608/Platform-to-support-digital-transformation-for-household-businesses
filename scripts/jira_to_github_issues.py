#!/usr/bin/env python3
"""
Sync Jira Cloud issues (Task, Story, Subtask, Bug) to GitHub Issues.
Rules: .agents/jira-edit/jira_edit_agents.md
- Skips Epics
- Uses HBDT-<number> display key prefix
- Assigns native GitHub Issue Type (Feature / Task / Bug) - NO type:* or status:* labels
- Creates GitHub Milestones from Jira Sprints
- Assigns GitHub assignee (falls back to parent issue/epic assignee if Unassigned in Jira)
- Phase 1: Create all missing issues
- Phase 2: Sync native GitHub issue state (closed/completed vs open) from Jira
"""

import argparse
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR / "scripts"))
from jira_sync import make_request  # noqa: E402

REPO = "Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses"
ALLOWED_TYPES = {"Task", "Story", "Subtask", "Sub-task", "Bug"}
DISPLAY_KEY_PREFIX = "HBDT"

ASSIGNEE_MAP = {
    "Nguyễn Lê Huy Tâm": "Sleepy2608",
    "Trần thắng": "Thang414",
    "Trần Duy Tân": "dzytan",
    "Bảo Nguyễn": "Baon5824",
    "Đình Chấn Huỳnh": "Chan-2006",
    "sontran310306": "trnhongson",
}

NATIVE_ISSUE_TYPE_MAP = {
    "Story": "Feature",
    "Task": "Task",
    "Subtask": "Task",
    "Sub-task": "Task",
    "Bug": "Bug",
}

ALLOWED_REPO_LABELS = {
    "adjustment",
    "bug",
    "dependencies",
    "documentation",
    "duplicate",
    "enhancement",
    "good first issue",
    "help wanted",
    "invalid",
    "javascript",
    "python",
    "question",
    "test",
    "wontfix",
}


def classify_semantic_labels(jira_type: str, summary: str) -> list[str]:
    """Map a Jira issue to existing GitHub semantic labels (never creates new labels)."""
    s = summary.lower()
    if jira_type == "Bug" or any(k in s for k in ("debug ", " bug", "fix ")):
        return ["bug"]
    if any(k in s for k in (
        "testing", "test case", "unit & integration", "end-to-end", "uat",
    )):
        return ["test"]
    if any(k in s for k in (
        "scope & business workflows",
        "software requirement specification",
        "architecture design",
        "installation guide",
        "user manuals",
        "user requirement",
        "make use case",
        "make erd",
        "uml diagram",
        "compliance update",
        "update final docs",
        "ai docs",
        "design subscription status",
    )):
        return ["documentation"]
    if any(k in s for k in (
        "adjust ",
        "restruct ",
        "check gói nâng cấp",
        "cập nhật giao diện và thông báo",
        "kiểm tra và xác thực dữ liệu khi cập nhật",
        "phân quyền cho employee theo tài khoản owner",
        "chuyển database sang entity",
        "performance",
    )):
        return ["adjustment"]
    return ["enhancement"]


def normalize_issue_key(key: str) -> str:
    """Normalize Jira issue key prefix (e.g. SCRUM-6 -> HBDT-6) for GitHub display."""
    if "-" in key:
        _, num = key.split("-", 1)
        if num.isdigit():
            return f"{DISPLAY_KEY_PREFIX}-{num}"
    return key


def get_github_token() -> str:
    """Retrieve GitHub token from git credential manager without printing it."""
    proc = subprocess.run(
        ["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n",
        text=True,
        capture_output=True,
        check=True,
    )
    for line in proc.stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1].strip()
    raise RuntimeError("GitHub token not found in git credential store.")


def gh_request(token: str, method: str, path: str, payload: dict | None = None):
    """Execute authenticated GitHub REST API request with rate-limit retry."""
    url = f"https://api.github.com{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
        "User-Agent": "HBDT-Jira-GitHub-Sync/2.0",
    }
    for attempt in range(5):
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = resp.read().decode("utf-8")
                return json.loads(body) if body else {}
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="replace")
            if exc.code in (403, 429) and attempt < 4:
                wait = 15 * (attempt + 1)
                print(f"[RATE LIMIT] HTTP {exc.code} on {method} {path}, sleeping {wait}s...", flush=True)
                time.sleep(wait)
                continue
            raise RuntimeError(f"GitHub {method} {path} -> HTTP {exc.code}: {err_body}") from exc


def adf_to_text(node) -> str:
    """Convert Atlassian Document Format (ADF) JSON to plain Markdown text."""
    if not node:
        return ""
    if isinstance(node, str):
        return node
    ntype = node.get("type", "")
    if ntype == "text":
        return node.get("text", "")
    if ntype == "hardBreak":
        return "\n"
    children = [adf_to_text(c) for c in node.get("content", [])]
    joined = "".join(children)
    if ntype in {"paragraph", "heading", "blockquote"}:
        return joined.strip() + "\n\n"
    if ntype == "listItem":
        return "- " + joined.strip() + "\n"
    if ntype in {"bulletList", "orderedList"}:
        return joined + "\n"
    if ntype == "codeBlock":
        return f"```\n{joined.strip()}\n```\n\n"
    return joined


def is_completed_status(jira_status: str) -> bool:
    return jira_status.strip().lower() in {"done", "closed", "resolved", "completed"}


def fetch_all_jira_issues() -> list[dict]:
    issues = []
    next_token = None
    fields = "summary,description,status,issuetype,assignee,labels,priority,customfield_10020,parent"
    while True:
        url = f"/rest/api/3/search/jql?jql=project%3DSCRUM%20ORDER%20BY%20created%20ASC&maxResults=100&fields={fields}"
        if next_token:
            url += f"&nextPageToken={next_token}"
        resp = make_request(url)
        issues.extend(resp.get("issues", []))
        next_token = resp.get("nextPageToken")
        if resp.get("isLast", True) or not next_token:
            break
    return issues


def resolve_gh_assignee(ji: dict, jira_by_raw_key: dict[str, dict]) -> tuple[str | None, bool]:
    """Return (github_login, inherited_from_parent)."""
    f = ji["fields"]
    assignee_obj = f.get("assignee")
    if assignee_obj:
        return ASSIGNEE_MAP.get(assignee_obj.get("displayName", "")), False

    parent = f.get("parent")
    if parent:
        parent_issue = jira_by_raw_key.get(parent["key"])
        if parent_issue:
            parent_assignee = parent_issue["fields"].get("assignee")
            if parent_assignee:
                return ASSIGNEE_MAP.get(parent_assignee.get("displayName", "")), True
    return None, False


def ensure_milestones(token: str, jira_issues: list[dict], dry_run: bool) -> dict[str, int]:
    existing = gh_request(token, "GET", f"/repos/{REPO}/milestones?state=all&per_page=100")
    milestone_map = {m["title"]: m["number"] for m in existing}

    sprints_by_name: dict[str, dict] = {}
    for issue in jira_issues:
        for sp in issue["fields"].get("customfield_10020") or []:
            name = sp.get("name")
            if name:
                sprints_by_name[name] = sp

    for name in sorted(sprints_by_name.keys()):
        if name in milestone_map:
            continue
        sp = sprints_by_name[name]
        state = "closed" if sp.get("state") == "closed" else "open"
        payload = {
            "title": name,
            "state": state,
            "description": f"Synced from Jira Sprint (ID: {sp.get('id')})",
        }
        if sp.get("endDate"):
            payload["due_on"] = sp["endDate"]
        if dry_run:
            print(f"[DRY-RUN] Create milestone: {name} (state={state})")
            milestone_map[name] = -1
        else:
            created = gh_request(token, "POST", f"/repos/{REPO}/milestones", payload)
            milestone_map[name] = created["number"]
            print(f"[MILESTONE] Created '{name}' -> #{created['number']} ({state})")
            time.sleep(0.2)

    return milestone_map


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    token = get_github_token()
    jira_issues = fetch_all_jira_issues()
    jira_by_raw_key = {i["key"]: i for i in jira_issues}

    filtered = [i for i in jira_issues if i["fields"]["issuetype"]["name"] in ALLOWED_TYPES]
    print(f"Jira total={len(jira_issues)}, non-Epic target={len(filtered)}")

    milestone_map = ensure_milestones(token, filtered, args.dry_run)

    existing_gh = []
    page = 1
    while True:
        batch = gh_request(token, "GET", f"/repos/{REPO}/issues?state=all&per_page=100&page={page}")
        if not batch:
            break
        existing_gh.extend([i for i in batch if "pull_request" not in i])
        if len(batch) < 100:
            break
        page += 1

    existing_by_key = {}
    for gi in existing_gh:
        title = gi["title"]
        if title.startswith("[") and "]" in title:
            k = title[1:title.index("]")]
            existing_by_key[k] = gi

    # Phase 1: Create missing issues (native issue type, no type:*/status:* labels)
    tracked = []
    created_count = 0
    for ji in filtered:
        raw_key = ji["key"]
        key = normalize_issue_key(raw_key)
        f = ji["fields"]
        summary = f["summary"].strip()
        jtype = f["issuetype"]["name"]
        jstatus = f["status"]["name"]
        native_type = NATIVE_ISSUE_TYPE_MAP[jtype]
        gh_assignee, inherited = resolve_gh_assignee(ji, jira_by_raw_key)

        sprints = f.get("customfield_10020") or []
        sprint_name = sprints[-1]["name"] if sprints else None
        milestone_num = milestone_map.get(sprint_name) if sprint_name else None

        parent = f.get("parent")
        parent_key = normalize_issue_key(parent["key"]) if parent else ""
        parent_line = f"- **Parent Epic / Issue:** `{parent_key}` - {parent['fields']['summary']}\n" if parent else ""
        desc_text = adf_to_text(f.get("description")).strip()
        body = (
            f"### Jira Sync Metadata\n"
            f"- **Jira Key:** `{key}`\n"
            f"- **Work Type:** `{jtype}` (GitHub Type: `{native_type}`)\n"
            f"- **Jira Status:** `{jstatus}`\n"
            f"- **Sprint:** {sprint_name or 'N/A'}\n"
            f"{parent_line}\n"
            f"### Description\n"
            f"{desc_text if desc_text else '_No description provided in Jira._'}\n"
        )

        if key in existing_by_key or raw_key in existing_by_key:
            gh_issue = existing_by_key.get(key) or existing_by_key.get(raw_key)
            tracked.append((ji, gh_issue, native_type, gh_assignee, inherited))
            continue

        title = f"[{key}] {summary}"
        semantic_labels = classify_semantic_labels(jtype, summary)
        for lbl in semantic_labels:
            if lbl not in ALLOWED_REPO_LABELS:
                raise RuntimeError(f"Label '{lbl}' is not in ALLOWED_REPO_LABELS; ask user to confirm before creating.")
        payload = {"title": title, "body": body, "type": native_type, "labels": semantic_labels}
        if gh_assignee:
            payload["assignees"] = [gh_assignee]
        if milestone_num and milestone_num > 0:
            payload["milestone"] = milestone_num

        if args.dry_run:
            print(f"[DRY-RUN CREATE] {title} | type={native_type} | labels={semantic_labels} | assignee={gh_assignee} (inherited={inherited}) | milestone={sprint_name}")
            tracked.append((ji, {"number": -1, "state": "open", "title": title}, native_type, gh_assignee, inherited))
        else:
            gh_issue = gh_request(token, "POST", f"/repos/{REPO}/issues", payload)
            created_count += 1
            print(f"[CREATED #{gh_issue['number']}] {title} | type={native_type} | labels={semantic_labels}", flush=True)
            tracked.append((ji, gh_issue, native_type, gh_assignee, inherited))
            time.sleep(0.45)

    print(f"Phase 1 complete: created={created_count}, total_tracked={len(tracked)}")

    # Phase 2: Sync native Type, semantic labels, Assignee, and state
    updated_count = 0
    for ji, gh_issue, native_type, gh_assignee, inherited in tracked:
        jstatus = ji["fields"]["status"]["name"]
        jtype = ji["fields"]["issuetype"]["name"]
        summary = ji["fields"]["summary"].strip()
        target_state = "closed" if is_completed_status(jstatus) else "open"
        semantic_labels = classify_semantic_labels(jtype, summary)
        for lbl in semantic_labels:
            if lbl not in ALLOWED_REPO_LABELS:
                raise RuntimeError(f"Label '{lbl}' is not in ALLOWED_REPO_LABELS; ask user to confirm before creating.")

        patch_payload = {
            "type": native_type,
            "labels": semantic_labels,
            "state": target_state,
        }
        if target_state == "closed":
            patch_payload["state_reason"] = "completed"
        if gh_assignee:
            patch_payload["assignees"] = [gh_assignee]

        if args.dry_run:
            print(f"[DRY-RUN SYNC] {normalize_issue_key(ji['key'])} -> type={native_type}, labels={semantic_labels}, assignee={gh_assignee}, state={target_state}")
            continue

        gh_request(token, "PATCH", f"/repos/{REPO}/issues/{gh_issue['number']}", patch_payload)
        updated_count += 1
        time.sleep(0.25)

    print(f"Phase 2 complete: updated={updated_count} issues.")


if __name__ == "__main__":
    main()
