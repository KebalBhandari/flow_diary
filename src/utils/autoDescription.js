const PHRASES = {
  groceries: ["Bought groceries", "Grocery run", "Picked up groceries", "Weekly groceries"],
  dining: ["Ate out", "Dinner out", "Lunch at a restaurant", "Meal out"],
  coffee: ["Coffee and a snack", "Grabbed a coffee", "Snacks on the go"],
  transport: ["Got around town", "Travel costs", "Transport fare"],
  gas: ["Filled up the tank", "Fuel top-up", "Bought fuel"],
  public_transport: ["Bus and metro fare", "Public transport fare", "Topped up the travel card"],
  taxi: ["Took a taxi", "Rideshare trip", "Cab ride"],
  shopping: ["Went shopping", "Picked up a few things", "Shopping trip"],
  clothing: ["Bought clothes", "New clothes", "Clothing purchase"],
  electronics: ["Bought electronics", "New gadget", "Tech purchase"],
  bills: ["Paid the bills", "Utility bills", "Paid electricity and water"],
  rent: ["Paid rent", "Monthly rent", "Rent for the month"],
  mortgage: ["Mortgage payment", "Paid the mortgage"],
  insurance: ["Insurance premium", "Paid insurance"],
  healthcare: ["Doctor visit", "Medical bill", "Health check-up"],
  pharmacy: ["Bought medicine", "Pharmacy run", "Picked up a prescription"],
  fitness: ["Gym membership", "Fitness class", "Workout gear"],
  entertainment: ["Night out", "Movie tickets", "Fun and games"],
  streaming: ["Streaming subscription", "Paid for streaming"],
  hobbies: ["Spent on a hobby", "Hobby supplies"],
  travel: ["Travel expenses", "Trip costs", "Booked travel"],
  education: ["Course fees", "Books and learning", "Education costs"],
  childcare: ["Childcare costs", "Paid the babysitter"],
  pets: ["Pet supplies", "Vet visit", "Bought pet food"],
  gifts: ["Bought a gift", "Gift for a friend", "Donation"],
  charity: ["Gave to charity", "Charity donation"],
  personal_care: ["Haircut", "Personal care", "Salon visit"],
  home_maintenance: ["Home repairs", "Fixed something at home", "Home supplies"],
  car_maintenance: ["Car service", "Car repairs", "Vehicle maintenance"],
  subscriptions: ["Monthly subscription", "Renewed a subscription"],
  other_expense: ["Paid for something", "Miscellaneous expense", "Spent a little"],

  salary: ["Salary received", "Got paid", "Monthly salary"],
  freelance: ["Freelance payment", "Paid for a gig", "Client payment"],
  business: ["Business income", "Sales income"],
  investment: ["Investment return", "Returns came in"],
  dividend: ["Dividend paid out", "Received dividends"],
  interest: ["Interest earned", "Bank interest"],
  rental: ["Rent received", "Rental income"],
  bonus: ["Got a bonus", "Bonus received"],
  commission: ["Commission earned", "Sales commission"],
  refund: ["Got a refund", "Money back"],
  gift: ["Received a gift", "Gift money"],
  inheritance: ["Inheritance received"],
  prize: ["Won a prize", "Prize money"],
  pension: ["Pension received"],
  social_security: ["Social security payment"],
  alimony: ["Alimony received"],
  child_support: ["Child support received"],
  grant: ["Grant received"],
  scholarship: ["Scholarship received"],
  side_hustle: ["Side hustle income", "Extra cash from a side job"],
  other_income: ["Money came in", "Extra income", "Received money"],
};

const KEYWORDS = [
  [/grocer|supermarket|mart/i, "groceries"],
  [/food|restaurant|dining|lunch|dinner|meal/i, "dining"],
  [/coffee|cafe|snack|tea/i, "coffee"],
  [/fuel|petrol|gas/i, "gas"],
  [/taxi|uber|ride|cab/i, "taxi"],
  [/bus|metro|train|transport/i, "public_transport"],
  [/rent/i, "rent"],
  [/bill|electric|water|internet|utility|phone/i, "bills"],
  [/medic|doctor|health|hospital/i, "healthcare"],
  [/salary|wage|payroll/i, "salary"],
  [/freelanc|client|gig/i, "freelance"],
  [/gift/i, "gifts"],
];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

const keyFor = (category) => {
  if (!category) return null;
  if (category.defaultKey && PHRASES[category.defaultKey]) return category.defaultKey;
  const name = category.name || "";
  const hit = KEYWORDS.find(([re]) => re.test(name));
  return hit ? hit[1] : null;
};

export const autoDescription = (type, { category, fromAccount, toAccount } = {}) => {
  if (type === "transfer") {
    const to = toAccount?.name;
    const from = fromAccount?.name;
    return pick(
      [
        to && `Moved money to ${to}`,
        to && `Topped up ${to}`,
        from && to && `From ${from} to ${to}`,
        to && `Sent to ${to}`,
      ].filter(Boolean),
    ) || "Moved money between accounts";
  }

  const key = keyFor(category);
  if (key && PHRASES[key]) {
    if (type === "income" && key === "gifts") return pick(PHRASES.gift);
    return pick(PHRASES[key]);
  }

  const name = category?.name;
  if (type === "income") return name ? pick([`${name} received`, `Income from ${name.toLowerCase()}`]) : pick(PHRASES.other_income);
  return name ? pick([`Spent on ${name.toLowerCase()}`, `Paid for ${name.toLowerCase()}`]) : pick(PHRASES.other_expense);
};

export default autoDescription;
