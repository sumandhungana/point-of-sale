import React, { useState, useEffect } from 'react';
import { useAuth } from '@/core/auth/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { apiService } from '@/infrastructure/utils/ApiService';
import { useAppSettings } from '@/context/AppSettingsContext';
import { RegistrationModal } from './RegistrationModal';
import logo from '../assets/logo.png';
import '../styles/Login.css';

type FieldType = {
  username: string;
  password: string;
  rememberMe: boolean;
};

type UserFormType = {
  userName: string;
  phoneNumber: string;
  gmail: string;
  password: string,
  confirmPassword: string,
  organizationName: string;
  organizationAddress: string;
  panVatNumber: string;
  branch: string;
  organizationType: string;
  notes: string;
};

interface RestResponse<T> {
  code?: number;
  data?: T;
  message?: string;
  error?: string;
}

interface UserRegistrationUcResponse {
  userId?: number;
  gmail?: string;
  userName?: string;
  organizationName?: string;
  message?: string;
  success?: boolean;
  errorMessage?: string;
}

export const Login = () => {
  const { login, isAuthenticated } = useAuth();
  const { settings, refreshSettings } = useAppSettings(); // Added fetchSettings here
  const navigate = useNavigate();

  const [formData, setFormData] = useState<FieldType>({
    username: '',
    password: '',
    rememberMe: false,
  });

  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [userForm, setUserForm] = useState<UserFormType>({
    userName: '',
    phoneNumber: '',
    gmail: '',
    password: '',
    confirmPassword: '',
    organizationName: '',
    organizationAddress: '',
    panVatNumber: '',
    branch: '',
    organizationType: '',
    notes: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState('');
  const [registrationError, setRegistrationError] = useState('');
  const [registrationSuccess, setRegistrationSuccess] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: checked,
    }));
  };

  const handleUserInputChange = (
      e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setUserForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      // 1. Perform login to authenticate and store token
      await login(formData.username, formData.password);

      // 2. Fetch app settings using the active authentication session before navigating
      if (typeof await refreshSettings() === 'function') {
        await refreshSettings();
      }

      // 3. Navigate to dashboard with both auth and settings ready
      navigate('/dashboard');
    } catch (err) {
      setError('Invalid username or password');
      console.error('Login error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUserRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistrationError('');
    setRegistrationSuccess('');

    const passwordRegex =
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!passwordRegex.test(userForm.password)) {
      const msg =
          'Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number, and one special character.';
      setRegistrationError(msg);
      toast.error(msg);
      return;
    }

    if (userForm.password !== userForm.confirmPassword) {
      const msg = 'Password and Confirm Password do not match.';
      setRegistrationError(msg);
      toast.error(msg);
      return;
    }

    setIsRegistering(true);

    try {
      const payload = {
        userName: userForm.userName,
        phoneNumber: userForm.phoneNumber,
        gmail: userForm.gmail,
        password: userForm.password,
        organizationName: userForm.organizationName,
        branch: userForm.branch || undefined,
        panVatNumber: userForm.panVatNumber || undefined,
        organizationType: userForm.organizationType,
        organizationAddress: userForm.organizationAddress,
        notes: userForm.notes || undefined,
      };

      const res = await apiService.post<RestResponse<UserRegistrationUcResponse>>(
          'api/v1/user/register',
          payload
      );
      if(res?.response?.code != 0 || res?.response?.message != 'SUCCESS') {
        const errorMsg =
            res?.response?.message || 'Unable to register user. Please try again.';
        setRegistrationError(errorMsg);
        toast.error(errorMsg);
        return;
      }
      if (res.success && res.response) {
        const backendData = res.response;

        if (
            backendData.error ||
            (backendData.data && backendData.data.errorMessage) ||
            backendData.data?.success === false
        ) {
          const errorMsg =
              backendData.error ||
              backendData.data?.errorMessage ||
              'Registration failed';
          setRegistrationError(errorMsg);
          toast.error(errorMsg);
          return;
        }

        const successMsg =
            backendData.data?.message || 'Registration submitted successfully!';
        toast.success(successMsg);
        setRegistrationSuccess(successMsg);
        setRegistrationError('');

        setUserForm({
          userName: '',
          phoneNumber: '',
          gmail: '',
          password: '',
          confirmPassword: '',
          organizationName: '',
          organizationAddress: '',
          panVatNumber: '',
          branch: '',
          organizationType: '',
          notes: '',
        });

        // Close registration modal and redirect to login page
        setShowRegistrationModal(false);
        navigate('/login');
      } else {
        const errorMsg =
            res.error || 'Unable to register user. Please try again.';
        setRegistrationError(errorMsg);
        toast.error(errorMsg);
      }
    } catch (err: any) {
      const errorMsg =
          err?.message || 'An unexpected error occurred during registration.';
      setRegistrationError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsRegistering(false);
    }
  };

  return (
      <div
        className="login-container"
        style={settings.loginBgPath ? { backgroundImage: `url(${settings.loginBgPath})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
      >
        <div className="login-card login-centered">
          <img src={settings.logoPath || logo} alt={'Logo'} className="login-logo-image" />
          <h2 className="login-title">Admin Login</h2>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="login-input-group">
              <i className="bi bi-person login-input-icon"></i>
              <input
                  type="text"
                  name="username"
                  placeholder="UserName"
                  required
                  value={formData.username}
                  onChange={handleInputChange}
                  className="login-input"
              />
            </div>

            <div className="login-input-group">
              <i className="bi bi-lock login-input-icon"></i>
              <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Password"
                  required
                  value={formData.password}
                  onChange={handleInputChange}
                  className="login-input has-password-toggle"
              />
              <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
              >
                <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
              </button>
            </div>

            {error && (
                <div className="login-error">
                  <i className="bi bi-exclamation-triangle me-2"></i>
                  {error}
                </div>
            )}

            <label className="login-remember">
              <input
                  type="checkbox"
                  name="rememberMe"
                  checked={formData.rememberMe}
                  onChange={handleCheckboxChange}
              />
              <span>Remember me</span>
            </label>

            <button type="submit" disabled={isLoading} className="login-button">
              {isLoading ? (
                  <>
                    <div className="login-button-spinner"></div>
                    Logging in...
                  </>
              ) : (
                  <>Login</>
              )}
            </button>

            <button
                type="button"
                className="user-registration-button"
                onClick={() => {
                  setRegistrationError('');
                  setRegistrationSuccess('');
                  setShowRegistrationModal(true);
                }}
            >
              <i className="bi bi-person-plus me-2"></i>
              User Registration
            </button>
          </form>
        </div>

        <div className="login-footer">
          <p className="login-tagline">"Simple, Smart & Secure POS System!"</p>
          <p className="login-copyright">© 2024 Khatabook · All rights reserved.</p>
        </div>

        {/* User Registration Modal Component */}
        <RegistrationModal
            show={showRegistrationModal}
            onClose={() => setShowRegistrationModal(false)}
            userForm={userForm}
            onInputChange={handleUserInputChange}
            onSubmit={handleUserRegistration}
            isRegistering={isRegistering}
            registrationSuccess={registrationSuccess}
            registrationError={registrationError}
        />
      </div>
  );
};