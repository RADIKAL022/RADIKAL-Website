// Worker entry. Wrangler resolves `cloudflare:sockets`; the OpenNext server bundler cannot, so the
// socket API is handed to the application here (see src/lib/customer/worker-smtp.ts).
import { connect } from 'cloudflare:sockets';

import openNextWorker from './.open-next/worker.js';

globalThis.radikalSocketConnect = connect;

export default openNextWorker;
