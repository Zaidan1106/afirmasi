import 'dotenv/config';
import bcrypt from 'bcryptjs';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const rl = readline.createInterface({
    input: stdin,
    output: stdout
});

const password = await rl.question('Enter your admin password: ');

if (password.length < 1) {
    console.log('Password must be at least 12 characters.');
    rl.close();
    process.exit(1);
}

const hash = await bcrypt.hash(password, 12);

console.log('\nYour password hash:\n');
console.log(hash);

rl.close();