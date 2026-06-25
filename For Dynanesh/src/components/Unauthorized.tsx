import React from "react";
import { ShieldX } from "lucide-react";

interface UnauthorizedProps {
  message?: string;
}

const Unauthorized: React.FC<UnauthorizedProps> = ({
  message = "You do not have permission to access this page.",
}) => {
  return (
    <div className="flex items-center justify-center min-h-[60vh] p-6">
      <div className="text-center space-y-4 max-w-md">
        <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center">
            <ShieldX className="w-8 h-8 text-red-500" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-gray-800">Access Restricted</h2>
        <p className="text-muted-foreground">{message}</p>
        <p className="text-sm text-muted-foreground">
          Please contact your administrator to get the access to this section.
        </p>
      </div>
    </div>
  );
};

export default Unauthorized;