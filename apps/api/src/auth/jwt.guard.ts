import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authorization = request.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      throw new UnauthorizedException("AUTH_REQUIRED: Token ausente");
    }

    const token = authorization.substring(7);
    try {
      const claims = this.jwtService.verify(token, {
        secret:
          process.env.JWT_SECRET ||
          process.env.SUPABASE_JWT_SECRET ||
          "dev-secret-change-me",
      });
      request.currentUser = {
        id: claims.sub,
        email: claims.email,
        name: claims.name,
      };
      return true;
    } catch {
      throw new UnauthorizedException(
        "AUTH_INVALID: Token inválido ou expirado",
      );
    }
  }
}
