const mongoose = require("mongoose")
const validator = require("validator")

const userSchema = new mongoose.Schema({
    email : {
        type : String,
        required : true,
        unique : true,
        lowercase : true,
        trim : true,
        immutable : true,
        validate : [validator.isEmail, "Invalid Email"]
    },
    password : {
        type : String,
        required : true,
        minlength : 6
    },
    username : {
        type : String,
        required : true,
        unique : true,
        trim : true,
        immutable : true
    },
    firstname : {
        type : String,
        default : " ",
        trim : true
    },
    lastname : {
        type : String,
        default : " ",
        trim : true
    }
})

const user = mongoose.model("user", userSchema)
module.exports = {user}