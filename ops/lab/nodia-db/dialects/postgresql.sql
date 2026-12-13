CREATE TYPE trip_state AS ENUM ('queued', 'done');
CREATE TYPE grid_point AS (row_no INTEGER, column_no INTEGER);

CREATE TABLE waypoint (
  id INTEGER PRIMARY KEY,
  point grid_point
);

CREATE TABLE survey (
  id INTEGER PRIMARY KEY,
  waypoint_id INTEGER NOT NULL,
  status trip_state NOT NULL DEFAULT 'queued',
  labels TEXT[],
  CONSTRAINT fk_survey_waypoint FOREIGN KEY (waypoint_id)
    REFERENCES waypoint (id) ON DELETE CASCADE
);

CREATE INDEX ix_survey_waypoint ON survey (waypoint_id);
