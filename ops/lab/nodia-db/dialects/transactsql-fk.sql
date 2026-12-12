CREATE TABLE waypoint (id INT PRIMARY KEY);
CREATE TABLE survey (
  id INT PRIMARY KEY,
  waypoint_id INT,
  CONSTRAINT fk_survey_waypoint FOREIGN KEY (waypoint_id) REFERENCES waypoint (id)
);
