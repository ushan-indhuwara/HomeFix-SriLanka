export function ok(res, message, data = null, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function sid(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  return { ...rest, id: String(_id) };
}

export function safeUser(user) {
  const accountStatus = user.accountStatus ||
    (user.deletedAt ? 'DEACTIVATED' : user.active === false ? 'SUSPENDED' : 'ACTIVE');
  return {
    id: String(user._id ?? user.id),
    email: user.email,
    role: user.role,
    accountStatus,
    displayName: user.displayName ?? null,
    phoneNumber: user.phoneNumber ?? null,
    savedLocations: Array.isArray(user.savedLocations) ? user.savedLocations : [],
    termsAcceptedAt: user.termsAcceptedAt ?? null,
    termsVersion: user.termsVersion ?? null,
    createdAt: user.createdAt,
  };
}
