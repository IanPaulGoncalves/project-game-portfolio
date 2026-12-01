import { spawn } from 'node:child_process';
const configs = ['vite.config.ts', 'games/nox/vite.config.ts', 'games/dont-trust-me/vite.config.ts'];
const children = configs.map(config => spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', config], { stdio: 'inherit' }));
let stopping = false;
function stop(code = 0) { if (stopping) return; stopping = true; children.forEach(child => child.kill()); process.exitCode = code; }
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
children.forEach(child => { child.on('error', error => { console.error(error); stop(1); }); child.on('exit', code => { if (!stopping) stop(code || 0); }); });
