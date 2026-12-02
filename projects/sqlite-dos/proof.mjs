// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const source = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const total = db => db.prepare("SELECT sum(value) AS total FROM bw_readings WHERE sensor='light'").get().total;
const scratch = mkdtempSync(join(tmpdir(), 'bw-sqlite-transaction-'));
const path = join(scratch, 'lab.db');

try {
    const db = new DatabaseSync(path);
    try {
        db.exec(source('seed.sql'));
        assert.equal(total(db), 54);
        db.exec(source('rollback.sql'));
        assert.equal(total(db), 54, 'rolled-back write must not survive');
        db.exec(source('commit.sql'));
        assert.equal(total(db), 61, 'committed write must be visible');
        assert.equal(db.prepare("SELECT value FROM bw_readings WHERE id=2").get().value, 37);
    } finally {
        db.close();
    }

    const bytes = readFileSync(path);
    assert.deepEqual([...bytes.subarray(18, 20)], [1, 1], 'uses the rollback database format');
    const reopened = new DatabaseSync(path, {readOnly: true});
    try {
        assert.equal(reopened.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
        assert.equal(total(reopened), 61, 'the committed write survives opening a fresh connection');
        assert.ok(reopened.prepare('PRAGMA index_list(bw_readings)').all()
            .some(row => row.name === 'bw_readings_sensor'));
    } finally {
        reopened.close();
    }
    console.log('SQLite transaction worksheets passed: baseline 54, rollback 54, commit and reopen 61, integrity ok.');
} finally {
    rmSync(scratch, {recursive: true, force: true});
}
