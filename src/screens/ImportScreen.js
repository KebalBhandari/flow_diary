import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import Animated, { FadeInDown } from "react-native-reanimated";
import { type } from "../config/theme";
import { PAGE_EDGE } from "../components/SectionHeader";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import usePrivacyStore from "../store/privacyStore";
import { useTabletType, useTwoColumns } from "../hooks/useLayout";
import { Button, Column, Columns, Group, GroupLabel, Row, Segmented, StackHeader } from "../components/ui";
import { appAlert } from "../components/Dialog";
import { saveStatus } from "../components/SaveDialog";
import { ChoiceDialog } from "../components/ChoiceDialog";
import { queryClient } from "../config/queryClient";
import { applyImport, pickImportFile, previewImport, shareSample } from "../services/importService";
import { importSource } from "../utils/importSources";
import { ACCOUNT_COLUMNS, TRANSACTION_COLUMNS } from "../utils/csvFormat";
import { formatFullCurrency } from "../utils/formatters";
import { balanceText } from "../utils/liability";

const KINDS = [
  { value: "transactions", label: "Transactions" },
  { value: "accounts", label: "Accounts" },
];
const RING_MS = 600;
const count = (n, one) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;
const names = (list) =>
  list
    .slice(0, 5)
    .map((x) => x.name)
    .join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");

const ImportScreen = ({ navigation, route }) => {
  const source = importSource(route.params?.source);
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const baseCurrency = useAuthStore((st) => st.userProfile?.currency) || "USD";
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const [guide, setGuide] = useState("transactions");
  const [file, setFile] = useState(null);
  const [options, setOptions] = useState({});
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(null);
  const [shown, setShown] = useState(0);

  const plan = useMemo(() => (file ? previewImport(file, options, baseCurrency) : null), [file, options, baseCurrency]);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      appAlert("This did not work", error?.message || "Please try again");
    } finally {
      setBusy(null);
    }
  };

  const choose = () =>
    run("pick", async () => {
      const picked = await pickImportFile(source.id);
      if (!picked) return;
      setOptions({});
      setFile(picked);
      setShown((n) => n + 1);
    });

  const summary = () =>
    [
      plan.transactions.length && count(plan.transactions.length, "transaction"),
      plan.accounts.length && count(plan.accounts.length, "new account"),
      changed && `${count(changed, "balance")} updated`,
    ]
      .filter(Boolean)
      .join(" · ");

  const confirmImport = () =>
    saveStatus.confirm({
      icon: "tray-arrow-down",
      title: "Import this file?",
      body: summary(),
      confirm: { label: "Import", icon: "check" },
      onConfirm: save,
    });

  const save = async () => {
    setBusy("import");
    saveStatus.begin({ title: "Importing" });
    try {
      const ring = new Promise((resolve) => setTimeout(resolve, RING_MS));
      await applyImport(plan, file.source);
      await ring;
    } catch (error) {
      setBusy(null);
      saveStatus.fail();
      appAlert("Nothing was imported", error?.message || "Please try again");
      return;
    }
    queryClient.invalidateQueries().catch(() => {});
    saveStatus.succeed({ title: "Import finished", body: summary(), hold: 1400 });
    navigation.popTo("ImportExport");
  };

  const mergedBalances = plan?.mergedBalances || [];
  const changed = plan ? plan.balances.length + mergedBalances.filter((b) => b.to !== b.from).length : 0;
  const money = (amount, x) => (hidden ? "••••" : formatFullCurrency(amount, x.currency, x.symbol));
  const firstLabel = twoColumns && { marginTop: 8 };

  if (!plan && source.steps) {
    return (
      <View style={s.screen}>
        <StackHeader title={source.name} onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={s.content}>
          <Columns>
            <Column>
              <GroupLabel style={{ marginTop: 8 }}>How to do it</GroupLabel>
              <Group footer={source.best}>
                {source.steps.map((step, i) => (
                  <Row key={step} icon={`numeric-${i + 1}-circle-outline`} tone="moss" label={step} />
                ))}
              </Group>
              <View style={s.actions}>
                <Button label="Choose a file" icon="file-import-outline" onPress={choose} loading={busy === "pick"} disabled={!!busy} />
                <Text style={[s.note, s.centered]}>{`Reads ${source.files}. You check everything before it is saved.`}</Text>
              </View>
            </Column>
            <Column>
              <GroupLabel style={firstLabel}>What is imported</GroupLabel>
              <Group footer={source.csvOnly ? `A CSV file does not hold account balances. New accounts get the total of the transactions in it, and you can correct that by editing the account.` : undefined}>
                <Row icon="check-circle-outline" tone="moss" label="Brought in" detail={source.brings || "Accounts, categories, income, expenses and transfers"} />
                <Row icon="minus-circle-outline" label="Left out" detail={source.leaves} />
              </Group>
            </Column>
          </Columns>
        </ScrollView>
      </View>
    );
  }

  if (!plan) {
    const columns = guide === "accounts" ? ACCOUNT_COLUMNS : TRANSACTION_COLUMNS;
    return (
      <View style={s.screen}>
        <StackHeader title="Import a CSV file" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={s.content}>
          <Columns>
            <Column>
              <GroupLabel style={{ marginTop: 8 }}>Your file</GroupLabel>
              <Group footer="You see what will be added before anything is saved. Files exported from Flow Diary can be imported as they are.">
                <Row
                  icon="file-import-outline"
                  tone="moss"
                  label="Choose a file"
                  detail="CSV"
                  value={busy === "pick" ? "Reading" : null}
                  onPress={choose}
                  disabled={!!busy}
                />
              </Group>

              <GroupLabel>Sample files</GroupLabel>
              <Group footer="Open one in a spreadsheet app, replace the example rows with your own, and save it as CSV. Import accounts first if you have both files.">
                {KINDS.map((k) => (
                  <Row
                    key={k.value}
                    icon={k.value === "accounts" ? "file-table-outline" : "file-delimited-outline"}
                    tone="moss"
                    label={`${k.label} sample`}
                    value="CSV"
                    onPress={() => run("sample", () => shareSample(k.value, baseCurrency))}
                    disabled={!!busy}
                  />
                ))}
              </Group>
            </Column>
            <Column>
              <GroupLabel style={firstLabel}>What the file needs</GroupLabel>
              <Segmented style={s.segmented} options={KINDS} value={guide} onChange={setGuide} />
              <Group footer="The first row holds these names. Their order does not matter, and other columns are ignored.">
                {columns.map((col) => (
                  <Row key={col.key} label={col.title} detail={col.help} value={col.needed ? "Needed" : "Optional"} />
                ))}
              </Group>
            </Column>
          </Columns>
        </ScrollView>
      </View>
    );
  }

  const isAccounts = plan.kind === "accounts";
  const total = plan.transactions.length + plan.accounts.length + changed;
  const match = plan.matches.find((m) => m.key === asking);
  const placeOf = (m) => (m.choice === "new" ? "New account" : m.choices.find((a) => a.id === m.choice)?.name || "Choose");
  const skipped = isAccounts ? plan.existing : plan.duplicates;

  return (
    <View style={s.screen}>
      <StackHeader title="Check the import" onBack={() => setFile(null)} />
      <ScrollView contentContainerStyle={s.content}>
        <Animated.View key={shown} entering={FadeInDown.duration(240)}>
          <Columns>
            <Column>
              <GroupLabel style={{ marginTop: 8 }}>{file.name || "Your file"}</GroupLabel>
              <Group footer={source.leaves ? `Not imported: ${source.leaves.charAt(0).toLowerCase()}${source.leaves.slice(1)}.` : undefined}>
                {!isAccounts && <Row icon="swap-vertical" tone="moss" label="New transactions" value={plan.transactions.length.toLocaleString()} />}
                {(isAccounts || plan.accounts.length > 0) && (
                  <Row icon="wallet-plus-outline" tone="moss" label="New accounts" detail={names(plan.accounts)} value={String(plan.accounts.length)} />
                )}
                {plan.categories.length > 0 && (
                  <Row icon="shape-plus" tone="moss" label="New categories" detail={names(plan.categories)} value={String(plan.categories.length)} />
                )}
                {skipped > 0 && (
                  <Row icon="content-duplicate" label={isAccounts ? "Accounts you already have" : "Already in your diary"} detail="Not added again" value={skipped.toLocaleString()} />
                )}
              </Group>

              {plan.matches.length > 0 && (
                <>
                  <GroupLabel>Are these accounts you already have?</GroupLabel>
                  <Group footer="These names are not in your diary, but you have accounts in the same currency. Merge each into one of yours, or add it as a new account.">
                    {plan.matches.map((m) => (
                      <Row
                        key={m.key}
                        icon={m.choice === "new" ? "wallet-plus-outline" : m.choice ? "call-merge" : "help-circle-outline"}
                        tone={m.choice ? "moss" : "amber"}
                        label={m.name}
                        detail={!m.choice ? `${m.currency}, needs your answer` : m.choice === "new" ? "Added as a new account" : `Goes into ${placeOf(m)}`}
                        value={m.choice ? "Change" : "Choose"}
                        onPress={() => setAsking(m.key)}
                      />
                    ))}
                  </Group>
                </>
              )}

              {mergedBalances.length > 0 && (
                <>
                  <GroupLabel>Balance after merging</GroupLabel>
                  <Segmented
                    style={s.segmented}
                    options={[
                      { value: "keep", label: "Keep mine" },
                      { value: "replace", label: "Use the file's" },
                      { value: "add", label: "Add both" },
                    ]}
                    value={plan.mergeBalance}
                    onChange={(mergeBalance) => setOptions((o) => ({ ...o, mergeBalance }))}
                  />
                  <Group>
                    {mergedBalances.map((b) => (
                      <Row key={b.id} label={b.name} detail={`Now ${money(b.from, b)}`} value={money(b.to, b)} />
                    ))}
                  </Group>
                </>
              )}

              {plan.dateOrder === "ask" && (
                <>
                  <GroupLabel>How the dates are written</GroupLabel>
                  <Segmented
                    style={s.segmented}
                    options={[
                      { value: "day", label: "Day first" },
                      { value: "month", label: "Month first" },
                    ]}
                    value={plan.dayFirst ? "day" : "month"}
                    onChange={(v) => setOptions((o) => ({ ...o, dayFirst: v === "day" }))}
                  />
                  <Text style={s.note}>
                    {`"${file.rows[0].date}" could be read either way. ${
                      plan.transactions[0]
                        ? `The first one becomes ${new Date(plan.transactions[0].date).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.`
                        : ""
                    }`}
                  </Text>
                </>
              )}

              {plan.canChangeBalances && (
                <>
                  <GroupLabel>Balances</GroupLabel>
                  <Group
                    footer={
                      isAccounts
                        ? "On: accounts you already have take the balance in the file."
                        : "On: these transactions are added to the balances you have now. Leave it off if your balances already include them."
                    }
                  >
                    <Row
                      icon="scale-balance"
                      tone="amber"
                      label={isAccounts ? "Replace my balances" : "Change my balances"}
                      toggle={plan.changeBalances}
                      onToggle={(changeBalances) => setOptions((o) => ({ ...o, changeBalances }))}
                    />
                    {plan.balances.map((b) => (
                      <Row key={b.id} label={b.name} detail={`Now ${money(b.from, b)}`} value={money(b.to, b)} />
                    ))}
                  </Group>
                </>
              )}
            </Column>
            <Column>
              {plan.problems.length > 0 && (
                <>
                  <GroupLabel style={firstLabel}>{`${count(plan.problems.length, "row")} left out`}</GroupLabel>
                  <Group footer={`Fix these in ${source.steps ? `${source.name}, make a new file` : "the file"} and import it again. What is already here will not be added twice.`}>
                    {plan.problems.slice(0, 20).map((p) => (
                      <Row key={p.line} label={p.message} value={p.where ?? `Line ${p.line}`} />
                    ))}
                    {plan.problems.length > 20 && <Row label={`And ${(plan.problems.length - 20).toLocaleString()} more`} />}
                  </Group>
                </>
              )}
              <View style={s.actions}>
                <Button
                  label={plan.undecided ? "Choose accounts first" : total ? "Import" : "Nothing new to import"}
                  icon={total && !plan.undecided ? "tray-arrow-down" : null}
                  onPress={confirmImport}
                  disabled={!total || !!plan.undecided || !!busy}
                />
                <Button label="Choose another file" variant="ghost" icon="file-search-outline" onPress={choose} disabled={!!busy} />
              </View>
            </Column>
          </Columns>
        </Animated.View>
      </ScrollView>

      <ChoiceDialog
        visible={!!match}
        title={`Where does "${match?.name || ""}" go?`}
        message="Merging puts what is in the file into the account you pick. Your account keeps its name."
        options={[
          ...(match?.choices || []).map((a) => ({ value: a.id, label: a.name, detail: hidden ? "••••" : balanceText(a), icon: "call-merge" })),
          { value: "new", label: "Add as a new account", icon: "wallet-plus-outline" },
        ]}
        value={match?.choice}
        onSelect={(choice) => setOptions((o) => ({ ...o, accountMap: { ...o.accountMap, [asking]: choice } }))}
        onClose={() => setAsking(null)}
      />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    segmented: { marginHorizontal: PAGE_EDGE, marginBottom: 12 },
    note: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: theme.colors.onSurfaceVariant, marginHorizontal: PAGE_EDGE + 4 },
    centered: { textAlign: "center", marginTop: 4 },
    actions: { marginHorizontal: PAGE_EDGE, marginTop: 24, gap: 8 },
  });

export default ImportScreen;
