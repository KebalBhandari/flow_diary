const GENERATED_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

export const categoryNameOf = (categories, item) => {
  const { category, categoryName } = item || {};
  const saved = categories?.find((c) => c.id === category)?.name || categoryName;
  return saved || (category && !GENERATED_ID.test(category) ? category : "Uncategorized");
};

export const nestCategories = (list) => {
  const byId = new Map(list.map((x) => [x.id, x]));
  const rootOf = (category) => {
    const seen = new Set();
    let at = category;
    while (at.parentId && byId.has(at.parentId) && !seen.has(at.id)) {
      seen.add(at.id);
      at = byId.get(at.parentId);
    }
    return seen.has(at.id) ? category : at;
  };
  const children = new Map();
  const roots = [];
  for (const category of list) {
    const root = rootOf(category);
    if (root === category) roots.push(category);
    else children.set(root.id, [...(children.get(root.id) || []), category]);
  }
  return roots.flatMap((category) => {
    const subs = children.get(category.id) || [];
    return [{ category, nested: false }, ...subs.map((sub, i) => ({ category: sub, nested: true, last: i === subs.length - 1 }))];
  });
};

const plainName = (name) => String(name || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

export const sameNameMessage = (categories, { name, type, editing }) => {
  const wanted = plainName(name);
  if (editing && editing.type === type && plainName(editing.name) === wanted) return null;
  const match = categories.find((x) => x.id !== editing?.id && x.type === type && plainName(x.name) === wanted);
  if (!match) return null;
  const parent = match.parentId && categories.find((x) => x.id === match.parentId);
  return `You already have an ${type === "income" ? "income" : "expense"} category named "${match.name}"${parent ? ` in ${parent.name}` : ""}. Change it to a different name.`;
};
