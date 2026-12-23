import express from "express"
import  connectToDb from "./config/db.js"
import dotenv from "dotenv"
import router from "./routes/auth.route.js"

dotenv.config()


const port = process.env.PORT || 8001

const app = express()

app.set("trust proxy", 1)
app.use(express.json())

app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok", service: "auth" })
})

app.get("/", (req, res) => {
    res.json({ message: "Hello from auth" })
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
    console.log(`Auth Service Started on Port ${port}`)
    connectToDb()
})