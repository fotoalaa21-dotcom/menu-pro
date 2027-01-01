import * as fs from 'fs';
import * as path from 'path';
import * as webpush from 'web-push';

const keys = webpush.generateVAPIDKeys();
const filePath = path.join(process.cwd(), '.vapid_secret_export.txt');
fs.writeFileSync(filePath, keys.privateKey, { encoding: 'utf-8', mode: 0o600 });
console.log("🔒 [SECURE EXPORT] Private key written safely to local file: .vapid_secret_export.txt (Permissions: 600)");
