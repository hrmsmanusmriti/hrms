import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../database/database.service';
import { TokenService } from '../auth/token.service';

@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly db: DatabaseService,
    private readonly tokenService: TokenService,
    private readonly config: ConfigService,
  ) {}

  async refreshInternalToken(rawRefreshToken: string) {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new UnauthorizedException('Refresh token is required');
    }

    const incomingHash = this.tokenService.hashToken(rawRefreshToken);
    const ttlInterval = this.config.getOrThrow<string>('REFRESH_TOKEN_TTL');

    return this.db.withTransaction(async (client) => {
      const deletedRes = await client.query(
        `DELETE FROM refresh_tokens
         WHERE token_hash = $1
           AND actor_type = 'EMPLOYEE'
         RETURNING actor_id, expires_at`,
        [incomingHash],
      );

      const oldToken = deletedRes.rows[0];
      if (!oldToken) {
        throw new UnauthorizedException('Invalid or already used refresh token');
      }

      if (new Date(oldToken.expires_at) <= new Date()) {
        throw new UnauthorizedException(
          'Refresh token expired — please log in again',
        );
      }

      const empRes = await client.query(
        `SELECT id, email, role_code, department_id, is_active
         FROM employees
         WHERE id = $1`,
        [oldToken.actor_id],
      );

      const emp = empRes.rows[0];
      if (!emp || !emp.is_active) {
        throw new UnauthorizedException('Employee account inactive');
      }

      const { rawToken: newRawToken, tokenHash: newHash } =
        this.tokenService.createOpaqueRefreshToken();

      await this.tokenService.storeRefreshToken(
        'EMPLOYEE',
        emp.id,
        newHash,
        ttlInterval,
        client,
      );

      const accessToken = await this.tokenService.signInternalAccessToken(emp);
      return {
        accessToken,
        refreshToken: newRawToken,
        expiresIn: this.config.getOrThrow<string>('JWT_EXPIRES_IN'),
      };
    });
  }

  async logoutInternal(rawRefreshToken: string) {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new BadRequestException('refreshToken is required');
    }

    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    const result = await this.db.query(
      `DELETE FROM refresh_tokens
       WHERE token_hash = $1
         AND actor_type = 'EMPLOYEE'`,
      [tokenHash],
    );
    return { loggedOut: (result.rowCount ?? 0) > 0 };
  }

  async refreshCandidateToken(rawRefreshToken: string) {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new UnauthorizedException('Refresh token is required');
    }

    const incomingHash = this.tokenService.hashToken(rawRefreshToken);
    const ttlInterval = this.config.getOrThrow<string>(
      'CANDIDATE_REFRESH_TOKEN_TTL',
    );

    return this.db.withTransaction(async (client) => {
      const deletedRes = await client.query(
        `DELETE FROM refresh_tokens
         WHERE token_hash = $1
           AND actor_type = 'CANDIDATE'
         RETURNING actor_id, expires_at`,
        [incomingHash],
      );

      const oldToken = deletedRes.rows[0];
      if (!oldToken) {
        throw new UnauthorizedException(
          'Invalid or already used candidate refresh token',
        );
      }

      if (new Date(oldToken.expires_at) <= new Date()) {
        throw new UnauthorizedException(
          'Candidate session expired — sign in with Google again',
        );
      }

      const candRes = await client.query(
        `SELECT id, email, full_name
         FROM candidates
         WHERE id = $1`,
        [oldToken.actor_id],
      );

      const cand = candRes.rows[0];
      if (!cand) {
        throw new UnauthorizedException('Candidate account not found');
      }

      const { rawToken: newRawToken, tokenHash: newHash } =
        this.tokenService.createOpaqueRefreshToken();

      await this.tokenService.storeRefreshToken(
        'CANDIDATE',
        cand.id,
        newHash,
        ttlInterval,
        client,
      );

      const accessToken =
        await this.tokenService.signCandidateAccessToken(cand);
      return {
        accessToken,
        refreshToken: newRawToken,
        expiresIn: this.config.getOrThrow<string>('CANDIDATE_JWT_EXPIRES_IN'),
      };
    });
  }

  async logoutCandidate(rawRefreshToken: string) {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new BadRequestException('refreshToken is required');
    }

    const tokenHash = this.tokenService.hashToken(rawRefreshToken);
    const result = await this.db.query(
      `DELETE FROM refresh_tokens
       WHERE token_hash = $1
         AND actor_type = 'CANDIDATE'`,
      [tokenHash],
    );
    return { loggedOut: (result.rowCount ?? 0) > 0 };
  }
}