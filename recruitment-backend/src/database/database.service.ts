import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Pool, PoolClient, QueryResult, QueryResultRow, types } from 'pg';

// Keep SQL DATE (OID 1082) as plain 'YYYY-MM-DD' string (prevents UTC offset bugs)
types.setTypeParser(1082, (val: string) => val);

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool;

  constructor(private readonly config: ConfigService) {
    this.pool = new Pool({
      host: this.config.get<string>('DB_HOST', 'localhost'),
      port: Number(this.config.get<number>('DB_PORT', 5432)),
      user: this.config.get<string>('DB_USERNAME', 'postgres'),
      password: this.config.get<string>('DB_PASSWORD'),
      database: this.config.get<string>('DB_NAME', 'RM'),
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      statement_timeout: 10000,
    });
    this.pool.on('error', (err) => {
      this.logger.warn(
        `Unexpected PostgreSQL idle client error (${(err as any)?.code ?? 'UNKNOWN'}): ${err.message}`,
      );
    });
  }

  async onModuleInit(): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("SET TIME ZONE 'Asia/Kolkata'");
      await client.query('SELECT 1');
      console.log('[DatabaseService] Connected to PostgreSQL database RM');
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  async query<T extends QueryResultRow = any>(
    sql: string,
    params: any[] = [],
    client?: PoolClient,
  ): Promise<QueryResult<T>> {
    const executor = client ?? this.pool;
    return executor.query<T>(sql, params);
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL TIME ZONE 'Asia/Kolkata'");
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}