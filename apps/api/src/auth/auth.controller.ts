import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthService } from "./auth.service";
import { JwtGuard } from "./jwt.guard";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("signup")
  async signup(
    @Body() body: { email: string; password: string; name?: string },
  ) {
    return this.authService.signup(body.email, body.password, body.name);
  }

  @Post("signin")
  async signin(@Body() body: { email: string; password: string }) {
    return this.authService.signin(body.email, body.password);
  }

  @Post("forgot-password")
  async forgotPassword(@Body() body: { email: string }) {
    return this.authService.forgotPassword(body.email);
  }

  @Post("reset-password")
  async resetPassword(@Body() body: { token: string; password: string }) {
    return this.authService.resetPassword(body.token, body.password);
  }

  @Get("confirm")
  async confirm(@Query("token") token: string) {
    return this.authService.confirmEmail(token);
  }

  @Get("me")
  @UseGuards(JwtGuard)
  async me(@Req() req: any) {
    return this.authService.me(req.currentUser?.id);
  }
}
