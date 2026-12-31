// Generate an ADMIN_PASSWORD_HASH value (salt:hex scrypt) for the
// admin bootstrap env vars. The password is read from stdin so it never
// lands in shell history or process arguments:
//
//   node scripts/hash-password.mjs
//   (type the admin password, press Enter)
//
// Then set on the server (e.g. Railway variables):
//   ADMIN_EMAIL=<the admin's email>
//   ADMIN_PASSWORD_HASH=<the printed value>
//   ADMIN_NAME=<optional display name>
import crypto from 'crypto';
import readline from 'readline';

const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
rl.question('Admin password (input is visible — use a private terminal): ', (password) => {
  rl.close();
  if (!password || password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  console.log(`${salt}:${hash}`);
});
