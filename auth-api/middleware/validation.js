const { body, param, query, validationResult } = require('express-validator');

// Middleware per gestire errori di validazione
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false,
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg
      }))
    });
  }
  next();
};

// Validazione per login
const validateLogin = [
  body('email')
    .isEmail().withMessage('Email non valida')
    .normalizeEmail()
    .trim(),
  body('password')
    .isLength({ min: 8 }).withMessage('Password deve essere almeno 8 caratteri')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password deve contenere maiuscola, minuscola e numero'),
  handleValidationErrors
];

// Validazione per registrazione
const validateRegister = [
  body('name')
    .isLength({ min: 2, max: 50 }).withMessage('Nome deve essere tra 2 e 50 caratteri')
    .trim()
    .escape(),
  body('surname')
    .optional()
    .isLength({ max: 50 }).withMessage('Cognome massimo 50 caratteri')
    .trim()
    .escape(),
  body('email')
    .isEmail().withMessage('Email non valida')
    .normalizeEmail()
    .trim(),
  body('password')
    .isLength({ min: 8 }).withMessage('Password deve essere almeno 8 caratteri')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/).withMessage('Password deve contenere maiuscola, minuscola, numero e carattere speciale'),
  body('roleId')
    .isInt({ min: 1 }).withMessage('Role ID deve essere un intero positivo'),
  handleValidationErrors
];

// Validazione per veicoli
const validateVehicle = [
  body('plate')
    .matches(/^[A-Z]{2}[0-9]{3}[A-Z]{2}$/).withMessage('Targa non valida (formato: AB123CD)')
    .trim()
    .toUpperCase(),
  body('model')
    .isLength({ min: 2, max: 100 }).withMessage('Modello deve essere tra 2 e 100 caratteri')
    .trim()
    .escape(),
  body('year')
    .isInt({ min: 1900, max: new Date().getFullYear() + 1 }).withMessage('Anno non valido'),
  body('total_km')
    .optional()
    .isInt({ min: 0 }).withMessage('Km devono essere un numero positivo'),
  body('status')
    .optional()
    .isIn(['available', 'in_use', 'maintenance', 'attivo', 'manutenzione', 'inattivo']).withMessage('Stato non valido'),
  handleValidationErrors
];

// Validazione per pacchi
const validateParcel = [
  body('tracking_code')
    .isLength({ min: 5, max: 50 }).withMessage('Codice tracking non valido')
    .trim()
    .escape(),
  body('sender')
    .isLength({ min: 2, max: 200 }).withMessage('Mittente non valido')
    .trim()
    .escape(),
  body('receiver')
    .isLength({ min: 2, max: 200 }).withMessage('Destinatario non valido')
    .trim()
    .escape(),
  body('weight')
    .optional()
    .isFloat({ min: 0, max: 10000 }).withMessage('Peso non valido'),
  body('status')
    .optional()
    .isIn(['pending', 'in_transit', 'delivered', 'failed']).withMessage('Stato non valido'),
  handleValidationErrors
];

// Validazione per ID parametri
const validateId = [
  param('id')
    .isInt({ min: 1 }).withMessage('ID non valido'),
  handleValidationErrors
];

// Validazione per plate parametro
const validatePlate = [
  param('plate')
    .matches(/^[A-Z]{2}[0-9]{3}[A-Z]{2}$/).withMessage('Targa non valida')
    .trim()
    .toUpperCase(),
  handleValidationErrors
];

// Validazione per query search
const validateSearch = [
  query('search')
    .optional()
    .isLength({ max: 100 }).withMessage('Ricerca massimo 100 caratteri')
    .trim()
    .escape(),
  query('status')
    .optional()
    .isLength({ max: 50 }).withMessage('Status massimo 50 caratteri')
    .trim()
    .escape(),
  query('sortBy')
    .optional()
    .isIn(['plate', 'model', 'year', 'km', 'name', 'email', 'createdAt']).withMessage('Campo ordinamento non valido'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc']).withMessage('Ordine non valido'),
  handleValidationErrors
];

// Sanitizzazione generica per input testuali
const sanitizeTextInput = (text) => {
  if (!text) return text;
  // Rimuovi caratteri pericolosi
  return text
    .replace(/<script[^>]*>.*?<\/script>/gi, '') // Rimuovi tag script
    .replace(/<[^>]+>/g, '') // Rimuovi tag HTML
    .replace(/javascript:/gi, '') // Rimuovi javascript: protocol
    .replace(/on\w+\s*=\s*["'].*?["']/gi, '') // Rimuovi event handlers
    .trim();
};

module.exports = {
  validateLogin,
  validateRegister,
  validateVehicle,
  validateParcel,
  validateId,
  validatePlate,
  validateSearch,
  handleValidationErrors,
  sanitizeTextInput
};
