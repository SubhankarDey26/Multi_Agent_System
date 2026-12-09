import express, { Router } from "express"
import  connectToDb from "./config/db.js"
import dotenv from "dotenv"
import router from "./routes/agent.route.js"
dotenv.config()


const port=process.env.PORT



const app=express()

app.use(express.json())

app.use("/",router)


app.get("/",(req,res)=>{
    res.json({message:"Hello from Agent"})
})



app.listen(port,()=>{
    console.log(`Agent Service Started on Port ${port}`)
    connectToDb()
})