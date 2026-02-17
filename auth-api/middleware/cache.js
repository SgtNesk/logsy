const redis = require('redis');
const { logger } = require('./logger');

let redisClient = null;

// Initialize Redis connection
const initRedis = async () => {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    redisClient = redis.createClient({ url: redisUrl });
    
    redisClient.on('error', (err) => {
      logger.error('Redis error:', { error: err.message });
      redisClient = null; // Fallback to no-cache mode
    });
    
    redisClient.on('connect', () => {
      logger.info('Redis connected successfully');
    });

    await redisClient.connect();
    return redisClient;
  } catch (err) {
    logger.warn('Redis connection failed, running without cache:', { error: err.message });
    return null;
  }
};

// Cache middleware for GET requests
const cacheMiddleware = (ttl = 300) => {
  return async (req, res, next) => {
    if (!redisClient || req.method !== 'GET') {
      return next();
    }

    const cacheKey = `${req.originalUrl || req.url}:${req.user?.id || 'anon'}`;

    try {
      const cached = await redisClient.get(cacheKey);
      if (cached) {
        logger.debug('Cache hit', { key: cacheKey });
        res.set('X-Cache', 'HIT');
        return res.json(JSON.parse(cached));
      }
    } catch (err) {
      logger.warn('Cache get failed:', { error: err.message });
    }

    // Store original res.json
    const originalJson = res.json.bind(res);
    res.json = function(data) {
      if (redisClient && res.statusCode === 200) {
        redisClient.setEx(cacheKey, ttl, JSON.stringify(data)).catch(err => {
          logger.warn('Cache set failed:', { error: err.message });
        });
      }
      res.set('X-Cache', 'MISS');
      return originalJson(data);
    };

    next();
  };
};

// Invalidate cache for a pattern
const invalidateCache = async (pattern) => {
  if (!redisClient) return;
  
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
      logger.debug('Cache invalidated', { pattern, count: keys.length });
    }
  } catch (err) {
    logger.warn('Cache invalidation failed:', { error: err.message });
  }
};

// Get Redis client
const getRedisClient = () => redisClient;

module.exports = {
  initRedis,
  cacheMiddleware,
  invalidateCache,
  getRedisClient
};
