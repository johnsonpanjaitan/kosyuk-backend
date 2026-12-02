const jwt = require('jsonwebtoken');

function signToken(user) {
  // Isi token hanya id dan role. Jangan pernah memasukkan password.
  return jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = { signToken };