import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { appConfig, type AppConfigType } from '@config/app.config.js';

interface Letter {
  to: string;
  subject: string;
  text: string;
  button: string;
  url: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;

  constructor(@Inject(appConfig.KEY) private readonly config: AppConfigType) {
    const { mail } = config;
    this.transporter =
      mail.transport === 'smtp'
        ? nodemailer.createTransport({
            host: mail.smtpHost,
            port: mail.smtpPort,
            secure: mail.smtpSecure,
            auth: mail.smtpUser ? { user: mail.smtpUser, pass: mail.smtpPassword } : undefined,
          })
        : null;
  }

  sendEmailVerification(to: string, token: string): void {
    this.send({
      to,
      subject: 'Подтвердите email',
      text: `Чтобы завершить регистрацию, подтвердите адрес. Ссылка действует ${this.config.auth.emailTokenTtlHours} ч.`,
      button: 'Подтвердить email',
      url: this.link('/verify-email', token),
    });
  }

  sendPasswordReset(to: string, token: string): void {
    this.send({
      to,
      subject: 'Сброс пароля',
      text: `Чтобы задать новый пароль, перейдите по ссылке. Она действует ${this.config.auth.passwordResetTtlMinutes} мин. Если вы не запрашивали сброс, просто проигнорируйте письмо.`,
      button: 'Задать новый пароль',
      url: this.link('/reset-password', token),
    });
  }

  sendInvitation(to: string, token: string): void {
    this.send({
      to,
      subject: 'Приглашение в Football Stats',
      text: `Вас пригласили в Football Stats. Задайте имя и пароль, чтобы войти. Ссылка действует ${this.config.auth.invitationTtlHours} ч.`,
      button: 'Принять приглашение',
      url: this.link('/invite', token),
    });
  }

  /** Токен стоит после #: эту часть адреса браузер не отправляет на сервер и в Referer. */
  private link(path: string, token: string): string {
    const url = new URL(path, this.config.frontendUrl);
    url.hash = `token=${token}`;
    return url.toString();
  }

  /**
   * Отправка идёт в фоне: по времени ответа нельзя понять, ушло ли письмо,
   * а значит и существует ли аккаунт.
   */
  private send(letter: Letter): void {
    this.deliver(letter).catch((error: Error) => {
      this.logger.error(`Письмо «${letter.subject}» не отправлено: ${error.message}`);
    });
  }

  private async deliver(letter: Letter): Promise<void> {
    const html = renderHtml(letter);
    if (this.transporter) {
      await this.transporter.sendMail({
        from: this.config.mail.from,
        to: letter.to,
        subject: letter.subject,
        text: `${letter.text}\n\n${letter.url}`,
        html,
      });
      return;
    }
    const { directory } = this.config.mail;
    await mkdir(directory, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = join(directory, `${stamp}_${new URL(letter.url).pathname.slice(1)}.html`);
    await writeFile(file, html, 'utf8');
    // В лог попадает только имя файла: ни ссылка, ни токен в логах не нужны.
    this.logger.log(`Письмо «${letter.subject}» сохранено: ${file}`);
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
}

function renderHtml({ to, subject, text, button, url }: Letter): string {
  const href = escapeHtml(url);
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#f5f8f6;font-family:Arial,sans-serif;color:#0f1f1a">
  <div style="max-width:480px;margin:32px auto;padding:32px;background:#fff;border:1px solid #d6e0db;border-radius:12px">
    <p style="margin:0 0 24px;font-weight:bold;color:#15803d">Football Stats</p>
    <h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(subject)}</h1>
    <p style="margin:0 0 24px;line-height:1.5">${escapeHtml(text)}</p>
    <a href="${href}" style="display:inline-block;padding:12px 20px;background:#15803d;color:#fff;border-radius:8px;text-decoration:none">${escapeHtml(button)}</a>
    <p style="margin:24px 0 0;font-size:12px;color:#5b6b64">Письмо для ${escapeHtml(to)}</p>
  </div>
</body></html>
`;
}
