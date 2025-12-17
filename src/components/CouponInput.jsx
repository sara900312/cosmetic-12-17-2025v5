import React, { useState, useEffect, useRef } from 'react';
import { useSupabase } from '@/contexts/SupabaseContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCouponPersistence } from '@/hooks/useCouponPersistence';
import { Gift, X, Check } from 'lucide-react';
import './CouponInput.css';

const CouponInput = ({ productId, onCouponApplied, onCouponRemoved, currentPrice }) => {
  const { supabase } = useSupabase();
  const { user } = useAuth();
  const { savedCoupon, timeRemaining, persistCoupon, clearPersistedCoupon, getFormattedTimeRemaining } = useCouponPersistence();
  
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [discount, setDiscount] = useState(null);
  const timerRef = useRef(null);

  // Initialize from persisted coupon on mount
  useEffect(() => {
    if (savedCoupon && !appliedCoupon) {
      // Verify the saved coupon is still applicable to this product
      validateAndApplySavedCoupon(savedCoupon);
    }
  }, [savedCoupon, productId]);

  /**
   * Validate and apply a saved coupon from localStorage
   */
  const validateAndApplySavedCoupon = async (coupon) => {
    try {
      // Call the validate_coupon function to ensure coupon is still valid for this product
      const { data, error: validationError } = await supabase.rpc('validate_coupon', {
        p_code: coupon.code,
        p_product_id: productId,
      });

      if (validationError || !data || !data[0]) {
        // Coupon no longer valid, clear it
        clearPersistedCoupon();
        setAppliedCoupon(null);
        setDiscount(null);
        return;
      }

      const result = data[0];
      const hasValidationMarker =
        result.success === true ||
        result.success === 'true' ||
        result.is_valid === true ||
        result.is_valid === 'true';

      const hasDiscountData =
        (result.final_price && typeof result.final_price === 'number') ||
        (result.discount_value && typeof result.discount_value === 'number');

      if (!hasValidationMarker && !hasDiscountData) {
        // Coupon is no longer valid
        clearPersistedCoupon();
        setAppliedCoupon(null);
        setDiscount(null);
        return;
      }

      // Calculate discount from the validation result
      let finalPrice = null;
      let discountAmount = 0;

      if (result.final_price && typeof result.final_price === 'number') {
        finalPrice = result.final_price;
        discountAmount = currentPrice - finalPrice;
      } else if (result.discount_value !== undefined && result.discount_value !== null) {
        if (result.discount_type === 'percentage') {
          discountAmount = (currentPrice * parseFloat(result.discount_value)) / 100;
        } else {
          discountAmount = parseFloat(result.discount_value);
        }
        finalPrice = Math.max(0, currentPrice - discountAmount);
      }

      // Apply the saved coupon
      setAppliedCoupon({
        code: coupon.code,
        couponId: result.coupon_id,
        discountType: result.discount_type,
        discountValue: result.discount_value,
      });

      setDiscount({
        amount: discountAmount,
        finalPrice: finalPrice,
        isPercentage: result.discount_type === 'percentage',
      });

      setSuccess(`✓ تم استعادة الكوبون من الجلسة السابقة`);
      setCouponCode('');

      // Call callback
      if (onCouponApplied) {
        onCouponApplied({
          couponId: result.coupon_id,
          discountAmount,
          finalPrice,
        });
      }
    } catch (err) {
      console.error('Error validating saved coupon:', err);
      clearPersistedCoupon();
      setAppliedCoupon(null);
      setDiscount(null);
    }
  };

  // Format time for display (mm:ss)
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Countdown timer effect for applied coupon
  useEffect(() => {
    if (!appliedCoupon || timeRemaining === null) return;

    if (timeRemaining <= 0) {
      handleRemoveCoupon();
      return;
    }
  }, [appliedCoupon, timeRemaining]);

  // Validate coupon code format (7 alphanumeric)
  const isValidCodeFormat = (code) => {
    return /^[A-Z0-9]{7}$/.test(code.toUpperCase());
  };

  /**
   * Handle coupon application
   */
  const handleApplyCoupon = async () => {
    setError('');
    setSuccess('');

    if (!couponCode.trim()) {
      setError('يرجى إدخال رمز الكوبون');
      return;
    }

    if (!isValidCodeFormat(couponCode)) {
      setError('رمز الكوبون يجب أن يكون 7 أحرف/أرقام');
      return;
    }

    setLoading(true);

    try {
      // Validate coupon against current product
      const { data, error: validationError } = await supabase.rpc('validate_coupon', {
        p_code: couponCode.toUpperCase(),
        p_product_id: productId,
      });

      if (validationError) {
        throw new Error(validationError.message);
      }

      if (!data || !data[0]) {
        setError('خطأ: لم تُرجع قاعدة البيانات بيانات صحيحة');
        return;
      }

      const result = data[0];

      // Check for valid coupon response
      const hasValidationMarker =
        result.success === true ||
        result.success === 'true' ||
        result.is_valid === true ||
        result.is_valid === 'true';

      const hasDiscountData =
        (result.final_price && typeof result.final_price === 'number') ||
        (result.discount_value && typeof result.discount_value === 'number');

      if (!hasValidationMarker && !hasDiscountData) {
        setError(result.message || 'الكوبون غير صحيح أو منتهي الصلاحية');
        return;
      }

      // Calculate final price
      let finalPrice = null;
      let discountAmount = 0;

      if (result.final_price && typeof result.final_price === 'number') {
        finalPrice = result.final_price;
        discountAmount = currentPrice - finalPrice;
      } else if (result.discount_value !== undefined && result.discount_value !== null) {
        if (result.discount_type === 'percentage') {
          discountAmount = (currentPrice * parseFloat(result.discount_value)) / 100;
        } else {
          discountAmount = parseFloat(result.discount_value);
        }
        finalPrice = Math.max(0, currentPrice - discountAmount);
      }

      if (!finalPrice || finalPrice === null || isNaN(finalPrice)) {
        setError('خطأ في حساب السعر النهائي');
        return;
      }

      // Create coupon data object
      const couponData = {
        code: couponCode.toUpperCase(),
        couponId: result.coupon_id,
        discountType: result.discount_type,
        discountValue: result.discount_value,
      };

      // Save to localStorage
      persistCoupon(couponData);

      // Update component state
      setAppliedCoupon(couponData);
      setDiscount({
        amount: discountAmount,
        finalPrice: finalPrice,
        isPercentage: result.discount_type === 'percentage',
      });

      setSuccess(`✓ تم تطبيق الكوبون بنجاح! وفرت ${discountAmount.toLocaleString('ar-EG')} د.ع`);
      setError('');
      setCouponCode('');

      // Callback to parent
      if (onCouponApplied) {
        onCouponApplied({
          couponId: result.coupon_id,
          discountAmount,
          finalPrice,
        });
      }

      // Record usage
      try {
        await supabase
          .from('coupon_usage')
          .insert([
            {
              coupon_id: result.coupon_id,
              product_id: productId,
              user_id: user?.id || null,
              order_id: null,
              used_at: new Date().toISOString(),
            }
          ]);
      } catch (usageError) {
        console.warn('Could not record coupon usage:', usageError);
      }
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء التحقق من الكوبون');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Remove applied coupon
   */
  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setDiscount(null);
    setSuccess('');
    setError('');
    clearPersistedCoupon();

    if (onCouponRemoved) {
      onCouponRemoved();
    }
  };

  // Handle Enter key press
  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !loading && !appliedCoupon) {
      handleApplyCoupon();
    }
  };

  const timeDisplay = timeRemaining !== null ? formatTime(Math.ceil(timeRemaining / 1000)) : '0:00';
  const progressPercentage = timeRemaining !== null ? (timeRemaining / (5 * 60 * 1000)) * 100 : 0;

  return (
    <div className="coupon-input-wrapper">
      {!appliedCoupon ? (
        <div className="coupon-input-container">
          <div className="coupon-input-label">
            <Gift className="coupon-icon" />
            <label>أدخل رمز الكوبون</label>
          </div>

          <div className="coupon-input-group">
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              onKeyPress={handleKeyPress}
              placeholder="XXXXX7X"
              maxLength="7"
              className="coupon-input-field"
              disabled={loading}
            />
            <button
              onClick={handleApplyCoupon}
              disabled={loading || !couponCode.trim()}
              className="coupon-apply-button"
            >
              {loading ? (
                <>
                  <span className="loading-spinner"></span>
                  جاري...
                </>
              ) : (
                <>
                  <Gift className="button-icon" />
                  تطبيق
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="coupon-message error-message">
              <X className="message-icon" />
              {error}
            </div>
          )}

          {success && (
            <div className="coupon-message success-message">
              <Check className="message-icon" />
              {success}
            </div>
          )}
        </div>
      ) : (
        <div className="coupon-applied-container">
          <div className="coupon-applied-header">
            <div className="coupon-applied-info">
              <Check className="coupon-applied-icon" />
              <div>
                <div className="coupon-applied-code">{appliedCoupon.code}</div>
                <div className="coupon-applied-label">تم تطبيق الكوبون</div>
              </div>
            </div>
            <button
              onClick={handleRemoveCoupon}
              className="coupon-remove-button"
              title="إزالة الكوبون"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {discount && (
            <div className="coupon-discount-display">
              <div className="discount-row">
                <span className="discount-label">الخصم:</span>
                <span className="discount-value">
                  -{discount.amount.toLocaleString('ar-EG')} د.ع
                </span>
              </div>
              <div className="discount-row final-price">
                <span className="discount-label">السعر النهائي:</span>
                <span className="discount-value">
                  {discount.finalPrice.toLocaleString('ar-EG')} د.ع
                </span>
              </div>
            </div>
          )}

          <div className="coupon-timer-container">
            <div className="timer-progress-bar">
              <div
                className="timer-progress-fill"
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
            <div className="timer-text">
              ينتهي في: <span className="timer-value">{timeDisplay}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CouponInput;
