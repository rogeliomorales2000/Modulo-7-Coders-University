import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { Logger, ValidationPipe } from "@nestjs/common";
import helmet from "helmet";
import cors from "cors";
import "dotenv/config";
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const globalPrefix = "v1";
  app.setGlobalPrefix(globalPrefix);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || "http://localhost:5173",
      methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS",
      allowedHeaders: "Content-Type, Authorization",
      credentials: true,
    }),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      errorHttpStatusCode: 400,
    }),
  );
  const port = process.env.PORT || 3002;
  await app.listen(port);
  Logger.log(`API running on http://localhost:${port}`);
  Logger.log(`API prefix: /${globalPrefix}`);
}
bootstrap();
