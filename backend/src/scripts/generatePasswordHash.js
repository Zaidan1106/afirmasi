import 'dotenv/config';
import bcrypt from 'bcryptjs';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const rl = readline.createInterface({ input: stdin, output: stdout });

try {
  const password = await rl.question('Enter a new admin password (minimum 12 characters): ');
  if (password.length < 12) {
    throw new Error('Password must be at least 12 characters.');
  }

  const hash = await bcrypt.hash(password, 12);
  console.log('\nCopy this hash into Render as ADMIN_PASSWORD_HASH:\n');
  console.log(hash);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rl.close();
}
