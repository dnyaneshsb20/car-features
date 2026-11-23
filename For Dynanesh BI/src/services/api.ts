import type { UserRole } from "../store/userSlice";

const API_BASE_URL = "https://tml-az-dev-cv-ori-be-app.azurewebsites.net";

class APIService {
  // Fetch user role from the server
  async fetchUserRole(userId: string): Promise<UserRole> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000); // 12 second timeout

    try {
      const response = await fetch(
        `${API_BASE_URL}/authenticate/?user_mail=${encodeURIComponent(userId)}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);

      if (!response.ok) {
        if (response.status === 401 || response.status === 403 || response.status === 400) {
          throw new Error("ACCESS_DENIED");
        }
        throw new Error(`Authentication server error (${response.status})`);
      }

      const data = await response.json();
      if (data.detail === "No access" || !data.role) {
        throw new Error("ACCESS_DENIED");
      }

      return data.role;
    } catch (err: any) {
      clearTimeout(timer);
      const isAborted =
        err?.name === "AbortError" ||
        err?.name === "CanceledError" ||
        err?.message?.toLowerCase().includes('canceled') ||
        err?.message?.toLowerCase().includes('aborted');
      if (isAborted) {
        throw new Error("SERVER_TIMEOUT");
      }
      throw err;
    }
  }
}

export const apiService = new APIService();

