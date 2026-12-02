-- SPDX-License-Identifier: MIT
-- Load three sensor readings for this exercise.
BEGIN;
CREATE TABLE IF NOT EXISTS bw_readings (
    id INTEGER PRIMARY KEY,
    sensor TEXT NOT NULL,
    value INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bw_readings_sensor ON bw_readings(sensor);
INSERT OR REPLACE INTO bw_readings VALUES (1,'light',24),(2,'light',30),(3,'heat',19);
COMMIT;
SELECT 'starting', sum(value) FROM bw_readings WHERE sensor='light';
