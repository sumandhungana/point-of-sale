import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar } from '@/components/Sidebar';
import Navbar from '../../../components/Navbar';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { createNewKhataBook, CreateKhatBookRequest } from '../../services/khataBookService';
import { getRoles, RoleResponse } from '@/services/roleService';
import { usePermission } from '@/core/rbac/usePermission';
import '../../../styles/AddKhataBook.css';

const DEFAULT_OWN_KHATABOOK_ROLE = 'OWN_KHATABOOK_DEFAULT';

export const AddKhataBook = () => {
  const navigate = useNavigate();
  const { isOwnKhataBookOnly } = usePermission();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [isLoadingRoles, setIsLoadingRoles] = useState(false);

  // Expandable password form state (matching AddOrganization pattern)
  const [isPasswordExpanded, setIsPasswordExpanded] = useState<boolean>(true);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    organizationName: '',
    organizationPhoneNumber: '',
    organizationEmail: '',
    panVatNumber: '',
    branch: '',
    organizationType: '',
    organizationAddress: '',
    notes: '',
    userName: '',
    gmail: '',
    phoneNumber: '',
    role: '',
    password: '',
    confirmPassword: '',
  });

  useEffect(() => {
    const fetchRoles = async () => {
      setIsLoadingRoles(true);
      try {
        const roleList = await getRoles();
        const assignable = (roleList || []).filter(
          (r) => (r.roleOrder === undefined || r.roleOrder > 1) && r.name?.toLowerCase() !== 'super admin'
        );
        setRoles(assignable);
        if (assignable.length === 0) {
          setFormData((prev) => (prev.role ? prev : { ...prev, role: DEFAULT_OWN_KHATABOOK_ROLE }));
        }
      } catch (error) {
        console.warn('Could not load custom roles, falling back to Own KhataBook default role:', error);
        setRoles([]);
        setFormData((prev) => (prev.role ? prev : { ...prev, role: DEFAULT_OWN_KHATABOOK_ROLE }));
      } finally {
        setIsLoadingRoles(false);
      }
    };

    void fetchRoles();
  }, []);

  const selectableRoles = useMemo(() => roles, [roles]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isOwnKhataBookOnly) {
      toast.error('Users with Own KhataBook-only access cannot create additional KhataBooks.');
      return;
    }

    if (!formData.organizationName.trim()) {
      toast.error('Organization Name is required!');
      return;
    }
    if (!formData.organizationAddress.trim()) {
      toast.error('Organization Address is required!');
      return;
    }
    if (!formData.userName.trim()) {
      toast.error('Username is required!');
      return;
    }
    if (!formData.gmail.trim()) {
      toast.error('User Email / Gmail is required!');
      return;
    }
    if (!formData.role) {
      toast.error('Please select a role!');
      return;
    }
    if (!formData.password.trim()) {
      toast.error('Password is required!');
      return;
    }
    if (formData.password.trim().length < 6) {
      toast.error('Password must be at least 6 characters!');
      return;
    }
    if (!formData.confirmPassword.trim()) {
      toast.error('Please confirm your password!');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match!');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: CreateKhatBookRequest = {
        organizationName: formData.organizationName.trim(),
        organizationPhoneNumber: formData.organizationPhoneNumber.trim(),
        organizationEmail: formData.organizationEmail.trim(),
        panVatNumber: formData.panVatNumber.trim(),
        branch: formData.branch.trim(),
        organizationType: formData.organizationType,
        organizationAddress: formData.organizationAddress.trim(),
        notes: formData.notes.trim(),
        userName: formData.userName.trim(),
        gmail: formData.gmail.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        password: formData.password,
        role: formData.role,
      };

      const response = await createNewKhataBook(payload);
      toast.success(response?.message || 'Khata Book and dedicated user created successfully!');
      navigate(-1);
    } catch (error) {
      console.error('Error creating Khata Book:', error);
      toast.error(
        error instanceof Error ? error.message : 'Failed to create Khata Book. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="add-khatabook-page-wrapper">
      <Sidebar />
      <div className="add-khatabook-page-main">
        <Navbar />
        <div className="add-khata-book-container">
          {/* Header with Title and Top-Right Cross Button */}
          <div className="form-card-header">
            <div className="form-card-header-left">
              <div className="form-header-icon-wrap">
                <i className="bi bi-journal-plus" />
              </div>
              <div>
                <h1 className="form-header-title">Create Khata Book</h1>
                <p className="form-header-subtitle">
                  Register new KhataBook profile and dedicated KhataBook-only user credentials
                </p>
              </div>
            </div>

            <button
              type="button"
              className="form-close-btn"
              onClick={() => navigate(-1)}
              aria-label="Close"
              title="Close"
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>

          {isOwnKhataBookOnly ? (
            <div className="add-khata-book-section mb-4">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  padding: '16px',
                  borderRadius: '10px',
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  color: '#92400e',
                }}
              >
                <i className="bi bi-shield-lock-fill fs-5" />
                <div>
                  <h4 style={{ margin: '0 0 4px', fontSize: '0.98rem', fontWeight: 700 }}>
                    Access Restricted to Current Own KhataBook
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>
                    Your account has Own KhataBook-only access and cannot create additional KhataBooks.
                  </p>
                </div>
              </div>
              <div className="add-organization-action-buttons mt-3">
                <button
                  type="button"
                  className="add-khata-book-cancel-button"
                  onClick={() => navigate(-1)}
                >
                  Go Back
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {/* 1. Organization / KhataBook Details (matching AddOrganization) */}
              <div className="add-khata-book-section mb-4">
                <h2 className="add-khata-book-section-title">
                  <i className="bi bi-building me-2"></i>
                  Organization Details
                </h2>
                <div className="add-khata-book-form-grid">
                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label required">
                      <i className="bi bi-building me-1"></i>
                      Organization Name <span>*</span>
                    </label>
                    <input
                      type="text"
                      name="organizationName"
                      value={formData.organizationName}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Business / Shop Name"
                      required
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label">
                      <i className="bi bi-telephone me-1"></i>
                      Organization Contact Number
                    </label>
                    <input
                      type="text"
                      name="organizationPhoneNumber"
                      value={formData.organizationPhoneNumber}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Business Contact Number"
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label">
                      <i className="bi bi-envelope me-1"></i>
                      Organization Email
                    </label>
                    <input
                      type="email"
                      name="organizationEmail"
                      value={formData.organizationEmail}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Business Email Address"
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label">
                      <i className="bi bi-card-text me-1"></i>
                      PAN / VAT Number
                    </label>
                    <input
                      type="text"
                      name="panVatNumber"
                      value={formData.panVatNumber}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Enter PAN/VAT Number"
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label">
                      <i className="bi bi-diagram-3 me-1"></i>
                      Branch
                    </label>
                    <input
                      type="text"
                      name="branch"
                      value={formData.branch}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="e.g. Kathmandu, Pokhara"
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label">
                      <i className="bi bi-briefcase me-1"></i>
                      Organization Type
                    </label>
                    <select
                      name="organizationType"
                      value={formData.organizationType}
                      onChange={handleInputChange}
                      className="add-khata-book-select"
                    >
                      <option value="">Select organization type</option>
                      <option value="Individual">Individual</option>
                      <option value="Sole Proprietorship">Sole Proprietorship</option>
                      <option value="Partnership">Partnership</option>
                      <option value="Private Limited">Private Limited</option>
                      <option value="Public Limited">Public Limited</option>
                      <option value="Non Profit">Non Profit Organization</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  <div className="add-khata-book-form-group form-group-col-span-2">
                    <label className="add-khata-book-label required">
                      <i className="bi bi-geo-alt me-1"></i>
                      Organization Address <span>*</span>
                    </label>
                    <input
                      type="text"
                      name="organizationAddress"
                      value={formData.organizationAddress}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Physical address"
                      required
                    />
                  </div>

                  <div className="add-khata-book-form-group form-group-col-span-2">
                    <label className="add-khata-book-label">
                      <i className="bi bi-journal-text me-1"></i>
                      Notes
                    </label>
                    <input
                      type="text"
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Optional onboarding remarks"
                    />
                  </div>
                </div>
              </div>

              {/* 2. KhataBook User Credentials (Own KhataBook-only access) */}
              <div className="add-khata-book-section mb-4">
                <h2 className="add-khata-book-section-title">
                  <i className="bi bi-person-badge me-2"></i>
                  KhataBook User Credentials
                </h2>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px',
                    marginBottom: '16px',
                    borderRadius: '8px',
                    background: 'rgba(37, 99, 235, 0.08)',
                    border: '1px solid rgba(37, 99, 235, 0.22)',
                    fontSize: '0.84rem',
                    color: '#1e40af',
                  }}
                >
                  <i className="bi bi-shield-check" />
                  <span>
                    This user account will strictly have <strong>Own KhataBook-only access</strong> and cannot switch to the parent organization or other KhataBooks.
                  </span>
                </div>

                <div className="add-khata-book-form-grid">
                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label required">
                      <i className="bi bi-person me-1"></i>
                      Username <span>*</span>
                    </label>
                    <input
                      type="text"
                      name="userName"
                      value={formData.userName}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Enter Username"
                      required
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label required">
                      <i className="bi bi-envelope me-1"></i>
                      User Email / Gmail <span>*</span>
                    </label>
                    <input
                      type="email"
                      name="gmail"
                      value={formData.gmail}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="user@gmail.com"
                      required
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label">
                      <i className="bi bi-telephone me-1"></i>
                      Phone Number
                    </label>
                    <input
                      type="text"
                      name="phoneNumber"
                      value={formData.phoneNumber}
                      onChange={handleInputChange}
                      className="add-khata-book-input"
                      placeholder="Mobile Number"
                    />
                  </div>

                  <div className="add-khata-book-form-group">
                    <label className="add-khata-book-label required">
                      <i className="bi bi-shield-lock me-1"></i>
                      Role <span>*</span>
                    </label>
                    <select
                      name="role"
                      value={formData.role}
                      onChange={handleInputChange}
                      className="add-khata-book-select"
                      required
                      disabled={isLoadingRoles}
                    >
                      <option value="">
                        {isLoadingRoles ? 'Loading roles...' : 'Select role'}
                      </option>
                      {selectableRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                      <option value={DEFAULT_OWN_KHATABOOK_ROLE}>
                        Own KhataBook User (Scoped Access)
                      </option>
                    </select>
                  </div>
                </div>

                {/* EXPANDABLE PASSWORD & CONFIRM PASSWORD CARD */}
                <div className="expandable-card mt-3">
                  <div
                    className="expandable-card-header"
                    onClick={() => setIsPasswordExpanded(!isPasswordExpanded)}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isPasswordExpanded}
                  >
                    <div className="expandable-header-title">
                      <span className="expandable-icon">🔑</span>
                      <div>
                        <h4 className="expandable-title">Password Credentials</h4>
                        <p className="expandable-subtitle">
                          Set login password & confirm password for this KhataBook user
                        </p>
                      </div>
                    </div>
                    <div className="expandable-toggle-action">
                      <span className="expandable-badge">
                        {isPasswordExpanded ? 'Collapse' : 'Expand Form'}
                      </span>
                      <i className={`bi ${isPasswordExpanded ? 'bi-chevron-up' : 'bi-chevron-down'}`} />
                    </div>
                  </div>

                  {isPasswordExpanded && (
                    <div className="expandable-card-body">
                      <div className="form-group mb-2">
                        <label className="add-khata-book-label required">
                          <i className="bi bi-key me-1"></i>
                          Password <span>*</span>
                        </label>
                        <div className="password-input-wrapper">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            value={formData.password}
                            onChange={handleInputChange}
                            className="add-khata-book-input form-input"
                            placeholder="Enter password (minimum 6 characters)"
                            required
                            minLength={6}
                          />
                          <button
                            type="button"
                            className="password-toggle-btn"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                          </button>
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="add-khata-book-label required">
                          <i className="bi bi-check2-square me-1"></i>
                          Confirm Password <span>*</span>
                        </label>
                        <div className="password-input-wrapper">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            name="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={handleInputChange}
                            className="add-khata-book-input form-input"
                            placeholder="Re-enter password to confirm"
                            required
                            minLength={6}
                          />
                          <button
                            type="button"
                            className="password-toggle-btn"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          >
                            <i className={`bi ${showConfirmPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                          </button>
                        </div>

                        {formData.confirmPassword && (
                          <div
                            className={`password-match-indicator ${
                              formData.password === formData.confirmPassword ? 'match' : 'mismatch'
                            }`}
                          >
                            <i
                              className={`bi ${
                                formData.password === formData.confirmPassword
                                  ? 'bi-check-circle-fill'
                                  : 'bi-exclamation-circle-fill'
                              }`}
                            />
                            <span>
                              {formData.password === formData.confirmPassword
                                ? 'Passwords match'
                                : 'Passwords do not match'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="add-organization-action-buttons">
                <button
                  type="button"
                  className="add-khata-book-cancel-button"
                  onClick={() => navigate(-1)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="add-khata-book-save-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <i className="bi bi-arrow-clockwise spin me-2"></i>
                      Creating Khata Book...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check-circle me-2"></i>
                      Save Khata Book
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
