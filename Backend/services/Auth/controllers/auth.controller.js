// import { getAuth } from "firebase-admin";
import { getAuth } from "firebase-admin/auth";
import { app } from "../config/firebase.js";
import User from "../models/user.model.js";
import redis from "../../../shared/redis/redis.js";

const getSessionCookieOptions = () => {
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.env.COOKIE_SECURE === "true";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
  };
};

export const login = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: "Firebase token is required" });
    }
    const decoded = await getAuth(app).verifyIdToken(token);
    let user = await User.findOne({
      firebaseUid: decoded.uid,
    });

    if (!user) {
      user = await User.create({
        firebaseUid: decoded.uid,
        name: decoded.name,
        email: decoded.email,
        avatar: decoded.picture,
      });
    }
    const sessionId = crypto.randomUUID();

    await redis.set(`session-${sessionId}`, JSON.stringify({
      userId: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar
    }), "EX", 7 * 24 * 60 * 60);

    res.cookie("session", sessionId, {
      ...getSessionCookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    return res.status(200).json({
      user
    });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({
      message: process.env.NODE_ENV === "production" ? "Authentication failed" : `Login Error ${error}`
    });
  }
};

export const logout = async (req, res) => {
  try {
    const sessionId = req.cookies?.session || (req.headers.cookie ? req.headers.cookie.match(/session=([^;]+)/)?.[1] : null);
    if (sessionId) {
      await redis.del(`session-${sessionId}`);
    }
    res.clearCookie("session", getSessionCookieOptions());
    return res.status(200).json({
      message: "Logout Successfully"
    });
  } catch (error) {
    console.error("Logout Error:", error);
    return res.status(500).json({
      message: process.env.NODE_ENV === "production" ? "Logout failed" : `Logout Error ${error}`
    });
  }
};
