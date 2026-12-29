import { TRANSACTION_CATEGORIES } from "../config/constants";
import * as LocalService from "./localService";
import { LOCAL_USER_ID } from "./db";

export const subscribeToUserCategories = () => () => {};

export const getUserCategories = () => LocalService.localGetCategories(LOCAL_USER_ID);

export const addCategory = (_userId, categoryData) =>
  LocalService.localCreateCategory(LOCAL_USER_ID, categoryData);

export const updateCategory = (_userId, categoryId, updates) =>
  LocalService.localUpdateCategory(categoryId, updates);

export const deleteCategory = (_userId, categoryId) => LocalService.localDeleteCategory(categoryId);

export const initializeDefaultCategories = async () => {
  const existing = await LocalService.localGetCategories(LOCAL_USER_ID);
  if (existing.length > 0) return false;
  let order = 0;
  for (const [key, category] of Object.entries(TRANSACTION_CATEGORIES)) {
    await LocalService.localCreateCategory(LOCAL_USER_ID, {
      name: category.name,
      icon: category.icon,
      type: category.type,
      color: category.color || null,
      isDefault: true,
      defaultKey: key,
      order: order++,
      parentId: null,
    });
  }
  return true;
};

export const buildCategoryTree = (categories) => {
  const categoryMap = {};
  const rootCategories = [];

  categories.forEach((cat) => {
    categoryMap[cat.id] = { ...cat, children: [] };
  });

  categories.forEach((cat) => {
    if (cat.parentId && categoryMap[cat.parentId]) {
      categoryMap[cat.parentId].children.push(categoryMap[cat.id]);
    } else {
      rootCategories.push(categoryMap[cat.id]);
    }
  });

  return rootCategories;
};

export const flattenCategoryTree = (tree, level = 0) => {
  const result = [];
  tree.forEach((cat) => {
    result.push({
      ...cat,
      level,
      displayName: "  ".repeat(level) + (level > 0 ? "└ " : "") + cat.name,
    });
    if (cat.children && cat.children.length > 0) {
      result.push(...flattenCategoryTree(cat.children, level + 1));
    }
  });
  return result;
};

export const CATEGORIES = [
  { key: "food", icon: "pizza", label: "Pizza" },
  { key: "coffee", icon: "coffee", label: "Coffee" },
  { key: "beer", icon: "beer", label: "Beer" },
  { key: "restaurant", icon: "food", label: "Restaurant" },
  { key: "snacks", icon: "hamburger", label: "Burger" },
  { key: "cupcake", icon: "cupcake", label: "Dessert" },
  { key: "wine", icon: "glass-wine", label: "Wine" },
  { key: "cocktail", icon: "glass-cocktail", label: "Cocktail" },
  { key: "ice_cream", icon: "ice-cream", label: "Ice Cream" },
  { key: "fruit", icon: "fruit-cherries", label: "Fruits" },
  { key: "bread", icon: "bread-slice", label: "Bakery" },
  { key: "noodles", icon: "noodles", label: "Noodles" },
  { key: "tea", icon: "tea", label: "Tea" },
  { key: "candy", icon: "candy", label: "Candy" },
  { key: "cheese", icon: "cheese", label: "Cheese" },
  { key: "egg", icon: "egg", label: "Eggs" },
  { key: "fish", icon: "fish", label: "Seafood" },
  { key: "grill", icon: "grill", label: "BBQ" },
  { key: "pot", icon: "pot-steam", label: "Cooking" },
  { key: "silverware", icon: "silverware-fork-knife", label: "Dining" },

  { key: "transport", icon: "car", label: "Car" },
  { key: "fuel", icon: "gas-station", label: "Fuel" },
  { key: "bus", icon: "bus", label: "Bus" },
  { key: "train", icon: "train", label: "Train" },
  { key: "subway", icon: "subway", label: "Subway" },
  { key: "taxi", icon: "taxi", label: "Taxi" },
  { key: "airplane", icon: "airplane", label: "Flights" },
  { key: "parking", icon: "parking", label: "Parking" },
  { key: "motorcycle", icon: "motorbike", label: "Motorcycle" },
  { key: "bicycle", icon: "bicycle", label: "Bicycle" },
  { key: "ship", icon: "ferry", label: "Ferry" },
  { key: "helicopter", icon: "helicopter", label: "Helicopter" },
  { key: "road", icon: "road-variant", label: "Toll Road" },
  { key: "car_wash", icon: "car-wash", label: "Car Wash" },
  { key: "car_repair", icon: "car-wrench", label: "Car Repair" },
  { key: "ev_station", icon: "ev-station", label: "EV Charge" },
  { key: "map", icon: "map-marker", label: "Location" },
  { key: "compass", icon: "compass", label: "Navigate" },

  { key: "health", icon: "medical-bag", label: "Health" },
  { key: "hospital", icon: "hospital-building", label: "Hospital" },
  { key: "medicine", icon: "pill", label: "Medicine" },
  { key: "doctor", icon: "doctor", label: "Doctor" },
  { key: "dental", icon: "tooth", label: "Dental" },
  { key: "vision", icon: "eye", label: "Vision" },
  { key: "heart_pulse", icon: "heart-pulse", label: "Cardio" },
  { key: "stethoscope", icon: "stethoscope", label: "Checkup" },
  { key: "needle", icon: "needle", label: "Vaccine" },
  { key: "bandage", icon: "bandage", label: "First Aid" },
  { key: "wheelchair", icon: "wheelchair-accessibility", label: "Mobility" },
  { key: "brain", icon: "brain", label: "Mental" },
  { key: "meditation", icon: "meditation", label: "Wellness" },
  { key: "spa", icon: "spa", label: "Spa" },
  { key: "thermometer", icon: "thermometer", label: "Temperature" },

  { key: "home", icon: "home", label: "Home" },
  { key: "rent", icon: "home-city", label: "Rent" },
  { key: "electricity", icon: "flash", label: "Electricity" },
  { key: "water", icon: "water", label: "Water" },
  { key: "fire", icon: "fire", label: "Gas" },
  { key: "repairs", icon: "wrench", label: "Repairs" },
  { key: "tools", icon: "hammer", label: "Tools" },
  { key: "lightbulb", icon: "lightbulb", label: "Lighting" },
  { key: "sofa", icon: "sofa", label: "Furniture" },
  { key: "bed", icon: "bed", label: "Bedroom" },
  { key: "toilet", icon: "toilet", label: "Bathroom" },
  { key: "fridge", icon: "fridge", label: "Appliances" },
  { key: "washing", icon: "washing-machine", label: "Laundry" },
  { key: "vacuum", icon: "vacuum", label: "Cleaning" },
  { key: "key", icon: "key", label: "Keys" },
  { key: "lock", icon: "lock", label: "Security" },
  { key: "door", icon: "door", label: "Door" },
  { key: "window", icon: "window-closed", label: "Windows" },

  { key: "shopping", icon: "shopping", label: "Shopping" },
  { key: "groceries", icon: "cart", label: "Groceries" },
  { key: "clothing", icon: "tshirt-crew", label: "Clothing" },
  { key: "shoes", icon: "shoe-formal", label: "Shoes" },
  { key: "accessories", icon: "sunglasses", label: "Accessories" },
  { key: "wallet", icon: "wallet", label: "Wallet" },
  { key: "credit_card", icon: "credit-card", label: "Credit Card" },
  { key: "cash", icon: "cash", label: "Cash" },
  { key: "bank", icon: "bank", label: "Bank" },
  { key: "savings", icon: "piggy-bank", label: "Savings" },
  { key: "investments", icon: "chart-line", label: "Investments" },
  { key: "receipts", icon: "receipt", label: "Receipts" },
  { key: "sale", icon: "sale", label: "Sale" },
  { key: "percent", icon: "percent", label: "Discount" },
  { key: "coins", icon: "hand-coin", label: "Coins" },
  { key: "bitcoin", icon: "bitcoin", label: "Crypto" },
  { key: "store", icon: "store", label: "Store" },
  { key: "basket", icon: "basket", label: "Basket" },
  { key: "barcode", icon: "barcode-scan", label: "Scan" },
  { key: "diamond", icon: "diamond-stone", label: "Jewelry" },

  { key: "education", icon: "school", label: "School" },
  { key: "books", icon: "book-open-variant", label: "Books" },
  { key: "work", icon: "briefcase", label: "Work" },
  { key: "office", icon: "office-building", label: "Office" },
  { key: "graduation", icon: "school-outline", label: "Graduation" },
  { key: "pencil", icon: "pencil", label: "Writing" },
  { key: "calculator", icon: "calculator", label: "Calculator" },
  { key: "presentation", icon: "presentation", label: "Meeting" },
  { key: "desk", icon: "desk", label: "Desk" },
  { key: "notebook", icon: "notebook", label: "Notebook" },
  { key: "certificate", icon: "certificate", label: "Certificate" },
  { key: "library", icon: "library", label: "Library" },
  { key: "folder", icon: "folder", label: "Files" },
  { key: "clipboard", icon: "clipboard-text", label: "Clipboard" },
  { key: "calendar", icon: "calendar", label: "Calendar" },

  { key: "phone", icon: "cellphone", label: "Phone" },
  { key: "laptop", icon: "laptop", label: "Laptop" },
  { key: "internet", icon: "wifi", label: "Internet" },
  { key: "tv", icon: "television", label: "Television" },
  { key: "camera", icon: "camera", label: "Camera" },
  { key: "tablet", icon: "tablet", label: "Tablet" },
  { key: "headphones", icon: "headphones", label: "Headphones" },
  { key: "speaker", icon: "speaker", label: "Speaker" },
  { key: "monitor", icon: "monitor", label: "Monitor" },
  { key: "keyboard", icon: "keyboard", label: "Keyboard" },
  { key: "mouse", icon: "mouse", label: "Mouse" },
  { key: "printer", icon: "printer", label: "Printer" },
  { key: "usb", icon: "usb", label: "USB" },
  { key: "bluetooth", icon: "bluetooth", label: "Bluetooth" },
  { key: "cloud", icon: "cloud", label: "Cloud" },
  { key: "download", icon: "download", label: "Download" },
  { key: "upload", icon: "upload", label: "Upload" },
  { key: "apps", icon: "apps", label: "Apps" },

  { key: "movies", icon: "movie", label: "Movies" },
  { key: "music", icon: "music", label: "Music" },
  { key: "games", icon: "gamepad-variant", label: "Games" },
  { key: "events", icon: "ticket", label: "Events" },
  { key: "theater", icon: "theater", label: "Theater" },
  { key: "party", icon: "party-popper", label: "Party" },
  { key: "microphone", icon: "microphone", label: "Karaoke" },
  { key: "guitar", icon: "guitar-acoustic", label: "Guitar" },
  { key: "piano", icon: "piano", label: "Piano" },
  { key: "drama", icon: "drama-masks", label: "Drama" },
  { key: "dice", icon: "dice-multiple", label: "Dice" },
  { key: "cards", icon: "cards-playing", label: "Cards" },
  { key: "puzzle", icon: "puzzle", label: "Puzzle" },
  { key: "bowling", icon: "bowling", label: "Bowling" },
  { key: "billiards", icon: "billiards", label: "Billiards" },
  { key: "balloon", icon: "balloon", label: "Balloon" },
  { key: "firework", icon: "firework", label: "Firework" },
  { key: "popcorn", icon: "popcorn", label: "Popcorn" },

  { key: "fitness", icon: "dumbbell", label: "Gym" },
  { key: "running", icon: "run", label: "Running" },
  { key: "cycling", icon: "bike", label: "Cycling" },
  { key: "swimming", icon: "swim", label: "Swimming" },
  { key: "basketball", icon: "basketball", label: "Basketball" },
  { key: "soccer", icon: "soccer", label: "Soccer" },
  { key: "tennis", icon: "tennis", label: "Tennis" },
  { key: "golf", icon: "golf", label: "Golf" },
  { key: "hockey", icon: "hockey-puck", label: "Hockey" },
  { key: "volleyball", icon: "volleyball", label: "Volleyball" },
  { key: "baseball", icon: "baseball", label: "Baseball" },
  { key: "football", icon: "football", label: "Football" },
  { key: "yoga", icon: "yoga", label: "Yoga" },
  { key: "hiking", icon: "hiking", label: "Hiking" },
  { key: "skiing", icon: "ski", label: "Skiing" },
  { key: "surfing", icon: "surfing", label: "Surfing" },
  { key: "karate", icon: "karate", label: "Martial Arts" },
  { key: "trophy", icon: "trophy", label: "Trophy" },

  { key: "baby", icon: "baby-face-outline", label: "Baby" },
  { key: "pets", icon: "paw", label: "Pets" },
  { key: "dog", icon: "dog", label: "Dog" },
  { key: "cat", icon: "cat", label: "Cat" },
  { key: "rabbit", icon: "rabbit", label: "Rabbit" },
  { key: "fish_pet", icon: "fishbowl", label: "Fish" },
  { key: "bird", icon: "bird", label: "Bird" },
  { key: "human_male", icon: "human-male", label: "Man" },
  { key: "human_female", icon: "human-female", label: "Woman" },
  { key: "family", icon: "human-male-female-child", label: "Family" },
  { key: "baby_carriage", icon: "baby-carriage", label: "Stroller" },
  { key: "teddy_bear", icon: "teddy-bear", label: "Toys" },

  { key: "flowers", icon: "flower", label: "Flowers" },
  { key: "plants", icon: "leaf", label: "Plants" },
  { key: "garden", icon: "tree", label: "Garden" },
  { key: "sun", icon: "white-balance-sunny", label: "Sunny" },
  { key: "moon", icon: "moon-waning-crescent", label: "Night" },
  { key: "weather", icon: "weather-partly-cloudy", label: "Weather" },
  { key: "rain", icon: "weather-rainy", label: "Rain" },
  { key: "snow", icon: "snowflake", label: "Snow" },
  { key: "mountain", icon: "image-filter-hdr", label: "Mountain" },
  { key: "beach", icon: "beach", label: "Beach" },
  { key: "forest", icon: "pine-tree", label: "Forest" },
  { key: "camping", icon: "tent", label: "Camping" },
  { key: "bonfire", icon: "campfire", label: "Campfire" },
  { key: "island", icon: "island", label: "Island" },
  { key: "earth", icon: "earth", label: "Earth" },

  { key: "gifts", icon: "gift", label: "Gifts" },
  { key: "favorites", icon: "star", label: "Favorites" },
  { key: "love", icon: "heart", label: "Love" },
  { key: "emoticon", icon: "emoticon-happy", label: "Happy" },
  { key: "thumbs_up", icon: "thumb-up", label: "Like" },
  { key: "bookmark", icon: "bookmark", label: "Bookmark" },
  { key: "bell", icon: "bell", label: "Reminder" },
  { key: "flag", icon: "flag", label: "Flag" },
  { key: "crown", icon: "crown", label: "Premium" },
  { key: "medal", icon: "medal", label: "Medal" },

  { key: "travel_bag", icon: "bag-personal", label: "Bag" },
  { key: "watch", icon: "watch", label: "Watch" },
  { key: "tagged", icon: "tag", label: "Tag" },
  { key: "shape", icon: "shape", label: "Category" },
  { key: "plus", icon: "plus-circle", label: "Add" },
  { key: "settings", icon: "cog", label: "Settings" },
  { key: "help", icon: "help-circle", label: "Help" },
  { key: "info", icon: "information", label: "Info" },
  { key: "email", icon: "email", label: "Email" },
  { key: "chat", icon: "chat", label: "Chat" },
  { key: "link", icon: "link", label: "Link" },
  { key: "attachment", icon: "attachment", label: "Attach" },
  { key: "qrcode", icon: "qrcode", label: "QR Code" },
  { key: "archive", icon: "archive", label: "Archive" },
  { key: "infinity", icon: "infinity", label: "Recurring" },
];
