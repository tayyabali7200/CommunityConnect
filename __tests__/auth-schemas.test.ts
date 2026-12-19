import {
  emailSchema,
  otpSchema,
  passwordSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/features/auth/schemas';

describe('auth schemas', () => {
  describe('emailSchema', () => {
    it('rejects non-gmail addresses with the required message', () => {
      const result = emailSchema.safeParse('neighbor@yahoo.com');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('Please use a Gmail address.');
      }
    });

    it('accepts gmail addresses and trims + lowercases them', () => {
      const result = emailSchema.safeParse('  Maya.Lin@Gmail.COM  ');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe('maya.lin@gmail.com');
      }
    });
  });

  describe('passwordSchema', () => {
    it.each(['abc123', 'onlyletters', '12345678'])('rejects weak password "%s"', (weak) => {
      const result = passwordSchema.safeParse(weak);
      expect(result.success).toBe(false);
    });

    it('accepts password with at least 8 chars, one letter, and one number', () => {
      const result = passwordSchema.safeParse('Community2026');
      expect(result.success).toBe(true);
    });
  });

  describe('otpSchema', () => {
    it.each(['12345', '1234567', '12ab56', ''])('rejects invalid OTP "%s"', (badOtp) => {
      const result = otpSchema.safeParse(badOtp);
      expect(result.success).toBe(false);
    });

    it('accepts exactly 6 digits', () => {
      const result = otpSchema.safeParse('042819');
      expect(result.success).toBe(true);
    });
  });

  describe('password confirmation matching', () => {
    it('rejects mismatched passwords in registerSchema', () => {
      const result = registerSchema.safeParse({
        fullName: 'Maya Lin',
        email: 'maya@gmail.com',
        password: 'Password1',
        confirmPassword: 'Password2',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['confirmPassword']);
      }
    });

    it('rejects mismatched passwords in resetPasswordSchema', () => {
      const result = resetPasswordSchema.safeParse({
        email: 'maya@gmail.com',
        otp: '123456',
        password: 'Password1',
        confirmPassword: 'Password2',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toEqual(['confirmPassword']);
      }
    });
  });
});
