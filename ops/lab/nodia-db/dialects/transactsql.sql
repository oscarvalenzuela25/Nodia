CREATE TABLE [waypoint] (
  [id] INT IDENTITY(7,3) PRIMARY KEY,
  [label] NVARCHAR(80) NOT NULL
);

CREATE TABLE [survey] (
  [id] INT PRIMARY KEY,
  [waypoint_id] INT NOT NULL,
  [reviewed] BIT NOT NULL DEFAULT 0
);
