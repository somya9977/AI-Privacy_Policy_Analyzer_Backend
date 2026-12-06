const express = require("express")
const router = express.Router()
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const mongoose = require("mongoose")
const {user : User} = require("../models/user.model")
const validator = require("validator")
const { userAuth } = require("../middleware/auth.middleware")
const isProduction = process.env.NODE_ENV === "production"


router.post("/singup", async(req, res) => {
    try {
        const{firstname, lastname, email, password, username} = req.body

        if ( typeof email !== "string" || typeof password !== "string" || typeof username !== "string")
        {
         throw new Error("Please enter email, password and username")

        }
        if(!email || !password || !username)
        {
            throw new Error("Please emial, password and username")
        }

        if(!validator.isEmail(email))
        {
            throw new Error("Please enter valid email")
        }
        if (!/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())) {
            throw new Error("Username must be 3-20 characters (letters, numbers, underscore only)")   
        }

        if (password.length < 6) {
            throw new Error("Password must be at least 6 characters" )
        }

        const hasPassword = await bcrypt.hash(password, 10)
        const newUser = await User.create({
            username,
            email,
            password : hasPassword,
            firstname,
            lastname
        })

        res.status(200).json({
            sucess : true,
            data : newUser
         })
    } catch (error) {
        res.status(400).json({
            sucess : false,
            messsage : error.message
        })
    }
})


router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body

        if (typeof email !== "string" || typeof password !== "string") {
            throw new Error("Please enter email and password")
        }

        if (!email || !password) {
            throw new Error("Please enter email and password")
        }

        if (!validator.isEmail(email)) {
            throw new Error("Please enter valid email")
        }

        
        const existingUser = await User.findOne({
            email: email.trim().toLowerCase(),
        }).select("+password")

        
        const invalid = new Error("Invalid email or password")
        invalid.status = 401

        if (!existingUser) throw invalid

        const isMatch = await bcrypt.compare(password, existingUser.password)
        if (!isMatch) throw invalid

        const token = jwt.sign(
            { id: existingUser._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        )

         res.cookie("token", token, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      })

        res.status(200).json({
            success: true,
            data: {
                id: existingUser._id,
                username: existingUser.username,
                email: existingUser.email,
                firstname: existingUser.firstname,
                lastname: existingUser.lastname,
            },
        })
    } catch (error) {
        res.status(error.status || 400).json({
            success: false,
            message: error.message,
        })
    }
})

router.post("/logout", (req, res) => {
  try {
          res.status(200).cookie("token", "").json({
          success : true,
          msg : "User logged out.."
          })

  } catch (error) {
      res.status(500).json({
      success: false,
      message: error.message,
      })
  }
})

router.get("/me", userAuth, (req, res) => {
    res.status(200).json({ success: true, data: req.user })
})

module.exports = {
    authRouter : router
}