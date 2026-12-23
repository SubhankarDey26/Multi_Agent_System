import express from "express"
import dotenv from "dotenv"
import proxy from "express-http-proxy"
import cors from "cors"
import cookieParser from "cookie-parser"
import protect from "./middleware/auth.middleware.js"
import { getCurrentUser } from "./controller/user.controller.js"
import { proxyWithHeader } from "./utils/proxyWithHeader.js"
import morgan from "morgan"
dotenv.config()


const port = process.env.PORT || 8000

const normalizeServiceUrl = (raw) => {
    const val = String(raw || "").trim().replace(/\/+$/, "")
    if (!val) return ""
    if (val.startsWith("http://") || val.startsWith("https://")) return val
    return `http://${val}`
}

const AUTH_SERVICE_URL = normalizeServiceUrl(process.env.AUTH_SERVICE_URL)
const CHAT_SERVICE_URL = normalizeServiceUrl(process.env.CHAT_SERVICE_URL)
const AGENT_SERVICE_URL = normalizeServiceUrl(process.env.AGENT_SERVICE_URL)

const allowedOrigins = String(process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean)

const app=express()

app.set("trust proxy", 1)

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true)
        const normalized = origin.replace(/\/+$/, "")
        if (allowedOrigins.includes(normalized)) {
            return callback(null, true)
        }
        return callback(new Error(`CORS blocked origin: ${origin}`))
    },
    credentials:true
}))

app.use(cookieParser())
app.use(morgan("dev"))

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", service: "gateway" })
})

app.use("/api/auth", proxy(AUTH_SERVICE_URL, {
    proxyReqOptDecorator: (proxyReqOpts) => {
        if (process.env.INTERNAL_API_KEY) {
            proxyReqOpts.headers["x-internal-key"] = process.env.INTERNAL_API_KEY
        }
        return proxyReqOpts
    }
}))
app.use("/api/chat",protect,proxyWithHeader(CHAT_SERVICE_URL))
app.use("/api/agent",protect,proxyWithHeader(AGENT_SERVICE_URL,{parseReqBody:false}))

app.get("/api/me",protect,getCurrentUser)

app.listen(port, "0.0.0.0", ()=>{
    console.log(`Gateway Started on Port ${port}`)
})