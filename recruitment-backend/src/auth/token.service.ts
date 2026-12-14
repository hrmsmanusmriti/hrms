import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service';

export type TokenActorType = 'EMPLOYEE' | 'CANDIDATE';

@Injectable()
export class TokenService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  createOpaqueRefreshToken(): { rawToken: string; tokenHash: string } {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    return { rawToken, tokenHash };
  }

  hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
  }

  async signInternalAccessToken(emp: {
    id: number | string;
    email: string;
    role_code: string;
    department_id: number | string;
  }): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: Number(emp.id),
        email: emp.email,
        roleCode: emp.role_code,
        departmentId: Number(emp.department_id),
        actorType: 'EMPLOYEE',
      },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: this.config.getOrThrow<string>('JWT_EXPIRES_IN') as any,
      },
    );
  }

  async signCandidateAccessToken(cand: {
    id: number | string;
    email: string;
    full_name: string;
  }): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: Number(cand.id),
        email: cand.email,
        fullName: cand.full_name,
        actorType: 'CANDIDATE',
      },
      {
        secret: this.config.getOrThrow<string>('CANDIDATE_JWT_SECRET'),
        expiresIn: this.config.getOrThrow<string>(
          'CANDIDATE_JWT_EXPIRES_IN',
        ) as any,
      },
    );
  }

  async storeRefreshToken(
    actorType: TokenActorType,
    actorId: number | string,
    tokenHash: string,
    ttlInterval: string,
    client?: PoolClient,
  ): Promise<void> {
    const sql = `INSERT INTO refresh_tokens (actor_type, actor_id, token_hash, expires_at)
                 VALUES ($1, $2, $3, NOW() + $4::interval)`;
    const params = [actorType, actorId, tokenHash, ttlInterval];

    if (client) {
      await client.query(sql, params);
    } else {
      await this.db.query(sql, params);
    }
  }

  async revokeAllActorTokens(
    actorType: TokenActorType,
    actorId: number | string,
    client?: PoolClient,
  ): Promise<void> {
    const sql = `DELETE FROM refresh_tokens
                 WHERE actor_type = $1
                   AND actor_id = $2`;
    const params = [actorType, actorId];

    if (client) {
      await client.query(sql, params);
    } else {
      await this.db.query(sql, params);
    }
  }
}