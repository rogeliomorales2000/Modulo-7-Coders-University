import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { JwtGuard } from "./jwt.guard";
import { CurrentUserFactory } from "./current-user.factory";

@Module({
  imports: [
    JwtModule.register({
      secret:
        process.env.JWT_SECRET ||
        process.env.SUPABASE_JWT_SECRET ||
        "dev-secret-change-me",
      signOptions: { expiresIn: "7d" },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtGuard, CurrentUserFactory],
  exports: [AuthService, JwtGuard, CurrentUserFactory, JwtModule],
})
export class AuthModule {}
