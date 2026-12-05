# Query and reopen a SQLite database in FreeDOS

Open **File → Machines → 80386 → SQLite 3.46 (DOS)**. Choose the official FreeDOS 1.4 Floppy Edition ZIP or its `120m/x86BOOT.img`, the FreeDOS SQLite 3.46.1r1 ZIP, the CWSDPMI ZIP and the DJGPP 2.05 ZIP. Click **Run** and wait for `sqlite>` in Controller.

1. The guest creates a three-row sensor table, adds an index on `sensor`, and runs the starter query from the SQL tab. Controller reports `heat|19` and `light|54`.
2. In Code, add `UPDATE readings SET value=37 WHERE id=2;` before the starter query. Click **Run SQL** or the green flag while Code is active. The edited worksheet runs in FreeDOS and prints `light|61` in Controller.
3. Enter `.quit` to close the database, then click **LAB.DB**. **Save image** also preserves the exact worksheet as `QUERY.SQL`. Use **Open** and **Save** in the Code menu for standalone `.sql` files.
4. Open the same Machines entry, select the setup files again, and choose the exported database under **Saved LAB.DB (optional)**. The fresh guest reports `heat|19` and `light|61`. Enter `PRAGMA integrity_check;` to verify the saved database.

This lesson uses a single SQLite process and an in-memory rollback journal. The DOS build omits WAL and sync and disables advisory locking in its DJGPP port. The checked path covers completed writes, normal exit and database reopening. The DOS executable uses short paths relative to drive A:. Imports accept rollback-format SQLite databases up to 512 KiB. The packaged query expects the lesson's `readings` table. Each worksheet run starts a new guest with the starter database or a copy of the file picked in Machines. To carry interactive writes into a later run, export the completed database and choose it as the input.

## Try a rollback and a commit

Use a fresh lesson database and run the three small worksheets in order.
They work with both SQLite profiles in Code. In the DOS profile, you can
also paste the statements into the guest console.

| Worksheet | Result |
|---|---|
| [seed.sql](seed.sql) | Creates the exercise table and reports `starting|54`. |
| [rollback.sql](rollback.sql) | Shows a trial total of `61`, then restores the total of `54`. |
| [commit.sql](commit.sql) | Commits the same update and reports `after commit|61`. |

For a cross-machine exercise, run the seed in in-app SQLite and export the
database. Open the export as **Saved LAB.DB (optional)** in the DOS profile.
Run the rollback and commit worksheets there. Enter `.quit` to close SQLite,
save **LAB.DB**, then import it back into the in-app profile. Run:

```sql
PRAGMA integrity_check;
SELECT sum(value) FROM bw_readings WHERE sensor='light';
```

The reopened database should report `ok` and `61`. The two Code profiles
are tracked in [Brickwright #2059](https://github.com/CrispStrobe/brickwright/pull/2059)
and [#2061](https://github.com/CrispStrobe/brickwright/pull/2061).

The [MIT-licensed worksheets](LICENSE) add less than 1 KiB of source.
A host check uses Node.js 22.13 or later to verify rollback, commit, and
reopening the database on a fresh connection:

```sh
node projects/sqlite-dos/proof.mjs
```

## Headless FreeDOS transaction check

From the Media Lab root, use Node.js 22.13 or later, unzip, and the Board
checkout used by Media Lab CI.

```sh
BW_BOARD_DIR=/path/to/bw-board node projects/sqlite-dos/proof-dos.mjs
```

The check seeds a database in host SQLite and attaches it on the guest
floppy. It runs both transaction worksheets in a single FreeDOS SQLite
session, closes the database, and reads it back from the guest disk. A
fresh host connection checks the total, index, and database integrity.

## Package pins

- [FreeDOS 1.4 Floppy Edition](https://download.freedos.org/1.4/FD14-FloppyEdition.zip).
- [FreeDOS SQLite 3.46.1r1 ZIP](https://fd.lod.bz/repos/latest/devel/sqlite.zip), SHA-256 `5719e6d077291b6838cc1662e3c1a62510c5fbc04a26c6e339cbec16f5a8cb90`. Brickwright uses `DEVEL/SQLITE/SQLITE3.EXE` and its notices from the local archive. The archive includes the exact source and DOS build patch in `SOURCE/SQLITE/SOURCES.ZIP`. The original SQLite core is public domain. [FreeDOS package record](https://fd.lod.bz/repos/latest/html/en/devel/sqlite/20250410.0/index.html) · [SQLite dedication](https://sqlite.org/copyright.html)
- [FreeDOS CWSDPMI 7a ZIP](https://www.ibiblio.org/pub/micro/pc-stuff/freedos/files/repositories/1.4/tools/cwsdpmi.zip), SHA-256 `6ae65336f780e54dee889b5ac865992cf72738717aff5565ef84ccba3459e141`. The app uses the ring-0 binary and retains the package notice.
- [DJGPP 2.05 ZIP](https://www.delorie.com/pub/djgpp/current/v2/djdev205.zip), SHA-256 `4557dfb6c161d326680ae5fa71f0098ac49425a1b11b90a020b83162eb705dda`. The app uses `EMU387.DXE` with the supplied notices. [Software coprocessor setup](https://delorie.delorie.com/djgpp/v2faq/faq11_1.html)

## Reproduce

```sh
node scripts/verify-sqlite-machine.mjs http://127.0.0.1:8765/ x86BOOT.img sqlite.zip cwsdpmi.zip djdev205.zip ./lab.db
sqlite3 -readonly ./lab.db 'PRAGMA integrity_check; SELECT sensor, sum(value) FROM readings GROUP BY sensor ORDER BY sensor;'
```

QEMU with 4 MiB and hardware floating point disabled exercised the same mutation and normal exit. Host SQLite read the resulting database, returned `ok`, found the index, and verified the total of 61. A fresh QEMU guest reopened the saved file and reported the same total.

The Chromium test uses the production Machines and Controller UI. It runs edited SQL from Code, compares the direct download with the saved floppy, rejects a malformed database, and reopens the unchanged export in a fresh guest. The restored query returned 61 and the guest integrity check returned `ok`. The green flag ran a second worksheet against the restored data.
