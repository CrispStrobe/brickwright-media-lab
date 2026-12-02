-- SPDX-License-Identifier: MIT
BEGIN;
UPDATE bw_readings SET value=37 WHERE id=2;
COMMIT;
SELECT 'after commit', sum(value) FROM bw_readings WHERE sensor='light';
