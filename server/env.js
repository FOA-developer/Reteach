// Loads .env.local, then .env, when they exist. Values already set by the host win.
import { existsSync } from 'node:fs'
for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file)
