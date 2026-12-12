import React, { useEffect, useState } from 'react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
  verificationKey?: string;
  verificationLabel?: string;
  verificationPlaceholder?: string;
  confirmDisabled?: boolean;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Yes, Delete',
  cancelText = 'No, Keep it',
  type = 'danger',
  verificationKey,
  verificationLabel,
  verificationPlaceholder,
  confirmDisabled = false,
}) => {
  const [typedKey, setTypedKey] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTypedKey('');
    }
  }, [isOpen, verificationKey]);

  if (!isOpen) return null;

  const expectedKey = verificationKey ? verificationKey.trim() : '';
  const isVerified = !expectedKey || typedKey.trim().toLowerCase() === expectedKey.toLowerCase();
  const isConfirmDisabled = confirmDisabled || !isVerified;

  const getIcon = () => {
    switch (type) {
      case 'danger':
        return 'bi-exclamation-triangle-fill';
      case 'warning':
        return 'bi-exclamation-circle-fill';
      case 'info':
        return 'bi-info-circle-fill';
      default:
        return 'bi-exclamation-triangle-fill';
    }
  };

  const getIconColor = () => {
    switch (type) {
      case 'danger':
        return '#ff6b6b';
      case 'warning':
        return '#ffc107';
      case 'info':
        return '#17a2b8';
      default:
        return '#ff6b6b';
    }
  };

  const handleConfirmClick = () => {
    if (isConfirmDisabled) return;
    onConfirm();
  };

  return (
    <div className="confirm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm action">
      <div className="confirm-modal">
        <div className="confirm-modal-header">
          <i className={`bi ${getIcon()}`} style={{ color: getIconColor() }}></i>
          {title}
        </div>
        <div className="confirm-modal-body">
          <p className="confirm-modal-message">{message}</p>

          {expectedKey && (
            <div className="confirm-verification-box">
              <label className="confirm-verification-label" htmlFor="confirm-verification-input">
                {verificationLabel || (
                  <>
                    Please enter <code>{expectedKey}</code> to confirm:
                  </>
                )}
              </label>
              <input
                id="confirm-verification-input"
                type="text"
                className={`confirm-verification-input ${
                  typedKey ? (isVerified ? 'is-valid' : 'is-mismatch') : ''
                }`}
                value={typedKey}
                onChange={(e) => setTypedKey(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isConfirmDisabled) {
                    e.preventDefault();
                    handleConfirmClick();
                  }
                }}
                placeholder={verificationPlaceholder || `Enter "${expectedKey}"`}
                autoFocus
                autoComplete="off"
              />
            </div>
          )}
        </div>
        <div className="confirm-modal-actions">
          <button type="button" className="confirm-btn cancel" onClick={onClose}>
            {cancelText}
          </button>
          <button
            type="button"
            className={`confirm-btn ${type}`}
            onClick={handleConfirmClick}
            disabled={isConfirmDisabled}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
