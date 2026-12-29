const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const AppError = require("../utils/appError.util");

const ALLOWED_EXTENSIONS = [".jpg", ".png", ".webp", ".jpeg"];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowed = ALLOWED_EXTENSIONS;
  const mimes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(ext) || !mimes.includes(file.mimetype)) {
    return cb(new Error("only images allowed"), false);
  }
  cb(null, true);
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "..", "uploads"));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = ALLOWED_EXTENSIONS.includes(ext) ? ext : "";
    cb(null, crypto.randomUUID() + safe);
  },
});

const MB = 1024 * 1024;
const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * MB },
});

// The product import takes a plain CSV file, so it gets its own uploader: the
// file is read straight from memory and nothing is written to uploads/.
const csvFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimes = [
    "text/csv",
    "text/plain",
    "application/csv",
    "application/vnd.ms-excel",
    "application/octet-stream",
  ];
  if (ext !== ".csv" || !mimes.includes(String(file.mimetype).toLowerCase())) {
    return cb(new AppError("only a CSV file is allowed", 400), false);
  }
  cb(null, true);
};

const uploadCsv = multer({
  storage: multer.memoryStorage(),
  fileFilter: csvFilter,
  limits: { fileSize: 4 * MB },
});

const imageType = (buf) => {
  if (
    buf.length >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return [".jpg", ".jpeg"];
  }
  if (
    buf.length >= 8 &&
    buf
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return [".png"];
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return [".webp"];
  }
  return null;
};

const checkImage = (req, res, next) => {
  if (!req.file) {
    return next();
  }
  const drop = () => {
    fs.unlink(req.file.path, () => {});
  };
  const bad = () => {
    drop();
    next(new AppError("the file is not a real jpg, png or webp image", 400));
  };
  fs.open(req.file.path, "r", (err, fd) => {
    if (err) {
      drop();
      return next(err);
    }
    const buf = Buffer.alloc(12);
    fs.read(fd, buf, 0, 12, 0, (readErr, bytes) => {
      fs.close(fd, () => {});
      if (readErr) {
        drop();
        return next(readErr);
      }
      const types = imageType(buf.subarray(0, bytes));
      if (
        !types ||
        !types.includes(path.extname(req.file.originalname).toLowerCase())
      ) {
        return bad();
      }
      next();
    });
  });
};

module.exports = { upload, checkImage, uploadCsv };
