# 🔒 Security Implementation Guide for Developers

## Quick Start

### 1. Using Input Validation

**In your route file**:
```javascript
const { validateLogin, validateRegister, validateVehicle } = require('../middleware/validation');

// Login with validation
router.post('/login', validateLogin, async (req, res) => {
  // req.body is guaranteed to have valid email and strong password
  const { email, password } = req.body;
  // ... your handler code
});

// Register with validation
router.post('/register', validateRegister, async (req, res) => {
  const { name, surname, email, password, roleId } = req.body;
  // all fields are validated and sanitized
  // ... your handler code
});
```

### 2. File Upload Security

**In your file upload route**:
```javascript
const upload = require('../middleware/fileUpload');

router.post('/upload-doc', authenticateToken, upload.single('file'), async (req, res) => {
  // req.file contains:
  // - filename: secure generated name
  // - path: safe storage location
  // - size: already checked against limits
  
  const newDoc = await prisma.vehicleDocument.create({
    data: {
      vehicleId: req.params.vehicleId,
      fileUrl: req.file.filename,
      type: 'license',
      description: req.body.description
    }
  });
  
  res.json(newDoc);
});
```

### 3. Secure Logging

**Using the logger**:
```javascript
const { logger, auditLog, redactSensitiveData } = require('../middleware/logger');

// Regular logging (sensitive data automatically redacted)
logger.info('User action', { userId: user.id, email: user.email });
// Output: { userId: 123, email: 'u***@example.com' }

// Audit logging for critical actions
auditLog('USER_LOGIN', user.id, { roleId: user.roleId, timestamp: new Date() });
auditLog('VEHICLE_UPDATED', req.user.id, { vehicleId: 123, changes: updates });

// Manual redaction if needed
const safePascal = redactSensitiveData(pascalObject);
logger.error('Error details', { error: safePascal });
```

### 4. CSRF Protection

**For state-changing operations**:
```javascript
const { csrfProtection, addCSRFToken } = require('../middleware/csrf');

// Add token to response (for frontend to use)
router.get('/get-token', addCSRFToken, (req, res) => {
  res.json({ csrfToken: res.locals.csrfToken });
});

// Protect POST/PUT/DELETE
router.post('/vehicle', csrfProtection, authenticateToken, async (req, res) => {
  // CSRF token is verified before reaching here
  // ... handler code
});
```

### 5. Rate Limiting

**Apply different limits per endpoint**:
```javascript
const limiters = require('../middleware/rateLimiters');

// Login endpoint - strict limit (5 per 15 min)
router.post('/login', limiters.login, authController.login);

// Registration - very strict (3 per hour)
router.post('/register', limiters.register, authController.register);

// File upload - moderate (10 per min)
router.post('/upload', limiters.fileUpload, authController.upload);

// General API - loose (100 per min)
router.get('/data', limiters.api, authController.getData);
```

---

## Validation Rules by Endpoint

### Login Validation
```javascript
{
  email: {
    required: true,
    email: true,
    normalized: true
  },
  password: {
    required: true,
    minLength: 8,
    containsUppercase: true,
    containsNumber: true
  }
}
```

### Registration Validation
```javascript
{
  name: { required: true, maxLength: 50 },
  surname: { required: true, maxLength: 50 },
  email: { required: true, email: true },
  password: {
    required: true,
    minLength: 8,
    containsUppercase: true,
    containsNumber: true
  },
  roleId: { required: true, integer: true, positive: true }
}
```

### Vehicle Validation
```javascript
{
  plate: { required: true, format: 'AB123CD' }, // Italian format
  model: { required: true, maxLength: 100 },
  year: { required: true, integer: true, between: [1950, 2100] },
  total_km: { integer: true, positive: true },
  status: { enum: ['active', 'inactive', 'maintenance'] }
}
```

### Parcel Validation
```javascript
{
  tracking_code: { required: true, alphanumeric: true, length: 10 },
  sender_name: { required: true, maxLength: 100 },
  receiver_name: { required: true, maxLength: 100 },
  weight_kg: { required: true, decimal: true, positive: true },
  status: { enum: ['pending', 'in_transit', 'delivered', 'failed'] }
}
```

---

## File Upload Rules

### Accepted File Types
**Images**: `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp` (max 5MB)
**Documents**: `.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.txt` (max 10MB)

### Upload Example
```javascript
// Frontend
const formData = new FormData();
formData.append('file', fileInput.files[0]);
formData.append('csrfToken', getCsrfToken()); // Get from /get-token

const response = await fetch('/api/vehicle-docs/upload', {
  method: 'POST',
  body: formData,
  headers: {
    'X-CSRF-Token': getCsrfToken() // Also in header
  }
});
```

### Backend Handler
```javascript
router.post('/upload',
  authenticateToken,
  limiters.fileUpload,
  csrfProtection,
  upload.single('document'),
  async (req, res) => {
    // req.file is validated and secure
    logger.info('Document uploaded', { 
      userId: req.user.id,
      filename: req.file.filename
    });
    // ... save to database
  }
);
```

---

## Logging Best Practices

### What Gets Redacted Automatically
- Passwords → `***REDACTED***`
- Tokens → `***REDACTED***`
- API Keys → `***REDACTED***`
- Credit Cards → `***REDACTED***`
- SSN → `***REDACTED***`
- Email → `u***@domain.com` (partial)

### Safe Logging Patterns
```javascript
// ✅ Good - automatic redaction handles sensitive fields
logger.info('Login attempt', {
  userId: 123,
  email: 'user@example.com',
  timestamp: new Date()
});

// ✅ Good - audit log for compliance
auditLog('PASSWORD_CHANGE', user.id, {
  timestamp: new Date(),
  ipAddress: req.ip
});

// ❌ Bad - don't log passwords ever
logger.info('User login', { email, password }); // DON'T DO THIS

// ✅ Good - redact manually if needed
const safeData = redactSensitiveData(untrustedData);
logger.debug('Raw data', { data: safeData });
```

---

## CORS Configuration

### Allowed Origins (Default)
- `http://localhost:8080` (frontend dev)
- `http://localhost:5173` (Vite dev)
- `$FRONTEND_URL` environment variable

### Adding New Origin
In `index.js`:
```javascript
const allowedOrigins = [
  process.env.FRONTEND_URL || 'http://localhost:8080',
  'http://localhost:5173',
  'http://localhost:8080',
  'https://yourdomain.com' // Add here
];
```

---

## Rate Limiting Configuration

### Custom Rate Limiter
```javascript
const rateLimit = require('express-rate-limit');

const customLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 20, // 20 requests
  message: 'Too many requests',
  keyGenerator: (req) => req.user?.id || req.ip,
  skip: (req) => req.user?.role === 'admin' // Skip for admins
});

router.get('/endpoint', customLimiter, handler);
```

---

## Testing Your Security Implementation

### 1. Test Input Validation
```bash
# Test invalid email
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"invalid","password":"Pass1234"}'
# Expected: 400 Bad Request

# Test weak password
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"weak"}'
# Expected: 400 Bad Request
```

### 2. Test Rate Limiting
```bash
# Send 6 login requests (limit is 5)
for i in {1..6}; do
  curl -X POST http://localhost:3000/api/auth/login \
    -H "Content-Type: application/json" \
    -d '{"email":"user@example.com","password":"WrongPass1"}'
done
# Expected: 5 responses, then 429 Too Many Requests
```

### 3. Test CORS
```bash
# Try from unauthorized origin
curl -X GET http://localhost:3000/api/vehicles \
  -H "Origin: http://malicious.com" \
  -H "Authorization: Bearer token"
# Expected: Error - not allowed by CORS
```

### 4. Run Automated Test Suite
```bash
chmod +x ./security-test.sh
./security-test.sh
```

---

## Middleware Application Checklist

- [x] `routes/auth.js` - validateLogin, validateRegister
- [x] `routes/vehicles.js` - validateId, validatePlate, audit logging
- [ ] `routes/employees.js` - validateId, audit logging
- [ ] `routes/parcels.js` - validateParcel, search validation
- [ ] `routes/vehicleDocuments.js` - fileUpload middleware, rate limiting
- [ ] `routes/employeeDocuments.js` - fileUpload middleware, rate limiting
- [ ] `routes/users.js` - validateId, audit logging
- [ ] All POST/PUT/DELETE - csrfProtection middleware

---

## Common Issues & Solutions

### Issue: CSRF token mismatch
**Solution**: Ensure token is included in both header and body
```javascript
headers: {
  'X-CSRF-Token': token
},
body: { csrfToken: token, ... }
```

### Issue: File upload fails with 413
**Solution**: Check file size and format
```javascript
// Check file is under 10MB for docs, 5MB for images
if (file.size > 10485760) { // 10MB in bytes
  return res.status(413).json({ error: 'File too large' });
}
```

### Issue: Validation error on valid data
**Solution**: Ensure email is lowercase and data format matches
```javascript
// Normalize before sending
const email = userEmail.toLowerCase().trim();
const data = {
  email,
  password, // must have uppercase + number
  ...
};
```

### Issue: Logs too large
**Solution**: Logs rotate at 5MB, check `/logs/` folder
```bash
ls -lh auth-api/logs/
# View latest
tail -f auth-api/logs/combined.log
```

---

## Performance Tips

1. **Rate Limiting**: Applied per-user (by user.id) for authenticated endpoints
2. **Validation**: Happens before database queries (fail fast)
3. **File Upload**: Streamed, not loaded into memory
4. **Logging**: Async write to files (non-blocking)
5. **CSRF Tokens**: Stored in-memory (use Redis for production)

---

## Production Deployment

### Environment Variables
```bash
NODE_ENV=production
JWT_SECRET=your-very-long-random-secret-key
FRONTEND_URL=https://yourdomain.com
LOG_LEVEL=warn  # Reduce verbosity in production
```

### Before Deployment
- [ ] Update CORS allowed origins
- [ ] Set strong JWT_SECRET
- [ ] Enable HTTPS everywhere
- [ ] Configure log rotation
- [ ] Set up Redis for CSRF tokens (in-memory not ideal)
- [ ] Run security test suite
- [ ] Audit all console.log statements removed

---

**Last Updated**: 2025-01-31
**Security Level**: Production-Ready (Level 2)
**Next Review**: Implement refresh tokens and two-factor authentication
