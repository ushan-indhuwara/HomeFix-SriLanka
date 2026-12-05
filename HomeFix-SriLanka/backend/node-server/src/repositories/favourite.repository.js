export function createFavouriteRepository(favourites) {
  return {
    listByCustomer(customerId) {
      return favourites.find({ customerId: String(customerId) }).sort({ createdAt: -1 }).toArray();
    },
    async add(customerId, providerId) {
      await favourites.updateOne(
        { customerId: String(customerId), providerId: String(providerId) },
        { $setOnInsert: { customerId: String(customerId), providerId: String(providerId), createdAt: new Date() } },
        { upsert: true },
      );
    },
    remove(customerId, providerId) {
      return favourites.deleteOne({ customerId: String(customerId), providerId: String(providerId) });
    },
    removeAllForCustomer(customerId) {
      return favourites.deleteMany({ customerId: String(customerId) });
    },
  };
}
