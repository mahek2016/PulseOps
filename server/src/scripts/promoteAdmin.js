import 'dotenv/config';
import mongoose from 'mongoose';
import { z } from 'zod';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

const emailSchema = z
  .string({ error: 'Email is required' })
  .trim()
  .min(1, 'Email is required')
  .pipe(
    z
      .email({ error: 'Please provide a valid email address' })
      .toLowerCase(),
  );

function printUsage() {
  console.error('Usage: node src/scripts/promoteAdmin.js <email> [--force]');
}

function parseArgs(argv) {
  let force = false;
  const positional = [];

  for (const arg of argv) {
    if (arg === '--force') {
      force = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length !== 1) {
    throw new Error('Please provide exactly one user email address.');
  }

  const parsedEmail = emailSchema.safeParse(positional[0]);
  if (!parsedEmail.success) {
    const message = parsedEmail.error.issues[0]?.message || 'Invalid email address';
    throw new Error(message);
  }

  return {
    email: parsedEmail.data,
    force,
  };
}

async function promoteAdmin() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`Argument error: ${error.message}`);
    printUsage();
    process.exitCode = 1;
    return;
  }

  const { email, force } = args;

  try {
    await connectDB();

    // Never select or read the password field
    const user = await User.findOne({ email }).select('_id email role');

    if (!user) {
      console.error(
        `No user found for email "${email}". Register the account first via POST /api/auth/register.`,
      );
      process.exitCode = 1;
      return;
    }

    if (user.role === 'admin') {
      console.log(`User "${user.email}" is already an admin. No changes made.`);
      return;
    }

    // First-admin bootstrap guard: require --force if an admin already exists
    const existingAdminCount = await User.countDocuments({ role: 'admin' });
    if (existingAdminCount > 0 && !force) {
      console.error(
        `Blocked: ${existingAdminCount} admin account(s) already exist. Re-run with --force only if you intend to promote another admin.`,
      );
      process.exitCode = 1;
      return;
    }

    const previousRole = user.role;

    // Mongoose 9: use returnDocument: 'after' and plain $set update
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id },
      { $set: { role: 'admin' } },
      {
        returnDocument: 'after',
        runValidators: true,
        projection: '_id email role',
      },
    );

    if (!updatedUser) {
      console.error('Promotion failed: user account no longer exists.');
      process.exitCode = 1;
      return;
    }

    console.log('User promoted to admin successfully:');
    console.log(
      JSON.stringify(
        {
          id: String(updatedUser._id),
          email: updatedUser.email,
          previousRole,
          role: updatedUser.role,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    console.error(`Failed to promote user: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

promoteAdmin();
