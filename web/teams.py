"""A team shares its list of contracts and its own rules. Three roles: the owner runs the team, an editor adds and removes, a reader only looks.

Every request proves the membership first. A stranger gets the same "none" for a team that exists and one that does not."""
import json
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from web.accounts import DAY, db, note, redeem, ticket, vault, who
from web.store import now

router = APIRouter(prefix="/api/team", include_in_schema=False)
TEAMS, PEOPLE, THINGS = 5, 30, 500


def role(run, team: str, person: str, *allowed: str) -> str:
    rows = run("SELECT role FROM members WHERE team = ? AND person = ?", team, person)
    if not rows:
        raise HTTPException(404, "none")
    if allowed and rows[0][0] not in allowed:
        raise HTTPException(403, "role")
    return rows[0][0]


def forget(run, person: str) -> None:
    """Called when an account is deleted. A team left with no owner goes too, with all it holds."""
    for team, mine in run("SELECT team, role FROM members WHERE person = ?", person):
        out(run, team, person, mine)


def out(run, team: str, person: str, mine: str) -> None:
    run("DELETE FROM members WHERE team = ? AND person = ?", team, person)
    if mine == "owner" and not run("SELECT 1 FROM members WHERE team = ? AND role = 'owner'", team):
        gone(run, team)


def gone(run, team: str) -> None:
    for table, column in (("shared", "team"), ("members", "team"), ("tokens", "owner"), ("teams", "id")):
        run(f"DELETE FROM {table} WHERE {column} = ?", team)


class Name(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class Team(BaseModel):
    team: str = Field(max_length=32)


class Invite(Team):
    role: str = Field(pattern="^(owner|editor|reader)$")


class Member(Team):
    person: str = Field(max_length=32)
    role: str = Field("", pattern="^(owner|editor|reader|)$")


class Joining(BaseModel):
    token: str = Field(max_length=100)


class Thing(Team):
    kind: str = Field(pattern="^(contract|rules)$")
    body: str = Field(max_length=30_000)


class Drop(Team):
    id: str = Field(max_length=32)


@router.get("")
def mine(user=Depends(who)):
    with db().work() as run:
        teams = run("SELECT t.id, t.name, m.role FROM members m JOIN teams t ON t.id = m.team WHERE m.person = ? ORDER BY t.made", user["id"])
        found = []
        for team, name, my in teams:
            people = run("SELECT u.id, u.mail, m.role FROM members m JOIN users u ON u.id = m.person WHERE m.team = ? ORDER BY m.made", team)
            things = run("SELECT id, kind, body, person, made FROM shared WHERE team = ? ORDER BY made DESC", team)
            mails = {p: vault().open(mail) for p, mail, _ in people}
            found.append({"id": team, "name": vault().open(name), "role": my, "people": [{"id": p, "mail": mails[p], "role": r, "me": p == user["id"]} for p, _, r in people],
                          "things": [{"id": i, "kind": k, "body": json.loads(vault().open(b)), "by": mails.get(p, ""), "made": m} for i, k, b, p, m in things]})
    return {"teams": found}


@router.post("/open")
def open_team(what: Name, request: Request, user=Depends(who)):
    team = secrets.token_hex(8)
    with db().work() as run:
        if run("SELECT COUNT(*) FROM members WHERE person = ?", user["id"])[0][0] >= TEAMS:
            raise HTTPException(409, "full")
        run("INSERT INTO teams VALUES (?, ?, ?)", team, vault().shut(what.name.strip()), now())
        run("INSERT INTO members VALUES (?, ?, 'owner', ?)", team, user["id"], now())
        note(run, user["id"], "team", request)
    return {"id": team}


@router.post("/invite")
def invite(what: Invite, user=Depends(who)):
    """A link for one person and seven days. The owner sends it himself, so no email ever leaves from here."""
    with db().work() as run:
        role(run, what.team, user["id"], "owner")
        return {"token": ticket(run, what.team, f"team {what.role}", 7 * DAY)}


@router.post("/join")
def join(what: Joining, request: Request, user=Depends(who)):
    with db().work() as run:
        for given in ("reader", "editor", "owner"):
            try:
                team = redeem(run, what.token, f"team {given}")
                break
            except HTTPException:
                continue
        else:
            raise HTTPException(400, "old link")
        if run("SELECT COUNT(*) FROM members WHERE person = ?", user["id"])[0][0] >= TEAMS or run("SELECT COUNT(*) FROM members WHERE team = ?", team)[0][0] >= PEOPLE:
            raise HTTPException(409, "full")
        if not run("SELECT 1 FROM members WHERE team = ? AND person = ?", team, user["id"]):
            run("INSERT INTO members VALUES (?, ?, ?, ?)", team, user["id"], given, now())
            note(run, user["id"], "team", request)
    return {"id": team}


@router.post("/role")
def change(what: Member, user=Depends(who)):
    """A new role, or out of the team when no role is given. A team always keeps an owner."""
    with db().work() as run:
        my = role(run, what.team, user["id"])
        if what.person != user["id"] or what.role:
            role(run, what.team, user["id"], "owner")
        theirs = role(run, what.team, what.person)
        owners = run("SELECT COUNT(*) FROM members WHERE team = ? AND role = 'owner'", what.team)[0][0]
        others = run("SELECT COUNT(*) FROM members WHERE team = ?", what.team)[0][0] - 1
        if theirs == "owner" and what.role != "owner" and owners == 1 and others:
            raise HTTPException(409, "last owner")
        if what.role:
            run("UPDATE members SET role = ? WHERE team = ? AND person = ?", what.role, what.team, what.person)
        else:
            out(run, what.team, what.person, my if what.person == user["id"] else theirs)
    return {"done": True}


@router.post("/share")
def share(what: Thing, user=Depends(who)):
    """There is one set of rules, which is replaced. Contracts are added to the list: the name, dates and score, never the text."""
    try:
        body = json.loads(what.body)
    except ValueError:
        raise HTTPException(422, "body")
    if not isinstance(body, dict):
        raise HTTPException(422, "body")
    with db().work() as run:
        role(run, what.team, user["id"], "owner", "editor")
        if what.kind == "rules":
            run("DELETE FROM shared WHERE team = ? AND kind = 'rules'", what.team)
        elif run("SELECT COUNT(*) FROM shared WHERE team = ?", what.team)[0][0] >= THINGS:
            raise HTTPException(409, "full")
        made = secrets.token_hex(8)
        run("INSERT INTO shared VALUES (?, ?, ?, ?, ?, ?)", made, what.team, what.kind, vault().shut(json.dumps(body, ensure_ascii=False)), user["id"], now())
    return {"id": made}


@router.post("/drop")
def drop(what: Drop, user=Depends(who)):
    with db().work() as run:
        role(run, what.team, user["id"], "owner", "editor")
        run("DELETE FROM shared WHERE team = ? AND id = ?", what.team, what.id)
    return {"done": True}


@router.post("/close")
def close(what: Team, user=Depends(who)):
    with db().work() as run:
        role(run, what.team, user["id"], "owner")
        gone(run, what.team)
    return {"done": True}
