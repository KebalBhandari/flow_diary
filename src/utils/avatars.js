export const AVATAR_ICON_GROUPS = [
  { key: "people", label: "People", icons: ["account", "account-tie", "face-man", "face-woman", "face-man-profile", "face-woman-profile", "baby-face-outline", "account-cowboy-hat", "emoticon-outline", "emoticon-cool-outline", "emoticon-happy-outline", "robot-happy-outline", "ninja", "alien-outline", "account-heart-outline", "human-greeting-variant", "glasses", "mustache"] },
  { key: "animals", label: "Animals", icons: ["cat", "dog", "rabbit", "panda", "penguin", "owl", "bird", "duck", "fish", "turtle", "snail", "bee", "butterfly-outline", "jellyfish-outline", "koala", "elephant", "horse-variant", "unicorn-variant"] },
  { key: "nature", label: "Nature", icons: ["leaf", "pine-tree", "palm-tree", "flower-tulip-outline", "flower-outline", "cactus", "mushroom-outline", "sprout-outline", "weather-sunny", "weather-night", "moon-waning-crescent", "star-four-points-outline", "snowflake", "fire", "water-outline", "waves", "terrain", "weather-cloudy"] },
  { key: "things", label: "Things", icons: ["coffee-outline", "tea-outline", "food-apple-outline", "pizza", "cupcake", "ice-cream", "music-note", "headphones", "camera-outline", "palette-outline", "book-open-variant", "gamepad-variant-outline", "rocket-launch-outline", "lightbulb-outline", "diamond-stone", "crown-outline", "key-variant", "piggy-bank-outline"] },
  { key: "active", label: "Active", icons: ["run", "bike", "walk", "swim", "yoga", "basketball", "soccer", "tennis", "dumbbell", "hiking", "airplane", "car-outline", "sail-boat", "tent", "map-marker-outline", "compass-outline", "trophy-outline", "flag-checkered"] },
];
export const AVATAR_ICONS = AVATAR_ICON_GROUPS.flatMap((g) => g.icons);
export const AVATAR_COLORS = ["#3F6B4C", "#6F8F86", "#5E7A8C", "#3E5C8A", "#8A6F9E", "#A35D7A", "#B54A33", "#B98A3E", "#7A6A55", "#4A4F57"];
export const AVATAR_COLOR_NAMES = ["Moss", "Sage", "Slate", "Ink blue", "Heather", "Plum", "Clay", "Ochre", "Walnut", "Graphite"];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const randomAvatar = () => ({ kind: "icon", icon: pick(AVATAR_ICONS), color: pick(AVATAR_COLORS) });
