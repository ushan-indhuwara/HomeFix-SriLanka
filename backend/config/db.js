import mongoose from 'mongoose'

let connectionPromise

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection
  }

  if (connectionPromise) {
    return connectionPromise
  }

  const mongoUri = process.env.MONGODB_URI

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not defined in the environment variables.')
  }

  connectionPromise = mongoose.connect(mongoUri)
    .then((connection) => {
      console.log(`MongoDB connected: ${connection.connection.host}`)
      return connection
    })
    .catch((error) => {
      connectionPromise = undefined
      console.error('MongoDB connection failed:', error.message)
      throw error
    })

  return connectionPromise
}
