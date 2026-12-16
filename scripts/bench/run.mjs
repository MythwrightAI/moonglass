import { spawn } from 'node:child_process';

/** Runs a program to its end: whether it went well, and the last of what it said. */
export const run = (command, args, cwd) =>
  new Promise((done) => {
    const child = spawn(command, args, { cwd });
    let said = '';
    child.stdout.on('data', (one) => (said += one));
    child.stderr.on('data', (one) => (said += one));
    child.on('close', (code) => done({ ok: code === 0, said: said.trim() }));
    child.on('error', (error) => done({ ok: false, said: error.message }));
  });
