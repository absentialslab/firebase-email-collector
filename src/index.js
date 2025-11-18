import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

/**
 * EmailCollector class for collecting emails via Firebase Firestore
 */
export class EmailCollector {
  /**
   * @param {Object} firebaseConfig - Firebase configuration object
   * @param {Object} options - Additional options
   * @param {string} options.collectionPath - Firestore collection path (default: 'emails')
   * @param {string} options.appName - Firebase app name (default: 'email-collector')
   * @param {Object} options.additionalFields - Additional fields to include in every submission
   * @param {Function} options.beforeSubmit - Hook called before submission
   * @param {Function} options.onSuccess - Hook called after successful submission
   * @param {Function} options.onError - Hook called on error
   */
  constructor(firebaseConfig, options = {}) {
    this.app = initializeApp(firebaseConfig, options.appName || 'email-collector');
    this.db = getFirestore(this.app);
    this.collectionPath = options.collectionPath || 'emails';
    this.additionalFields = options.additionalFields || {};
    this.beforeSubmit = options.beforeSubmit;
    this.onSuccess = options.onSuccess;
    this.onError = options.onError;
  }

  /**
   * Sanitize object to remove dangerous properties
   * @param {Object} obj - Object to sanitize
   * @returns {Object} Sanitized object
   */
  sanitizeData(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      return {};
    }

    const dangerous = ['__proto__', 'constructor', 'prototype'];
    const sanitized = {};

    for (const key in obj) {
      if (obj.hasOwnProperty(key) && !dangerous.includes(key)) {
        sanitized[key] = obj[key];
      }
    }

    return sanitized;
  }

  /**
   * Submit an email to Firestore
   * @param {string} email - Email address to submit
   * @param {Object} customData - Additional custom data to include
   * @returns {Promise<Object>} Result object with success status and document ID
   */
  async submitEmail(email, customData = {}) {
    if (!this.isValidEmail(email)) {
      const error = new Error('Invalid email address');
      if (this.onError) this.onError(error);
      throw error;
    }

    try {
      // Sanitize custom data to prevent prototype pollution
      const sanitizedCustomData = this.sanitizeData(customData);

      // Prepare data
      let dataToSubmit = {
        email,
        createdAt: serverTimestamp(),
        ...this.additionalFields,
        ...sanitizedCustomData
      };

      // Call beforeSubmit hook if provided
      if (this.beforeSubmit) {
        dataToSubmit = await this.beforeSubmit(dataToSubmit);
      }

      // Submit to Firestore
      const docRef = await addDoc(collection(this.db, this.collectionPath), dataToSubmit);

      const result = { success: true, id: docRef.id };

      // Call onSuccess hook if provided
      if (this.onSuccess) this.onSuccess(result);

      return result;
    } catch (error) {
      console.error('Error submitting email:', error);
      if (this.onError) this.onError(error);
      throw error;
    }
  }

  /**
   * Validate email format
   * @param {string} email - Email to validate
   * @returns {boolean} True if valid
   */
  isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}

/**
 * Convenience function for simple use cases
 * @param {Object} firebaseConfig - Firebase configuration object
 * @param {string} collectionPath - Firestore collection path
 * @returns {EmailCollector} EmailCollector instance
 */
export function createEmailCollector(firebaseConfig, collectionPath) {
  return new EmailCollector(firebaseConfig, { collectionPath });
}
