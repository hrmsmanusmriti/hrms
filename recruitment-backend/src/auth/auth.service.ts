import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';
import * as argon2 from 'argon2';
import { DatabaseService } from '../database/database.service';
import { TokenService } from './token.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly tokenService: TokenService,
    private readonly config: ConfigService,
    private readonly mailerService: MailerService,
  ) {}

  // --- 1. Internal Staff Login ---

  async loginInternal(email: string, password: string) {
    if (!email || !password) {
      throw new UnauthorizedException('Email and password are required');
    }

    const res = await this.db.query(
      `SELECT id, employee_code, full_name, email, password_hash, role_code, department_id, is_active
       FROM employees
       WHERE LOWER(email) = LOWER($1)`,
      [email.trim()],
    );

    const emp = res.rows[0];
    if (!emp || !emp.is_active || !emp.password_hash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(emp.password_hash, password);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { rawToken: refreshToken, tokenHash } =
      this.tokenService.createOpaqueRefreshToken();
    const ttlInterval = this.config.getOrThrow<string>('REFRESH_TOKEN_TTL');

    await this.tokenService.storeRefreshToken(
      'EMPLOYEE',
      emp.id,
      tokenHash,
      ttlInterval,
    );

    const accessToken = await this.tokenService.signInternalAccessToken(emp);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.getOrThrow<string>('JWT_EXPIRES_IN'),
      user: {
        employeeId: Number(emp.id),
        employeeCode: emp.employee_code,
        fullName: emp.full_name,
        email: emp.email,
        roleCode: emp.role_code,
        departmentId: Number(emp.department_id),
      },
    };
  }

  // --- 2. Candidate Google OAuth Upsert & Session Issuance ---

  async upsertGoogleCandidate(profile: {
    googleSub: string;
    email: string;
    fullName: string;
    emailVerified?: boolean;
  }) {
    const ttlInterval = this.config.getOrThrow<string>(
      'CANDIDATE_REFRESH_TOKEN_TTL',
    );

    return this.db.withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO candidates (google_sub, email, full_name, email_verified)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (google_sub)
         DO UPDATE SET
           email = EXCLUDED.email,
           full_name = EXCLUDED.full_name,
           email_verified = EXCLUDED.email_verified,
           updated_at = NOW()
         RETURNING id, email, full_name`,
        [
          profile.googleSub,
          profile.email.trim().toLowerCase(),
          profile.fullName.trim(),
          profile.emailVerified ?? true,
        ],
      );

      const cand = res.rows[0];
      const { rawToken: refreshToken, tokenHash } =
        this.tokenService.createOpaqueRefreshToken();

      await this.tokenService.storeRefreshToken(
        'CANDIDATE',
        cand.id,
        tokenHash,
        ttlInterval,
        client,
      );

      const accessToken =
        await this.tokenService.signCandidateAccessToken(cand);

      return {
        accessToken,
        refreshToken,
        expiresIn: this.config.getOrThrow<string>('CANDIDATE_JWT_EXPIRES_IN'),
        candidate: {
          candidateId: Number(cand.id),
          email: cand.email,
          fullName: cand.full_name,
        },
      };
    });
  }

  // --- 3. Internal Password Recovery ---

  async forgotInternalPassword(email: string) {
    if (!email || typeof email !== 'string') {
      throw new BadRequestException('Email is required');
    }

    const genericResponse = {
      message:
        'If an active employee account exists for that email, a password reset link has been sent.',
    };

    const res = await this.db.query(
      `SELECT id, email, full_name, is_active
       FROM employees
       WHERE LOWER(email) = LOWER($1)`,
      [email.trim()],
    );

    const emp = res.rows[0];
    if (!emp || !emp.is_active) {
      return genericResponse;
    }

    const { rawToken, tokenHash } =
      this.tokenService.createOpaqueRefreshToken();
    const ttlMinutes = this.config.getOrThrow<string>(
      'PASSWORD_RESET_TTL',
    );

    await this.db.query(
      `UPDATE employees
       SET password_reset_token_hash = $1,
           password_reset_expires_at = NOW() + $2::interval,
           updated_at = NOW()
       WHERE id = $3`,
      [tokenHash, ttlMinutes, emp.id],
    );

    const frontendUrl = this.config.getOrThrow<string>('FRONTEND_URL');
    const resetLink = `${frontendUrl}/reset-password?token=${rawToken}`;

    this.logger.log(
      `[PASSWORD_RESET_LINK] email=${emp.email} expiresIn=${ttlMinutes} link=${resetLink}`,
    );

    try {
      await this.mailerService.sendMail({
        from: this.config.getOrThrow<string>('MAIL_FROM'),
        to: emp.email,
        subject: 'HRMS Recruitment — Password Reset Request',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto;">
            <h2>Password Reset Request</h2>
            <p>Hi ${emp.full_name},</p>
            <p>We received a request to reset your HRMS Recruitment account password. Click the button below to set a new password:</p>
            <p style="margin: 24px 0;">
              <a href="${resetLink}"
                 style="background-color: #2563eb; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 6px; display: inline-block;">
                Reset Password
              </a>
            </p>
            <p>Or copy this link into your browser:<br />
              <a href="${resetLink}">${resetLink}</a>
            </p>
            <p style="color: #6b7280; font-size: 13px;">
              This link expires in ${ttlMinutes}. If you did not request a password reset, you can safely ignore this email.
            </p>
          </div>
        `,
      });
    } catch (err) {
      this.logger.error(
        `Failed to send password reset email to ${emp.email}`,
        err instanceof Error ? err.stack : String(err),
      );
    }

    return genericResponse;
  }

  private validatePasswordPolicy(newPassword: string, confirmPassword: string) {
    if (!newPassword || typeof newPassword !== 'string') {
      throw new BadRequestException('New password is required');
    }
    if (!confirmPassword || typeof confirmPassword !== 'string') {
      throw new BadRequestException('Confirm password is required');
    }
    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'New password and confirm password do not match',
      );
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      throw new BadRequestException(
        'Password must be between 8 and 128 characters',
      );
    }

    const strongPasswordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;

    if (!strongPasswordRegex.test(newPassword)) {
      throw new BadRequestException(
        'Password must contain at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special character',
      );
    }
  }

  async resetInternalPassword(
    rawToken: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new BadRequestException('Reset token is required');
    }

    this.validatePasswordPolicy(newPassword, confirmPassword);
    const incomingHash = this.tokenService.hashToken(rawToken);

    return this.db.withTransaction(async (client) => {
      const empRes = await client.query(
        `SELECT id, email, password_hash, is_active, password_reset_expires_at
         FROM employees
         WHERE password_reset_token_hash = $1
         FOR UPDATE`,
        [incomingHash],
      );

      const emp = empRes.rows[0];
      if (!emp || !emp.is_active) {
        throw new BadRequestException(
          'Invalid or already used password reset token',
        );
      }

      if (new Date(emp.password_reset_expires_at) <= new Date()) {
        await client.query(
          `UPDATE employees
           SET password_reset_token_hash = NULL,
               password_reset_expires_at = NULL
           WHERE id = $1`,
          [emp.id],
        );
        throw new BadRequestException(
          'Password reset token has expired — please request a new link',
        );
      }

      if (emp.password_hash) {
        const isSameAsCurrent = await argon2.verify(
          emp.password_hash,
          newPassword,
        );
        if (isSameAsCurrent) {
          throw new BadRequestException(
            'New password cannot be the same as your current password',
          );
        }
      }

      const newPasswordHash = await argon2.hash(newPassword, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      });

      await client.query(
        `UPDATE employees
         SET password_hash = $1,
             password_reset_token_hash = NULL,
             password_reset_expires_at = NULL,
             updated_at = NOW()
         WHERE id = $2`,
        [newPasswordHash, emp.id],
      );

      await this.tokenService.revokeAllActorTokens('EMPLOYEE', emp.id, client);

      return {
        message:
          'Password reset successful. Please log in with your new password.',
      };
    });
  }
}