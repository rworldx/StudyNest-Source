import { Redis } from '@upstash/redis';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

let redisClient = null;

if (!url || !token) {
    console.warn('⚠️  Upstash Redis credentials missing.');
} else {
    try {
        redisClient = new Redis({ url, token });
        if (process.env.NODE_ENV !== 'test') {
            redisClient.get('health-check').then(() => {
                console.log('🚀 Upstash Redis initialized successfully');
            }).catch(err => {
                console.error('❌ Upstash Redis connection test failed:', err.message);
            });
        }
    } catch (error) {
        console.error('❌ Failed to initialize Upstash Redis:', error.message);
    }
}

export const redis = redisClient;
export default redis;
