// Turn an admin password into the ADMIN_PASSWORD_HASH value.
// Usage:  npm run hash-password
// The password is typed in the terminal and never saved anywhere.
import { createInterface } from 'node:readline/promises';
import { hashPassword } from '../api/_lib.js';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const pw = (await rl.question('New admin password: ')).trim();
rl.close();
if (pw.length < 10) {
  console.error('Use at least 10 characters.');
  process.exit(1);
}
console.log(`\nADMIN_PASSWORD_HASH=${hashPassword(pw)}\n`);
console.log('Put that line in .env.local (local) and in Vercel > Settings > Environment Variables.');
