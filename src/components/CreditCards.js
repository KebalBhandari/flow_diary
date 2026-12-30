import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text } from "react-native-paper";
import { type } from "../config/theme";
import { formatCurrency } from "../utils/formatters";
import { cardUsage } from "../utils/balanceSheet";
import usePrivacyStore from "../store/privacyStore";
import { SectionHeader, PAGE_EDGE } from "./SectionHeader";

const percent = (share) => (share > 0 && share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`);

const statementText = (days) => (days === 0 ? "Statement today" : days === 1 ? "Statement tomorrow" : `Statement in ${days} days`);

export const CreditUsage = ({ account, title, limitOnly, onSetLimit, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const { used, limit, share, left, cycle } = cardUsage(account);
  const money = (v) => (hidden ? `${account.symbol || account.currency} ••••` : formatCurrency(v, account.currency, account.symbol));
  const fill = share >= 0.9 ? c.error : share >= 0.75 ? c.warning : c.primary;
  const at = cycle ? Math.min(1, cycle.elapsed) * 100 : 0;
  const usage = share === null ? null : hidden ? "••••" : left < 0 ? `${percent(share)} used · ${money(-left)} over` : `${percent(share)} used · ${money(left)} left`;

  return (
    <View>
      {!!title && (
        <Text style={s.name} numberOfLines={1}>
          {title}
        </Text>
      )}
      <View style={s.amounts}>
        {limitOnly ? (
          limit > 0 && <Text style={s.limitLabel}>Credit limit</Text>
        ) : (
          <Text style={[s.used, used > 0 && { color: c.error }]} numberOfLines={1} adjustsFontSizeToFit>
            {money(used)}
          </Text>
        )}
        {limit > 0 && (
          <Text style={s.limit} numberOfLines={1} adjustsFontSizeToFit>
            {money(limit)}
          </Text>
        )}
      </View>
      {share !== null && (
        <View accessible accessibilityLabel={[usage, cycle && statementText(cycle.daysLeft)].filter(Boolean).join(", ")}>
          <View style={s.track}>
            {!!cycle && <View style={[s.fill, { width: `${at}%`, backgroundColor: c.primary, opacity: 0.25 }]} />}
            {!hidden && share > 0 && <View style={[s.fill, { width: `${Math.min(100, Math.max(1.5, share * 100))}%`, backgroundColor: fill }]} />}
          </View>
          {!!cycle && (
            <View style={s.markerRow}>
              <View style={[s.marker, at > 50 ? { right: `${100 - at}%`, borderRightWidth: 2, paddingRight: 6 } : { left: `${at}%`, borderLeftWidth: 2, paddingLeft: 6 }]}>
                <Text style={s.markerText}>{cycle.today}</Text>
              </View>
            </View>
          )}
        </View>
      )}
      {share !== null ? (
        <View style={s.notes}>
          <Text style={s.note}>{usage}</Text>
          {!!cycle && <Text style={s.note}>{statementText(cycle.daysLeft)}</Text>}
        </View>
      ) : (
        !!onSetLimit && (
          <TouchableOpacity onPress={onSetLimit} hitSlop={8} accessibilityRole="button">
            <Text style={s.link}>Set a credit limit to see how much is used</Text>
          </TouchableOpacity>
        )
      )}
    </View>
  );
};

export const CreditCardSummary = ({ accounts, toBase, onOpen, onSetLimit, theme }) => {
  const s = getStyles(theme);
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const limited = accounts.map((a) => ({ a, ...cardUsage(a) })).filter((x) => x.limit > 0);
  const limit = limited.reduce((n, x) => n + toBase(x.limit, x.a.currency), 0);
  const used = limited.reduce((n, x) => n + toBase(x.used, x.a.currency), 0);

  return (
    <View style={s.section}>
      <SectionHeader title="Credit cards" meta={limited.length > 1 && limit > 0 && !hidden ? `${percent(used / limit)} of limits used` : null} theme={theme} />
      <View style={s.card}>
        {accounts.map((a, i) => (
          <TouchableOpacity key={a.id} style={[s.item, i > 0 && s.rule]} onPress={() => onOpen(a)} activeOpacity={0.7} accessibilityRole="button">
            <CreditUsage account={a} title={a.name} onSetLimit={() => onSetLimit(a)} theme={theme} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    section: { marginBottom: 28 },
    card: {
      marginHorizontal: PAGE_EDGE,
      paddingHorizontal: 16,
      borderRadius: 20,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    item: { paddingVertical: 16 },
    rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    name: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface },
    amounts: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginTop: 2 },
    used: { flexShrink: 1, fontFamily: type.monoMedium, fontSize: 15, lineHeight: 22, color: c.onSurface },
    limit: { flexShrink: 1, fontFamily: type.mono, fontSize: 13, lineHeight: 22, color: c.onSurfaceVariant },
    limitLabel: { fontFamily: type.ui, fontSize: 13, lineHeight: 22, color: c.onSurfaceVariant },
    track: { height: 10, marginTop: 8, borderRadius: 5, overflow: "hidden", backgroundColor: c.surfaceVariant },
    fill: { position: "absolute", left: 0, top: 0, bottom: 0, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
    markerRow: { minHeight: 28, marginTop: -10 },
    marker: { position: "absolute", top: 0, bottom: 0, justifyContent: "flex-end", borderColor: c.secondary },
    markerText: { fontFamily: type.ui, fontSize: 11, lineHeight: 14, color: c.onSurfaceVariant },
    notes: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: 12, marginTop: 8 },
    note: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant },
    link: { fontFamily: type.uiMedium, fontSize: 13, lineHeight: 18, marginTop: 4, color: c.primary },
  });
};
