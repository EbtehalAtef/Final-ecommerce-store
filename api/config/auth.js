const ALGORITHM = "HS256";
const ISSUER = "ecommerce-api";
const AUDIENCE = "ecommerce-web";

const secret = () => process.env.SECRET_KEY;
const signOptions = () => ({
  algorithm: ALGORITHM,
  issuer: ISSUER,
  audience: AUDIENCE,
  expiresIn: process.env.JWT_EXPIRES_IN,
});
const verifyOptions = () => ({
  algorithms: [ALGORITHM],
  issuer: ISSUER,
  audience: AUDIENCE,
});

const WEAK = [
  "secret",
  "password",
  "changeme",
  "change-me",
  "test",
  "key",
  "k",
  "123456",
  "jwt",
];
const secretProblem = (key) => {
  if (typeof key !== "string" || key.length === 0) {
    return "it is empty";
  }
  if (key.length < 32) {
    return "it is shorter than 32 letters";
  }
  if (new Set(key).size < 8) {
    return "it uses fewer than 8 different letters";
  }
  if (WEAK.includes(key.toLowerCase())) {
    return "it is a word everybody knows";
  }
  return null;
};

module.exports = {
  ALGORITHM,
  ISSUER,
  AUDIENCE,
  secret,
  signOptions,
  verifyOptions,
  secretProblem,
};
