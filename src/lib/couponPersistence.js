/**
 * Coupon Persistence Utility
 * Manages storing and retrieving coupon data from localStorage with 5-minute expiration
 */

const STORAGE_KEY = 'neomart-applied-coupon';
const EXPIRATION_TIME_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Save coupon to localStorage with expiration timestamp
 * @param {object} couponData - The coupon data to save
 * @returns {void}
 */
export const saveCouponToStorage = (couponData) => {
  if (!couponData) {
    removeCouponFromStorage();
    return;
  }

  const expiresAt = new Date().getTime() + EXPIRATION_TIME_MS;
  const storedCoupon = {
    ...couponData,
    expiresAt,
    savedAt: new Date().getTime(),
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(storedCoupon));
};

/**
 * Get coupon from localStorage if it hasn't expired
 * @returns {object|null} Coupon data if valid and not expired, null otherwise
 */
export const getCouponFromStorage = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const coupon = JSON.parse(stored);
    const now = new Date().getTime();

    // Check if coupon has expired
    if (coupon.expiresAt && coupon.expiresAt <= now) {
      removeCouponFromStorage();
      return null;
    }

    return coupon;
  } catch (error) {
    console.error('Error retrieving coupon from storage:', error);
    removeCouponFromStorage();
    return null;
  }
};

/**
 * Remove coupon from localStorage
 * @returns {void}
 */
export const removeCouponFromStorage = () => {
  localStorage.removeItem(STORAGE_KEY);
};

/**
 * Get remaining time for stored coupon in milliseconds
 * @returns {number} Remaining time in milliseconds, 0 if expired, null if no coupon
 */
export const getCouponTimeRemaining = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;

    const coupon = JSON.parse(stored);
    const now = new Date().getTime();
    const remaining = coupon.expiresAt - now;

    if (remaining <= 0) {
      removeCouponFromStorage();
      return 0;
    }

    return Math.max(0, remaining);
  } catch (error) {
    console.error('Error getting coupon time remaining:', error);
    return null;
  }
};

/**
 * Check if a stored coupon exists and is valid
 * @returns {boolean} True if valid coupon exists
 */
export const isValidCouponStored = () => {
  return getCouponFromStorage() !== null;
};

/**
 * Clear all stored coupon data
 * @returns {void}
 */
export const clearAllCouponStorage = () => {
  removeCouponFromStorage();
};

/**
 * Convert milliseconds to formatted time (mm:ss)
 * @param {number} ms - Milliseconds
 * @returns {string} Formatted time string
 */
export const formatTimeFromMs = (ms) => {
  if (!ms) return '0:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};
