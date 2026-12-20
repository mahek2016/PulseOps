import 'dotenv/config';
import { emitKeypressEvents } from 'node:readline';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

const ADMIN_EMAIL = 'test@pulseops.local';

function readHiddenInput(prompt) {
  const input = process.stdin;

  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(
      new Error('A terminal is required to enter the password securely.'),
    );
  }

  return new Promise((resolve, reject) => {
    const wasRaw = input.isRaw;
    let value = '';
    let complete = false;

    function cleanup() {
      if (complete) return;
      complete = true;
      input.off('keypress', onKeypress);
      if (!wasRaw) input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
    }

    function onKeypress(sequence, key = {}) {
      if (key.ctrl && (key.name === 'c' || key.name === 'd')) {
        cleanup();
        reject(new Error('Password entry cancelled.'));
        return;
      }

      if (key.name === 'return' || key.name === 'enter') {
        cleanup();
        resolve(value);
        return;
      }

      if (key.name === 'backspace') {
        value = value.slice(0, -1);
        return;
      }

      if (!key.ctrl && !key.meta && sequence) {
        value += sequence;
      }
    }

    emitKeypressEvents(input);
    if (!wasRaw) input.setRawMode(true);
    input.on('keypress', onKeypress);
    input.resume();
    process.stdout.write(prompt);
  });
}

async function resetAdminPassword() {
  let newPassword = '';

  try {
    newPassword = await readHiddenInput('New password (input hidden): ');
    const confirmation = await readHiddenInput('Confirm new password: ');

    if (newPassword.length < 8 || newPassword.length > 128) {
      throw new Error('Password must be between 8 and 128 characters.');
    }

    if (newPassword !== confirmation) {
      throw new Error('Passwords do not match.');
    }

    await connectDB();

    const user = await User.findOne({
      email: ADMIN_EMAIL,
      role: 'admin',
    });

    if (!user) {
      throw new Error(`Admin account ${ADMIN_EMAIL} was not found.`);
    }

    user.password = newPassword;
    await user.save();

    console.log(`Password reset successfully for ${ADMIN_EMAIL}.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error.';
    const safeMessage = newPassword
      ? message.split(newPassword).join('[redacted]')
      : message;
    console.error(`Password reset failed: ${safeMessage}`);
    process.exitCode = 1;
  } finally {
    newPassword = '';
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

resetAdminPassword();
