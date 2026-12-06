require("dotenv").config()
const express = require("express")
const cors = require("cors")
const mongoose = require("mongoose")
const {authRouter} = require("./src/Routes/auth.roues")
const { scanRouter } = require("./src/Routes/scan.routes")
const cookieParser = require("cookie-parser")
const app = express()

app.use(cors({
  origin: true,
  credentials: true
}))
app.use(express.json())
app.use(cookieParser())
app.use("/api/v1/auth", authRouter)
app.use("/api/v1/scans", scanRouter)



mongoose.connect(process.env.MONGODB_URL)
.then(() => {
    console.log("DB connected sucessfully")
    app.listen(8000, () => {
        console.log("server started")
    })
})
.catch(() => {
    console.log("DB not Connected")
})
