import axios from "axios";
import { Platform } from "react-native";

export const RENDER_URL = "https://brand-intelligence-db82.onrender.com";
export const LOCAL_URL = Platform.OS === "android" ? "http://192.168.31.4:8000" : "http://127.0.0.1:8000";

// Default to Render Live so all dropdowns and data load immediately on mobile anywhere
export const BASE_URL: string = RENDER_URL;

const apiCache = new Map<string, any>();

export async function cachedPost<T = any>(url: string, data?: any): Promise<{ data: T }> {
  const isMutation = url.endsWith('/save') || url.endsWith('/simulate');
  const key = `${url}::${JSON.stringify(data || {})}`;
  if (!isMutation && apiCache.has(key)) {
    return { data: apiCache.get(key) };
  }

  try {
    const response = await axios.post(url, data, { timeout: 35000 });
    if (!isMutation) apiCache.set(key, response.data);
    return response;
  } catch (err: any) {
    // If timeout or error, attempt one fast retry in case Render was waking up
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      try {
        const retryRes = await axios.post(url, data, { timeout: 40000 });
        if (!isMutation) apiCache.set(key, retryRes.data);
        return retryRes;
      } catch (retryErr) {
        throw retryErr;
      }
    }

    if (url.includes('192.168.') || url.includes('127.0.0.1') || url.includes('localhost')) {
      const fallbackUrl = url.replace(/http:\/\/[^/]+/, RENDER_URL);
      try {
        const fallbackRes = await axios.post(fallbackUrl, data, { timeout: 35000 });
        if (!isMutation) apiCache.set(key, fallbackRes.data);
        return fallbackRes;
      } catch (fallbackErr) {
        throw fallbackErr;
      }
    }
    throw err;
  }
}
