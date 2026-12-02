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

function toPublicRoom(room) {
  return {
    id: room.id,
    kosId: room.kosId,
    roomNumber: room.roomNumber,
    status: room.status.toLowerCase(), // AVAILABLE -> available
  };
}

function toPublicKos(kos) {
  const rooms = (kos.rooms || []).map(toPublicRoom);
  const availableRooms = rooms.filter((r) => r.status === 'available').length;
  const reviews = kos.reviews || [];
  const averageRating =
    reviews.length > 0
      ? Number(
          (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        )
      : 0;

  const photos = [...(kos.photos || [])].sort(
    (a, b) => Number(b.isCover) - Number(a.isCover) || a.id - b.id
  );
  const coverPhoto = photos.find((p) => p.isCover)?.url || photos[0]?.url || null;

  return {
    id: kos.id,
    name: kos.name,
    type: kos.type.toLowerCase(), // CAMPUR -> campur
    price: kos.price,
    address: kos.address,
    description: kos.description,
    isVerified: kos.isVerified,
    createdAt: kos.createdAt,
    updatedAt: kos.updatedAt,
    owner: kos.owner
      ? { id: kos.owner.id, name: kos.owner.name }
      : undefined,
    city: kos.city || undefined,
    facilities: (kos.facilities || []).map((f) => f.facility),
    coverPhoto,
    photos,
    rooms,
    totalRooms: rooms.length,
    availableRooms,
    averageRating,
    reviewCount: reviews.length,
  };
}

module.exports = { toPublicUser, toPublicRoom, toPublicKos };