import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { generateToken } from '../utils/generateToken.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const registerUser = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password, role } = req.body

  if (!fullName || !email || !phone || !password) {
    res.status(400)
    throw new Error('Please provide full name, email, phone, and password.')
  }

  if (role === 'administrator') {
    res.status(400)
    throw new Error('Public registration as an administrator is not allowed.')
  }

  const normalizedRole = role === 'serviceProvider' ? 'serviceProvider' : 'customer'

  const existingUser = await User.findOne({ email: email.toLowerCase() })
  if (existingUser) {
    res.status(400)
    throw new Error('A user with this email already exists.')
  }

  const passwordHash = await bcrypt.hash(password, 10)

  const user = await User.create({
    fullName,
    email: email.toLowerCase(),
    phone,
    passwordHash,
    role: normalizedRole,
  })

  const token = generateToken(user)

  res.status(201).json({
    token,
    user: {
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      accountStatus: user.accountStatus,
    },
  })
})

export const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    res.status(400)
    throw new Error('Email and password are required.')
  }

  const user = await User.findOne({ email: email.toLowerCase() })

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401)
    throw new Error('Invalid email or password.')
  }

  if (user.accountStatus !== 'active') {
    res.status(403)
    throw new Error('Your account is not active and cannot log in.')
  }

  const token = generateToken(user)

  res.json({
    token,
    user: {
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      accountStatus: user.accountStatus,
      providerProfile: user.providerProfile,
    },
  })
})

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.json({ user: req.user })
})
