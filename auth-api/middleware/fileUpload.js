const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Whitelist file extensions
const ALLOWED_FILE_TYPES = {
  images: ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
  documents: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt'],
  all: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.txt']
};

// MIME type whitelist
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain'
];

// File size limits (in bytes)
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

// Secure filename generation
const generateSecureFilename = (originalName) => {
  const ext = path.extname(originalName).toLowerCase();
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 15);
  return `${timestamp}-${randomString}${ext}`;
};

// File filter function
const fileFilter = (allowedTypes = 'all') => {
  return (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExtensions = ALLOWED_FILE_TYPES[allowedTypes] || ALLOWED_FILE_TYPES.all;
    
    // Check file extension
    if (!allowedExtensions.includes(ext)) {
      return cb(new Error(`Tipo file non permesso. Permessi: ${allowedExtensions.join(', ')}`), false);
    }
    
    // Check MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('MIME type non permesso'), false);
    }
    
    cb(null, true);
  };
};

// Storage configuration for vehicle documents
const vehicleDocStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/vehicles');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, generateSecureFilename(file.originalname));
  }
});

// Storage configuration for employee documents
const employeeDocStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/employees');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, generateSecureFilename(file.originalname));
  }
});

// Multer upload middleware for vehicle documents
const uploadVehicleDoc = multer({
  storage: vehicleDocStorage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter: fileFilter('documents')
});

// Multer upload middleware for employee documents
const uploadEmployeeDoc = multer({
  storage: employeeDocStorage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter: fileFilter('documents')
});

// Multer upload middleware for images
const uploadImage = multer({
  storage: multer.memoryStorage(), // Store in memory for validation
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: 1
  },
  fileFilter: fileFilter('images')
});

// Error handler for multer
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        success: false,
        message: 'File troppo grande. Massimo 10MB per documenti, 5MB per immagini' 
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        success: false,
        message: 'Troppi file. Massimo 1 file per upload' 
      });
    }
    return res.status(400).json({ 
      success: false,
      message: `Errore upload: ${err.message}` 
    });
  }
  
  if (err) {
    return res.status(400).json({ 
      success: false,
      message: err.message 
    });
  }
  
  next();
};

// Basic file validation (magic number check for common types)
const validateFileContent = async (filePath) => {
  return new Promise((resolve, reject) => {
    const fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(12);
    fs.readSync(fd, buffer, 0, 12, 0);
    fs.closeSync(fd);
    
    // Check magic numbers
    const magicNumbers = {
      'ffd8ff': 'image/jpeg',
      '89504e47': 'image/png',
      '47494638': 'image/gif',
      '25504446': 'application/pdf',
      'd0cf11e0': 'application/msword',
      '504b0304': 'application/zip' // docx, xlsx are zip-based
    };
    
    const hex = buffer.toString('hex', 0, 4);
    const match = Object.keys(magicNumbers).find(magic => hex.startsWith(magic));
    
    if (match) {
      resolve(true);
    } else {
      reject(new Error('File content does not match declared type'));
    }
  });
};

module.exports = {
  uploadVehicleDoc,
  uploadEmployeeDoc,
  uploadImage,
  handleMulterError,
  validateFileContent,
  generateSecureFilename
};
