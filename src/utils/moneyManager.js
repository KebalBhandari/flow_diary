import { addMoney, checkCount, code, dayAndTime, entry, joinText, ledger, text, transfer, uniqueNames } from "./importKit";

const INCOME = 0;
const EXPENSE = 1;
const TRANSFER_OUT = [2, 3];
const TRANSFER_IN = 4;
const RAISED = 7;
const LOWERED = 8;

export const MONEY_MANAGER_TABLES = ["INOUTCOME", "ASSETS", "ZCATEGORY", "CURRENCY"];
export const MONEY_MANAGER_REQUIRED = MONEY_MANAGER_TABLES.slice(0, 2);

const upperKeys = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toUpperCase(), v]));
const isSet = (v) => !["", "0"].includes(text(v));
const money = (...values) => values.map((v) => Math.abs(Number(text(v).replace(/,/g, "")))).find((n) => n > 0) || 0;

const when = (row) => {
  const day = text(row.WDATE).match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const stamp = Number(row.ZDATE) > 1e11 ? dayAndTime(Number(row.ZDATE)) : { date: "", time: "" };
  return day && day !== stamp.date ? { date: day, time: "" } : stamp;
};

export const readMoneyManager = (raw) => {
  const tables = Object.fromEntries(Object.entries(raw).map(([name, rows]) => [name, rows.map(upperKeys)]));
  checkCount(tables.INOUTCOME);
  if (tables.INOUTCOME.length && !("DO_TYPE" in tables.INOUTCOME[0] && "ASSETUID" in tables.INOUTCOME[0])) {
    throw new Error("This version of the Money Manager backup is not supported. Update Money Manager and make a new backup.");
  }

  const currencies = new Map(tables.CURRENCY.map((c) => [text(c.UID), code(c.ISO)]));
  const main = code(tables.CURRENCY.find((c) => isSet(c.IS_MAIN_CURRENCY))?.ISO) || (currencies.size === 1 ? [...currencies.values()][0] : "");
  const unique = uniqueNames();
  const accounts = new Map(
    tables.ASSETS.filter((a) => text(a.UID)).map((a) => [
      text(a.UID),
      { name: unique(text(a.NIC_NAME) || "Account"), currency: currencies.get(text(a.CURRENCYUID)) || main, opening: 0, deleted: text(a.ZDATA) === "1", used: false },
    ]),
  );
  const categories = new Map(tables.ZCATEGORY.map((c) => [text(c.UID), { name: text(c.NAME), parent: text(c.PUID) }]));

  const kept = tables.INOUTCOME.map((row, i) => ({ row, line: i + 1, type: Number(row.DO_TYPE) })).filter(({ row }) => !isSet(row.IS_DEL));
  const incoming = new Map(kept.filter((k) => k.type === TRANSFER_IN && text(k.row.TXUIDTRANS)).map((k) => [text(k.row.TXUIDTRANS), k]));
  const outgoing = new Set(kept.filter((k) => TRANSFER_OUT.includes(k.type) && text(k.row.TXUIDTRANS)).map((k) => text(k.row.TXUIDTRANS)));
  const rows = [];
  const problems = [];

  const amountIn = (account, row) => {
    const entered = currencies.get(text(row.CURRENCYUID));
    return entered && account.currency && entered !== account.currency ? money(row.AMOUNT_ACCOUNT) : money(row.ZMONEY, row.IN_ZMONEY, row.AMOUNT_ACCOUNT);
  };

  for (const { row, line, type } of kept) {
    if (type === TRANSFER_IN && outgoing.has(text(row.TXUIDTRANS))) continue;
    const { date, time } = when(row);
    const problem = (message) => problems.push({ line, where: date, message });
    const account = accounts.get(text(row.ASSETUID));
    if (!account) {
      problem("Its account is not in the backup");
      continue;
    }
    if (![INCOME, EXPENSE, ...TRANSFER_OUT, TRANSFER_IN, RAISED, LOWERED].includes(type)) {
      problem("This kind of transaction cannot be read");
      continue;
    }
    const amount = amountIn(account, row);
    if (!amount) {
      problem(`The amount in ${account.currency || "the account's currency"} cannot be read`);
      continue;
    }
    account.used = true;

    if (type === RAISED || type === LOWERED) {
      account.opening = addMoney(account.opening, type === RAISED ? amount : -amount);
      continue;
    }
    const common = { line, where: date, date, time };
    if (type === INCOME || type === EXPENSE) {
      const own = categories.get(text(row.CTGUID));
      const parent = categories.get(own?.parent);
      const description = joinText(row.ZCONTENT || (parent && own.name), row.ZDATA);
      rows.push(entry({ ...common, description }, account, type === INCOME ? amount : -amount, (parent || own)?.name || ""));
      continue;
    }

    const other = accounts.get(text(row.TOASSETUID));
    if (!other) {
      problem(`One side of a transfer with "${account.name}" is missing`);
      continue;
    }
    other.used = true;
    const partner = type === TRANSFER_IN ? null : incoming.get(text(row.TXUIDTRANS));
    const received = partner ? amountIn(other, partner.row) : other.currency === account.currency ? amount : 0;
    if (!received) {
      problem(`The amount "${other.name}" ${type === TRANSFER_IN ? "sent" : "received"} is missing`);
      continue;
    }
    const mine = { account, amount };
    const theirs = { account: other, amount: received };
    const [from, to] = type === TRANSFER_IN ? [theirs, mine] : [mine, theirs];
    rows.push(transfer({ ...common, description: joinText(row.ZCONTENT, row.ZDATA) }, from, to));
  }

  const listed = [...accounts.values()].filter((a) => a.used || !a.deleted);
  return ledger("money-manager", rows, problems, listed.map(({ name, currency, opening }) => ({ name, currency, opening })));
};
