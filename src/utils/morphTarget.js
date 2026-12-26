let target = null;

export const setAvatarTarget = (ref) => {
  target = ref;
};

export const clearAvatarTarget = (ref) => {
  if (!ref || target === ref) target = null;
};

export const measureNode = (node) =>
  new Promise((resolve) => {
    if (!node?.measureInWindow) return resolve(null);
    const timer = setTimeout(() => resolve(null), 120);
    node.measureInWindow((x, y, width, height) => {
      clearTimeout(timer);
      resolve(width > 0 ? { x, y, width, height } : null);
    });
  });

export const measureAvatarTarget = () => measureNode(target?.current);

export const waitForAvatarTarget = async (ms) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const spot = await measureAvatarTarget();
    if (spot) return spot;
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
};
