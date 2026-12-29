const dotenv = require("dotenv");
dotenv.config();

for (const name of [
  "DATABASE_URI",
  "SECRET_KEY",
  "JWT_EXPIRES_IN",
  "ALLOWED_ORIGINS",
  "DB_NAME",
]) {
  if (!process.env[name]) {
    console.log(`missing ${name} in the .env file (see .env.example)`);
    process.exit(1);
  }
}

const { secretProblem } = require("./config/auth");
const problem = secretProblem(process.env.SECRET_KEY);
if (problem) {
  const line = `SECRET_KEY is not safe: ${problem}. Make a long random one (for example: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")`;
  if (process.env.ENV_STAGE === "production") {
    console.log(line);
    process.exit(1);
  }
  console.log("warning: " + line);
}

const { cookieProblem } = require("./config/cookie");
const cookieIssue = cookieProblem();
if (cookieIssue) {
  const line = `the login cookie is not safe: ${cookieIssue}`;
  if (process.env.ENV_STAGE === "production") {
    console.log(line);
    process.exit(1);
  }
  console.log("warning: " + line);
}

const port = process.env.PORT || 3000;
const mongoose = require("mongoose");
const { connectDB } = require("./config/db.config");

const start = async (_) => {
  try {
    await connectDB();
    require("./services/stocknotice.service").start();
    require("./services/cartreminder.service").start();
    require("./services/backupschedule.service").start();
    const app = require("./app");
    const server = app.listen(port, (_) =>
      console.log(`server started at port:${port}`),
    );

    let closing = false;
    const stop = (signal) => {
      if (closing) {
        return;
      }
      closing = true;
      console.log(`${signal}: closing the server`);
      const leave = setTimeout(() => {
        console.log("taking too long, leaving now");
        process.exit(1);
      }, 10000);
      if (leave.unref) {
        leave.unref();
      }
      server.close(async () => {
        try {
          await mongoose.connection.close();
        } catch (err) {
          console.log("database close failed:", err.message);
        }
        console.log("closed");
        process.exit(0);
      });
    };
    process.on("SIGTERM", () => stop("SIGTERM"));
    process.on("SIGINT", () => stop("SIGINT"));
  } catch (err) {
    console.log("the server did not start:", err.message);
    process.exit(1);
  }
};
start();
