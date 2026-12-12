#!/usr/bin/env node
import { runCli } from './cli';

const controller = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
        controller.abort();
    });
}

void runCli(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
    signal: controller.signal
}).then((code) => {
    process.exitCode = code;
});
