import React from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';

const AuthGuard = ({ children }: any) => {
  const user = useSelector((state: RootState) => state.user);
  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  React.useEffect(() => {
    // Check if user object is empty or has no userPrincipalName
    if (!user || !user.userPrincipalName || Object.keys(user).length === 0) {
      // If not localhost (deployed on App Service), redirect to outer application
      if (!isLocalhost) {
        window.location.href = 'https://tml-az-dev-pvops-psai-fe-app.azurewebsites.net/';
      }
      // If localhost, we'll show the message in the render section below
    }
  }, [user, isLocalhost]);

  // Only render children if user data exists
  if (!user || !user.userPrincipalName || Object.keys(user).length === 0) {
    // Show message for localhost
    if (isLocalhost) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full text-center">
            <div className="mb-4">
              <div className="mx-auto w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
            </div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2">User Data Not Available</h2>
            <p className="text-gray-600 mb-4">
              You are running the application in localhost development mode, but no user data is found in the Redux store.
            </p>
            <p className="text-sm text-gray-500">
              In production, you would be redirected to the main authentication page.
            </p>
            <div className="mt-6">
              <button 
                onClick={() => window.location.reload()} 
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    
    // For non-localhost (deployed), return null as redirect will happen in useEffect
    return null;
  }

  return children;
};

export default AuthGuard;