// Payment methods. To add one (for example another gateway):
//   1. Create payments/<name>.js exporting { id, isEnabled(cfg), start(cfg, ctx), status(cfg, order) }
//      (see cashfree.js; offline methods like COD set `offline: true` and need no start/status).
//   2. Add it to `providers` below and a feature switch in config.js.
//   3. Add its option on the Checkout page (client/src/pages/Checkout.jsx).
import { cashfree } from './cashfree.js';

const cod = { id: 'COD', offline: true, isEnabled: (cfg) => cfg.features.cod };

export const providers = { COD: cod, CASHFREE: cashfree };
export const methodIds = Object.keys(providers);

export const getProvider = (id) => providers[id];
export const enabledMethods = (cfg) => methodIds.filter((id) => providers[id].isEnabled(cfg));
