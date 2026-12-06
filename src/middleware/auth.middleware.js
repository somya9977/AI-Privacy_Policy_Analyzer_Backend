const jwt = require("jsonwebtoken")
const { user: User } = require("../models/user.model")

const userAuth = async (req, res, next) => {
    try {
        const { token } = req.cookies

        if (!token) {
            return res.status(401).json({ success: false, message: "Please login first" })
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET)

        const existingUser = await User.findById(decoded.id).select("-password")
        if (!existingUser) {
            return res.status(401).json({ success: false, message: "User not found" })
        }

        req.user = existingUser
        next()
    } catch (error) {
        return res.status(401).json({ success: false, message: "Invalid or expired token" })
    }
}

module.exports = { userAuth }