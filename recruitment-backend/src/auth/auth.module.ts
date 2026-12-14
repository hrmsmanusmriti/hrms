import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailerModule } from '@nestjs-modules/mailer';
import { AuthController } from './auth.controller';
import { RefreshTokenController } from '../common/refresh-token.controller';
import { AuthService } from './auth.service';
import { RefreshTokenService } from '../common/refresh-token.service';
import { TokenService } from './token.service';
import { GoogleStrategy } from './google.strategy';
import {
  CandidateAuthGuard,
  InternalAuthGuard,
  RolesGuard,
} from './auth.guards';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: config.getOrThrow<string>('MAIL_HOST'),
          port: Number(config.getOrThrow<string>('MAIL_PORT')),
          secure: false,
          auth: {
            user: config.getOrThrow<string>('MAIL_USER'),
            pass: config.getOrThrow<string>('MAIL_PASS'),
          },
        },
      }),
    }),
  ],
  controllers: [AuthController, RefreshTokenController],
  providers: [
    AuthService,
    RefreshTokenService,
    TokenService,
    GoogleStrategy,
    CandidateAuthGuard,
    InternalAuthGuard,
    RolesGuard,
  ],
  exports: [
    AuthService,
    RefreshTokenService,
    TokenService,
    JwtModule,
    MailerModule,
    CandidateAuthGuard,
    InternalAuthGuard,
    RolesGuard,
  ],
})
export class AuthModule {}