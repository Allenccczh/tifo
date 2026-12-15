import { createDecipheriv, createHash, timingSafeEqual } from 'node:crypto';
import { SaxesParser } from 'saxes';
import type { OfficialAccount } from './official-account';

type Fields = Record<string, string>;
function requireValid(valid: unknown): asserts valid {
  if (!valid) throw new Error('Invalid WeChat callback');
}

function fields(xml: string) {
  requireValid(typeof xml === 'string');
  const parser = new SaxesParser();
  const values: Fields = Object.create(null);
  let depth = 0;
  let name = '';
  parser.on('doctype', () => requireValid(false));
  parser.on('opentag', tag => {
    depth++;
    if (depth === 1) requireValid(tag.name === 'xml');
    if (depth === 2) {
      name = tag.name;
      requireValid(!(name in values));
      values[name] = '';
    }
  });
  parser.on('closetag', () => { depth--; });
  const append = (text: string) => { if (depth === 2) values[name] += text; };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.write(xml).close();
  return values;
}

function verify(oa: OfficialAccount, query: Fields, encrypted?: string) {
  const { timestamp, nonce } = query;
  const signature = encrypted ? query.msg_signature : query.signature;
  requireValid(oa.enabled && typeof timestamp === 'string' && /^\d{10}$/.test(timestamp) &&
    Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300 && typeof nonce === 'string' && nonce &&
    typeof signature === 'string' && /^[\da-f]{40}$/.test(signature));
  const parts = [oa.token, timestamp, nonce];
  if (encrypted) parts.push(encrypted);
  const expected = createHash('sha1').update(parts.sort().join('')).digest();
  requireValid(timingSafeEqual(expected, Buffer.from(signature, 'hex')));
}

function decrypt(oa: OfficialAccount, query: Fields, encrypted: string) {
  requireValid(encrypted);
  verify(oa, query, encrypted);
  const key = Buffer.from(oa.aes + '=', 'base64');
  const aes = createDecipheriv('aes-256-cbc', key, key.subarray(0, 16)).setAutoPadding(false);
  const block = Buffer.concat([aes.update(Buffer.from(encrypted, 'base64')), aes.final()]);
  const pad = block[block.length - 1];
  requireValid(block.length % 32 === 0 && pad >= 1 && pad <= 32 && block.subarray(-pad).equals(Buffer.alloc(pad, pad)));
  const end = 20 + block.readUInt32BE(16);
  requireValid(block.subarray(end, -pad).toString() === oa.appId);
  return block.subarray(20, end).toString();
}

export function challenge(oa: OfficialAccount, query: Fields) {
  requireValid(typeof query.echostr === 'string' && query.echostr);
  if (query.msg_signature) return decrypt(oa, query, query.echostr);
  verify(oa, query);
  return query.echostr;
}

export function eventFields(oa: OfficialAccount, query: Fields, body: string) {
  const event = fields(decrypt(oa, query, fields(body).Encrypt));
  requireValid(event.FromUserName && /^\d{10}$/.test(event.CreateTime));
  return event;
}
