import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { User } from '../models/User';

const createAdmin = async () => {
  console.log('--- Administrator Account Provisioning ---');
  try {
    await connectDB();
    console.log('Connected to database.');

    const adminEmail = env.ADMIN_EMAIL.toLowerCase().trim();
    const adminPassword = env.ADMIN_PASSWORD;

    if (!adminPassword || adminPassword.length < 8) {
      throw new Error('ADMIN_PASSWORD must be at least 8 characters long');
    }

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (existingAdmin) {
      console.log(`Admin user with email "${adminEmail}" already exists. (ID: ${existingAdmin._id})`);
      await disconnectDB();
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(adminPassword, salt);

    const adminUser = await User.create({
      name: 'System Administrator',
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });

    console.log(`Admin account created successfully!`);
    console.log(`ID: ${adminUser._id}`);
    console.log(`Email: ${adminUser.email}`);
    console.log(`Role: ${adminUser.role}`);

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('Failed to provision administrator:', error);
    await disconnectDB();
    process.exit(1);
  }
};

createAdmin();

