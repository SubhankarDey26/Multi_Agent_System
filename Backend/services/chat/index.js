import express, { Router } from "express"
import  connectToDb from "./config/db.js"
import dotenv from "dotenv"
import router from "./routes/chat.routes.js"
dotenv.config()


const port = process.env.PORT || 8002

const app = express()

app.use(express.json())

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", service: "chat" })
})

app.get("/", (req, res) => {
    res.json({ message: "Hello from chat" })
})

app.use((req, res, next) => {
    const expectedKey = process.env.INTERNAL_API_KEY
    if (expectedKey && req.get("x-internal-key") !== expectedKey) {
        return res.status(403).json({ message: "Forbidden: invalid internal key" })
    }
    next()
})

app.use("/", router)

app.listen(port, "0.0.0.0", () => {
    console.log(`Chat Service Started on Port ${port}`)
    connectToDb()
})