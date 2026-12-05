import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export function proveNativeGuest(project, max) {
    const {status, error, signal, stdout, stderr} = spawnSync(process.execPath, [
        fileURLToPath(new URL('run.mjs', import.meta.url)),
        '--project', fileURLToPath(new URL('.', project)),
        '--variant', '80386', '--max', String(max)
    ], {encoding: 'utf8', timeout: 240_000, maxBuffer: 8 * 1024 * 1024});
    if (error) throw error;
    if (signal || !stdout.trim()) throw new Error(stderr.trim() || `Benchmark exited with ${signal || status}`);
    const receipt = JSON.parse(stdout);
    if (status !== 0 || !receipt.success) {
        throw new Error(`${receipt.benchmark}: ${receipt.semantic?.status} (${receipt.semantic?.error?.message || status})`);
    }
    console.log(`${receipt.benchmark}: ${receipt.semantic.result.steps} steps, ${receipt.semantic.status}`);
}
