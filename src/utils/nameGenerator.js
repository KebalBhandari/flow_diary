const FIRST = ["Quiet", "Steady", "Bright", "Calm", "Clever", "Gentle", "Lucky", "Sunny", "Brave", "Kind", "Swift", "Wise"];
const SECOND = ["Fern", "Willow", "Pebble", "River", "Maple", "Sparrow", "Meadow", "Cedar", "Robin", "Clover", "Juniper", "Otter"];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const generateName = () => `${pick(FIRST)} ${pick(SECOND)}`;

export default generateName;
