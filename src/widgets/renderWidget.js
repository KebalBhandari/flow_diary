import { FlexWidget, IconWidget, OverlapWidget, SvgWidget, TextWidget } from "react-native-android-widget";
import { darkTheme, lightTheme } from "../config/theme";

export const LINK = "np.com.kebalbhandari.mywallet://";
const ICON_FONT = "MaterialCommunityIcons";
const REGULAR = "DMSans_400Regular";
const MEDIUM = "DMSans_500Medium";
const SEMIBOLD = "DMSans_600SemiBold";
const MONO = "DMMono_500Medium";

const glyph = (code) => String.fromCodePoint(code);
const ICONS = {
  plus: glyph(984085),
  moneyIn: glyph(983106),
  moneyOut: glyph(983132),
  income: glyph(983133),
  expense: glyph(983109),
  transfer: glyph(984289),
};

const RADIUS = 24;
const PADDING = 16;
const BUTTON = 40;

const PALETTES = {
  light: {
    panel: lightTheme.colors.panel,
    onPanel: "#FFFFFF",
    onPanelMuted: "#C9D7CC",
    track: "#5B8066",
    in: lightTheme.colors.panelIn,
    out: lightTheme.colors.panelOut,
    button: "#FFFFFF",
    onButton: lightTheme.colors.panel,
    surface: "#FFFFFF",
    ink: "#161A17",
    tiles: {
      expense: { bg: "#F8ECE8", icon: "#B54A33" },
      income: { bg: "#E6EEE7", icon: "#3F6B4C" },
      transfer: { bg: "#EFF1EE", icon: "#5A625C" },
    },
  },
  dark: {
    panel: darkTheme.colors.panel,
    onPanel: "#EEF3EE",
    onPanelMuted: "#A9B4AB",
    track: "#35453B",
    in: darkTheme.colors.panelIn,
    out: darkTheme.colors.panelOut,
    button: "#93BF9C",
    onButton: "#0F1611",
    surface: "#181B19",
    ink: "#E9ECE8",
    tiles: {
      expense: { bg: "#34241F", icon: "#E08670" },
      income: { bg: "#223027", icon: "#93BF9C" },
      transfer: { bg: "#262A27", icon: "#B4BBB5" },
    },
  },
};

const group = (n, digits) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const shorten = (n) => {
  const [size, unit] = n >= 999.5e6 ? [1e9, "B"] : n >= 999.5e3 ? [1e6, "M"] : n >= 1e3 ? [1e3, "K"] : [1, ""];
  const v = n / size;
  return `${group(v, unit && v < 99.95 ? 1 : 0)}${unit}`;
};

// The longest form of an amount that fits in `chars` characters.
const fitAmount = (value, symbol, chars) => {
  const n = Math.abs(Number(value) || 0);
  const forms = [`${symbol} ${group(n, 2)}`, `${symbol} ${group(n, 0)}`, `${symbol} ${shorten(n)}`, shorten(n)];
  return (forms.find((f) => f.trim().length <= chars) || shorten(n)).trim();
};

const Label = ({ text, color, size = 12, font = REGULAR }) => (
  <TextWidget text={text} allowFontScaling={false} maxLines={1} truncate="END" style={{ fontSize: size, color, fontFamily: font }} />
);

const waves = (width, height, color) => {
  const x = Math.max(width - 190, width * 0.3);
  const lines = [0, 1, 2, 3].map((i) => {
    const y = height * 0.34 + i * 20;
    return `<path d="M${x} ${y + 34} C${x + 50} ${y + 6} ${x + 90} ${y + 50} ${x + 140} ${y + 18} S${width + 10} ${y - 8} ${width + 30} ${y + 4}" stroke="${color}" stroke-opacity="${0.09 - i * 0.015}" stroke-width="1.5" fill="none"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${lines.join("")}</svg>`;
};

const Amount = ({ snap, p, shown, width, max }) => {
  const symbol = snap.symbol || "";
  const value = Number(snap.balance) || 0;
  const full = group(Math.abs(value), 2);
  const text = `${value < 0 ? "-" : ""}${symbol} ${full.slice(0, -3)}`.trim();
  const whole = shown ? text : `${symbol} ••••••`.trim();
  const cents = shown ? full.slice(-3) : "";
  const size = Math.floor(Math.min(max, width / ((whole.length + cents.length * 0.62) * 0.6)));
  if (shown && size < 18) {
    return <Label text={`${value < 0 ? "-" : ""}${fitAmount(value, symbol, Math.floor(width / 12))}`} color={p.onPanel} size={20} font={SEMIBOLD} />;
  }
  return (
    <FlexWidget style={{ flexDirection: "row" }}>
      <Label text={whole} color={p.onPanel} size={size} font={SEMIBOLD} />
      {!!cents && <Label text={cents} color={p.onPanelMuted} size={Math.round(size * 0.62)} font={MEDIUM} />}
    </FlexWidget>
  );
};

const Flow = ({ p, icon, tint, label, value, labelled }) => (
  <FlexWidget style={{ flexDirection: "column", flexGap: 2 }}>
    {labelled && <Label text={label} color={p.onPanelMuted} />}
    <FlexWidget style={{ flexDirection: "row", alignItems: "center", flexGap: 4 }}>
      <IconWidget icon={icon} font={ICON_FONT} size={14} style={{ color: tint }} />
      <Label text={value} color={p.onPanel} size={13} font={MONO} />
    </FlexWidget>
  </FlexWidget>
);

const SplitBar = ({ p, income, expense, width }) => {
  const total = income + expense;
  if (!total) return <FlexWidget style={{ height: 4, width, borderRadius: 2, backgroundColor: p.track }} />;
  const gap = income && expense ? 3 : 0;
  const inWidth = income ? (expense ? Math.min(Math.max(Math.round(((width - gap) * income) / total), 4), width - gap - 4) : width) : 0;
  const outWidth = width - gap - inWidth;
  return (
    <FlexWidget style={{ flexDirection: "row", flexGap: gap }}>
      {inWidth > 0 && <FlexWidget style={{ height: 4, width: inWidth, borderRadius: 2, backgroundColor: p.in }} />}
      {outWidth > 0 && <FlexWidget style={{ height: 4, width: outWidth, borderRadius: 2, backgroundColor: p.out }} />}
    </FlexWidget>
  );
};

const Balance = ({ snap, p, info }) => {
  const width = Math.round(info?.width || 320);
  const height = Math.round(info?.height || 150);
  const inner = width - PADDING * 2;
  const shown = !snap?.hidden && snap?.settings?.showAmounts !== false;
  const narrow = width < 220;
  const showMonth = !!snap && snap.settings?.showMonth !== false && height >= 106;
  const labelled = height >= (narrow ? 184 : 164);
  const stacked = narrow && height >= 140;
  const showMonthName = width >= 290;
  const amountWidth = stacked ? inner : inner - BUTTON - 8;
  const month = snap?.updatedAt ? new Date(snap.updatedAt).toLocaleDateString("en-US", { month: labelled ? "long" : "short" }) : "";
  const chars = Math.floor(((showMonthName ? inner - 72 : inner) / 2 - 22) / 8);
  const flow = (value) => (shown ? fitAmount(value, snap.symbol || "", chars) : "••••");

  const amount = snap && (
    <Amount snap={snap} p={p} shown={shown} width={amountWidth} max={height >= 164 ? 34 : height >= 130 ? 30 : 26} />
  );

  return (
    <OverlapWidget style={{ height: "match_parent", width: "match_parent", backgroundColor: p.panel, borderRadius: RADIUS, overflow: "hidden" }}>
      <SvgWidget svg={waves(width, height, p.onPanel)} style={{ width, height }} />
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: `${LINK}home` }}
        style={{
          height: "match_parent",
          width: "match_parent",
          paddingHorizontal: PADDING,
          paddingVertical: height < 130 ? 10 : PADDING,
          flexDirection: "column",
          justifyContent: showMonth ? "space-between" : "center",
        }}
      >
        <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: showMonth ? "flex-start" : "center", justifyContent: "space-between" }}>
          <FlexWidget style={{ flexDirection: "column", width: inner - BUTTON - 8 }}>
            <Label text={snap ? (narrow ? "Balance" : `Total balance · ${snap.currency || ""}`) : "Flow Diary"} color={p.onPanelMuted} size={13} />
            {!stacked && amount}
            {!snap && <Label text={narrow ? "Open app" : "Open the app to see your balance"} color={p.onPanel} size={narrow ? 13 : 15} font={MEDIUM} />}
          </FlexWidget>
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: `${LINK}add` }}
            accessibilityLabel="Add a transaction"
            style={{ width: BUTTON, height: BUTTON, borderRadius: 14, backgroundColor: p.button, alignItems: "center", justifyContent: "center" }}
          >
            <IconWidget icon={ICONS.plus} font={ICON_FONT} size={22} style={{ color: p.onButton }} />
          </FlexWidget>
        </FlexWidget>

        {stacked && amount}
        {showMonth && (
          <FlexWidget style={{ flexDirection: "column", flexGap: labelled ? 12 : 8 }}>
            {height >= 130 && <SplitBar p={p} income={shown ? Number(snap.income) || 0 : 0} expense={shown ? Number(snap.expense) || 0 : 0} width={inner} />}
            <FlexWidget style={{ width: "match_parent", flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
              <FlexWidget style={{ flexDirection: "row", flexGap: narrow ? 8 : 16 }}>
                <Flow p={p} icon={ICONS.moneyIn} tint={p.in} label="Money in" value={flow(snap.income)} labelled={labelled} />
                <Flow p={p} icon={ICONS.moneyOut} tint={p.out} label="Money out" value={flow(snap.expense)} labelled={labelled} />
              </FlexWidget>
              {showMonthName && <Label text={month} color={p.onPanelMuted} />}
            </FlexWidget>
          </FlexWidget>
        )}
      </FlexWidget>
    </OverlapWidget>
  );
};

const QuickAdd = ({ p, info }) => {
  const width = Math.round(info?.width || 320);
  const height = Math.round(info?.height || 72);
  const tile = Math.floor((width - 8 * 4) / 3);
  const labelled = tile >= 60 && height >= 56;
  const inline = tile >= 100 && height < 84;
  const actions = [
    { type: "expense", label: "Expense" },
    { type: "income", label: "Income" },
    { type: "transfer", label: "Transfer" },
  ];
  return (
    <FlexWidget
      style={{
        height: "match_parent",
        width: "match_parent",
        backgroundColor: p.surface,
        borderRadius: RADIUS,
        padding: 8,
        flexDirection: "row",
        flexGap: 8,
      }}
    >
      {actions.map(({ type, label }) => (
        <FlexWidget
          key={type}
          clickAction="OPEN_URI"
          clickActionData={{ uri: `${LINK}add?type=${type}` }}
          accessibilityLabel={`Add ${label.toLowerCase()}`}
          style={{
            width: tile,
            height: "match_parent",
            borderRadius: RADIUS - 8,
            backgroundColor: p.tiles[type].bg,
            flexDirection: inline ? "row" : "column",
            alignItems: "center",
            justifyContent: "center",
            flexGap: inline ? 6 : 2,
          }}
        >
          <IconWidget icon={ICONS[type]} font={ICON_FONT} size={labelled ? 20 : 22} style={{ color: p.tiles[type].icon }} />
          {labelled && <Label text={label} color={p.ink} size={13} font={MEDIUM} />}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
};

const draw = (name, snap, info, scheme) => {
  const p = PALETTES[scheme];
  return name === "QuickAdd" ? <QuickAdd p={p} info={info} /> : <Balance snap={snap} p={p} info={info} />;
};

export const renderWidgetByName = (name, snap, info) => {
  const theme = snap?.settings?.theme || "system";
  if (theme === "light" || theme === "dark") return draw(name, snap, info, theme);
  return { light: draw(name, snap, info, "light"), dark: draw(name, snap, info, "dark") };
};

export const renderWidgetPreview = (name, snap, scheme, size) => draw(name, snap, size, scheme);
