import { EmailCollector, createEmailCollector } from './index.js';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// Mock Firebase modules
jest.mock('firebase/app');
jest.mock('firebase/firestore');

describe('EmailCollector', () => {
  let mockApp;
  let mockDb;
  let mockDocRef;
  const mockFirebaseConfig = {
    apiKey: 'test-api-key',
    authDomain: 'test.firebaseapp.com',
    projectId: 'test-project',
  };

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Setup mock returns
    mockApp = { name: 'test-app' };
    mockDb = { type: 'firestore' };
    mockDocRef = { id: 'test-doc-id' };

    initializeApp.mockReturnValue(mockApp);
    getFirestore.mockReturnValue(mockDb);
    collection.mockReturnValue({ path: 'emails' });
    addDoc.mockResolvedValue(mockDocRef);
    serverTimestamp.mockReturnValue('mock-timestamp');
  });

  describe('constructor', () => {
    it('should initialize with default options', () => {
      const collector = new EmailCollector(mockFirebaseConfig);

      expect(initializeApp).toHaveBeenCalledWith(mockFirebaseConfig, 'email-collector');
      expect(getFirestore).toHaveBeenCalledWith(mockApp);
      expect(collector.collectionPath).toBe('emails');
      expect(collector.additionalFields).toEqual({});
    });

    it('should initialize with custom options', () => {
      const options = {
        collectionPath: 'custom-emails',
        appName: 'custom-app',
        additionalFields: { source: 'landing-page' },
      };

      const collector = new EmailCollector(mockFirebaseConfig, options);

      expect(initializeApp).toHaveBeenCalledWith(mockFirebaseConfig, 'custom-app');
      expect(collector.collectionPath).toBe('custom-emails');
      expect(collector.additionalFields).toEqual({ source: 'landing-page' });
    });

    it('should store hook functions', () => {
      const beforeSubmit = jest.fn();
      const onSuccess = jest.fn();
      const onError = jest.fn();

      const collector = new EmailCollector(mockFirebaseConfig, {
        beforeSubmit,
        onSuccess,
        onError,
      });

      expect(collector.beforeSubmit).toBe(beforeSubmit);
      expect(collector.onSuccess).toBe(onSuccess);
      expect(collector.onError).toBe(onError);
    });
  });

  describe('sanitizeData', () => {
    let collector;

    beforeEach(() => {
      collector = new EmailCollector(mockFirebaseConfig);
    });

    it('should remove dangerous properties', () => {
      const malicious = {
        name: 'John',
        __proto__: { polluted: true },
        constructor: { polluted: true },
        prototype: { polluted: true },
      };

      const sanitized = collector.sanitizeData(malicious);

      expect(sanitized).toEqual({ name: 'John' });
      expect(sanitized.__proto__).toBeUndefined();
      expect(sanitized.constructor).toBeUndefined();
      expect(sanitized.prototype).toBeUndefined();
    });

    it('should keep safe properties', () => {
      const safe = {
        name: 'John',
        email: 'john@example.com',
        age: 30,
        tags: ['user', 'premium'],
      };

      const sanitized = collector.sanitizeData(safe);

      expect(sanitized).toEqual(safe);
    });

    it('should handle empty objects', () => {
      expect(collector.sanitizeData({})).toEqual({});
    });

    it('should handle null and undefined', () => {
      expect(collector.sanitizeData(null)).toEqual({});
      expect(collector.sanitizeData(undefined)).toEqual({});
    });

    it('should handle non-objects', () => {
      expect(collector.sanitizeData('string')).toEqual({});
      expect(collector.sanitizeData(123)).toEqual({});
      expect(collector.sanitizeData(true)).toEqual({});
    });

    it('should handle arrays', () => {
      expect(collector.sanitizeData([1, 2, 3])).toEqual({});
    });

    it('should only include own properties', () => {
      const parent = { inherited: 'value' };
      const child = Object.create(parent);
      child.own = 'property';

      const sanitized = collector.sanitizeData(child);

      expect(sanitized).toEqual({ own: 'property' });
      expect(sanitized.inherited).toBeUndefined();
    });
  });

  describe('isValidEmail', () => {
    let collector;

    beforeEach(() => {
      collector = new EmailCollector(mockFirebaseConfig);
    });

    it('should validate correct email addresses', () => {
      expect(collector.isValidEmail('test@example.com')).toBe(true);
      expect(collector.isValidEmail('user.name@domain.co.uk')).toBe(true);
      expect(collector.isValidEmail('user+tag@example.com')).toBe(true);
    });

    it('should reject invalid email addresses', () => {
      expect(collector.isValidEmail('invalid')).toBe(false);
      expect(collector.isValidEmail('invalid@')).toBe(false);
      expect(collector.isValidEmail('@example.com')).toBe(false);
      expect(collector.isValidEmail('invalid@domain')).toBe(false);
      expect(collector.isValidEmail('invalid @domain.com')).toBe(false);
      expect(collector.isValidEmail('')).toBe(false);
    });
  });

  describe('submitEmail', () => {
    let collector;

    beforeEach(() => {
      collector = new EmailCollector(mockFirebaseConfig);
    });

    it('should submit valid email successfully', async () => {
      const email = 'test@example.com';
      const result = await collector.submitEmail(email);

      expect(result).toEqual({ success: true, id: 'test-doc-id' });
      expect(addDoc).toHaveBeenCalledWith(
        { path: 'emails' },
        {
          email,
          createdAt: 'mock-timestamp',
        }
      );
    });

    it('should throw error for invalid email', async () => {
      const onError = jest.fn();
      collector.onError = onError;

      await expect(collector.submitEmail('invalid-email')).rejects.toThrow('Invalid email address');
      expect(onError).toHaveBeenCalledWith(expect.any(Error));
      expect(addDoc).not.toHaveBeenCalled();
    });

    it('should include custom data in submission', async () => {
      const email = 'test@example.com';
      const customData = { name: 'John Doe', source: 'homepage' };

      await collector.submitEmail(email, customData);

      expect(addDoc).toHaveBeenCalledWith(
        { path: 'emails' },
        {
          email,
          createdAt: 'mock-timestamp',
          ...customData,
        }
      );
    });

    it('should sanitize custom data to prevent prototype pollution', async () => {
      const email = 'test@example.com';
      const maliciousData = {
        name: 'John',
        __proto__: { polluted: true },
        constructor: { polluted: true },
        prototype: { polluted: true },
      };

      await collector.submitEmail(email, maliciousData);

      expect(addDoc).toHaveBeenCalledWith(
        { path: 'emails' },
        {
          email,
          createdAt: 'mock-timestamp',
          name: 'John',
        }
      );
    });

    it('should include additional fields from constructor', async () => {
      collector = new EmailCollector(mockFirebaseConfig, {
        additionalFields: { campaign: 'summer-2024' },
      });

      const email = 'test@example.com';
      await collector.submitEmail(email);

      expect(addDoc).toHaveBeenCalledWith(
        { path: 'emails' },
        {
          email,
          createdAt: 'mock-timestamp',
          campaign: 'summer-2024',
        }
      );
    });

    it('should call beforeSubmit hook and use modified data', async () => {
      const beforeSubmit = jest.fn((data) => ({
        ...data,
        modified: true,
      }));

      collector = new EmailCollector(mockFirebaseConfig, { beforeSubmit });

      const email = 'test@example.com';
      await collector.submitEmail(email);

      expect(beforeSubmit).toHaveBeenCalledWith({
        email,
        createdAt: 'mock-timestamp',
      });

      expect(addDoc).toHaveBeenCalledWith(
        { path: 'emails' },
        {
          email,
          createdAt: 'mock-timestamp',
          modified: true,
        }
      );
    });

    it('should call onSuccess hook after successful submission', async () => {
      const onSuccess = jest.fn();
      collector = new EmailCollector(mockFirebaseConfig, { onSuccess });

      const email = 'test@example.com';
      await collector.submitEmail(email);

      expect(onSuccess).toHaveBeenCalledWith({ success: true, id: 'test-doc-id' });
    });

    it('should call onError hook on submission failure', async () => {
      const onError = jest.fn();
      collector = new EmailCollector(mockFirebaseConfig, { onError });

      const error = new Error('Firestore error');
      addDoc.mockRejectedValue(error);

      const email = 'test@example.com';
      await expect(collector.submitEmail(email)).rejects.toThrow('Firestore error');

      expect(onError).toHaveBeenCalledWith(error);
    });

    it('should handle async beforeSubmit hook', async () => {
      const beforeSubmit = jest.fn(async (data) => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        return { ...data, async: true };
      });

      collector = new EmailCollector(mockFirebaseConfig, { beforeSubmit });

      const email = 'test@example.com';
      await collector.submitEmail(email);

      expect(addDoc).toHaveBeenCalledWith(
        { path: 'emails' },
        {
          email,
          createdAt: 'mock-timestamp',
          async: true,
        }
      );
    });

    it('should use custom collection path', async () => {
      collector = new EmailCollector(mockFirebaseConfig, {
        collectionPath: 'waitlist',
      });

      collection.mockReturnValue({ path: 'waitlist' });

      const email = 'test@example.com';
      await collector.submitEmail(email);

      expect(collection).toHaveBeenCalledWith(mockDb, 'waitlist');
    });
  });

  describe('createEmailCollector', () => {
    it('should create EmailCollector instance with collection path', () => {
      const collector = createEmailCollector(mockFirebaseConfig, 'custom-collection');

      expect(collector).toBeInstanceOf(EmailCollector);
      expect(collector.collectionPath).toBe('custom-collection');
    });

    it('should create EmailCollector instance without collection path', () => {
      const collector = createEmailCollector(mockFirebaseConfig);

      expect(collector).toBeInstanceOf(EmailCollector);
      expect(collector.collectionPath).toBe('emails');
    });
  });
});
