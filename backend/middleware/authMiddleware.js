import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const protect = asyncHandler(async (req, res, next) => {
  let token

  const authHeader = req.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1]
  }

  if (!token) {
    res.status(401)
    throw new Error('Authentication required.')
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findById(decoded.id).select('-passwordHash')

    if (!user) {
      res.status(401)
      throw new Error('User not found.')
    }

    if (user.accountStatus !== 'active') {
      res.status(403)
      throw new Error('Your account is not active.')
    }

    req.user = user
    next()
  } catch (error) {
    res.status(401)
    throw new Error('Invalid or expired token.')
  }
})
