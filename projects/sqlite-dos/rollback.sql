-- SPDX-License-Identifier: MIT
BEGIN;
UPDATE bw_readings SET value=37 WHERE id=2;
SELECT 'trial', sum(value) FROM bw_readings WHERE sensor='light';
ROLLBACK;
SELECT 'after rollback', sum(value) FROM bw_readings WHERE sensor='light';
