import { handleLogin, send } from './_lib.js';

export default function handler(req, res) {
  send(res, handleLogin({ method: req.method, body: req.body }, process.env.ADMIN_PASSWORD));
}
