#!/usr/bin/env python3
"""
Jira Cloud Automation Script for HBDT Platform.
Interacts with Jira Cloud REST API v3 to inspect and update issues.
Zero external dependencies required (uses Python standard library).
"""

import os
import sys
import json
import base64
import urllib.request
import urllib.error
import urllib.parse
from pathlib import Path


def load_env_file(filepath: Path) -> dict:
    """Load key-value pairs from a .env file."""
    env = {}
    if not filepath.exists():
        return env
    with open(filepath, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip("\"'")
    return env


def get_config():
    """Retrieve Jira configuration from environment or .env.jira file."""
    root_dir = Path(__file__).resolve().parent.parent
    env_file = root_dir / ".env.jira"
    file_env = load_env_file(env_file)

    base_url = os.environ.get("JIRA_BASE_URL") or file_env.get("JIRA_BASE_URL", "")
    email = os.environ.get("JIRA_EMAIL") or file_env.get("JIRA_EMAIL", "")
    api_token = os.environ.get("JIRA_API_TOKEN") or file_env.get("JIRA_API_TOKEN", "")

    if not base_url or not email or not api_token:
        print("[ERROR] Missing required Jira credentials.", file=sys.stderr)
        print("Please configure JIRA_BASE_URL, JIRA_EMAIL, and JIRA_API_TOKEN in .env.jira or environment.", file=sys.stderr)
        sys.exit(1)

    base_url = base_url.rstrip("/")
    auth_str = f"{email}:{api_token}"
    auth_header = "Basic " + base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")

    return base_url, auth_header


def make_request(endpoint: str, method: str = "GET", payload: dict = None) -> dict:
    """Execute authenticated HTTP request to Jira REST API v3."""
    base_url, auth_header = get_config()
    url = f"{base_url}{endpoint}"

    data = None
    headers = {
        "Authorization": auth_header,
        "Accept": "application/json",
        "Content-Type": "application/json",
        "User-Agent": "HBDT-Jira-Automation/1.0"
    }

    if payload is not None:
        data = json.dumps(payload).encode("utf-8")

    req = urllib.request.Request(url, data=data, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            status_code = resp.getcode()
            if status_code == 204 or resp.length == 0:
                return {"status": "success", "code": status_code}
            body = resp.read().decode("utf-8")
            return json.loads(body) if body else {"status": "success", "code": status_code}
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8")
        print(f"[HTTP {e.code}] Request failed: {e.reason}", file=sys.stderr)
        print(f"Details: {error_body}", file=sys.stderr)
        sys.exit(1)
    except Exception as e:
        print(f"[ERROR] Connection failed: {e}", file=sys.stderr)
        sys.exit(1)


def cmd_test():
    """Verify Jira credentials and connectivity."""
    result = make_request("/rest/api/3/myself")
    display_name = result.get("displayName", "Unknown")
    email = result.get("emailAddress", "N/A")
    account_id = result.get("accountId", "N/A")
    print(f"[SUCCESS] Jira connection verified successfully!")
    print(f"  User: {display_name} ({email})")
    print(f"  Account ID: {account_id}")


def cmd_issues(project_key: str = "HBDT", limit: int = 10):
    """List recent issues for a given Jira project."""
    jql = f"project={project_key} ORDER BY created DESC"
    encoded_jql = urllib.parse.quote(jql)
    endpoint = f"/rest/api/3/search/jql?jql={encoded_jql}&maxResults={limit}&fields=summary,status,assignee"
    result = make_request(endpoint)
    issues = result.get("issues", [])
    print(f"Recent {len(issues)} issues in project [{project_key}]:")
    print(f"{'Key':<12} | {'Status':<16} | {'Assignee':<24} | {'Summary'}")
    print("-" * 80)
    for i in issues:
        key = i.get("key", "N/A")
        fields = i.get("fields", {})
        status = fields.get("status", {}).get("name", "N/A")
        assignee = fields.get("assignee", {})
        assignee_name = assignee.get("displayName", "Unassigned") if assignee else "Unassigned"
        summary = fields.get("summary", "")
        print(f"{key:<12} | {status:<16} | {assignee_name:<24} | {summary}")


def cmd_get(issue_key: str):
    """Retrieve details for a specific Jira issue."""
    result = make_request(f"/rest/api/3/issue/{issue_key}")
    fields = result.get("fields", {})
    summary = fields.get("summary", "")
    status = fields.get("status", {}).get("name", "Unknown")
    assignee = fields.get("assignee", {})
    assignee_name = assignee.get("displayName", "Unassigned") if assignee else "Unassigned"
    
    print(f"Issue: [{issue_key}] {summary}")
    print(f"  Status:   {status}")
    print(f"  Assignee: {assignee_name}")


def cmd_list_transitions(issue_key: str):
    """List available workflow transitions for an issue."""
    result = make_request(f"/rest/api/3/issue/{issue_key}/transitions")
    transitions = result.get("transitions", [])
    print(f"Available transitions for [{issue_key}]:")
    for t in transitions:
        t_id = t.get("id")
        t_name = t.get("name")
        to_status = t.get("to", {}).get("name", "")
        print(f"  - ID: {t_id:<5} | Name: '{t_name}' -> Target Status: '{to_status}'")


def cmd_status(issue_key: str, target_name_or_id: str):
    """Transition an issue to a target status."""
    result = make_request(f"/rest/api/3/issue/{issue_key}/transitions")
    transitions = result.get("transitions", [])
    
    matched_id = None
    target_lower = target_name_or_id.strip().lower()
    for t in transitions:
        if t.get("id") == target_name_or_id:
            matched_id = t.get("id")
            break
        if t.get("name", "").lower() == target_lower or t.get("to", {}).get("name", "").lower() == target_lower:
            matched_id = t.get("id")
            break

    if not matched_id:
        print(f"[ERROR] Transition '{target_name_or_id}' not found for [{issue_key}].", file=sys.stderr)
        cmd_list_transitions(issue_key)
        sys.exit(1)

    payload = {"transition": {"id": matched_id}}
    make_request(f"/rest/api/3/issue/{issue_key}/transitions", method="POST", payload=payload)
    print(f"[SUCCESS] Issue [{issue_key}] transitioned to '{target_name_or_id}'.")


def cmd_comment(issue_key: str, comment_text: str):
    """Add a comment in Atlassian Document Format (ADF) to an issue."""
    payload = {
        "body": {
            "type": "doc",
            "version": 1,
            "content": [
                {
                    "type": "paragraph",
                    "content": [
                        {
                            "type": "text",
                            "text": comment_text
                        }
                    ]
                }
            ]
        }
    }
    make_request(f"/rest/api/3/issue/{issue_key}/comment", method="POST", payload=payload)
    print(f"[SUCCESS] Comment added to [{issue_key}].")


def print_help():
    print("Usage: python scripts/jira_sync.py <command> [arguments]")
    print("\nCommands:")
    print("  test                                     Test connection and credentials")
    print("  issues [project_key] [limit]             List recent issues (default: HBDT 10)")
    print("  get <issue_key>                          Inspect issue summary, status, assignee")
    print("  list-transitions <issue_key>             List all allowable transitions for the issue")
    print("  status <issue_key> <status_name_or_id>   Update issue status (e.g. 'In Progress', 'Done')")
    print("  comment <issue_key> \"<comment_text>\"     Add a comment to the issue")


def main():
    if len(sys.argv) < 2:
        print_help()
        sys.exit(0)

    cmd = sys.argv[1].lower()
    if cmd == "test":
        cmd_test()
    elif cmd == "issues":
        project = sys.argv[2] if len(sys.argv) >= 3 else "HBDT"
        limit = int(sys.argv[3]) if len(sys.argv) >= 4 else 10
        cmd_issues(project, limit)
    elif cmd == "get" and len(sys.argv) >= 3:
        cmd_get(sys.argv[2])
    elif cmd == "list-transitions" and len(sys.argv) >= 3:
        cmd_list_transitions(sys.argv[2])
    elif cmd == "status" and len(sys.argv) >= 4:
        cmd_status(sys.argv[2], sys.argv[3])
    elif cmd == "comment" and len(sys.argv) >= 4:
        cmd_comment(sys.argv[2], sys.argv[3])
    else:
        print_help()
        sys.exit(1)


if __name__ == "__main__":
    main()
