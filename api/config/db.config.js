const mongoose = require("mongoose");

const connectDB = async (_) => {
  const conn = await mongoose.connect(process.env.DATABASE_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });
  console.log(`database connected: ${conn.connection.host}`);
};
module.exports = { connectDB };
