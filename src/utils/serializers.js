// Bentuk data pengguna yang aman dikirim ke frontend (tanpa passwordHash)
function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.toLowerCase(), // SEEKER -> seeker
    createdAt: user.createdAt,
  };
}

module.exports = { toPublicUser };