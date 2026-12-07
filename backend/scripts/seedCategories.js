import mongoose from 'mongoose'
import dotenv from 'dotenv'
import ServiceCategory from '../models/ServiceCategory.js'

dotenv.config({ path: new URL('../.env', import.meta.url) })

const categories = [
  'Plumbing',
  'Electrical',
  'Air Conditioning',
  'Carpentry',
  'Painting',
  'Cleaning',
]

const seedCategories = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not defined in backend/.env.')
    }

    await mongoose.connect(process.env.MONGODB_URI)

    await ServiceCategory.bulkWrite(
      categories.map((name, index) => ({
        updateOne: {
          filter: { name },
          update: {
            $set: {
              name,
              description: `${name} services`,
              isActive: true,
              displayOrder: index + 1,
            },
          },
          upsert: true,
        },
      })),
    )

    console.log('Seeded default service categories successfully.')
  } catch (error) {
    console.error('Seed error:', error.message)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect()
  }
}

seedCategories()
