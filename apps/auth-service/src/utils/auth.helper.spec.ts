import redis from '@repo/lib/redis';
import { sendEmail } from './sendMail';
import { sendOtp, verifyOtp, verifyResetToken } from './auth.helper';

jest.mock('@repo/lib/redis', () => ({
  get: jest.fn(), set: jest.fn(), del: jest.fn(), eval: jest.fn(),
}), { virtual: true });
jest.mock('@repo/lib/prisma/prisma', () => ({}), { virtual: true });
jest.mock('@repo/error-handler', () => ({
  AppError: Error, ValidationError: Error,
}), { virtual: true });
jest.mock('./sendMail', () => ({ sendEmail: jest.fn() }));

const email = 'buyer@example.invalid';

beforeEach(() => {
  jest.resetAllMocks();
});

it('does not store a verification code after a delivery failure', async () => {
  jest.mocked(sendEmail).mockResolvedValue(false);
  await expect(sendOtp('Buyer', email, 'user-activation-mail')).rejects.toThrow();
  expect(redis.set).not.toHaveBeenCalled();
});

it('uses the normalized email and purpose when consuming a code', async () => {
  jest.mocked(redis.get).mockResolvedValueOnce(null).mockResolvedValueOnce('1234').mockResolvedValueOnce(null);
  jest.mocked(redis.eval).mockResolvedValue(1);
  await verifyOtp(email.toUpperCase(), '1234', 'reset');
  expect(redis.eval).toHaveBeenCalledWith(expect.any(String), 1, 'otp:reset:' + email, '1234');
  expect(redis.del).toHaveBeenCalledWith('otp_attempts:' + email);
});

it('requires an email-bound token and rejects an already consumed token', async () => {
  const token = 'a'.repeat(64);
  await expect(verifyResetToken(email, undefined)).rejects.toThrow();
  jest.mocked(redis.get).mockResolvedValueOnce(null).mockResolvedValueOnce(token);
  await expect(verifyResetToken(email, token)).rejects.toThrow();
  const consume = await verifyResetToken(email, token);
  jest.mocked(redis.eval).mockResolvedValueOnce(1).mockResolvedValueOnce(0);
  await consume();
  await expect(consume()).rejects.toThrow();
  expect(redis.eval).toHaveBeenCalledWith(expect.any(String), 1, 'reset-token:' + email, token);
});
