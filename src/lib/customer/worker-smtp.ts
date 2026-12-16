import type { SocketFactory } from './smtp';

/** The Worker entry (`cloudflare-worker.js`) supplies the Cloudflare socket API. */
export const connect: SocketFactory = (address, options) => {
  const { radikalSocketConnect } = globalThis as { radikalSocketConnect?: SocketFactory };
  if (!radikalSocketConnect) {
    throw new Error('Email delivery requires the Cloudflare Worker runtime.');
  }
  return radikalSocketConnect(address, options);
};
