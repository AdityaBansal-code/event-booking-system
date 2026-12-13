import { execSync } from 'node:child_process'
import { ADMIN, DATABASE_URL } from './playwright.config'

/** Brings the database to the latest schema, empties it, and creates the admin, using the backend's own tools. */
export default function globalSetup() {
  // Emptying a shared or hosted database by mistake would be a disaster, so only local ones are allowed.
  if (!['@localhost:', '@127.0.0.1:'].some((host) => DATABASE_URL.includes(host))) {
    throw new Error('The end-to-end tests empty the database, so they only run against a local one')
  }

  const run = (command: string, input?: string) =>
    execSync(command, {
      cwd: '../backend',
      input,
      stdio: [input === undefined ? 'ignore' : 'pipe', 'inherit', 'inherit'],
      env: {
        ...process.env,
        DATABASE_URL,
        DATABASE_URL_UNPOOLED: DATABASE_URL,
        ADMIN_EMAIL: ADMIN.email,
        ADMIN_PASSWORD: ADMIN.password,
      },
    })

  run('npx prisma migrate deploy')
  // The address is passed explicitly, so this can only ever empty the database checked above.
  run(`npx prisma db execute --stdin --url "${DATABASE_URL}"`, 'TRUNCATE TABLE "Booking", "Event", "User" CASCADE;')
  run('npx prisma db seed')
}
