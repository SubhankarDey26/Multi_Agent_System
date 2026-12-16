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


const port=process.env.PORT



const app=express()


app.use(cors({
    origin:process.env.FRONTEND_URL,
    credentials:true
}))

app.use(cookieParser())
app.use(morgan("dev"))

app.use("/api/auth",proxy(process.env.AUTH_SERVICE_URL))
app.use("/api/chat",protect,proxyWithHeader(process.env.CHAT_SERVICE_URL))
app.use("/api/agent",protect,proxyWithHeader(process.env.AGENT_SERVICE_URL,{parseReqBody:false}))

app.get("/api/me",protect,getCurrentUser)

app.listen(port,()=>{
    console.log(`Gateway Started on Port ${port}`)
})