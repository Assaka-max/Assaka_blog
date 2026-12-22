import { randomBytes, scryptSync } from 'node:crypto';

const password = process.argv[2];

if (!password) {
  console.error('用法：npm run hash-password -- "你的管理员密码"');
  console.error('建议使用 12 位以上的随机密码，并且不要把明文密码提交到 Git。');
  process.exit(1);
}

if (password.length < 8) {
  console.error('密码至少需要 8 位。');
  process.exit(1);
}

const N = 16384;
const r = 8;
const p = 1;
const salt = randomBytes(16);
const key = scryptSync(password, salt, 64, { N, r, p, maxmem: 64 * 1024 * 1024 });
const hash = ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join(':');

console.log('');
console.log('把下面这一行写进服务器部署用的 .env（与 docker-compose.yml 同目录）：');
console.log(`ADMIN_PASSWORD_HASH=${hash}`);
console.log('');
console.log('同时设置 ADMIN_USERNAME（例如 ADMIN_USERNAME=assaka）。');
