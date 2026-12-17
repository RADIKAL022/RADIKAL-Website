import { validEmail } from './security';

export interface SmtpConfig {
  host: string;
  port: 465 | 587;
  username: string;
  password: string;
  from: string;
  fromName: string;
  siteUrl: string;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  /** Shown instead of `text` by mail programs that display HTML. */
  html?: string;
}

export interface Socket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls(): Socket;
  close(): Promise<void>;
}

export type SocketFactory = (
  address: { hostname: string; port: number },
  options: { secureTransport: 'on' | 'starttls' },
) => Socket;

function setting(env: Readonly<Record<string, string | undefined>>, name: string): string {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing required mail setting: ${name}`);
  return value;
}

export function smtpConfig(env: Readonly<Record<string, string | undefined>>): SmtpConfig {
  const port = Number(setting(env, 'SMTP_PORT'));
  if (port !== 465 && port !== 587) throw new Error('SMTP_PORT must be 465 or 587.');
  const host = setting(env, 'SMTP_HOST');
  if (!/^[a-zA-Z0-9.:-]+$/.test(host)) throw new Error('SMTP_HOST is invalid.');
  const from = setting(env, 'SMTP_FROM');
  if (!validEmail(from)) throw new Error('SMTP_FROM must be a valid email address.');
  const siteUrl = setting(env, 'NEXT_PUBLIC_SITE_URL');
  let parsedSiteUrl: URL;
  try {
    parsedSiteUrl = new URL(siteUrl);
  } catch {
    throw new Error('NEXT_PUBLIC_SITE_URL must be an absolute URL.');
  }
  if (!['http:', 'https:'].includes(parsedSiteUrl.protocol)) {
    throw new Error('NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.');
  }
  return {
    host,
    port,
    username: setting(env, 'SMTP_USER'),
    password: setting(env, 'SMTP_PASSWORD'),
    from,
    fromName: env.SMTP_FROM_NAME?.trim() ?? 'RADIKAL',
    siteUrl,
  };
}

function base64(value: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(value)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error('Mail headers cannot contain line breaks.');
  return value;
}

/** Addresses go into SMTP commands as-is, so reject anything that could change their meaning. */
function envelopeAddress(value: string): string {
  if (!validEmail(value) || /[<>(),;:\\"[\]]/.test(value)) {
    throw new Error('Mail address is invalid.');
  }
  return value;
}

function encodedBody(value: string): string {
  return (
    base64(value)
      .match(/.{1,76}/g)
      ?.join('\r\n') ?? ''
  );
}

function part(type: 'plain' | 'html', value: string): string[] {
  return [
    `Content-Type: text/${type}; charset=UTF-8`,
    'Content-Transfer-Encoding: base64',
    '',
    encodedBody(value),
  ];
}

/** Encoded only when needed, in pieces short enough for every mail program (RFC 2047). */
function headerText(value: string): string {
  if (/^[\x20-\x7e]*$/.test(value)) return value;
  const characters = Array.from(value);
  const words: string[] = [];
  for (let start = 0; start < characters.length; start += 15) {
    words.push(`=?UTF-8?B?${base64(characters.slice(start, start + 15).join(''))}?=`);
  }
  return words.join('\r\n ');
}

function formatMessage(config: SmtpConfig, message: MailMessage): string {
  const subject = safeHeader(message.subject);
  const fromName = safeHeader(config.fromName);
  const domain = config.from.slice(config.from.lastIndexOf('@') + 1);
  // Base64 lines never start with "--", so a fixed-prefix boundary cannot clash with the content.
  const boundary = `radikal-${crypto.randomUUID()}`;
  const body = message.html
    ? [
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        ...part('plain', message.text),
        `--${boundary}`,
        ...part('html', message.html),
        `--${boundary}--`,
      ]
    : part('plain', message.text);
  return [
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    `From: =?UTF-8?B?${base64(fromName)}?= <${config.from}>`,
    `To: <${message.to}>`,
    `Subject: ${headerText(subject)}`,
    'MIME-Version: 1.0',
    ...body,
    '.',
    '',
  ].join('\r\n');
}

class SmtpReplyReader {
  private buffered = '';
  private readonly decoder = new TextDecoder();

  constructor(private readonly reader: ReadableStreamDefaultReader<Uint8Array>) {}

  private async readLine(): Promise<string> {
    for (;;) {
      const lineBreak = this.buffered.indexOf('\r\n');
      if (lineBreak >= 0) {
        const line = this.buffered.slice(0, lineBreak);
        this.buffered = this.buffered.slice(lineBreak + 2);
        return line;
      }
      const chunk = await this.reader.read();
      if (chunk.done) throw new Error('SMTP server closed the connection unexpectedly.');
      this.buffered += this.decoder.decode(chunk.value, { stream: true });
    }
  }

  async response(): Promise<string> {
    const lines: string[] = [];
    let code = '';
    for (;;) {
      const line = await this.readLine();
      if (!/^\d{3}[ -]/.test(line)) throw new Error('SMTP server returned an invalid response.');
      if (lines.length === 0) code = line.slice(0, 3);
      if (line.slice(0, 3) !== code)
        throw new Error('SMTP server returned an inconsistent response.');
      lines.push(line);
      if (line[3] === ' ') return lines.join('\n');
    }
  }
}

async function expect(reader: SmtpReplyReader, expected: string): Promise<void> {
  const reply = await reader.response();
  if (!reply.startsWith(expected)) throw new Error(`SMTP operation failed (${reply.slice(0, 3)}).`);
}

async function command(
  writer: WritableStreamDefaultWriter<Uint8Array>,
  reader: SmtpReplyReader,
  value: string,
  expected: string,
): Promise<void> {
  await writer.write(new TextEncoder().encode(`${value}\r\n`));
  await expect(reader, expected);
}

export async function sendSmtpEmail(
  config: SmtpConfig,
  message: MailMessage,
  createSocket: SocketFactory,
  timeoutMs = 20_000,
): Promise<void> {
  envelopeAddress(config.from);
  envelopeAddress(message.to);
  let socket = createSocket(
    { hostname: config.host, port: config.port },
    { secureTransport: config.port === 465 ? 'on' : 'starttls' },
  );
  let streamReader = socket.readable.getReader();
  let reader = new SmtpReplyReader(streamReader);
  let writer = socket.writable.getWriter();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // A silent or stalled server must not hold the request open.
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error('SMTP server did not respond in time.'));
    }, timeoutMs);
  });
  const converse = async (): Promise<void> => {
    await expect(reader, '220');
    const domain = new URL(config.siteUrl).hostname;
    await command(writer, reader, `EHLO ${domain}`, '250');
    if (config.port === 587) {
      await command(writer, reader, 'STARTTLS', '220');
      streamReader.releaseLock();
      writer.releaseLock();
      socket = socket.startTls();
      streamReader = socket.readable.getReader();
      reader = new SmtpReplyReader(streamReader);
      writer = socket.writable.getWriter();
      await command(writer, reader, `EHLO ${domain}`, '250');
    }
    await command(writer, reader, 'AUTH LOGIN', '334');
    await command(writer, reader, base64(config.username), '334');
    await command(writer, reader, base64(config.password), '235');
    await command(writer, reader, `MAIL FROM:<${config.from}>`, '250');
    await command(writer, reader, `RCPT TO:<${message.to}>`, '250');
    await command(writer, reader, 'DATA', '354');
    await writer.write(new TextEncoder().encode(formatMessage(config, message)));
    await expect(reader, '250');
    // The message is accepted at this point; a failed goodbye must not report it as unsent.
    await command(writer, reader, 'QUIT', '221').catch(() => undefined);
  };
  try {
    await Promise.race([converse(), deadline]);
  } finally {
    clearTimeout(timer);
    // Cleanup errors must not replace the delivery result.
    await socket.close().catch(() => undefined);
  }
}

export async function sendCustomerEmail(
  env: Readonly<Record<string, string | undefined>>,
  message: MailMessage,
): Promise<void> {
  const config = smtpConfig(env);
  const { connect } = await import('./worker-smtp');
  await sendSmtpEmail(config, message, connect);
}
