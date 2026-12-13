import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { AdminUser } from '../models/index.js';

/**
 * Secure initial admin creation script.
 * Reads ADMIN_SEED_USERNAME, ADMIN_SEED_EMAIL, and ADMIN_SEED_PASSWORD from backend/.env.
 */
async function seedInitialAdmin() {
  const username = (process.env.ADMIN_SEED_USERNAME || '').trim().toLowerCase();
  const email = (process.env.ADMIN_SEED_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD || '';

  if (!username || !email || !password) {
    console.error(
      'Missing ADMIN_SEED_USERNAME, ADMIN_SEED_EMAIL, or ADMIN_SEED_PASSWORD in backend/.env.'
    );
    process.exit(1);
  }

  if (password.length < 10) {
    console.error('ADMIN_SEED_PASSWORD must be at least 10 characters long for security.');
    process.exit(1);
  }

  const db = await connectDatabase();
  if (!db.connected) {
    console.error('Could not connect to MongoDB:', db.reason);
    process.exit(1);
  }

  try {
    const existing = await AdminUser.findOne({
      $or: [{ username }, { email }],
    });

    if (existing) {
      console.log(`Admin account already exists for username "${existing.username}". Skipping creation.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await AdminUser.create({
      username,
      email,
      passwordHash,
    });

    console.log(`Initial admin account created successfully: ${created.username} (${created.email})`);
  } finally {
    await disconnectDatabase();
  }
}

seedInitialAdmin().catch((error) => {
  console.error('Failed to seed initial admin:', error.message);
  process.exit(1);
});
