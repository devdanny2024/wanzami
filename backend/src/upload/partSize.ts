const BASE_PART_SIZE = 16 * 1024 * 1024;

// Parts are small enough to retry cheaply on a poor connection, and large
// files stay far below S3's 10,000-part cap. Deterministic from file size so a
// resume with the same file always lines up with the parts already stored.
export const creatorPartSize = (size: number) => {
  const mb = 1024 * 1024;
  return Math.max(BASE_PART_SIZE, Math.ceil(size / 4000 / mb) * mb);
};
