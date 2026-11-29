import { GoogleLogin } from '@react-oauth/google';
import API from '../api/axios';
import Logo from '../components/Logo';
import { useState } from 'react';

export default function Login({ onLoginSuccess }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Normalize user payload to guarantee onboarding state existence
  const processUserData = (rawUser) => {
    return {
      ...rawUser,
      hasCompletedOnboarding:
        typeof rawUser.hasCompletedOnboarding === 'boolean'
          ? rawUser.hasCompletedOnboarding
          : Boolean(rawUser.fieldOfStudy),
    };
  };

  // Handle Google OAuth Success Response
  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);
    try {
      const res = await API.post('/auth/google', {
        token: credentialResponse.credential,
      });

      if (res.data.token) {
        localStorage.setItem('token', res.data.token);
      }

      const userPayload = processUserData(res.data.user);
      onLoginSuccess(userPayload);
    } catch (err) {
      console.error('Google Auth Error:', err);
      setError(err.response?.data?.message || err.message || 'Google authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-transparent text-white p-4">
      <div className="bg-transparent p-8 rounded-2xl  border border-slate-700 w-full max-w-sm text-center space-y-6">

        {/* Logo & Branding */}
        <div className="space-y-3">
          <div className="flex justify-center">
            <Logo className="w-14 h-14" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Welcome to LearnLite</h1>
            <p className="text-sm text-gray-400 mt-1">
              Sign in with your Google account to continue
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/40 text-red-400 p-3 rounded-xl text-sm text-center">
            {error}
          </div>
        )}

        {/* Google OAuth Button */}
        <div className="flex justify-center">
          {loading ? (
            <div className="flex items-center gap-2 text-gray-400 text-sm">
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Signing you in...
            </div>
          ) : (
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => {
                setLoading(false);
                setError('Google Sign-In was cancelled or failed.');
              }}
              theme="filled_black"
              shape="pill"
              text="signin_with"
              size="large"
            />
          )}
        </div>

        {/* Privacy note */}
        <p className="text-[11px] text-gray-500 leading-relaxed">
          By signing in, you agree to LearnLite's terms of service. We only access
          your name and email to create your account.
        </p>
        <footer className="border-t border-slate-700 pt-4 text-[11px] text-gray-500">
          <a href="/privacy" className="underline transition hover:text-gray-300">Privacy policy</a>
          <a href="/terms" className="ml-4 underline transition hover:text-gray-300">Terms</a>
        </footer>
      </div>
    </div>
  );
}