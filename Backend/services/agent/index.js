import express, { Router } from "express"
import  connectToDb from "./config/db.js"
import dotenv from "dotenv"
import router from "./routes/agent.route.js"
dotenv.config()


const port = process.env.PORT || 8003

const app = express()

app.use(express.json())

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", service: "agent" })
})

app.get("/", (req, res) => {
    res.json({ message: "Hello from Agent" })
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
    console.log(`Agent Service Started on Port ${port}`)
    connectToDb()
})