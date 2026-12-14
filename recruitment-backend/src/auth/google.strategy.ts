import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: config.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['email', 'profile'],
    });
  }
 
  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): void {
    const emailObj = profile?.emails?.[0];
    const user = {
      googleSub: profile.id,
      email: emailObj?.value,
      fullName:
        profile.displayName ||
        [profile?.name?.givenName, profile?.name?.familyName]
          .filter(Boolean)
          .join(' ') ||
        emailObj?.value,
      emailVerified: emailObj?.verified ?? true,
    };
    done(null, user);
  }
}