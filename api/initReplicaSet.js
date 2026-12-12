const dotenv = require("dotenv");
dotenv.config();
const mongoose = require("mongoose");

const start = async (_) => {
  try {
    const uri =
      process.env.DATABASE_URI ||
      "mongodb://127.0.0.1:27018/ecommerceDB?replicaSet=rs0";
    const authority = uri
      .split("?")[0]
      .replace(/^mongodb(\+srv)?:\/\//, "")
      .split("/")[0];
    const hostPart = authority.includes("@")
      ? authority.split("@").pop()
      : authority;
    const pieces = hostPart.split(":");
    const theHost = pieces[0] || "127.0.0.1";
    const thePort = pieces[1] || "27017";
    await mongoose.connect(
      "mongodb://" + theHost + ":" + thePort + "/?directConnection=true",
    );
    await mongoose.connection.db
      .admin()
      .command({
        replSetInitiate: {
          _id: "rs0",
          members: [{ _id: 0, host: theHost + ":" + thePort }],
        },
      });
    console.log("replica set rs0 is ready on " + theHost + ":" + thePort);
  } catch (err) {
    console.log(err.message);
  }
  await mongoose.disconnect();
};
start();
