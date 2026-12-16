import { describe, expect, it } from 'vitest';

import type { SmtpConfig } from './smtp';
import { sendSmtpEmail, smtpConfig } from './smtp';

const config = smtpConfig({
  SMTP_HOST: 'mail.example.com',
  SMTP_PORT: '587',
  SMTP_USER: 'radikal',
  SMTP_PASSWORD: 'test-password',
  SMTP_FROM: 'orders@example.com',
  NEXT_PUBLIC_SITE_URL: 'https://radikal.co',
});

function fakeSocket(
  replies: string[],
  writes: string[],
  tlsReplies: string[] = [],
): {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls(): ReturnType<typeof fakeSocket>;
  close(): Promise<void>;
} {
  const encoder = new TextEncoder();
  return {
    readable: new ReadableStream<Uint8Array>({
      pull(controller) {
        const reply = replies.shift();
        if (reply === undefined) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(reply));
      },
    }),
    writable: new WritableStream<Uint8Array>({
      write(chunk) {
        writes.push(new TextDecoder().decode(chunk));
      },
    }),
    startTls() {
      return fakeSocket(tlsReplies, writes);
    },
    close() {
      return Promise.resolve();
    },
  };
}

describe('SMTP delivery', () => {
  it('requires an authenticated TLS-capable SMTP configuration', () => {
    expect(() =>
      smtpConfig({
        SMTP_HOST: 'mail.example.com',
        SMTP_PORT: '25',
        SMTP_USER: 'radikal',
        SMTP_PASSWORD: 'password',
        SMTP_FROM: 'orders@example.com',
        NEXT_PUBLIC_SITE_URL: 'https://radikal.co',
      }),
    ).toThrow('SMTP_PORT must be 465 or 587.');
  });

  it('upgrades to TLS, authenticates and sends a safely encoded message', async () => {
    const replies = [
      '220 mail.example.com ready\r\n',
      '250-mail.example.com\r\n250-AUTH LOGIN\r\n250 STARTTLS\r\n',
      '220 Begin TLS\r\n',
    ];
    const tlsReplies = [
      '250 mail.example.com\r\n',
      '334 VXNlcm5hbWU6\r\n',
      '334 UGFzc3dvcmQ6\r\n',
      '235 Authenticated\r\n',
      '250 Sender accepted\r\n',
      '250 Recipient accepted\r\n',
      '354 Send message\r\n',
      '250 Message accepted\r\n',
      '221 Closing connection\r\n',
    ];
    const writes: string[] = [];
    const socketFactory = (
      address: { hostname: string; port: number },
      options: { secureTransport: 'on' | 'starttls' },
    ) => {
      expect(address).toEqual({ hostname: 'mail.example.com', port: 587 });
      expect(options).toEqual({ secureTransport: 'starttls' });
      return fakeSocket(replies, writes, tlsReplies);
    };
    const mailConfig: SmtpConfig = { ...config, fromName: 'RADIKAL' };

    await sendSmtpEmail(
      mailConfig,
      { to: 'customer@example.com', subject: 'Verify your account', text: 'Code: 012345' },
      socketFactory,
    );

    expect(writes).toContain('STARTTLS\r\n');
    expect(writes).toContain('AUTH LOGIN\r\n');
    expect(writes.some((value) => value.includes('To: <customer@example.com>'))).toBe(true);
    expect(writes.some((value) => value.includes('Q29kZTogMDEyMzQ1'))).toBe(true);
    expect(writes.at(-1)).toBe('QUIT\r\n');
    // Exactly one line break after the end-of-data dot, or the server rejects the next command.
    expect(writes.at(-2)?.endsWith('\r\n.\r\n')).toBe(true);
  });

  it('rejects addresses that could alter SMTP commands', async () => {
    await expect(
      sendSmtpEmail(config, { to: 'a@b.com>,<c.de', subject: 's', text: 't' }, () =>
        fakeSocket([], []),
      ),
    ).rejects.toThrow('Mail address is invalid.');
  });

  it('gives up on a silent server', async () => {
    const silent = () => ({
      ...fakeSocket([], []),
      readable: new ReadableStream<Uint8Array>(),
    });
    await expect(
      sendSmtpEmail(config, { to: 'a@b.com', subject: 's', text: 't' }, silent, 20),
    ).rejects.toThrow('did not respond in time');
  });
});
