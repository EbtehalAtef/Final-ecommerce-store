const dotenv = require("dotenv");
dotenv.config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const Category = require("./models/category.model");
const Product = require("./models/product.model");
const HomeSection = require("./models/homesection.model");
const Setting = require("./models/setting.model");
const Faq = require("./models/faq.model");
const Page = require("./models/page.model");
const Social = require("./models/social.model");
const Testimonial = require("./models/testimonial.model");

const uploadsDir = path.join(__dirname, "uploads");
const imagesDir = path.join(__dirname, "seed-images");

const created = [];
const skipped = [];

const useImage = (file, storedName) => {
  const from = path.join(imagesDir, file);
  const to = path.join(uploadsDir, storedName);
  if (!fs.existsSync(from)) {
    return null;
  }
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
  }
  if (!fs.existsSync(to)) {
    fs.copyFileSync(from, to);
  }
  return storedName;
};

const storedFileName = (value) => {
  const name = typeof value === "string" ? value.trim() : "";
  if (
    !name ||
    name.includes("/") ||
    name.includes("\\") ||
    name.includes(":")
  ) {
    return null;
  }
  return name;
};

const missingInUploads = (value) => {
  const name = storedFileName(value);
  return !!name && !fs.existsSync(path.join(uploadsDir, name));
};

const categories = ["Men", "Women", "Kids"];

const categoryImages = {
  Men: "category-men.png",
  Women: "category-women.png",
  Kids: "category-kids.png",
};

const products = [
  {
    name: "Classic White Shirt",
    slug: "classic-white-shirt",
    price: 450,
    compareAtPrice: 550,
    stock: 10,
    category: "Men",
    brand: "Moda",
    image: "classic-white-shirt.png",
    desc: "A crisp cotton shirt with a clean cut, easy to wear with chinos or jeans.",
  },
  {
    name: "Slim Fit Chinos",
    slug: "slim-fit-chinos",
    price: 650,
    stock: 8,
    category: "Men",
    brand: "Moda",
    image: "slim-fit-chinos.png",
    desc: "Stretch cotton chinos with a slim leg and a comfortable waist.",
  },
  {
    name: "Floral Summer Dress",
    slug: "floral-summer-dress",
    price: 780,
    compareAtPrice: 900,
    stock: 12,
    category: "Women",
    brand: "Moda",
    image: "floral-summer-dress.png",
    desc: "A light midi dress with a floral print and a soft flowing skirt.",
  },
  {
    name: "Oversized Cotton Blouse",
    slug: "oversized-cotton-blouse",
    price: 520,
    stock: 6,
    category: "Women",
    brand: "Moda",
    image: "oversized-cotton-blouse.png",
    desc: "A relaxed oversized blouse in plain cotton, good for work or the weekend.",
  },
  {
    name: "Kids Graphic T-Shirt",
    slug: "kids-graphic-tshirt",
    price: 250,
    stock: 15,
    category: "Kids",
    brand: "Moda",
    image: "kids-graphic-tshirt.png",
    desc: "A soft cotton t-shirt for children with a printed graphic on the front.",
  },
  {
    name: "Kids Denim Jacket",
    slug: "kids-denim-jacket",
    price: 600,
    stock: 5,
    category: "Kids",
    brand: "Moda",
    image: "kids-denim-jacket.png",
    desc: "A warm denim jacket for children with buttons and two front pockets.",
  },
  {
    name: "Men's Denim Shirt",
    slug: "mens-denim-shirt",
    price: 720,
    stock: 9,
    category: "Men",
    brand: "Moda",
    image: "mens-denim-shirt.png",
    desc: "A washed denim shirt with a chest pocket, worn open over a t-shirt or buttoned.",
  },
  {
    name: "Pleated Midi Skirt",
    slug: "pleated-midi-skirt",
    price: 690,
    stock: 7,
    category: "Women",
    brand: "Moda",
    image: "pleated-midi-skirt.png",
    desc: "A pleated midi skirt with a soft drape and an elastic waist.",
  },
  {
    name: "Knit Cardigan",
    slug: "knit-cardigan",
    price: 840,
    compareAtPrice: 990,
    stock: 5,
    category: "Women",
    brand: "Moda",
    image: "knit-cardigan.png",
    desc: "A soft knit cardigan with buttons, warm without being heavy.",
  },
  {
    name: "Kids Cotton Shorts",
    slug: "kids-cotton-shorts",
    price: 220,
    stock: 14,
    category: "Kids",
    brand: "Moda",
    image: "kids-cotton-shorts.png",
    desc: "Light cotton shorts for children with an elastic waist and side pockets.",
  },
  {
    name: "Wool Winter Coat",
    slug: "wool-winter-coat",
    price: 550,
    stock: 6,
    category: "Men",
    brand: "Moda",
    season: "Winter",
    image: "wool-winter-coat.png",
    desc: "A warm wool coat with a straight cut and buttons, made for cold mornings.",
  },
  {
    name: "Chunky Knit Sweater",
    slug: "chunky-knit-sweater",
    price: 480,
    stock: 9,
    category: "Women",
    brand: "Moda",
    season: "Winter",
    image: "chunky-knit-sweater.png",
    desc: "A thick turtleneck knit with ribbed cuffs, warm without a jacket.",
  },
  {
    name: "Kids Puffer Jacket",
    slug: "kids-puffer-jacket",
    price: 420,
    stock: 11,
    category: "Kids",
    brand: "Moda",
    season: "Winter",
    image: "kids-puffer-jacket.png",
    desc: "A padded jacket with a hood and a full zip, light to wear and warm.",
  },
  {
    name: "Winter Wool Scarf",
    slug: "winter-wool-scarf",
    price: 220,
    stock: 14,
    category: "Women",
    brand: "Moda",
    season: "Winter",
    image: "winter-wool-scarf.png",
    desc: "A soft wool scarf in a herringbone weave, long enough to wrap twice.",
  },
];

const sections = [
  {
    title: "Best Sellers",
    slug: "best-sellers",
    sortOrder: 0,
    products: [
      "classic-white-shirt",
      "floral-summer-dress",
      "mens-denim-shirt",
      "kids-graphic-tshirt",
      "slim-fit-chinos",
    ],
  },
  {
    title: "New Arrivals",
    slug: "new-arrivals",
    sortOrder: 1,
    products: [
      "knit-cardigan",
      "pleated-midi-skirt",
      "oversized-cotton-blouse",
      "kids-cotton-shorts",
      "kids-denim-jacket",
    ],
  },
  {
    title: "Winter Season",
    slug: "seasonal-winter",
    sortOrder: 2,
    products: [
      "wool-winter-coat",
      "chunky-knit-sweater",
      "kids-puffer-jacket",
      "winter-wool-scarf",
    ],
  },
];

const settings = {
  storeName: "Moda Store",
  contactEmail: "support@modastore.com",
  contactPhone: "+201001234567",
  contactAddress: "12 Tahrir Street, Downtown, Cairo, Egypt",
  heroTitle: "Moda Store",
  heroText:
    "Clothes for men, women and kids. New pieces every season, delivered to your door in Cairo.",
  logo: { file: "store-logo.png", storedName: "seed-store-logo.png" },
  heroImage: { file: "store-hero.png", storedName: "seed-store-hero.png" },
};

const faqs = [
  {
    question: "How long does the delivery take?",
    answer:
      "Orders inside Cairo arrive in 2 to 3 working days. Other cities take 3 to 5 working days.",
  },
  {
    question: "Can I pay cash on delivery?",
    answer:
      "Yes. You pay the courier when the order arrives, and the total with the tax is shown before you place the order.",
  },
  {
    question: "Can I send an item back?",
    answer:
      "You can ask to send an item back from the My Orders page within 14 days of delivery, and the store answers the request.",
  },
  {
    question: "How do I know my size?",
    answer:
      "Every product page lists the size and the description. If you are not sure, write to us from the Contact page before you order.",
  },
];

const pages = [
  {
    slug: "terms",
    title: "Terms & Conditions",
    content:
      "By ordering from Moda Store you agree to give correct delivery details and to pay the total shown at checkout. Prices can change, and the price shown when you place the order is the one you pay. Orders can be cancelled before they are shipped from the My Orders page.",
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    content:
      "We keep your name, phone number, email and delivery addresses to send your orders and to answer your messages. We do not sell your data. You can change your details from My Profile and My Addresses at any time.",
  },
  {
    slug: "copyrights",
    title: "Copyrights",
    content:
      "All the text, pictures and design of this store belong to Moda Store. Do not copy or reuse them without written permission.",
  },
];

const socials = [
  { name: "Instagram", url: "https://www.instagram.com/modastore" },
  { name: "Facebook", url: "https://www.facebook.com/modastore" },
];

const reviews = [
  {
    key: "seed-review-1",
    name: "Nour Hassan",
    rank: 5,
    message:
      "The shirt fits exactly as described and the cotton is good quality. It arrived in two days.",
    product: "classic-white-shirt",
    verified: true,
  },
  {
    key: "seed-review-2",
    name: "Mariam Adel",
    rank: 4,
    message:
      "The dress is light and the print is lovely. I would have liked one more size option.",
    product: "floral-summer-dress",
    verified: true,
  },
  {
    key: "seed-review-3",
    name: "Youssef Khaled",
    rank: 5,
    message:
      "Bought the denim jacket for my son and he wears it every day. Strong stitching.",
    product: "kids-denim-jacket",
    verified: false,
  },
  {
    key: "seed-store-review",
    name: "Sara Mahmoud",
    rank: 5,
    message:
      "Easy to order and the courier called before arriving. I will order again.",
    product: null,
    verified: false,
  },
];

const start = async () => {
  if (!process.env.DATABASE_URI) {
    console.log("missing DATABASE_URI in the .env file (see .env.example)");
    process.exit(1);
  }
  await mongoose.connect(process.env.DATABASE_URI);
  console.log("database connected: " + mongoose.connection.host);

  const categoryIds = {};
  for (const name of categories) {
    const pictureFile = categoryImages[name];
    const pictureName = pictureFile ? "seed-" + pictureFile : "";
    let myCategory = await Category.findOne({
      name,
      parent: null,
      isDeleted: false,
    });
    if (!myCategory) {
      const picture = pictureFile ? useImage(pictureFile, pictureName) : null;
      myCategory = await Category.create({
        name,
        slug: name.toLowerCase(),
        parent: null,
        isVisible: true,
        imgURL: picture || undefined,
      });
      created.push("category " + name);
    } else {
      if (pictureFile && missingInUploads(myCategory.imgURL)) {
        const again = useImage(pictureFile, pictureName);
        if (again) {
          await Category.updateOne({ _id: myCategory._id }, { imgURL: again });
          console.log(
            "note: the picture of the " +
              name +
              " category was missing from uploads, it is copied again",
          );
        }
      }
      skipped.push("category " + name + " (already there)");
    }
    categoryIds[name] = String(myCategory._id);
  }

  const productIds = {};
  for (const item of products) {
    const found = await Product.findOne({ slug: item.slug });
    if (found) {
      if (missingInUploads(found.imgURL)) {
        const again = useImage(item.image, item.slug + ".png");
        if (again) {
          await Product.updateOne({ _id: found._id }, { imgURL: again });
          console.log(
            "note: the picture of " +
              item.name +
              " was missing from uploads, it is copied again",
          );
        }
      }
      productIds[item.slug] = String(found._id);
      skipped.push("product " + item.name + " (already there)");
      continue;
    }
    const imgURL = useImage(item.image, item.slug + ".png");
    if (!imgURL) {
      console.log(
        "note: seed-images/" +
          item.image +
          " is missing, the product is added without a picture",
      );
    }
    const myProduct = await Product.create({
      name: item.name,
      slug: item.slug,
      desc: item.desc,
      price: item.price,
      compareAtPrice: item.compareAtPrice,
      sku: "MODA-" + item.slug.toUpperCase().slice(0, 20),
      brand: item.brand,
      season: item.season,
      imgURL: imgURL || undefined,
      stock: item.stock,
      isAvailable: true,
      category: categoryIds[item.category],
    });
    productIds[item.slug] = String(myProduct._id);
    created.push("product " + item.name);
  }

  for (const section of sections) {
    const found = await HomeSection.findOne({
      slug: section.slug,
      isDeleted: false,
    });
    if (found) {
      skipped.push("home section " + section.title + " (already there)");
      continue;
    }
    const ids = section.products
      .map((slug) => productIds[slug])
      .filter(Boolean);
    await HomeSection.create({
      title: section.title,
      slug: section.slug,
      products: ids,
      sortOrder: section.sortOrder,
      isVisible: true,
    });
    created.push("home section " + section.title);
  }

  for (const key of Object.keys(settings)) {
    const wanted = settings[key];
    const old = await Setting.findOne({ key });
    const filled =
      old &&
      old.value !== undefined &&
      old.value !== null &&
      String(old.value).trim() !== "";
    if (filled) {
      if (typeof wanted === "object" && missingInUploads(old.value)) {
        const again = useImage(wanted.file, wanted.storedName);
        if (again) {
          await Setting.updateOne({ key }, { value: again });
          console.log(
            "note: the picture of " +
              key +
              " was missing from uploads, it is copied again",
          );
        }
      }
      skipped.push("setting " + key + " (already filled)");
      continue;
    }
    let value = wanted;
    if (typeof wanted === "object") {
      value = useImage(wanted.file, wanted.storedName) || "";
      if (!value) {
        console.log(
          "note: seed-images/" +
            wanted.file +
            " is missing, " +
            key +
            " is left empty",
        );
        continue;
      }
    }
    await Setting.updateOne({ key }, { value }, { upsert: true });
    created.push("setting " + key);
  }

  for (const faq of faqs) {
    const found = await Faq.findOne({ question: faq.question });
    if (found) {
      skipped.push('question "' + faq.question + '" (already there)');
      continue;
    }
    await Faq.create(faq);
    created.push('question "' + faq.question + '"');
  }

  for (const page of pages) {
    const found = await Page.findOne({ slug: page.slug });
    if (found) {
      skipped.push("page " + page.slug + " (already there)");
      continue;
    }
    await Page.create(page);
    created.push("page " + page.slug);
  }

  for (const social of socials) {
    const found = await Social.findOne({ url: social.url });
    if (found) {
      skipped.push("social link " + social.name + " (already there)");
      continue;
    }
    await Social.create(social);
    created.push("social link " + social.name);
  }

  for (const review of reviews) {
    const found = await Testimonial.findOne({ user: review.key });
    if (found) {
      skipped.push("review by " + review.name + " (already there)");
      continue;
    }
    const data = {
      name: review.name,
      rank: review.rank,
      message: review.message,
      status: "Accepted",
      user: review.key,
      verifiedPurchase: review.verified,
    };
    if (review.product) {
      const productId = productIds[review.product];
      const myProduct = productId ? await Product.findById(productId) : null;
      if (!myProduct) {
        skipped.push(
          "review by " + review.name + " (its product is not there)",
        );
        continue;
      }
      data.productId = productId;
      data.productName = myProduct.name;
    }
    await Testimonial.create(data);
    created.push("review by " + review.name);
  }

  console.log("");
  console.log("Seed finished.");
  if (created.length > 0) {
    console.log("Added (" + created.length + "):");
    for (const line of created) {
      console.log("  + " + line);
    }
  } else {
    console.log("Added: nothing, everything was already there.");
  }
  if (skipped.length > 0) {
    console.log("Skipped (" + skipped.length + "):");
    for (const line of skipped) {
      console.log("  - " + line);
    }
  }
  console.log("");
  console.log(
    "Open the website and check the home page. To make your account an admin, set its role to admin once in the database.",
  );

  await mongoose.disconnect();
};

start().catch(async (err) => {
  console.log("the seed did not finish:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
