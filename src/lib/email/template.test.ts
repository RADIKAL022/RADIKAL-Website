import { describe, expect, it } from 'vitest';

import { sendSmtpEmail, type Socket } from '@/lib/customer/smtp';

import { emailHtml } from './template';

describe('email template', () => {
  it('escapes what people typed and links only web addresses', () => {
    const html = emailHtml({
      preheader: 'x',
      title: 'Hello <script>',
      paragraphs: ['Name: "A" & <b>B</b>'],
      button: { label: 'Go', url: 'javascript:alert(1)' },
      siteUrl: 'https://radikal.co',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;b&gt;B&lt;/b&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="https://radikal.co"');
  });

  it('is sent together with the plain text version', async () => {
    let written = '';
    const replies = [
      '220 a',
      '250 a',
      '334 a',
      '334 a',
      '235 a',
      '250 a',
      '250 a',
      '354 a',
      '250 a',
      '221 a',
    ];
    const socket = (): Socket => ({
      readable: new ReadableStream({
        pull(controller) {
          controller.enqueue(new TextEncoder().encode(`${replies.shift() ?? '221 a'}\r\n`));
        },
      }),
      writable: new WritableStream({
        write(chunk: Uint8Array) {
          written += new TextDecoder().decode(chunk);
        },
      }),
      startTls: socket,
      close: () => Promise.resolve(),
    });
    await sendSmtpEmail(
      {
        host: 'h',
        port: 465,
        username: 'u',
        password: 'p',
        from: 'a@example.com',
        fromName: 'RADIKAL',
        siteUrl: 'https://radikal.co',
      },
      { to: 'b@example.com', subject: 's', text: 'plain', html: '<p>rich</p>' },
      socket,
    );
    expect(written).toContain('multipart/alternative');
    expect(written).toContain(btoa('plain'));
    expect(written).toContain(btoa('<p>rich</p>'));
  });
});
