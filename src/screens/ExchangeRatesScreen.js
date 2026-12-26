import { useMemo, useState, useEffect } from "react";
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from "react-native";
import { AppModal } from "../components/AppModal";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import { SearchField } from "../components/SearchField";
import useAuthStore from "../store/authStore";
import useRatesStore from "../store/ratesStore";
import { useAccounts } from "../hooks/useAccounts";
import { formatRatesDate } from "../hooks/useNetworkWatcher";
import { CURRENCY_OPTIONS, formatConvertedAmount } from "../utils/currencyConverter";
import { type } from "../config/theme";
import { Column, Columns, StackHeader, Button, Field } from "../components/ui";
import CurrencyPickerModal from "../components/CurrencyPickerModal";
import { PAGE_EDGE } from "../components/SectionHeader";
import { appAlert } from "../components/Dialog";
import useCurrencyPrefs from "../store/currencyPrefsStore";

const POPULAR = [
  "USD", "EUR", "GBP", "JPY", "CNY", "INR", "AUD", "CAD", "CHF", "HKD", "SGD", "AED", "SAR",
  "NPR", "KRW", "NZD", "SEK", "NOK", "DKK", "THB", "MYR", "QAR", "ZAR", "BRL", "MXN",
];
const TOP_COUNT = 25;

const nameOf = (code) => CURRENCY_OPTIONS.find((c) => c.code === code)?.name || code;

const ExchangeRatesScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const main = useAuthStore((st) => st.userProfile?.currency) || "USD";
  const { accounts = [] } = useAccounts();
  const { effectiveRates, fetchedRates, fetchedAt, overrides, isOnline, status, error, refresh, setOverride, clearOverride } =
    useRatesStore();

  const [editing, setEditing] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [inverse, setInverse] = useState(false);
  const [pickerMode, setPickerMode] = useState("rate");
  const [showAll, setShowAll] = useState(false);
  const { favorites, toggleFavorite, compareTo, setCompareTo } = useCurrencyPrefs();
  const base = compareTo && effectiveRates?.[compareTo] ? compareTo : main;

  const allCodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rank = (code) => {
      const i = POPULAR.indexOf(code);
      return i === -1 ? POPULAR.length : i;
    };
    return Object.keys(effectiveRates || {})
      .filter((code) => code !== base)
      .filter((code) => !q || code.toLowerCase().includes(q) || nameOf(code).toLowerCase().includes(q))
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }, [effectiveRates, base, query]);
  const searching = !!query.trim();
  const visibleCodes = searching || showAll ? allCodes : allCodes.slice(0, TOP_COUNT);

  const codes = useMemo(() => {
    const set = new Set([
      ...favorites,
      ...accounts.map((a) => a.currency).filter(Boolean),
      ...Object.keys(overrides || {}),
      ...(base !== main ? [main] : []),
    ]);
    set.delete(base);
    const fav = (c) => (favorites.includes(c) ? 0 : 1);
    return [...set].filter((c) => effectiveRates?.[c]).sort((a, b) => fav(a) - fav(b) || a.localeCompare(b));
  }, [favorites, accounts, overrides, main, base, effectiveRates]);

  const valueInMain = (code, rates = effectiveRates) => (rates[main] || 1) / (rates[code] || 1);
  const valueInBase = (code) => (effectiveRates[base] || 1) / (effectiveRates[code] || 1);

  const openPicker = (mode) => {
    setPickerMode(mode);
    setPickerOpen(true);
  };

  const update = async () => {
    if (!isOnline) {
      appAlert(
        "No internet connection",
        "Connect to Wi-Fi or mobile data to download the latest rates. Until then, the rates on this screen are used.",
      );
      return;
    }
    const result = await refresh({ force: true });
    if (!result.ok && result.reason === "error") {
      appAlert("Rates not updated", `${result.message || "The rates service could not be reached"}. The previous rates are still used.`);
    }
  };

  const when = formatRatesDate(fetchedAt);
  const statusLine = !isOnline
    ? "Offline. Conversions use the rates below"
    : status === "loading"
      ? "Downloading the latest rates"
      : status === "error"
        ? error || "The last download failed"
        : when
          ? "Up to date"
          : "Not downloaded yet";

  return (
    <View style={s.screen}>
      <StackHeader title="Exchange rates" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Columns>
          <Column>
            <View style={s.status}>
              <View style={s.statusTop}>
                <View style={[s.dot, { backgroundColor: !isOnline || status === "error" ? theme.colors.warning : theme.colors.primary }]} />
                <Text style={s.statusTitle}>{statusLine}</Text>
              </View>
              <Text style={s.statusMeta}>
                {when ? `Last downloaded ${when}` : "Built-in starter rates are used until the first download"}
              </Text>
              <Button
                label={status === "loading" ? "Updating" : "Update now"}
                icon="refresh"
                variant="secondary"
                onPress={update}
                loading={status === "loading"}
                style={s.updateButton}
              />
            </View>

            <View style={s.againstHeader}>
              <Text style={s.allTitle}>Against</Text>
              <Pressable
                onPress={() => openPicker("compare")}
                style={({ pressed }) => [s.basePill, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
                accessibilityLabel={`Compared against ${nameOf(base)}. Change currency`}
              >
                <Text style={s.basePillText}>{base}</Text>
                <Icon source="chevron-down" size={16} color={theme.colors.primary} />
              </Pressable>
              <View style={{ flex: 1 }} />
              {base !== main && (
                <Pressable onPress={() => setCompareTo(null)} hitSlop={8} accessibilityRole="button" style={s.resetBase}>
                  <Icon source="restore" size={14} color={theme.colors.onSurfaceVariant} />
                  <Text style={s.resetBaseText}>Use {main}</Text>
                </Pressable>
              )}
            </View>
            <View style={s.allList}>
              {codes.length === 0 && (
                <View style={s.favEmpty}>
                  <Icon source="star-outline" size={18} color={theme.colors.muted} />
                  <Text style={s.favEmptyText}>Star currencies to keep their rate here</Text>
                </View>
              )}
              {codes.map((code, i) => {
                const fav = favorites.includes(code);
                const own = overrides?.[code] != null;
                return (
                  <Pressable
                    key={code}
                    onPress={() => setEditing(code)}
                    style={({ pressed }) => [s.rateRow, s.rateDivider, pressed && { opacity: 0.6 }]}
                    accessibilityRole="button"
                    accessibilityLabel={`1 ${code} equals ${formatConvertedAmount(valueInBase(code), base)} ${base}. Set your own rate`}
                  >
                    <View style={[s.codeBadge, fav && s.codeBadgeFav]}>
                      <Text style={[s.codeBadgeText, fav && { color: theme.colors.primary }]}>{code}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.favValue} numberOfLines={1}>
                        {formatConvertedAmount(valueInBase(code), base)} <Text style={s.favUnit}>{base}</Text>
                      </Text>
                      <Text style={s.favName} numberOfLines={1}>
                        {nameOf(code)}
                        {own ? " · your rate" : ""}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => toggleFavorite(code)}
                      hitSlop={10}
                      style={s.star}
                      accessibilityRole="button"
                      accessibilityLabel={fav ? `Remove ${code} from favourites` : `Add ${code} to favourites`}
                    >
                      <Icon source={fav ? "star" : "star-outline"} size={20} color={fav ? theme.colors.primary : theme.colors.muted} />
                    </Pressable>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => openPicker("favorite")}
                style={({ pressed }) => [s.addRow, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
              >
                <Icon source="star-plus-outline" size={18} color={theme.colors.primary} />
                <Text style={s.addRowText}>Add a favourite</Text>
              </Pressable>
            </View>
            <Text style={s.footnote}>
              Tap a rate to type your own, for example the rate your bank gave you. Rates you type are in {main} and are kept until you remove them.
            </Text>
          </Column>
          <Column>
            <View style={[s.allHeader, twoColumns && { marginTop: 8 }]}>
              <Text style={s.allTitle}>All currencies</Text>
              <Text style={s.allCount}>{allCodes.length}</Text>
              <View style={{ flex: 1 }} />
              <Pressable
                onPress={() => setInverse((v) => !v)}
                style={s.flip}
                accessibilityRole="button"
                accessibilityLabel={inverse ? `Show the value of each currency in ${base}` : `Show how much 1 ${base} buys`}
              >
                <Icon source="swap-horizontal" size={16} color={theme.colors.onSurface} />
                <Text style={s.flipText}>{inverse ? `1 ${base} =` : `in ${base}`}</Text>
              </Pressable>
            </View>
            <SearchField value={query} onChangeText={setQuery} placeholder="Search currencies" style={{ marginHorizontal: PAGE_EDGE }} />
            <View style={s.allList}>
              {allCodes.length === 0 ? (
                <Text style={s.empty}>No currency matches "{query}"</Text>
              ) : (
                visibleCodes.map((code, i) => {
                  const v = valueInBase(code);
                  const own = overrides?.[code] != null;
                  const fav = favorites.includes(code);
                  return (
                    <Pressable
                      key={code}
                      onPress={() => setEditing(code)}
                      style={({ pressed }) => [s.rateRow, i < visibleCodes.length - 1 && s.rateDivider, pressed && { opacity: 0.6 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`${nameOf(code)}, 1 ${code} equals ${formatConvertedAmount(v, base)} ${base}. Set your own rate`}
                    >
                      <View style={s.codeBadge}>
                        <Text style={s.codeBadgeText}>{code}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.rateName} numberOfLines={1}>
                          {nameOf(code)}
                        </Text>
                        {own && <Text style={s.ownText}>Your rate</Text>}
                      </View>
                      <Text style={s.rateValue}>
                        {inverse ? `${formatConvertedAmount(1 / v, code)} ${code}` : `${formatConvertedAmount(v, base)} ${base}`}
                      </Text>
                      <Pressable
                        onPress={() => toggleFavorite(code)}
                        hitSlop={10}
                        style={s.star}
                        accessibilityRole="button"
                        accessibilityLabel={fav ? `Remove ${code} from favourites` : `Add ${code} to favourites`}
                      >
                        <Icon source={fav ? "star" : "star-outline"} size={18} color={fav ? theme.colors.primary : theme.colors.muted} />
                      </Pressable>
                    </Pressable>
                  );
                })
              )}
            </View>
            {!searching && allCodes.length > TOP_COUNT && (
              <Pressable
                onPress={() => setShowAll((v) => !v)}
                style={({ pressed }) => [s.viewAll, pressed && { opacity: 0.7 }]}
                accessibilityRole="button"
              >
                <Text style={s.viewAllText}>{showAll ? "Show top 25" : `View all ${allCodes.length} currencies`}</Text>
                <Icon source={showAll ? "chevron-up" : "chevron-down"} size={18} color={theme.colors.primary} />
              </Pressable>
            )}
          </Column>
        </Columns>
      </ScrollView>

      <RateEditor
        code={editing}
        main={main}
        current={editing ? valueInMain(editing) : 0}
        downloaded={editing && fetchedRates?.[editing] && fetchedRates?.[main] ? valueInMain(editing, fetchedRates) : null}
        isOwn={!!(editing && overrides?.[editing])}
        onCancel={() => setEditing(null)}
        onSave={(value) => {
          // Stored against USD: rate(code) = rate(main) / (main per 1 code).
          setOverride(editing, (effectiveRates[main] || 1) / value);
          setEditing(null);
        }}
        onReset={() => {
          clearOverride(editing);
          setEditing(null);
        }}
      />

      <CurrencyPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(c) => {
          setPickerOpen(false);
          if (pickerMode === "compare") {
            if (!effectiveRates?.[c.code]) {
              appAlert("No rate for that currency", "Pick another currency, or update the rates when you are online.");
              return;
            }
            setCompareTo(c.code === main ? null : c.code);
            return;
          }
          if (pickerMode === "favorite") {
            if (!favorites.includes(c.code)) toggleFavorite(c.code);
            return;
          }
          if (c.code === main) {
            appAlert("That is your main currency", "Other currencies are converted into it, so it has no rate of its own.");
            return;
          }
          setEditing(c.code);
        }}
      />
    </View>
  );
};

const RateEditor = ({ code, main, current, downloaded, isOwn, onCancel, onSave, onReset }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (code) {
      setText(current ? String(Number(current.toPrecision(6))) : "");
      setError("");
    }
  }, [code]);

  const save = () => {
    const value = Number(String(text).replace(",", "."));
    if (!Number.isFinite(value) || value <= 0) return setError("Enter a number above zero");
    onSave(value);
  };

  return (
    <AppModal visible={!!code} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>{`How many ${main} is 1 ${code}?`}</Text>
          <Text style={s.sheetMessage}>
            {downloaded
              ? `The last downloaded rate was ${formatConvertedAmount(downloaded, main)} ${main}.`
              : "No downloaded rate for this currency yet."}
          </Text>
          <Field
            value={text}
            onChangeText={(v) => {
              setError("");
              setText(v);
            }}
            keyboardType="decimal-pad"
            placeholder="0.00"
            autoFocus
            inputStyle={{ fontFamily: type.monoMedium, fontSize: 18 }}
          />
          {!!error && <Text style={s.error}>{error}</Text>}
          <View style={s.actions}>
            <Button label="Cancel" variant="cancel" onPress={onCancel} style={{ flex: 1 }} />
            <Button label="Save rate" onPress={save} style={{ flex: 1 }} />
          </View>
          {isOwn && <Button label="Use the downloaded rate" variant="ghost" onPress={onReset} />}
        </View>
      </KeyboardAvoidingView>
    </AppModal>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    status: {
      marginHorizontal: PAGE_EDGE,
      padding: 16,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
    },
    statusTop: { flexDirection: "row", alignItems: "center", gap: 8 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    statusTitle: { flex: 1, fontFamily: type.uiMedium, fontSize: 15, lineHeight: 22, color: theme.colors.onSurface },
    statusMeta: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 18,
      marginTop: 4,
      marginLeft: 16,
      color: theme.colors.onSurfaceVariant,
    },
    updateButton: { marginTop: 16 },
    againstHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 28,
      marginHorizontal: PAGE_EDGE + 4,
    },
    basePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      height: 32,
      paddingLeft: 10,
      paddingRight: 6,
      borderRadius: 12,
      backgroundColor: theme.colors.primaryContainer,
    },
    basePillText: { fontFamily: type.monoMedium, fontSize: 13, color: theme.colors.primary },
    resetBase: { flexDirection: "row", alignItems: "center", gap: 4 },
    resetBaseText: { fontFamily: type.uiMedium, fontSize: 13, color: theme.colors.onSurfaceVariant },
    favEmpty: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16 },
    favEmptyText: { flex: 1, fontFamily: type.ui, fontSize: 14, color: theme.colors.onSurfaceVariant },
    codeBadgeFav: { backgroundColor: theme.colors.primaryContainer },
    favValue: { fontFamily: type.monoMedium, fontSize: 16, color: theme.colors.onSurface, fontVariant: ["tabular-nums"] },
    favUnit: { fontFamily: type.mono, fontSize: 12, color: theme.colors.muted },
    favName: { fontFamily: type.ui, fontSize: 12, color: theme.colors.onSurfaceVariant, marginTop: 2 },
    star: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
    addRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 48 },
    addRowText: { fontFamily: type.uiMedium, fontSize: 14, color: theme.colors.primary },
    footnote: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 18,
      color: theme.colors.muted,
      marginTop: 8,
      marginHorizontal: PAGE_EDGE + 4,
    },
    viewAll: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      height: 44,
      marginTop: 8,
      marginHorizontal: PAGE_EDGE,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    viewAllText: { fontFamily: type.uiMedium, fontSize: 14, color: theme.colors.primary },
    allHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 28,
      marginBottom: 8,
      marginHorizontal: PAGE_EDGE + 4,
    },
    allTitle: { fontFamily: type.uiMedium, fontSize: 13, lineHeight: 20, color: theme.colors.onSurfaceVariant },
    allCount: { fontFamily: type.mono, fontSize: 12, color: theme.colors.muted },
    flip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      height: 32,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    flipText: { fontFamily: type.monoMedium, fontSize: 12, color: theme.colors.onSurface },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 44,
      marginHorizontal: PAGE_EDGE,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    searchInput: { flex: 1, fontFamily: type.ui, fontSize: 15, color: theme.colors.onSurface, padding: 0 },
    allList: {
      marginHorizontal: PAGE_EDGE,
      marginTop: 8,
      borderRadius: 16,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
      overflow: "hidden",
    },
    rateRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingLeft: 12, paddingRight: 8 },
    rateDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.hairline },
    codeBadge: {
      width: 48,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surfaceVariant,
    },
    codeBadgeText: { fontFamily: type.monoMedium, fontSize: 12, color: theme.colors.onSurface },
    rateName: { fontFamily: type.ui, fontSize: 14, color: theme.colors.onSurface },
    ownText: { fontFamily: type.uiMedium, fontSize: 11, color: theme.colors.warning, marginTop: 2 },
    rateValue: { fontFamily: type.monoMedium, fontSize: 13, color: theme.colors.onSurface, fontVariant: ["tabular-nums"] },
    empty: { fontFamily: type.ui, fontSize: 14, color: theme.colors.onSurfaceVariant, padding: 16, textAlign: "center" },
    backdrop: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, backgroundColor: theme.colors.backdrop },
    sheet: { width: "100%", maxWidth: 440, padding: 20, borderRadius: 20, backgroundColor: theme.colors.surface, gap: 12 },
    sheetTitle: { fontFamily: type.uiMedium, fontSize: 17, lineHeight: 24, color: theme.colors.onSurface },
    sheetMessage: { fontFamily: type.ui, fontSize: 13, lineHeight: 20, color: theme.colors.onSurfaceVariant },
    error: { fontFamily: type.ui, fontSize: 13, color: theme.colors.error },
    actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  });

export default ExchangeRatesScreen;
