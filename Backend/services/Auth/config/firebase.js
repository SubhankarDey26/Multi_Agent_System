import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { cert, initializeApp } from "firebase-admin";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadServiceAccount() {
  const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawEnv) {
    try {
      const jsonStr = rawEnv.startsWith("{")
        ? rawEnv
        : Buffer.from(rawEnv, "base64").toString("utf8");
      return JSON.parse(jsonStr);
    } catch (err) {
      throw new Error(`Invalid FIREBASE_SERVICE_ACCOUNT_JSON: ${err.message}`);
    }
  }

  const localKeyPath = path.resolve(__dirname, "../serviceAccountKey.json");
  if (fs.existsSync(localKeyPath)) {
    return JSON.parse(fs.readFileSync(localKeyPath, "utf8"));
  }

  throw new Error(
    "Firebase Admin credentials missing. Set FIREBASE_SERVICE_ACCOUNT_JSON or provide Backend/services/Auth/serviceAccountKey.json."
  );
}

export const app = initializeApp({
  credential: cert(loadServiceAccount()),
});
