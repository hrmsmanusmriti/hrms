import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { RefreshTokenService } from '../common/refresh-token.service';
import { CandidateAuthGuard, Public } from '../auth/auth.guards';

@Controller('auth')
export class RefreshTokenController {
  constructor(private readonly refreshTokenService: RefreshTokenService) {}

  @Public()
  @Post('refresh')
  refreshInternal(@Body() body: { refreshToken: string }) {
    return this.refreshTokenService.refreshInternalToken(body?.refreshToken);
  }

  @Post('logout')
  logoutInternal(@Body() body: { refreshToken: string }) {
    return this.refreshTokenService.logoutInternal(body?.refreshToken);
  }

  @Public()
  @Post('candidate/refresh')
  refreshCandidate(@Body() body: { refreshToken: string }) {
    return this.refreshTokenService.refreshCandidateToken(body?.refreshToken);
  }

  @Public()
  @UseGuards(CandidateAuthGuard)
  @Post('candidate/logout')
  logoutCandidate(@Body() body: { refreshToken: string }) {
    return this.refreshTokenService.logoutCandidate(body?.refreshToken);
  }
}