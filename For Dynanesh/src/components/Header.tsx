import React, { useCallback, useState } from 'react';
import { LogOut, ChevronDown } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../components/dropdown-menu';
import { Button } from '../components/button';
import { Avatar, AvatarImage, AvatarFallback } from '../components/avatar';
import digitalAiLogo from '../assets/Digital-AI.png';
import type { RootState } from '../store/store';
import { logoutUser, setRole, type UserRole } from '../store/userSlice';
// import { ROLE_LABELS } from '../config/permissions';

const Header: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const user = useSelector((state: RootState) => state.user);
  // const selectedRole = useSelector((state: RootState) => state.user.selectedRole);
  const isLocalhost = window.location.hostname === 'localhost';
  const dispatch = useDispatch();

  function getInitials(givenName: string = "", surname: string = "") {
    const firstInitial = givenName[0]?.toUpperCase() || "";
    const lastInitial = surname[0]?.toUpperCase() || "";
    return `${firstInitial}${lastInitial}` || "U";
  }

  function getColorFromName(name: string) {
    const colors = ["bg-red-500", "bg-blue-500", "bg-green-500", "bg-yellow-500", "bg-purple-600"];
    const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[hash % colors.length];
  }

  function getYesterdayFormatted() {
    const now = new Date();
    now.setDate(now.getDate() - 1);
    return now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  const firstName = user?.givenName || "";
  const lastName = user?.surname || "";
  const userEmail = user?.userPrincipalName || "";
  const photoUrl = user?.photoUrl || "";
  const initials = getInitials(firstName, lastName);
  const avatarColor = getColorFromName(`${firstName} ${lastName}`);
  const lastUpdated = getYesterdayFormatted();

  const handleSignOut = useCallback(() => {
    sessionStorage.clear();
    if (isLocalhost) {
      window.location.reload();
      return;
    }
    dispatch(logoutUser());
    window.location.href = "https://tml-az-dev-pvops-psai-fe-app.azurewebsites.net/";
  }, [dispatch]);

  // ── Role selector: all roles available for testing ────────────────────────
  // const roleOptions: { value: UserRole; label: string }[] = [
  //   { value: "sales_marketing_manager", label: ROLE_LABELS.sales_marketing_manager },
  //   { value: "product_line_manager", label: ROLE_LABELS.product_line_manager },
  //   { value: "purchase_supply_chain_manager", label: ROLE_LABELS.purchase_supply_chain_manager },
  // ];

  // const handleRoleChange = (role: UserRole) => {
  //   dispatch(setRole(role));
  // };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background shadow-sm">
      <div className="flex h-16 items-center justify-between px-4 md:px-6 lg:px-8">

        {/* Left — Logo */}
        <div className="flex items-center gap-3">
          <img src={digitalAiLogo} alt="Digital AI" className="h-14 w-auto object-contain" />
        </div>

        {/* Center — App Name */}
        <div className="absolute left-1/2 transform -translate-x-1/2">
          <div className="flex flex-col items-center gap-1">
            <h1 className="text-2xl font-bold tracking-wide whitespace-nowrap">
              <span className="bg-gradient-to-r from-blue-600 via-blue-500 to-green-500 bg-clip-text text-transparent">
                SPIRO AI
              </span>
            </h1>
            <div className="flex items-center gap-2">
              <div className="h-px w-8 bg-gradient-to-r from-transparent via-blue-500 to-transparent" />
              <p className="text-[10px] md:text-xs text-slate-600 dark:text-slate-400 font-semibold tracking-[0.2em] uppercase flex items-center gap-1.5">
                <span className="text-blue-600 dark:text-blue-400">See Risk</span>
                <span className="text-slate-400">•</span>
                <span className="text-green-600 dark:text-green-400">Seize Opportunity</span>
              </p>
              <div className="h-px w-8 bg-gradient-to-r from-transparent via-green-500 to-transparent" />
            </div>
          </div>
        </div>

        {/* Right — Role Selector + Last Updated + User Avatar */}
        <div className="flex items-center gap-3">

          {/* ── TEMPORARY ROLE SELECTOR (replace with API later) ────────────── */}
          {/* <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="flex items-center gap-2 h-9 px-3 border-blue-400 text-blue-600 hover:bg-blue-50 hover:border-blue-500 max-w-[220px]"
              >
                <span className="text-xs font-medium truncate">
                  {selectedRole ? ROLE_LABELS[selectedRole] : "Select Role (Test)"}
                </span>
                <ChevronDown className="h-3 w-3 flex-shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                Select a role for temporary testing
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {roleOptions.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => handleRoleChange(option.value)}
                  className={`cursor-pointer text-sm ${
                    selectedRole === option.value
                      ? "bg-blue-50 text-blue-700 font-medium"
                      : ""
                  }`}
                >
                  {selectedRole === option.value && (
                    <span className="mr-2 text-blue-600">✓</span>
                  )}
                  {option.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu> */}
          {/* ── END TEMPORARY ROLE SELECTOR ─────────────────────────────────── */}

          {/* Last Updated */}
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
              <span className="inline-block w-2 h-2 rounded-full bg-green-500" />
              Last updated: {lastUpdated}
            </span>
          </div>

          {/* User Avatar Dropdown */}
          <DropdownMenu open={isOpen} onOpenChange={setIsOpen} modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="relative rounded-full p-0 hover:bg-accent"
                style={{ width: '45px', height: '45px' }}
              >
                <Avatar className="h-10 w-10 relative overflow-hidden bg-white dark:bg-[#1A1D21]">
                  <AvatarImage src={photoUrl} alt="User" className="h-full w-full object-cover" />
                  <AvatarFallback className={`flex items-center justify-center text-white font-bold ${avatarColor}`}>
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{firstName} {lastName}</p>
                  <p className="text-xs leading-none text-muted-foreground">{userEmail}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer text-destructive focus:text-destructive"
                onClick={handleSignOut}
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

      </div>
    </header>
  );
};

export default Header;