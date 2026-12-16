import axios from "axios";

const rawServerUrl = String(import.meta.env.VITE_SERVER_URL || "").trim().replace(/\/+$/, "");
const baseURL = rawServerUrl
  ? rawServerUrl.startsWith("http://") || rawServerUrl.startsWith("https://")
    ? rawServerUrl
    : `https://${rawServerUrl}`
  : "";

const api = axios.create({
  baseURL,
  withCredentials: true,
});

export default api;