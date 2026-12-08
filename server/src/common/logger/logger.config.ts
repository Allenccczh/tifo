import { randomUUID } from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import type { Params } from 'nestjs-pino';

const REQUEST_ID_HEADER = 'x-request-id';
const isProd = process.env.NODE_ENV === 'production';
// Only honour a client-supplied correlation id when it is short and safe, so
// callers can't pollute log/Sentry correlation with arbitrary values.
const SAFE_REQUEST_ID = /^[\w.-]{1,128}$/;

/**
 * nestjs-pino configuration: JSON logs with timestamps/levels in production,
 * pretty-printed in development. Each request carries an X-Request-ID
 * correlation id (reused from the incoming header or generated).
 */
export const loggerConfig: Params = {
  pinoHttp: {
    level: process.env.LOG_LEVEL || (isProd ? 'info' : 'debug'),
    genReqId: (req: IncomingMessage, res: ServerResponse) => {
      const header = req.headers[REQUEST_ID_HEADER];
      const incoming = Array.isArray(header) ? header[0] : header;
      const id = incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('X-Request-ID', id);
      return id;
    },
    quietReqLogger: true,
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
    transport: isProd
      ? undefined
      : {
          target: 'pino-pretty',
          options: { singleLine: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
        },
  },
};
