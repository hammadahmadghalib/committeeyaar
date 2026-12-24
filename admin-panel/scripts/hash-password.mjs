import crypto from "crypto";
const password = process.argv[2];
if (!password) { console.error('Usage: npm run hash-password -- "YourStrongPassword"'); process.exit(1); }
const salt = crypto.randomBytes(16).toString("hex");
console.log(salt + ":" + crypto.scryptSync(password, salt, 64).toString("hex"));
console.log("LEGACY/optional: nayi deploy mein is ki zaroorat nahi — admin password panel ki pehli-dafa setup screen se set hota hai. Ye hash sirf tab use karein jab jaan boojh kar purana ADMIN_PASSWORD_HASH env tareeqa chahiye ho. Password khud kahin na likhein, chat mein bilkul nahi.");
