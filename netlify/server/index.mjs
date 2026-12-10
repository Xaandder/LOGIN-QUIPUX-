// Netlify Server: sirve el backend Express + Socket.IO de backend/ (compilado en backend/dist).
// Las cookies de sesión deben ser Secure al servirse por HTTPS.
process.env.NODE_ENV ??= 'production';

const { default: server } = await import('../../backend/dist/netlify-server.js');

export default server;

export const config = {
  path: ['/api/*', '/socket.io/*'],
};
