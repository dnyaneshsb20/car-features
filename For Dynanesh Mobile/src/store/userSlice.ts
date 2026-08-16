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
interface UserState {
  // User info
  photoUrl?: string | undefined;
  givenName?: string;
  surname?: string;
  userPrincipalName?: string;
  selectedRole: UserRole;
  isAccessDenied: boolean;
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
};

// ─── User Slice ───────────────────────────────────────────────────────────────
const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (state, action) => {
      Object.assign(state, action.payload);
    },
    
    // ✅ Set role (for role selector dropdown in Header)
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
    
    logoutUser: () => {
      // Clear sessionStorage manually if needed
      sessionStorage.removeItem("tml_user_data");
      sessionStorage.removeItem("persist:root");
      return initialState; // Reset to initial state
    },
  },
});

export const { setUser, setRole, clearRole, setAccessDenied, clearAccessDenied, logoutUser } = userSlice.actions;
export default userSlice.reducer;

