import { AppError, ValidationError } from '@repo/error-handler';
import redis from '@repo/lib/redis';
import crypto from 'crypto';
import { sendEmail } from './sendMail';
import { Request, Response, NextFunction } from 'express';
import prisma from '@repo/lib/prisma/prisma';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const validateRegistrationData = (
  data: Record<string, unknown>,
  userType: 'user' | 'seller',
) => {
  const { name, password, email, phone_number } = data;

  if (
    !name ||
    !email ||
    !password ||
    (userType === 'seller' && (!phone_number))
  ) {
    throw new ValidationError('Missing Required Fields');
  }
  if (typeof email !== 'string' || !emailRegex.test(email)) {
    throw new ValidationError('Invalid Email Format');
  }
};

export const checkOtpRestrictions = async (email: string) => {
  const normalizedEmail = normalizeEmail(email);
  if (await redis.get(`otp_lock:${normalizedEmail}`)) {
    throw new ValidationError(
      'Account Locked due to multiple failed attempts! Try again after 30 minutes',
    );
  }
  if (await redis.get(`otp_spam_lock:${normalizedEmail}`)) {
    throw new ValidationError(
      'Too many OTP requests! Please wait 1 hour before requesting again',
    );
  }
  if (await redis.get(`otp_cooldown:${normalizedEmail}`)) {
    throw new ValidationError(
      'Please wait 1 minute before requesting a new OTP!',
    );
  }
};

export const trackOtpRequest = async (email: string) => {
  const normalizedEmail = normalizeEmail(email);
  const otpRequestKey = `otp_request_count:${normalizedEmail}`;
  const otpRequests = parseInt((await redis.get(otpRequestKey)) || '0');

  if (otpRequests >= 2) {
    await redis.set(`otp_spam_lock:${normalizedEmail}`, 'locked', 'EX', 3600); // Locks for 1 hour
    throw new ValidationError(
      'Too many OTP requests. Please wait 1 hour before requesting again',
    );
  }
  await redis.set(otpRequestKey, otpRequests + 1, 'EX', 3600); //Tracking Requsts
};

export const sendOtp = async (
  name: string,
  email: string,
  template: string,
) => {
  const normalizedEmail = normalizeEmail(email);
  const otp = crypto.randomInt(1000, 9999).toString();
  const delivered = await sendEmail(normalizedEmail, 'Verify Your Email', template, { name, otp });
  if (!delivered) throw new AppError('Could not send verification email', 503);
  const purpose = template === 'forgot-password-user-mail' ? 'reset' : template;
  await redis.set(`otp:${purpose}:${normalizedEmail}`, otp, 'EX', 300);
  await redis.set(`otp_cooldown:${normalizedEmail}`, 'true', 'EX', 60);
};

export const verifyOtp = async (email: string, otp: string, purpose: 'reset' | 'seller-activation' | 'user-activation-mail') => {
  const normalizedEmail = normalizeEmail(email);
  if (await redis.get(`otp_lock:${normalizedEmail}`)) {
    throw new ValidationError(
      `Too many Incorrect Attempts! Please try again later`,
    );
  }
  const storedOtp = await redis.get(`otp:${purpose}:${normalizedEmail}`);
  if (!storedOtp) {
    throw new ValidationError('Invalid or expired OTP!');
  }
  const failedAttemptsKey = `otp_attempts:${normalizedEmail}`;
  const failedAttempts = parseInt((await redis.get(failedAttemptsKey)) || '0');

  if (storedOtp !== otp) {
    if (failedAttempts >= 2) {
      await redis.set(`otp_lock:${normalizedEmail}`, 'locked', 'EX', 1800);
      await redis.del(failedAttemptsKey);
      throw new ValidationError(
        'Too many failed attempts. Your account is locked for 30 minutes',
      );
    } else {
      await redis.set(failedAttemptsKey, failedAttempts + 1, 'EX', 300);
      throw new ValidationError(
        `Incorrect OTP. ${2 - failedAttempts} attempts left`,
      );
    }
  }
  await consumeCode(`otp:${purpose}:${normalizedEmail}`, otp);
  await redis.del(failedAttemptsKey);
};

// Compare and delete in one Redis operation so concurrent requests cannot reuse a code.
const consumeCode = async (key: string, value: string) => {
  const consumed = await redis.eval(
    "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
    1, key, value,
  );
  if (consumed !== 1) throw new ValidationError('Invalid or expired verification');
};

export const verifyResetToken = async (email: string, token: unknown) => {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    throw new ValidationError('Password reset verification required');
  }
  const key = `reset-token:${email}`;
  if (await redis.get(key) !== token) throw new ValidationError('Invalid or expired verification');
  return () => consumeCode(key, token);
};

export const handleForgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
  userType: 'user' | 'seller',
) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email) {
      throw new ValidationError('Email is required!');
    }

    // Find user/seller in DB
    const user =
      userType === 'user'
        ? await prisma.users.findUnique({ where: { email } })
        : await prisma.sellers.findUnique({where: {email}});
    if (!user) {
      throw new ValidationError(`${userType} not found`);
    }

    //Check otp restrictions
    await checkOtpRestrictions(email);
    await trackOtpRequest(email);

    // Generate OTP and send to Email
    await sendOtp(user.name, email, 'forgot-password-user-mail');

    res.status(200).json({
      message: 'OTP sent to email. Please verify your account',
    });
  } catch (err) {
    next(err);
  }
};

export const verifyForgotPasswordOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const { otp } = req.body;
    if (!email || !otp) {
      throw new ValidationError('Email and OTP are required');
    }
    await verifyOtp(email, otp, 'reset');
    const resetToken = crypto.randomBytes(32).toString('hex');
    await redis.set(`reset-token:${email}`, resetToken, 'EX', 300);
    res.set('Cache-Control', 'no-store');
    res.status(200).json({
      resetToken,
      message: 'OTP verified! You can now reset your password',
    });
  } catch (err) {
    next(err);
  }
};
