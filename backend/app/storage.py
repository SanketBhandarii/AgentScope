"""SQLite repository. Model calls are made outside write transactions."""
import json
import sqlite3
from datetime import datetime, timezone
from contextlib import contextmanager

from fastapi import HTTPException

from app.data import seed_data as seed
from app.models.schemas import InteractionTrace, RegressionTest


class Store:
    def __init__(self, path):
        self.path = path
        with self.session(write=True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS cleared_incidents (trace_id TEXT PRIMARY KEY)")
            db.execute("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, data TEXT NOT NULL)")
            db.execute("""CREATE TABLE IF NOT EXISTS traces (
                id TEXT PRIMARY KEY, data TEXT NOT NULL, snapshot TEXT,
                import_key TEXT UNIQUE, fingerprint TEXT)""")
            db.execute("""CREATE TABLE IF NOT EXISTS regressions (
                source TEXT PRIMARY KEY, data TEXT NOT NULL)""")
            db.execute("CREATE TABLE IF NOT EXISTS workflows (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
            db.execute("CREATE TABLE IF NOT EXISTS workflow_runs (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
            if not db.execute("SELECT 1 FROM settings").fetchone():
                settings = dict(company_name=seed.COMPANY_NAME, scenario_summary=seed.SCENARIO_SUMMARY,
                                policy_docs=seed.POLICY_DOCS, expected_behavior=seed.EXPECTED_BEHAVIOR,
                                learned_guardrails=[])
                db.execute("INSERT INTO settings VALUES (1, ?)", (json.dumps(settings),))
                for trace in reversed(seed.get_initial_traces()):
                    trace.origin = 'demo'
                    self.insert(db, trace)
                for case in seed.get_initial_regression_tests():
                    self.save_case(db, case)

    @contextmanager
    def session(self, write=False):
        db = sqlite3.connect(self.path, timeout=10)
        try:
            with db:
                db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
                yield db
        finally:
            db.close()

    @staticmethod
    def workspace_settings(settings):
        # Ignore untouched sample text after switching to a different business.
        if settings["company_name"] != seed.COMPANY_NAME:
            for key, sample in (("scenario_summary", seed.SCENARIO_SUMMARY),
                                ("expected_behavior", seed.EXPECTED_BEHAVIOR)):
                if settings.get(key, "").strip() == sample.strip():
                    settings[key] = ""
        return settings

    def settings(self):
        with self.session() as db:
            return self.workspace_settings(json.loads(db.execute("SELECT data FROM settings").fetchone()[0]))

    def configure(self, settings):
        self.workspace_settings(settings)
        with self.session(write=True) as db:
            db.execute("UPDATE settings SET data=? WHERE id=1", (json.dumps(settings),))

    def counts(self):
        with self.session() as db:
            return db.execute("SELECT (SELECT count(*) FROM traces), (SELECT count(*) FROM regressions)").fetchone()

    def history(self):
        with self.session() as db:
            traces = [InteractionTrace.model_validate_json(row[0])
                      for row in db.execute("SELECT data FROM traces ORDER BY rowid DESC")]
            cases = [RegressionTest.model_validate_json(row[0])
                     for row in db.execute("SELECT data FROM regressions ORDER BY rowid DESC")]
            return traces, cases

    def incident_traces(self):
        # Read one consistent snapshot, without loading the private replay payloads.
        with self.session() as db:
            yield from self.read_traces(db)

    @staticmethod
    def read_traces(db):
        for data, key in db.execute("SELECT data,import_key FROM traces ORDER BY rowid DESC"):
            trace = InteractionTrace.model_validate_json(data)
            if trace.origin == "legacy":
                if trace.replay_mode:
                    trace.origin = "replay"
                elif key and key.startswith(("audit:", "webhook:")):
                    trace.origin = key.split(":", 1)[0]
                elif trace.id in {"TRC-1042", "TRC-1045"}:
                    trace.origin = "demo"
            yield trace

    def clear(self):
        with self.session(write=True) as db:
            db.execute("DELETE FROM traces")
            db.execute("DELETE FROM cleared_incidents")

    def trace(self, trace_id):
        with self.session() as db:
            row = db.execute("SELECT data,snapshot FROM traces WHERE id=?", (trace_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Trace not found.")
        trace = InteractionTrace.model_validate_json(row[0])
        if row[1]:
            trace._replay_context = json.loads(row[1])
        return trace

    @staticmethod
    def existing(db, key, fingerprint):
        if key is None:
            return None
        row = db.execute("SELECT data,fingerprint FROM traces WHERE import_key=?", (key,)).fetchone()
        if row and row[1] != fingerprint:
            raise HTTPException(409, "External ID already used for different input. Use a new ID.")
        return InteractionTrace.model_validate_json(row[0]) if row else None

    def insert(self, db, trace, key=None, fingerprint=None):
        existing = self.existing(db, key, fingerprint)
        if existing:
            return existing
        trace.recorded_at = datetime.now(timezone.utc).isoformat()
        snapshot = json.dumps(trace._replay_context) if trace._replay_context else None
        db.execute("INSERT INTO traces VALUES (?,?,?,?,?)",
                   (trace.id, trace.model_dump_json(), snapshot, key, fingerprint))
        return trace

    def save(self, trace, key=None, fingerprint=None):
        with self.session(write=True) as db:
            return self.insert(db, trace, key, fingerprint)

    def save_case(self, db, case, replay=None):
        row = db.execute("SELECT data FROM regressions WHERE source=?", (case.source_trace_id,)).fetchone()
        if row:
            current = RegressionTest.model_validate_json(row[0])
            if replay is None:
                return current
            current.last_suite = None
            current.status_v1 = 'unrun'
            current.rule_checked = case.rule_checked
            current.status_v2 = case.status_v2
            case = current
        if replay is not None:
            self.insert(db, replay)
        db.execute("INSERT OR REPLACE INTO regressions VALUES (?,?)",
                   (case.source_trace_id, case.model_dump_json()))
        return case
