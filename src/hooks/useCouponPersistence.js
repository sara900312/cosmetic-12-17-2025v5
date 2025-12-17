import { useEffect, useState, useCallback } from 'react';
import {
  saveCouponToStorage,
  getCouponFromStorage,
  removeCouponFromStorage,
  getCouponTimeRemaining,
  formatTimeFromMs,
} from '@/lib/couponPersistence';

/**
 * Hook for managing coupon persistence across page reloads
 * Handles loading, saving, and expiring coupons from localStorage
 */
export const useCouponPersistence = () => {
  const [savedCoupon, setSavedCoupon] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load coupon from storage on mount
  useEffect(() => {
    const coupon = getCouponFromStorage();
    setSavedCoupon(coupon);
    
    if (coupon) {
      const remaining = getCouponTimeRemaining();
      setTimeRemaining(remaining);
    }
    
    setIsLoading(false);
  }, []);

  // Set up countdown timer if coupon is saved
  useEffect(() => {
    if (!savedCoupon) return;

    const interval = setInterval(() => {
      const remaining = getCouponTimeRemaining();
      
      if (remaining === null || remaining === 0) {
        setSavedCoupon(null);
        setTimeRemaining(null);
        clearInterval(interval);
      } else {
        setTimeRemaining(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [savedCoupon]);

  /**
   * Persist a coupon to storage
   */
  const persistCoupon = useCallback((couponData) => {
    saveCouponToStorage(couponData);
    setSavedCoupon(couponData);
    const remaining = getCouponTimeRemaining();
    setTimeRemaining(remaining);
  }, []);

  /**
   * Clear the persisted coupon
   */
  const clearPersistedCoupon = useCallback(() => {
    removeCouponFromStorage();
    setSavedCoupon(null);
    setTimeRemaining(null);
  }, []);

  /**
   * Get formatted time remaining (mm:ss)
   */
  const getFormattedTimeRemaining = useCallback(() => {
    return formatTimeFromMs(timeRemaining);
  }, [timeRemaining]);

  return {
    savedCoupon,
    timeRemaining,
    isLoading,
    persistCoupon,
    clearPersistedCoupon,
    getFormattedTimeRemaining,
  };
};
