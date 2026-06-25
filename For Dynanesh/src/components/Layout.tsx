import React, { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import Subheader from "./Subheader";
import Footer from "./Footer";
import FloatingChatButton from "./FloatingChatButton";
import Header from "./Header";
import type { RootState } from "../store/store";
import { setRole, setAccessDenied } from "../store/userSlice";
import { apiService } from "../services/api";

// ─── Layout ───────────────────────────────────────────────────────────────────
const Layout: React.FC = () => {
  const dispatch = useDispatch();
  const userId = useSelector((state: RootState) => state.user.userPrincipalName);
  const isAccessDenied = useSelector((state: RootState) => state.user.isAccessDenied);
  const [isRoleLoading, setIsRoleLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setIsRoleLoading(false);
      return;
    }

    let cancelled = false;

    const loadRole = async () => {
      try {
        setIsRoleLoading(true);

        const role = await apiService.fetchUserRole(userId);

        if (!cancelled) {
          if (!role) {
            dispatch(setAccessDenied());
          } else {
            dispatch(setRole(role));
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Role fetch failed:", error);
          dispatch(setAccessDenied());
        }
      } finally {
        if (!cancelled) {
          setIsRoleLoading(false);
        }
      }
    };

    loadRole();

    return () => {
      cancelled = true;
    };
  }, [userId, dispatch]);

  // ── Loading state: show spinner while role is being fetched ───────────────
  if (isRoleLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto" />
            <p className="text-sm text-muted-foreground">
              Loading your permissions...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Access Denied state: show full-screen message ───────────────────────────
  if (isAccessDenied) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex flex-col items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center space-y-4">
          {/* Error Icon */}
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4v2m0 4v2M12 3a9 9 0 100 18 9 9 0 000-18z"
                />
              </svg>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold text-gray-900">Access Denied</h1>

          {/* Message */}
          <p className="text-gray-600 text-sm leading-relaxed">
            You do not have access to this application. Please contact your administrator.
          </p>

          {/* Action Button */}
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <Subheader />
      <FloatingChatButton />

      <main className="flex-1">
        <Outlet />
      </main>
      
      <Footer />
    </div>
  );
};

export default Layout;