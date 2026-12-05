export function ok(res, message, data = null, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function sid(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return { ...rest, id: String(_id) };
}

export function safeUser(user) {
  return {
    id: String(user._id ?? user.id),
    email: user.email,
    role: user.role,
    displayName: user.displayName ?? null,
    phoneNumber: user.phoneNumber ?? null,
    savedLocations: Array.isArray(user.savedLocations) ? user.savedLocations : [],
    termsAcceptedAt: user.termsAcceptedAt ?? null,
    termsVersion: user.termsVersion ?? null,
    createdAt: user.createdAt,
  };
}
