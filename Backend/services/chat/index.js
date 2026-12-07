import express, { Router } from "express"
import  connectToDb from "./config/db.js"
import dotenv from "dotenv"
import router from "./routes/chat.routes.js"
dotenv.config()


const port=process.env.PORT



const app=express()

app.use(express.json())
app.use("/",router)

app.get("/",(req,res)=>{
    res.json({message:"Hello from chat"})
})



app.listen(port,()=>{
    console.log(`Chat Service Started on Port ${port}`)
    connectToDb()
})