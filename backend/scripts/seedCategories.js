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
    await mongoose.connect(process.env.MONGODB_URI)
    for (const [index, name] of categories.entries()) {
      await ServiceCategory.findOneAndUpdate(
        { name },
        { $set: { name, description: `${name} services`, isActive: true, displayOrder: index + 1 } },
        { upsert: true, new: true },
      )
    }
    console.log('Seeded default service categories successfully.')
  } catch (error) {
    console.error('Seed error:', error.message)
  } finally {
    mongoose.disconnect()
  }
}

seedCategories()
