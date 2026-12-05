import { handleLogin, send } from './_lib.js';

export default async function handler(req, res) {
  send(res, await handleLogin({ method: req.method, body: req.body }, process.env.ADMIN_PASSWORD_HASH));
}
