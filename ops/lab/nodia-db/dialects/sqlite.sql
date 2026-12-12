CREATE TABLE waypoint (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL
);

CREATE TABLE survey (
  id INTEGER PRIMARY KEY,
  waypoint_id INTEGER,
  status TEXT NOT NULL DEFAULT 'queued',
  FOREIGN KEY (waypoint_id) REFERENCES waypoint (id) ON DELETE SET NULL
);

CREATE INDEX ix_survey_waypoint ON survey (waypoint_id);
