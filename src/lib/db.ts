import mongoose from "mongoose";

// NoSQL-injection defence: every request body / query / socket payload is parsed
// with Zod into primitive types before it reaches a query, ids are validated with
// `isValidObjectId`, and strictQuery drops unknown filter paths.
mongoose.set("strictQuery", true);

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const g = globalThis as unknown as { __mongoose?: Cache };
const cache: Cache = g.__mongoose ?? (g.__mongoose = { conn: null, promise: null });

/** Connects once per process (survives Next.js hot reloads). */
export async function connectDB(uri = process.env.MONGODB_URI): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Copy .env.example to .env.local and add your MongoDB Atlas connection string.");
  }
  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 10_000, autoIndex: true })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  cache.conn = null;
  cache.promise = null;
}
