import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Validate data with a zod schema; throws a 400 with the first problem, like the Express API did.
export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    throw new HttpError(400, field ? `${field}: ${issue.message}` : issue.message);
  }
  return result.data;
}

export async function jsonBody(c) {
  try {
    return await c.req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
}

export const productId = z.string().regex(/^[a-z]{3}-\d{2}$/, 'Invalid product id');
export const orderIdSchema = z.string().regex(/^ORD[A-Z0-9]{10,20}$/, 'Invalid order id');
export const clientIp = (c) => c.req.header('cf-connecting-ip') || 'local';
