// Vercel function: POST /api/translate (logic lives in lib/api.js)
import { handleRequest } from '../lib/api.js';

export const POST = (request) => handleRequest('translate', request);
export const GET = (request) => handleRequest('translate', request);
