import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as nodemailer from "nodemailer";
import { Resend } from "resend";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";

type UserRecord = {
  id: string;
  email: string;
  name?: string;
  passwordHash: string;
  confirmed: boolean;
  confirmationToken?: string;
  resetToken?: string;
  resetTokenExpiresAt?: string;
  createdAt: string;
};

type MailPayload = { to: string; subject: string; text: string; html: string };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly mailProvider: string;
  private readonly mailFrom: string;
  private readonly appUrl: string;
  private readonly apiUrl: string;
  private readonly dataFile: string;
  private readonly resend?: Resend;
  private readonly transporter?: nodemailer.Transporter;

  constructor(private readonly jwtService: JwtService) {
    this.mailProvider = (process.env.MAIL_PROVIDER || "mailtrap").toLowerCase();
    this.mailFrom =
      process.env.MAIL_FROM || "FitNutri AI <noreply@fitnutri.ai>";
    this.appUrl = process.env.APP_URL || "http://localhost:5173";
    this.apiUrl = process.env.API_URL || "http://localhost:3002";
    this.dataFile = path.join(process.cwd(), ".data", "users.json");

    if (this.mailProvider === "resend") {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        this.logger.warn(
          "RESEND_API_KEY not set; email sending will fail until configured.",
        );
      }
      this.resend = new Resend(apiKey || "");
    } else {
      this.transporter = nodemailer.createTransport({
        host: process.env.MAILTRAP_HOST || "sandbox.smtp.mailtrap.io",
        port: parseInt(process.env.MAILTRAP_PORT || "2525", 10),
        auth: {
          user: process.env.MAILTRAP_USER,
          pass: process.env.MAILTRAP_PASSWORD,
        },
      });
    }
  }

  async signup(email: string, password: string, name?: string) {
    const normalizedEmail = this.normalizeEmail(email);
    this.validateEmail(normalizedEmail);
    this.validatePassword(password);

    const users = this.readUsers();
    const existing = users.find((u) => u.email === normalizedEmail);
    if (existing && existing.confirmed) {
      throw new BadRequestException(
        "EMAIL_ALREADY_EXISTS: E-mail já cadastrado",
      );
    }

    const confirmationToken = randomUUID() + randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    if (existing && !existing.confirmed) {
      existing.name = name?.trim() || existing.name;
      existing.passwordHash = passwordHash;
      existing.confirmationToken = confirmationToken;
      this.writeUsers(users);
    } else {
      const user: UserRecord = {
        id: randomUUID(),
        email: normalizedEmail,
        name: name?.trim() || undefined,
        passwordHash,
        confirmed: false,
        confirmationToken,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      this.writeUsers(users);
    }

    await this.sendConfirmationEmail(normalizedEmail, confirmationToken);

    return {
      ok: true,
      message: "Conta criada. Verifique seu e-mail para confirmar o cadastro.",
    };
  }

  async confirmEmail(token: string) {
    if (!token) {
      throw new BadRequestException(
        "TOKEN_REQUIRED: Token de confirmação é obrigatório",
      );
    }
    const users = this.readUsers();
    const user = users.find((u) => u.confirmationToken === token);
    if (!user) {
      throw new BadRequestException(
        "TOKEN_INVALID: Link de confirmação inválido ou expirado",
      );
    }

    user.confirmed = true;
    user.confirmationToken = undefined;
    this.writeUsers(users);

    const accessToken = this.issueToken(user);
    this.logger.log(`Email confirmed for: ${user.email}`);
    return {
      ok: true,
      message: "Conta confirmada com sucesso.",
      accessToken,
      user: this.publicUser(user),
    };
  }

  async signin(email: string, password: string) {
    const normalizedEmail = this.normalizeEmail(email);
    this.validateEmail(normalizedEmail);
    if (!password) {
      throw new BadRequestException("PASSWORD_REQUIRED: Senha é obrigatória");
    }

    const users = this.readUsers();
    const user = users.find((u) => u.email === normalizedEmail);
    if (!user) {
      throw new UnauthorizedException(
        "INVALID_CREDENTIALS: E-mail ou senha inválidos",
      );
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException(
        "INVALID_CREDENTIALS: E-mail ou senha inválidos",
      );
    }

    if (!user.confirmed) {
      throw new UnauthorizedException(
        "EMAIL_NOT_CONFIRMED: Confirme seu e-mail antes de entrar.",
      );
    }

    const accessToken = this.issueToken(user);
    return {
      ok: true,
      accessToken,
      user: this.publicUser(user),
    };
  }

  async forgotPassword(email: string) {
    const normalizedEmail = this.normalizeEmail(email);
    this.validateEmail(normalizedEmail);

    const users = this.readUsers();
    const user = users.find((u) => u.email === normalizedEmail);

    // Always return generic response to avoid email enumeration.
    if (user) {
      user.resetToken = randomUUID() + randomUUID();
      user.resetTokenExpiresAt = new Date(
        Date.now() + 60 * 60 * 1000,
      ).toISOString();
      this.writeUsers(users);
      await this.sendPasswordResetEmail(normalizedEmail, user.resetToken);
    } else {
      this.logger.log(
        `Password reset requested for unknown email: ${normalizedEmail}`,
      );
    }

    return {
      ok: true,
      message:
        "Se o e-mail estiver cadastrado, um link de recuperação foi enviado.",
    };
  }

  async resetPassword(token: string, newPassword: string) {
    if (!token) {
      throw new BadRequestException("TOKEN_REQUIRED: Token é obrigatório");
    }
    this.validatePassword(newPassword);

    const users = this.readUsers();
    const user = users.find((u) => u.resetToken === token);
    if (!user) {
      throw new BadRequestException(
        "TOKEN_INVALID: Link de redefinição inválido ou expirado",
      );
    }
    if (
      !user.resetTokenExpiresAt ||
      new Date(user.resetTokenExpiresAt).getTime() < Date.now()
    ) {
      throw new BadRequestException(
        "TOKEN_EXPIRED: Link de redefinição expirado",
      );
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpiresAt = undefined;
    // If user resets password from email link, consider email verified.
    user.confirmed = true;
    this.writeUsers(users);

    return {
      ok: true,
      message: "Senha redefinida com sucesso. Você já pode entrar.",
    };
  }

  async me(userId: string) {
    const users = this.readUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) {
      throw new UnauthorizedException("USER_NOT_FOUND: Usuário não encontrado");
    }
    return { user: this.publicUser(user) };
  }

  private issueToken(user: UserRecord) {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      name: user.name,
    });
  }

  private publicUser(user: UserRecord) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      confirmed: user.confirmed,
    };
  }

  private async sendConfirmationEmail(email: string, token: string) {
    const confirmUrl = `${this.appUrl.replace(/\/$/, "")}/confirm-email?token=${encodeURIComponent(token)}`;
    await this.sendMail({
      to: email,
      subject: "Confirme seu e-mail - FitNutri AI",
      text: `Bem-vindo ao FitNutri AI!\n\nPara confirmar seu e-mail e ativar sua conta, acesse:\n${confirmUrl}\n\nSe você não solicitou este cadastro, ignore este e-mail.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color:#333d29;">
          <h2 style="color:#582f0e;">Bem-vindo ao FitNutri AI</h2>
          <p>Para confirmar seu e-mail e ativar sua conta, clique no botão abaixo:</p>
          <p>
            <a href="${confirmUrl}"
               style="background-color:#7f4f24;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;display:inline-block;">
              Confirmar e-mail
            </a>
          </p>
          <p>Se o botão não funcionar, copie este link:</p>
          <p><a href="${confirmUrl}">${confirmUrl}</a></p>
          <p style="color:#656d4a;font-size:12px;">Se você não solicitou este cadastro, ignore este e-mail.</p>
        </div>
      `,
    });
    this.logger.log(
      `Confirmation email sent to ${email} via ${this.mailProvider}`,
    );
  }

  private async sendPasswordResetEmail(email: string, token: string) {
    const resetUrl = `${this.appUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
    await this.sendMail({
      to: email,
      subject: "Recuperação de senha - FitNutri AI",
      text: `Você solicitou a recuperação de senha.\n\nDefina uma nova senha em:\n${resetUrl}\n\nEste link expira em 1 hora.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color:#333d29;">
          <h2 style="color:#582f0e;">Recuperação de senha</h2>
          <p>Você solicitou a recuperação de senha da sua conta FitNutri AI.</p>
          <p>
            <a href="${resetUrl}"
               style="background-color:#7f4f24;color:#fff;padding:12px 20px;text-decoration:none;border-radius:6px;display:inline-block;">
              Definir nova senha
            </a>
          </p>
          <p>Se o botão não funcionar, copie este link:</p>
          <p><a href="${resetUrl}">${resetUrl}</a></p>
          <p style="color:#656d4a;font-size:12px;">Este link expira em 1 hora.</p>
        </div>
      `,
    });
    this.logger.log(
      `Password reset email sent to ${email} via ${this.mailProvider}`,
    );
  }

  private async sendMail(payload: MailPayload) {
    try {
      if (this.mailProvider === "resend") {
        if (!this.resend) throw new Error("Resend client not configured");
        const result = await this.resend.emails.send({
          from: this.mailFrom,
          to: payload.to,
          subject: payload.subject,
          text: payload.text,
          html: payload.html,
        });
        if ((result as any)?.error) {
          throw new Error(
            (result as any).error?.message || "Resend send failed",
          );
        }
        return;
      }

      if (!this.transporter) throw new Error("Mail transporter not configured");
      await this.transporter.sendMail({
        from: this.mailFrom,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Failed to send email: ${error.message}`);
      throw new BadRequestException(
        "EMAIL_SEND_FAILED: Falha ao enviar e-mail. Verifique a configuração do provedor.",
      );
    }
  }

  private readUsers(): UserRecord[] {
    try {
      if (!fs.existsSync(this.dataFile)) return [];
      const raw = fs.readFileSync(this.dataFile, "utf8");
      if (!raw.trim()) return [];
      return JSON.parse(raw) as UserRecord[];
    } catch (err) {
      this.logger.error(
        `Failed to read users store: ${(err as Error).message}`,
      );
      return [];
    }
  }

  private writeUsers(users: UserRecord[]) {
    const dir = path.dirname(this.dataFile);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.dataFile, JSON.stringify(users, null, 2), "utf8");
  }

  private normalizeEmail(email: string) {
    return (email || "").trim().toLowerCase();
  }

  private validateEmail(email: string) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("EMAIL_INVALID: E-mail inválido");
    }
  }

  private validatePassword(password: string) {
    if (!password || password.length < 8) {
      throw new BadRequestException(
        "PASSWORD_TOO_SHORT: Senha deve ter pelo menos 8 caracteres",
      );
    }
  }
}
