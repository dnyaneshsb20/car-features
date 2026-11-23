import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

// ─── User Role Type ───────────────────────────────────────────────────────────
export type UserRole =
  | "product_line_manager"
  | "sales_marketing_manager"
  | "purchase_supply_chain_manager"
  | "admin"
  | null;

// ─── User State Interface ─────────────────────────────────────────────────────
export interface UserState {
  // User info
  photoUrl?: string | undefined;
  givenName?: string;
  surname?: string;
  userPrincipalName?: string;
  selectedRole: UserRole;
  isAccessDenied: boolean;
  isAuthenticated: boolean;
  department?: string;
  jobTitle?: string;
  [key: string]: any;
}

// ─── Initial State ────────────────────────────────────────────────────────────
const initialState: UserState = {
  photoUrl: "",
  givenName: "",
  surname: "",
  userPrincipalName: "",
  selectedRole: null,
  isAccessDenied: false,
  isAuthenticated: false,
  department: "Tata Motors Passenger Vehicles",
  jobTitle: "",
};

// ─── User Slice ───────────────────────────────────────────────────────────────
const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<Partial<UserState>>) => {
      Object.assign(state, action.payload);
      if (action.payload.userPrincipalName) {
        state.isAuthenticated = true;
      }
    },
    
    // ✅ Set role (for role selector in Header/Profile)
    setRole: (state, action: PayloadAction<UserRole>) => {
      state.selectedRole = action.payload;
      state.isAccessDenied = false;
    },
    
    // ✅ Clear role
    clearRole: (state) => {
      state.selectedRole = initialState.selectedRole;
    },

    // ✅ Set access denied state
    setAccessDenied: (state) => {
      state.isAccessDenied = true;
      state.selectedRole = null;
    },

    // ✅ Clear access denied state
    clearAccessDenied: (state) => {
      state.isAccessDenied = false;
    },
    
    // ✅ Logout user - cleanly resets to initialState (no web sessionStorage errors)
    logoutUser: () => {
      return initialState;
    },
  },
});

export const { setUser, setRole, clearRole, setAccessDenied, clearAccessDenied, logoutUser } = userSlice.actions;
export default userSlice.reducer;
