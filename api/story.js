// Vercel function: POST /api/story (logic lives in lib/api.js)
import { handleRequest } from '../lib/api.js';

export const POST = (request) => handleRequest('story', request);
export const GET = (request) => handleRequest('story', request);
