import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { CandidateAuthGuard, Public,  } from './auth.guards';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('login')
  login(@Body() body: { email: string; password: string }) {
    return this.authService.loginInternal(body?.email, body?.password);
  }

  @Get('me')
  getMe(@Req() req: any) {
    return req.user;
  }

  @Public()
  @Post('forgot-password')
  forgotPassword(@Body() body: { email: string }) {
    return this.authService.forgotInternalPassword(body?.email);
  }

  @Public()
  @Post('reset-password')
  resetPassword(
    @Body()
    body: {
      token: string;
      newPassword: string;
      confirmPassword: string;
    },
  ) {
    return this.authService.resetInternalPassword(
      body?.token,
      body?.newPassword,
      body?.confirmPassword,
    );
  }

  @Public()
  @UseGuards(AuthGuard('google'))
  @Get('google')
  googleAuth() {
    // Handled automatically by Passport GoogleStrategy redirect
  }

  @Public()
  @UseGuards(AuthGuard('google'))
  @Get('google/callback')
  async googleCallback(@Req() req: any, @Res() res: Response) {
    const session = await this.authService.upsertGoogleCandidate(req.user);
    const frontendUrl = this.config.getOrThrow<string>('FRONTEND_URL');
    const redirectUrl = `${frontendUrl}/careers/auth-callback?token=${encodeURIComponent(
      session.accessToken,
    )}&refreshToken=${encodeURIComponent(session.refreshToken)}`;

    return res.redirect(redirectUrl);
  }

  @Public()
  @UseGuards(CandidateAuthGuard)
  @Get('candidate/me')
  getCandidateMe(@Req() req: any) {
    return req.candidate;
  }
}