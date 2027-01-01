"""Commits what is staged through GitHub itself, so the commit is signed and shows as verified. If that fails, an ordinary push.

python .github/commit.py "message"        needs GH_TOKEN"""
import base64
import json
import os
import subprocess
import sys
from pathlib import Path

MUTATION = "mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }"


def git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout.strip()


def staged() -> dict:
    """Every staged file as GitHub wants it: the whole new content, or only the path when it was deleted."""
    parts = git("diff", "--cached", "--no-renames", "--name-status", "-z").split("\0")
    pairs = list(zip(parts[::2], parts[1::2]))
    return {"additions": [{"path": p, "contents": base64.b64encode(Path(p).read_bytes()).decode()} for s, p in pairs if s != "D"],
            "deletions": [{"path": p} for s, p in pairs if s == "D"]}


def main(message: str) -> None:
    changes = staged()
    if not any(changes.values()):
        return print("Nothing to commit.")
    git("fetch", "origin", "main")
    body = {"query": MUTATION, "variables": {"input": {
        "branch": {"repositoryNameWithOwner": os.environ["GITHUB_REPOSITORY"], "branchName": "main"},
        "message": {"headline": message}, "expectedHeadOid": git("rev-parse", "origin/main"), "fileChanges": changes}}}
    sent = subprocess.run(["gh", "api", "graphql", "--input", "-"], input=json.dumps(body), capture_output=True, text=True)
    if sent.returncode == 0 and '"oid"' in sent.stdout:
        return print("Committed and signed by GitHub.")
    print("GitHub did not take it, pushing the ordinary way.", sent.stdout[:300], sent.stderr[:300])
    git("-c", "user.name=Jaser Alsubhi", "-c", "user.email=145990967+Jaser-Alsubhi@users.noreply.github.com", "commit", "-m", message)
    git("pull", "--rebase", "origin", "main")
    git("push", "origin", "HEAD:main")


if __name__ == "__main__":
    main(sys.argv[1])
